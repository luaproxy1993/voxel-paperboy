// Synthesized Web Audio arcade SFX (zero external audio files)
class SFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }
  setMuted(v) {
    this.muted = !!v;
    return this.muted;
  }
  toggle() {
    this.muted = !this.muted;
    return this.muted;
  }
  _tone(type, f0, f1, dur, vol = 0.16, delay = 0) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  _noise(dur, freq, q, vol = 0.18, delay = 0, hp = false) {
    if (this.muted || !this.ctx) return;
    const sr = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(sr * dur));
    const buf = this.ctx.createBuffer(1, len, sr);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = hp ? 'highpass' : 'bandpass';
    flt.frequency.value = freq;
    flt.Q.value = q;
    const g = this.ctx.createGain();
    const t0 = this.ctx.currentTime + delay;
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(this.ctx.destination);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }
  throw() {
    this.unlock();
    this._noise(0.13, 1300, 1.4, 0.16);
    this._tone('triangle', 480, 220, 0.11, 0.09);
  }
  jump() {
    this.unlock();
    this._tone('square', 220, 560, 0.14, 0.11);
    this._tone('triangle', 320, 740, 0.16, 0.09, 0.02);
  }
  mailbox(combo = 1) {
    this.unlock();
    const boost = Math.pow(1.06, Math.min(8, combo - 1));
    this._tone('triangle', 880 * boost, 920 * boost, 0.09, 0.16, 0);
    this._tone('sine', 1108 * boost, 1108 * boost, 0.16, 0.14, 0.05);
    this._tone('triangle', 1318 * boost, 1318 * boost, 0.22, 0.15, 0.10);
  }
  porch() {
    this.unlock();
    this._tone('triangle', 660, 660, 0.09, 0.14, 0);
    this._tone('triangle', 880, 880, 0.16, 0.14, 0.07);
  }
  pickup() {
    this.unlock();
    this._tone('square', 523, 523, 0.07, 0.1, 0);
    this._tone('square', 659, 659, 0.07, 0.1, 0.06);
    this._tone('square', 1046, 1046, 0.16, 0.12, 0.12);
  }
  bonk() {
    this.unlock();
    this._tone('sine', 240, 620, 0.09, 0.2, 0);
    this._tone('triangle', 620, 180, 0.16, 0.18, 0.06);
    // dizzy warble
    this._tone('sine', 520, 420, 0.09, 0.08, 0.18);
    this._tone('sine', 420, 560, 0.11, 0.08, 0.26);
  }
  glass() {
    this.unlock();
    this._noise(0.24, 3200, 0.9, 0.26, 0, true);
    this._tone('sine', 2600, 1400, 0.09, 0.1, 0.01);
    this._tone('sine', 3400, 1900, 0.11, 0.09, 0.04);
    this._tone('sine', 2200, 1100, 0.12, 0.08, 0.08);
    this._tone('sine', 3900, 2400, 0.08, 0.07, 0.11);
  }
  bad() {
    this.unlock();
    this._tone('sawtooth', 240, 130, 0.22, 0.13);
  }
  stumble() {
    this.unlock();
    this._tone('sawtooth', 150, 55, 0.22, 0.2);
    this._noise(0.16, 420, 1.2, 0.22);
  }
  finish() {
    this.unlock();
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((f, i) => this._tone('triangle', f, f, i === 4 ? 0.36 : 0.11, 0.16, i * 0.09));
  }
  gameover() {
    this.unlock();
    const notes = [392, 349, 311, 247];
    notes.forEach((f, i) => this._tone('sawtooth', f, f * 0.92, i === 3 ? 0.42 : 0.16, 0.13, i * 0.15));
  }
}

export const sfx = new SFX();
