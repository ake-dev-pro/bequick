/**
 * bequick — Cute & Exciting Kawaii Web Audio Engine
 * Includes:
 *   - Upbeat procedural kawaii chiptune/marimba BGM (normal + faster Fever remix!)
 *   - Expressive SFX for Perfect, Great, Good, Fever activation, Bonus Heart, Level Up, Miss
 */

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('bequick_muted') === '1';
    this.bgmEnabled = localStorage.getItem('bequick_bgm') !== '0';

    // BGM sequencer state
    this.bgmRunning = false;
    this.bgmFever = false;
    this.bgmLevel = 1;
    this._bgmStep = 0;
    this._bgmTimer = null;
    this._beatListeners = [];
  }

  onBeat(fn) {
    this._beatListeners.push(fn);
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
    if (this.muted) {
      this._stopBgmLoop();
    } else {
      this.playButton();
      if (this.bgmRunning && this.bgmEnabled) this._startBgmLoop();
    }
    return this.muted;
  }

  toggleBgm() {
    this.bgmEnabled = !this.bgmEnabled;
    localStorage.setItem('bequick_bgm', this.bgmEnabled ? '1' : '0');
    if (!this.bgmEnabled) {
      this._stopBgmLoop();
    } else if (this.bgmRunning && !this.muted) {
      this._startBgmLoop();
    }
    if (!this.muted) this.playButton();
    return this.bgmEnabled;
  }

  // ================= BGM SEQUENCER =================
  startBgm() {
    this.bgmRunning = true;
    this.bgmFever = false;
    this.bgmLevel = 1;
    this._bgmStep = 0;
    if (!this.muted && this.bgmEnabled) {
      this._ensureCtx();
      this._startBgmLoop();
    }
  }

  stopBgm() {
    this.bgmRunning = false;
    this._stopBgmLoop();
  }

  setBgmState({ fever, level }) {
    if (typeof fever === 'boolean') this.bgmFever = fever;
    if (typeof level === 'number') this.bgmLevel = level;
  }

  _startBgmLoop() {
    this._stopBgmLoop();
    const tick = () => {
      if (!this.bgmRunning || this.muted || !this.bgmEnabled) return;
      this._playBgmStep(this._bgmStep);
      this._bgmStep = (this._bgmStep + 1) % 32;

      // High-energy fast arcade tempo! (158 -> 174 BPM normal, 178 -> 194 BPM Fever!)
      const bpm = this.bgmFever
        ? Math.min(194, 178 + (this.bgmLevel - 1) * 2.5)
        : Math.min(174, 158 + (this.bgmLevel - 1) * 2.5);
      const stepMs = (60 / bpm / 4) * 1000; // crisp 16th-note arcade drive!
      this._bgmTimer = setTimeout(tick, stepMs);
    };
    tick();
  }

  _stopBgmLoop() {
    if (this._bgmTimer) {
      clearTimeout(this._bgmTimer);
      this._bgmTimer = null;
    }
  }

  _playBgmStep(step) {
    const ctx = this._ensureCtx();
    if (!ctx) return;

    // Emit beat pulse on every quarter note (steps 0, 4, 8, 12...)
    if (step % 4 === 0) {
      for (const fn of this._beatListeners) fn(step / 4, this.bgmFever);
    }

    // Exciting high-energy kawaii arcade melody (32 x 16th-notes = 2 bars)
    const melody = [
      76, 0, 79, 84, 0, 83, 84, 88,
      86, 0, 84, 79, 81, 0, 79, 0,
      76, 79, 84, 88, 91, 0, 88, 84,
      86, 84, 81, 79, 84, 0, 88, 0,
    ];
    // Driving octave-jumping arcade bassline
    const bass = [
      48, 60, 48, 60, 53, 65, 53, 65,
      55, 67, 55, 67, 52, 64, 55, 67,
      48, 60, 48, 60, 50, 62, 53, 65,
      55, 67, 55, 67, 48, 60, 55, 67,
    ];
    // Hyper sparkle arpeggio for Fever Mode
    const feverArp = [84, 88, 91, 96, 91, 88, 91, 96];

    const transpose = this.bgmFever ? 2 : 0;
    const mNote = melody[step];
    const bNote = bass[step];

    if (mNote > 0) {
      const freq = this._midiToFreq(mNote + transpose);
      this._tone(freq, 0.11, 'square', 0.032, 0);
      this._tone(freq, 0.13, 'triangle', 0.055, 0);
      this._tone(freq * 2, 0.07, 'sine', 0.02, 0);
    }

    if (bNote > 0 && step % 2 === 0) {
      const bFreq = this._midiToFreq(bNote + transpose);
      this._tone(bFreq, 0.11, 'triangle', 0.07, 0);
    }

    // 4-on-the-floor punchy kick (steps 0, 4, 8, 12...)
    if (step % 4 === 0) {
      this._tone(165, 0.075, 'sine', 0.095, 0, 46);
    }
    // Snappy arcade snare/clap on backbeats (steps 4, 12, 20, 28)
    if (step % 8 === 4) {
      this._noiseTick(0.065, 0.045);
      this._tone(240, 0.055, 'triangle', 0.045, 0, 120);
    }
    // Energetic 16th-note hi-hats on off-beats
    if (step % 2 === 1) {
      this._noiseTick(0.022, this.bgmFever ? 0.03 : 0.02);
    }

    // Hyper Fever sparkle synth layer
    if (this.bgmFever) {
      const arpFreq = this._midiToFreq(feverArp[step % feverArp.length] + transpose);
      this._tone(arpFreq, 0.075, 'sine', 0.034, 0.005);
    }
  }

  _midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  _noiseTick(duration = 0.03, gainVal = 0.02) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5500;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  // ================= SFX =================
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
    this._tone(540, 0.07, 'triangle', 0.12, 0, 780);
  }

  playWhoosh(duration = 1.0) {
    const d = Math.min(0.42, duration * 0.42);
    this._tone(270, d, 'sine', 0.04, 0, 580);
  }

  playCatch(tier, combo = 1) {
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const base = pentatonic[Math.min(pentatonic.length - 1, Math.max(0, combo - 1))];

    if (tier === 'perfect') {
      // Sparkling celebratory chord + high bell shimmer!
      this._tone(base, 0.14, 'triangle', 0.17, 0);
      this._tone(base * 1.25, 0.16, 'triangle', 0.16, 0.045);
      this._tone(base * 1.5, 0.22, 'sine', 0.17, 0.09);
      this._tone(base * 2.0, 0.3, 'sine', 0.14, 0.135);
      this._tone(base * 2.5, 0.22, 'sine', 0.08, 0.18);
    } else if (tier === 'great') {
      this._tone(base, 0.12, 'triangle', 0.14, 0);
      this._tone(base * 1.25, 0.18, 'sine', 0.13, 0.055);
      this._tone(base * 1.5, 0.16, 'sine', 0.1, 0.11);
    } else {
      this._tone(base * 0.9, 0.14, 'sine', 0.12, 0, base * 1.08);
    }
  }

  playFeverStart() {
    // Exciting rainbow fanfare!
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((n, i) => {
      this._tone(n, 0.2, 'triangle', 0.15, i * 0.048);
      this._tone(n * 1.5, 0.15, 'sine', 0.07, i * 0.048 + 0.02);
    });
  }

  playMiss() {
    this._tone(310, 0.16, 'sawtooth', 0.085, 0, 175);
    this._tone(210, 0.24, 'triangle', 0.12, 0.09, 110);
  }

  playHeartGain() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, i) => {
      this._tone(n, 0.18, 'triangle', 0.16, i * 0.058);
      this._tone(n * 2, 0.14, 'sine', 0.07, i * 0.058);
    });
  }

  playLevelUp() {
    const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98];
    notes.forEach((n, i) => {
      this._tone(n, 0.17, 'triangle', 0.14, i * 0.065);
    });
  }

  playGameOver() {
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((n, i) => {
      this._tone(n, 0.22, 'triangle', 0.13, i * 0.12);
    });
  }

  playBombWarning() {
    this._tone(420, 0.08, 'sawtooth', 0.075, 0, 360);
    this._tone(420, 0.08, 'sawtooth', 0.075, 0.1, 320);
  }

  playBombExplosion() {
    this._tone(160, 0.34, 'sawtooth', 0.16, 0, 38);
    this._noiseTick(0.22, 0.12);
    this._tone(95, 0.3, 'triangle', 0.14, 0.04, 32);
  }

  playMashHit(hits, goal) {
    const ratio = Math.min(1, hits / Math.max(1, goal));
    const freq = 420 + ratio * 660;
    this._tone(freq, 0.075, 'triangle', 0.14, 0, freq * 1.18);
  }

  playDoubleCrack() {
    this._tone(660, 0.09, 'triangle', 0.15, 0, 920);
  }

  playEventAlert() {
    this._tone(660, 0.09, 'square', 0.07, 0);
    this._tone(880, 0.09, 'square', 0.07, 0.085);
    this._tone(1174.66, 0.16, 'triangle', 0.12, 0.17);
  }
}
