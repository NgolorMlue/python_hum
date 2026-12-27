import {
  IDX_SIGNAL,
  IDX_STOP,
  SAB_CTRL_BYTES,
  SAB_DATA_BYTES,
  SIG_READY,
  SIG_STOP,
  SIG_WAIT,
  writeJsonToSab,
} from './protocol.js';

export class PythonRunner {
  constructor(engine, callbacks = {}) {
    this.engine = engine;
    this.callbacks = callbacks;

    this.state = 'loading'; // 'loading' | 'ready' | 'running' | 'paused' | 'error'
    this.mode = 'sab';
    this.pythonVersion = '3.12';
    this.speed = 2; // 1 | 2 | 5 | 15 | Infinity (MAX)

    this.worker = null;
    this.ctrlSab = null;
    this.dataSab = null;
    this.interruptSab = null;
    this.ctrl = null;
    this.dataBytes = null;
    this.interruptBuf = null;

    this._stopRequested = false;
    this._paused = false;
    this._stepResolve = null;
    this._stepQueued = false;
    this._delayTimer = null;
    this._delayResolve = null;
    this._batchCancel = false;
    this._lastSensorYieldAt = 0;

    this._initWorker();
  }

  _canUseSab() {
    return (
      typeof SharedArrayBuffer !== 'undefined' &&
      typeof Atomics !== 'undefined' &&
      self.crossOriginIsolated === true
    );
  }

  _setState(next, extra = {}) {
    this.state = next;
    this.callbacks.onStateChange?.(next, { mode: this.mode, version: this.pythonVersion, ...extra });
  }

  _initWorker() {
    this.mode = this._canUseSab() ? 'sab' : 'batch';

    if (this.mode === 'sab') {
      this.ctrlSab = new SharedArrayBuffer(SAB_CTRL_BYTES);
      this.dataSab = new SharedArrayBuffer(SAB_DATA_BYTES);
      this.interruptSab = new SharedArrayBuffer(1);
      this.ctrl = new Int32Array(this.ctrlSab);
      this.dataBytes = new Uint8Array(this.dataSab);
      this.interruptBuf = new Uint8Array(this.interruptSab);
    }

    this.worker = new Worker(new URL('./pyodideWorker.js', import.meta.url), {
      type: 'module',
    });

    this.worker.onmessage = (event) => this._handleMessage(event.data);
    this.worker.onerror = (err) => {
      this._setState('error', { message: err.message || 'Worker failed to load' });
    };

    this.worker.postMessage({
      type: 'INIT',
      mode: this.mode,
      ctrlSab: this.ctrlSab,
      dataSab: this.dataSab,
      interruptSab: this.interruptSab,
    });
  }

  setSpeed(speed) {
    this.speed = speed;
  }

  _waitMs(ms) {
    if (ms <= 0 || this._stopRequested) return Promise.resolve();
    return new Promise((resolve) => {
      this._delayResolve = resolve;
      this._delayTimer = setTimeout(() => {
        this._delayTimer = null;
        this._delayResolve = null;
        resolve();
      }, ms);
    });
  }

  _waitForStepOrResume() {
    if (this._stepQueued) {
      this._stepQueued = false;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this._stepResolve = resolve;
    });
  }

  _wakePending() {
    if (this._delayTimer) {
      clearTimeout(this._delayTimer);
      this._delayTimer = null;
    }
    if (this._delayResolve) {
      const fn = this._delayResolve;
      this._delayResolve = null;
      fn();
    }
    if (this._stepResolve) {
      const fn = this._stepResolve;
      this._stepResolve = null;
      fn();
    }
  }

  async _handleMessage(msg) {
    if (!msg) return;

    switch (msg.type) {
      case 'BOOT_PROGRESS':
        this.callbacks.onBootProgress?.(msg.stage, msg.pct);
        break;

      case 'READY':
        this.mode = msg.mode;
        this.pythonVersion = msg.version || '3.12';
        this._setState('ready');
        break;

      case 'BOOT_ERROR':
        this._setState('error', { message: msg.message });
        this.callbacks.onError?.({
          type: 'RuntimeError',
          message: `Failed to boot Pyodide WebAssembly: ${msg.message}`,
          file: 'main.py',
          line: 1,
          traceback: msg.message,
        });
        break;

      case 'IO':
        this.callbacks.onIo?.(msg.stream, msg.text);
        break;

      case 'API_CALL':
        await this._handleLiveApiCall(msg);
        break;

      case 'BATCH_RESULT':
        await this._playBatchResult(msg);
        break;

      case 'RUN_DONE':
        this._paused = false;
        this._stopRequested = false;
        if (this.interruptBuf) this.interruptBuf[0] = 0;
        this._wakePending();
        this.callbacks.onHighlightLine?.(null, null);
        if (msg.error) {
          this.callbacks.onError?.(msg.error);
          this._setState('ready', { lastRun: 'error' });
        } else {
          this.callbacks.onRunComplete?.({ stopped: Boolean(msg.stopped), userMeta: msg.meta || null });
          this._setState('ready', { lastRun: msg.stopped ? 'stopped' : 'ok' });
        }
        break;

      default:
        break;
    }
  }

  async _handleLiveApiCall({ fn, args, file, line }) {
    if (this._stopRequested) {
      Atomics.store(this.ctrl, IDX_STOP, 1);
      Atomics.store(this.ctrl, IDX_SIGNAL, SIG_STOP);
      Atomics.notify(this.ctrl, IDX_SIGNAL);
      return;
    }

    this.callbacks.onHighlightLine?.(file, line);

    if (this._paused) {
      this._setState('paused');
      await this._waitForStepOrResume();
      if (this._stopRequested) {
        Atomics.store(this.ctrl, IDX_STOP, 1);
        Atomics.store(this.ctrl, IDX_SIGNAL, SIG_STOP);
        Atomics.notify(this.ctrl, IDX_SIGNAL);
        return;
      }
      if (!this._paused) this._setState('running');
    }

    let reply;
    let actionDuration = 0;

    try {
      const exec = this.engine.executeAction(fn, args);
      actionDuration = exec.actionDuration;
      reply = { result: exec.result };
      this.callbacks.onAction?.(fn, exec.event, actionDuration, exec.result);
    } catch (err) {
      reply = {
        __pyfarm_error__: true,
        type: err.message.startsWith('ValueError:') ? 'ValueError' : 'RuntimeError',
        message: err.message,
      };
    }

    // Pace physical actions smoothly according to selected speed; also yield briefly on sensor loops
    if (!this._stopRequested && !this._paused) {
      if (actionDuration > 0) {
        const ms = this.speed === Infinity ? 10 : Math.max(14, (actionDuration * 1000) / this.speed);
        await this._waitMs(ms);
      } else {
        const now = performance.now();
        if (now - this._lastSensorYieldAt >= 16) {
          this._lastSensorYieldAt = now;
          await this._waitMs(this.speed === Infinity ? 4 : Math.max(14, 34 / this.speed));
        }
      }
    }

    if (this._stopRequested) {
      Atomics.store(this.ctrl, IDX_STOP, 1);
      Atomics.store(this.ctrl, IDX_SIGNAL, SIG_STOP);
      Atomics.notify(this.ctrl, IDX_SIGNAL);
      return;
    }

    writeJsonToSab(this.ctrl, this.dataBytes, reply);
    Atomics.store(this.ctrl, IDX_SIGNAL, SIG_READY);
    Atomics.notify(this.ctrl, IDX_SIGNAL);
  }

  async _playBatchResult(msg) {
    this._batchCancel = false;
    const steps = msg.steps || [];

    for (const step of steps) {
      if (this._batchCancel || this._stopRequested) break;

      if (step.io?.length) {
        for (const chunk of step.io) {
          this.callbacks.onIo?.(chunk.stream, chunk.text);
        }
      }

      this.callbacks.onHighlightLine?.(step.file, step.line);

      if (this._paused) {
        this._setState('paused');
        await this._waitForStepOrResume();
        if (this._batchCancel || this._stopRequested) break;
        if (!this._paused) this._setState('running');
      }

      const exec = this.engine.executeAction(step.fn, step.args);
      this.callbacks.onAction?.(step.fn, exec.event, exec.actionDuration, exec.result);

      if (!this._paused && exec.actionDuration > 0) {
        const ms = this.speed === Infinity ? 6 : Math.max(12, (exec.actionDuration * 1000) / this.speed);
        await this._waitMs(ms);
      }
    }

    if (msg.trailingIo?.length && !this._batchCancel) {
      for (const chunk of msg.trailingIo) {
        this.callbacks.onIo?.(chunk.stream, chunk.text);
      }
    }

    if (msg.truncated && !this._batchCancel) {
      this.callbacks.onIo?.(
        'warning',
        'Reached compatibility batch limit (1,500 actions). Reload with COOP/COEP headers for unlimited live execution.'
      );
    }

    this._paused = false;
    this._stopRequested = false;
    this._wakePending();
    this.callbacks.onHighlightLine?.(null, null);

    if (msg.error && !this._batchCancel) {
      this.callbacks.onError?.(msg.error);
      this._setState('ready', { lastRun: 'error' });
    } else {
      this.callbacks.onRunComplete?.({
        stopped: this._batchCancel || Boolean(msg.stopped),
        userMeta: msg.meta || null,
      });
      this._setState('ready', { lastRun: 'ok' });
    }
  }

  run(files, entryFile = 'main.py', { startPaused = false } = {}) {
    if (this.state === 'loading' || this.state === 'error' || !this.worker) return false;
    if (this.state === 'running' || this.state === 'paused') {
      this.stop();
    }

    this._stopRequested = false;
    this._batchCancel = false;
    this._paused = startPaused;
    this._stepQueued = false;
    this._setState(startPaused ? 'paused' : 'running');

    if (this.mode === 'sab') {
      Atomics.store(this.ctrl, IDX_STOP, 0);
      Atomics.store(this.ctrl, IDX_SIGNAL, SIG_WAIT);
      if (this.interruptBuf) this.interruptBuf[0] = 0;
    }

    this.worker.postMessage({
      type: 'RUN',
      files,
      entryFile,
      snapshot: this.mode === 'batch' ? this.engine.serialize() : null,
    });
    return true;
  }

  pause() {
    if (this.state !== 'running') return;
    this._paused = true;
    this._setState('paused');
    this._wakePending();
  }

  resume() {
    if (this.state !== 'paused') return;
    this._paused = false;
    this._setState('running');
    this._wakePending();
  }

  step() {
    if (this.state !== 'paused') return;
    // Stay paused after advancing one API call
    if (this._stepResolve) {
      const fn = this._stepResolve;
      this._stepResolve = null;
      fn();
    } else {
      this._stepQueued = true;
    }
  }

  stop() {
    if (this.state !== 'running' && this.state !== 'paused') return;
    this._stopRequested = true;
    this._batchCancel = true;
    this._paused = false;

    if (this.mode === 'sab' && this.ctrl) {
      if (this.interruptBuf) this.interruptBuf[0] = 2; // SIGINT -> KeyboardInterrupt
      Atomics.store(this.ctrl, IDX_STOP, 1);
      Atomics.store(this.ctrl, IDX_SIGNAL, SIG_STOP);
      Atomics.notify(this.ctrl, IDX_SIGNAL);
    }

    this._wakePending();
  }

  terminate() {
    this.stop();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
  }
}
