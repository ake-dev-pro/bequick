/**
 * bequick — Clean, Musical & Exciting Kawaii Web Audio Engine
 * Uses Web Audio lookahead scheduling + pre-cached noise buffer for rock-solid
 * mobile playback with zero jitter or crackling.
 */

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this._noiseBuffer = null;

    this.muted = localStorage.getItem('bequick_muted') === '1';
    this.bgmEnabled = localStorage.getItem('bequick_bgm') !== '0';

    // BGM lookahead scheduler state
    this.bgmRunning = false;
    this.bgmFever = false;
    this.bgmLevel = 1;
    this._bgmStep = 0;
    this._nextNoteTime = 0;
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
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);
      this._buildNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _buildNoiseBuffer() {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.25);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this._noiseBuffer = buffer;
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

  // ================= BGM LOOKAHEAD SEQUENCER =================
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
    const ctx = this._ensureCtx();
    if (!ctx) return;

    this._nextNoteTime = ctx.currentTime + 0.05;

    const schedule = () => {
      if (!this.bgmRunning || this.muted || !this.bgmEnabled || !this.ctx) return;

      // Schedule notes up to 120ms ahead on the hardware audio clock
      while (this._nextNoteTime < this.ctx.currentTime + 0.12) {
        this._scheduleBgmStep(this._bgmStep, this._nextNoteTime);
        this._bgmStep = (this._bgmStep + 1) % 32;

        // Crisp, upbeat, exciting 8th-note tempo (146-162 BPM normal, 164-178 BPM Fever)
        const bpm = this.bgmFever
          ? Math.min(178, 164 + (this.bgmLevel - 1) * 2)
          : Math.min(162, 146 + (this.bgmLevel - 1) * 2);
        const stepSec = 60 / bpm / 2; // 8th-note duration in seconds (~0.18s - 0.20s)
        this._nextNoteTime += stepSec;
      }

      this._bgmTimer = setTimeout(schedule, 35);
    };

    schedule();
  }

  _stopBgmLoop() {
    if (this._bgmTimer) {
      clearTimeout(this._bgmTimer);
      this._bgmTimer = null;
    }
  }

  _scheduleBgmStep(step, time) {
    // Emit visual beat pulse on quarter notes (even steps)
    if (step % 2 === 0) {
      const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000);
      setTimeout(() => {
        if (this.bgmRunning) {
          for (const fn of this._beatListeners) fn(step / 2, this.bgmFever);
        }
      }, delayMs);
    }

    // Catchy, cheerful, exciting kawaii arcade melody (32 x 8th-notes = 4 bars in C major)
    const melody = [
      72, 0, 76, 79, 84, 0, 79, 76,
      74, 0, 77, 81, 79, 0, 76, 0,
      72, 76, 79, 84, 86, 0, 84, 79,
      81, 79, 76, 74, 72, 0, 79, 0,
    ];

    // Bouncy melodic bassline
    const bass = [
      48, 0, 55, 0, 48, 0, 55, 0,
      53, 0, 57, 0, 55, 0, 59, 0,
      48, 0, 55, 0, 50, 0, 57, 0,
      53, 0, 55, 0, 48, 55, 48, 0,
    ];

    // Sparkling arpeggio layer for Fever Mode
    const feverArp = [84, 88, 91, 96, 91, 88, 86, 91];

    const transpose = this.bgmFever ? 2 : 0;
    const mNote = melody[step];
    const bNote = bass[step];

    if (mNote > 0) {
      const freq = this._midiToFreq(mNote + transpose);
      this._toneAt(freq, 0.16, 'triangle', 0.068, time);
      this._toneAt(freq * 2, 0.09, 'sine', 0.02, time);
    }

    if (bNote > 0) {
      const bFreq = this._midiToFreq(bNote + transpose);
      this._toneAt(bFreq, 0.15, 'sine', 0.075, time);
    }

    // Punchy light kick on beats 1 & 3 (steps 0, 4, 8, 12...)
    if (step % 4 === 0) {
      this._toneAt(150, 0.085, 'sine', 0.09, time, 46);
    }
    // Crisp soft snare on beats 2 & 4 (steps 2, 6, 10, 14...)
    if (step % 4 === 2) {
      this._noiseAt(0.055, 0.032, time, 3200);
      this._toneAt(220, 0.045, 'triangle', 0.03, time, 115);
    }
    // Light rhythmic hi-hat on off-beats
    if (step % 2 === 1) {
      this._noiseAt(0.024, this.bgmFever ? 0.024 : 0.015, time, 6500);
    }

    // Extra twinkling synth layer during Fever Mode!
    if (this.bgmFever) {
      const arpFreq = this._midiToFreq(feverArp[step % feverArp.length] + transpose);
      this._toneAt(arpFreq, 0.1, 'sine', 0.028, time + 0.01);
    }
  }

  _midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  _noiseAt(duration, gainVal, startTime, hpFreq = 5500) {
    if (!this.ctx || !this._noiseBuffer || !this.masterGain) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = hpFreq;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainVal, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(startTime);
    src.stop(startTime + duration + 0.01);
  }

  _toneAt(freq, duration, type, gainVal, startTime, freqEnd = null) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(gainVal, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  // ================= SFX =================
  _tone(freq, duration, type = 'sine', gainVal = 0.14, delay = 0, freqEnd = null) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this._toneAt(freq, duration, type, gainVal, ctx.currentTime + delay, freqEnd);
  }

  _noiseTick(duration = 0.03, gainVal = 0.02) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this._noiseAt(duration, gainVal, ctx.currentTime, 5500);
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
