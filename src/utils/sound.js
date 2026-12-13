// Lightweight procedural Web Audio API sound effects (no external audio assets required)
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.pourOsc = null;
    this.bobaGoBellCount = 0;
  }

  setEnabled(val) {
    this.enabled = val;
    if (!val) this.stopPour();
  }

  getContext() {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration = 0.12, type = 'sine', volume = 0.08, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPop() {
    this.playTone(540, 0.08, 'sine', 0.07);
    this.playTone(720, 0.06, 'triangle', 0.04, 0.03);
  }

  playChime() {
    this.playTone(880, 0.11, 'sine', 0.06, 0);
    this.playTone(1174.66, 0.14, 'triangle', 0.055, 0.05);
    this.playTone(1567.98, 0.18, 'sine', 0.045, 0.11);
  }

  playIce() {
    this.playTone(1150, 0.09, 'triangle', 0.06);
    this.playTone(1480, 0.08, 'sine', 0.05, 0.04);
  }

  playCorrect() {
    this.playTone(523.25, 0.12, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.08, 0.09);
    this.playTone(783.99, 0.2, 'sine', 0.09, 0.18);
  }

  playWrong() {
    this.playTone(260, 0.16, 'sawtooth', 0.04, 0);
    this.playTone(210, 0.2, 'sawtooth', 0.04, 0.12);
  }

  playSeal() {
    this.playTone(320, 0.1, 'square', 0.04, 0);
    this.playTone(880, 0.22, 'sine', 0.09, 0.12);
    this.playTone(1174, 0.24, 'triangle', 0.07, 0.22);
  }

  playCoins() {
    this.playTone(987.77, 0.1, 'sine', 0.08, 0);
    this.playTone(1318.51, 0.18, 'sine', 0.08, 0.08);
  }

  /**
   * Bright, warm 2-tone café doorbell chime ("Ding-Dong!", ~0.6s)
   * when a new BobaGo delivery order arrives. Respects HUD mute state (`this.enabled`).
   */
  playBobaGoBell() {
    if (!this.enabled) return false;
    this.bobaGoBellCount += 1;
    const ctx = this.getContext();
    if (!ctx) return true;
    // "Ding" (E6 + warm harmonic overtone B6)
    this.playTone(1318.51, 0.26, 'sine', 0.11, 0);
    this.playTone(1975.53, 0.18, 'triangle', 0.03, 0.005);
    // "Dong" (C6 + soft resonant C5 undertone) at +0.22s -> total ~0.60s
    this.playTone(1046.5, 0.38, 'sine', 0.12, 0.22);
    this.playTone(523.25, 0.34, 'triangle', 0.035, 0.225);
    return true;
  }

  playMeow() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.28);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.07, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  startPour() {
    const ctx = this.getContext();
    if (!ctx || this.pourOsc) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, ctx.currentTime);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.03, ctx.currentTime + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    this.pourOsc = { osc, gain };
  }

  updatePourPitch(fillPct) {
    if (!this.pourOsc || !this.ctx) return;
    const freq = 260 + Math.min(100, fillPct) * 3.4;
    this.pourOsc.osc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.04);
  }

  stopPour() {
    if (!this.pourOsc || !this.ctx) return;
    try {
      const { osc, gain } = this.pourOsc;
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);
      osc.stop(this.ctx.currentTime + 0.07);
    } catch {
      // Ignore already stopped
    }
    this.pourOsc = null;
  }
}

export const sound = new SoundEngine();
