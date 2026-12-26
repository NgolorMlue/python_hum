import { FarmEngine } from '../game/farmEngine.js';
import {
  IDX_SIGNAL,
  IDX_STOP,
  SIG_READY,
  SIG_STOP,
  SIG_WAIT,
  readJsonFromSab,
} from './protocol.js';
import bootstrapCode from './pythonBootstrap.py?raw';

const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
const PYODIDE_MJS_URL = `${PYODIDE_INDEX_URL}pyodide.mjs`;

const MAX_BATCH_ACTIONS = 1500;

let pyodide = null;
let mode = 'sab'; // 'sab' | 'batch'
let ctrl = null;
let dataBytes = null;
let interruptBuf = null;

// Batch fallback state
let batchEngine = null;
let batchSteps = [];
let batchStdout = [];
let batchTruncated = false;

function post(msg) {
  self.postMessage(msg);
}

function pyfarmEmitIo(stream, text) {
  if (mode === 'batch') {
    batchStdout.push({ stream, text });
    return;
  }
  post({ type: 'IO', stream, text });
}

function pyfarmShouldStop() {
  if (mode === 'sab' && ctrl) {
    if (Atomics.load(ctrl, IDX_STOP) === 1) return true;
  }
  if (mode === 'batch' && batchSteps.length >= MAX_BATCH_ACTIONS) {
    return true;
  }
  return false;
}

function pyfarmCall(fn, argsJson, file, line) {
  const args = JSON.parse(argsJson || '[]');

  if (mode === 'batch') {
    if (batchSteps.length >= MAX_BATCH_ACTIONS) {
      batchTruncated = true;
      return JSON.stringify({
        __pyfarm_error__: true,
        type: 'KeyboardInterrupt',
        message: `Stopped after ${MAX_BATCH_ACTIONS} actions (batch compatibility mode).`,
      });
    }
    try {
      const { result, actionDuration, event } = batchEngine.executeAction(fn, args);
      if (actionDuration > 0) {
        batchEngine.tick(actionDuration);
      } else {
        batchEngine.tick(0.02);
      }
      batchSteps.push({
        fn,
        args,
        file,
        line,
        result,
        actionDuration,
        event,
        io: batchStdout.splice(0, batchStdout.length),
      });
      return JSON.stringify({ result });
    } catch (err) {
      return JSON.stringify({
        __pyfarm_error__: true,
        type: 'ValueError',
        message: err.message,
      });
    }
  }

  // Live SAB Mode
  if (Atomics.load(ctrl, IDX_STOP) === 1) {
    if (interruptBuf) interruptBuf[0] = 0;
    return JSON.stringify({
      __pyfarm_error__: true,
      type: 'KeyboardInterrupt',
      message: 'Stopped by user',
    });
  }

  Atomics.store(ctrl, IDX_SIGNAL, SIG_WAIT);
  post({ type: 'API_CALL', fn, args, file, line });

  // Wait in short 100ms chunks so Stop never deadlocks
  while (true) {
    const stopFlag = Atomics.load(ctrl, IDX_STOP);
    if (stopFlag === 1) {
      if (interruptBuf) interruptBuf[0] = 0;
      return JSON.stringify({
        __pyfarm_error__: true,
        type: 'KeyboardInterrupt',
        message: 'Stopped by user',
      });
    }

    const sig = Atomics.load(ctrl, IDX_SIGNAL);
    if (sig === SIG_READY) {
      const payload = readJsonFromSab(ctrl, dataBytes);
      return JSON.stringify(payload ?? { result: null });
    }
    if (sig === SIG_STOP) {
      if (interruptBuf) interruptBuf[0] = 0;
      return JSON.stringify({
        __pyfarm_error__: true,
        type: 'KeyboardInterrupt',
        message: 'Stopped by user',
      });
    }

    Atomics.wait(ctrl, IDX_SIGNAL, SIG_WAIT, 100);
  }
}

async function initPyodide(initMsg) {
  mode = initMsg.mode === 'sab' ? 'sab' : 'batch';
  if (mode === 'sab') {
    ctrl = new Int32Array(initMsg.ctrlSab);
    dataBytes = new Uint8Array(initMsg.dataSab);
    interruptBuf = new Uint8Array(initMsg.interruptSab);
  }

  try {
    post({ type: 'BOOT_PROGRESS', stage: 'Downloading Python WebAssembly…', pct: 20 });
    const mod = await import(/* @vite-ignore */ PYODIDE_MJS_URL);

    post({ type: 'BOOT_PROGRESS', stage: 'Initializing CPython 3.12 runtime…', pct: 60 });
    pyodide = await mod.loadPyodide({ indexURL: PYODIDE_INDEX_URL });

    if (mode === 'sab' && interruptBuf) {
      pyodide.setInterruptBuffer(interruptBuf);
    }

    post({ type: 'BOOT_PROGRESS', stage: 'Mounting PyFarm API bridge…', pct: 88 });
    pyodide.globals.set('_pyfarm_call', pyfarmCall);
    pyodide.globals.set('_pyfarm_emit_io', pyfarmEmitIo);
    pyodide.globals.set('_pyfarm_should_stop', pyfarmShouldStop);

    await pyodide.runPythonAsync(bootstrapCode);

    const version = pyodide.runPython('import sys; f"{sys.version_info.major}.{sys.version_info.minor}"');
    post({ type: 'READY', mode, version });
  } catch (err) {
    post({
      type: 'BOOT_ERROR',
      message: err?.message || String(err),
    });
  }
}

async function runCode(msg) {
  if (!pyodide) {
    post({ type: 'RUN_ERROR', error: { type: 'RuntimeError', message: 'Python runtime is still loading.', line: 1, file: 'main.py', traceback: '' } });
    return;
  }

  if (mode === 'sab') {
    Atomics.store(ctrl, IDX_STOP, 0);
    Atomics.store(ctrl, IDX_SIGNAL, SIG_WAIT);
    if (interruptBuf) interruptBuf[0] = 0;
  } else {
    batchEngine = new FarmEngine();
    batchEngine.deserialize(msg.snapshot);
    batchSteps = [];
    batchStdout = [];
    batchTruncated = false;
  }

  try {
    const runFn = pyodide.globals.get('run_user_code');
    const rawResult = runFn(JSON.stringify(msg.files || {}), msg.entryFile || 'main.py', mode === 'batch');
    const parsed = JSON.parse(rawResult);

    if (mode === 'batch') {
      post({
        type: 'BATCH_RESULT',
        steps: batchSteps,
        trailingIo: batchStdout,
        truncated: batchTruncated,
        stopped: parsed.stopped,
        error: parsed.error,
        meta: parsed.meta || null,
      });
    } else {
      post({
        type: 'RUN_DONE',
        ok: parsed.ok,
        stopped: parsed.stopped,
        error: parsed.error,
        meta: parsed.meta || null,
      });
    }
  } catch (err) {
    if (interruptBuf) interruptBuf[0] = 0;
    const msgText = err?.message || String(err);
    const isInterrupt =
      err?.type === 'KeyboardInterrupt' ||
      /KeyboardInterrupt/.test(msgText) ||
      (mode === 'sab' && ctrl && Atomics.load(ctrl, IDX_STOP) === 1);
    if (isInterrupt) {
      post({
        type: 'RUN_DONE',
        ok: true,
        stopped: true,
        error: null,
      });
    } else {
      post({
        type: 'RUN_DONE',
        ok: false,
        stopped: false,
        error: {
          type: 'RuntimeError',
          message: msgText,
          file: 'main.py',
          line: 1,
          traceback: String(err),
        },
      });
    }
  }
}

self.onmessage = async (event) => {
  const msg = event.data;
  if (!msg) return;
  if (msg.type === 'INIT') {
    await initPyodide(msg);
  } else if (msg.type === 'RUN') {
    await runCode(msg);
  }
};
