const ITEM_COLORS = {
  Coins: '#f5c542',
  Wood: '#b47846',
  Wheat: '#e6b23e',
  Carrot: '#f07824',
  Pumpkin: '#e26a22',
  Food: '#e6b23e',
  Water: '#4aa8e0',
  Power: '#f6c945',
};

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastStepAt = 0;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  isMuted() {
    return this.muted;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _ready() {
    return !this.muted && this.ctx && this.ctx.state === 'running';
  }

  play(kind) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    switch (kind) {
      case 'move':
        if (now - this.lastStepAt < 0.09) return;
        this.lastStepAt = now;
        this._tone(190, 140, 0.045, 'sine', 0.032);
        break;
      case 'chop':
        this._noise(0.06, 520, 0.1);
        this._tone(190, 92, 0.09, 'square', 0.045);
        this._tone(320, 420, 0.07, 'triangle', 0.04, 0.06);
        break;
      case 'fetch_water':
        this._noise(0.14, 980, 0.07);
        this._tone(280, 560, 0.11, 'sine', 0.06, 0.02);
        this._tone(420, 680, 0.09, 'sine', 0.045, 0.08);
        break;
      case 'buy_seed':
        this._tone(587.33, 587.33, 0.07, 'triangle', 0.065);
        this._tone(880, 880, 0.12, 'sine', 0.055, 0.06);
        break;
      case 'sell':
        this._tone(783.99, 783.99, 0.07, 'triangle', 0.07);
        this._tone(1046.5, 1046.5, 0.14, 'sine', 0.07, 0.06);
        this._tone(1318.5, 1318.5, 0.18, 'sine', 0.05, 0.12);
        break;
      case 'till':
        this._noise(0.08, 420, 0.09);
        this._tone(130, 82, 0.08, 'sawtooth', 0.04);
        break;
      case 'plant':
        this._tone(340, 520, 0.08, 'sine', 0.06);
        break;
      case 'harvest':
        this._tone(480, 660, 0.075, 'triangle', 0.07);
        this._tone(660, 880, 0.09, 'sine', 0.055, 0.055);
        break;
      case 'mega_harvest':
        [440, 554.37, 659.25, 880].forEach((f, i) => {
          this._tone(f, f * 1.01, 0.24, 'triangle', 0.07, i * 0.055);
        });
        break;
      case 'water':
        this._noise(0.11, 1400, 0.055);
        this._tone(520, 740, 0.07, 'sine', 0.035, 0.03);
        break;
      case 'upgrade_camp':
        [330, 440, 554.37, 659.25, 880].forEach((f, i) => {
          this._tone(f, f, 0.28, 'triangle', 0.075, i * 0.06);
        });
        break;
      case 'flip':
        this._tone(320, 680, 0.16, 'sine', 0.055);
        this._tone(680, 460, 0.12, 'sine', 0.04, 0.14);
        break;
      case 'say':
        this._tone(520, 620, 0.06, 'sine', 0.04);
        break;
      case 'complete':
        [392, 493.88, 587.33, 783.99].forEach((f, i) => {
          this._tone(f, f, 0.34, 'triangle', 0.08, i * 0.08);
        });
        break;
      case 'upgrade':
        [523.25, 659.25, 783.99].forEach((f, i) => {
          this._tone(f, f, 0.22, 'sine', 0.075, i * 0.06);
        });
        break;
      case 'error':
        this._tone(210, 145, 0.16, 'sawtooth', 0.045);
        break;
      default:
        break;
    }
  }

  _tone(freqStart, freqEnd, duration, type, gainPeak, delay = 0) {
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainPeak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  _noise(duration, cutoff, gainPeak) {
    const sampleCount = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.02);
  }
}

export { ITEM_COLORS };
