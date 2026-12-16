/**
 * bequick — Cute Kawaii Web Audio Synthesizer
 * Zero external files needed; crisp chimes, pops, whooshes, and fanfares.
 */

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('bequick_muted') === '1';
  }

  _ensureCtx() {
    if (this.muted) return null;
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

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem('bequick_muted', this.muted ? '1' : '0');
    if (!this.muted) this.playButton();
    return this.muted;
  }

  _tone(freq, duration, type = 'sine', gainVal = 0.14, delay = 0, freqEnd = null) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playButton() {
    this._tone(520, 0.075, 'triangle', 0.12, 0, 740);
  }

  playWhoosh(duration = 1.0) {
    const d = Math.min(0.45, duration * 0.45);
    this._tone(260, d, 'sine', 0.045, 0, 560);
  }

  playCatch(tier, combo = 1) {
    // Ascending pentatonic scale pitch shift with combo!
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const base = pentatonic[Math.min(pentatonic.length - 1, Math.max(0, combo - 1))];

    if (tier === 'perfect') {
      this._tone(base, 0.14, 'triangle', 0.16, 0);
      this._tone(base * 1.25, 0.16, 'triangle', 0.15, 0.055);
      this._tone(base * 1.5, 0.24, 'sine', 0.16, 0.11);
    } else if (tier === 'great') {
      this._tone(base, 0.12, 'triangle', 0.14, 0);
      this._tone(base * 1.25, 0.18, 'sine', 0.13, 0.06);
    } else {
      this._tone(base * 0.9, 0.14, 'sine', 0.12, 0, base * 1.05);
    }
  }

  playMiss() {
    this._tone(310, 0.16, 'sawtooth', 0.09, 0, 180);
    this._tone(210, 0.24, 'triangle', 0.12, 0.09, 115);
  }

  playHeartGain() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, 0.16, 'triangle', 0.15, i * 0.065);
    });
  }

  playLevelUp() {
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((n, i) => {
      this._tone(n, 0.15, 'triangle', 0.14, i * 0.07);
    });
  }

  playGameOver() {
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((n, i) => {
      this._tone(n, 0.22, 'triangle', 0.13, i * 0.12);
    });
  }
}
