/**
 * bequick — Core QTE Reflex Game Engine
 * Renders pastel sky + hills, target silhouette, approaching cute characters,
 * particles, hitstop feedback, difficulty progression, and 3-heart arcade loop.
 */

import { CHARACTERS, BONUS_CHARACTER } from './characters.js';

const MAX_LIVES = 3;

// QTE movement patterns unlocked as player levels up
const PATTERNS = {
  zoom_rush: { id: 'zoom_rush', minLevel: 1, labelTR: 'YAKLAŞIYOR!', labelEN: 'INCOMING!' },
  arc_toss: { id: 'arc_toss', minLevel: 2, labelTR: 'ZIPLIYOR!', labelEN: 'BOUNCING!' },
  side_dash: { id: 'side_dash', minLevel: 3, labelTR: 'KAYIYOR!', labelEN: 'DASHING!' },
  drop_bounce: { id: 'drop_bounce', minLevel: 4, labelTR: 'DÜŞÜYOR!', labelEN: 'DROPPING!' },
  spin_zoom: { id: 'spin_zoom', minLevel: 5, labelTR: 'DÖNÜYOR!', labelEN: 'SPINNING!' },
  turbo_feint: { id: 'turbo_feint', minLevel: 6, labelTR: 'SÜPER HIZ!', labelEN: 'TURBO!' },
};

export class BeQuickEngine {
  constructor(canvas, audio, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.audio = audio;
    this.cb = callbacks;

    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.state = 'idle'; // 'idle' | 'playing' | 'paused' | 'gameover'
    this.lang = 'tr';

    // Game stats
    this.score = 0;
    this.lives = MAX_LIVES;
    this.level = 1;
    this.catches = 0;
    this.attempts = 0;
    this.perfects = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.accuracySum = 0;
    this.roundCount = 0;
    this.fever = false;

    // Active round state
    this.round = null;
    this.phase = 'waiting'; // 'intro' | 'active' | 'result'
    this.phaseTimer = 0;

    // Juice & visual effects
    this.particles = [];
    this.floatingTexts = [];
    this.clouds = this._initClouds();
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.flashAlpha = 0;
    this.flashColor = '#FFFFFF';
    this.bgTime = 0;

    this._lastTime = 0;
    this._rafId = null;

    this._bindResize();
    this._startLoop();
  }

  setLanguage(lang) {
    this.lang = lang;
  }

  _initClouds() {
    const arr = [];
    for (let i = 0; i < 6; i++) {
      arr.push({
        x: Math.random(),
        y: 0.08 + Math.random() * 0.42,
        scale: 0.55 + Math.random() * 0.7,
        speed: 0.008 + Math.random() * 0.012,
        opacity: 0.5 + Math.random() * 0.35,
      });
    }
    return arr;
  }

  _bindResize() {
    const resize = () => {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.width = Math.max(300, rect.width);
      this.height = Math.max(400, rect.height);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    this._resizeFn = resize;
  }

  start() {
    this.score = 0;
    this.lives = MAX_LIVES;
    this.level = 1;
    this.catches = 0;
    this.attempts = 0;
    this.perfects = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.accuracySum = 0;
    this.roundCount = 0;
    this.fever = false;
    this.particles = [];
    this.floatingTexts = [];
    this.state = 'playing';

    this._emitHud();
    this._spawnNextRound(true);
  }

  pause() {
    if (this.state === 'playing') {
      this.state = 'paused';
    }
  }

  resume() {
    if (this.state === 'paused') {
      this.state = 'playing';
      this._lastTime = performance.now();
    }
  }

  stopToMenu() {
    this.state = 'idle';
    this.round = null;
  }

  /**
   * Player taps / presses Space to catch!
   */
  handleTap() {
    if (this.state !== 'playing' || !this.round) return;
    if (this.phase !== 'active') return;

    const r = this.round;
    // Ignore accidental ultra-early taps before object is visible (first 12% of travel)
    if (r.rawProgress < 0.14) return;

    this.attempts++;
    const delta = r.progress - 1.0; // 0 = exact sweet spot! <0 early, >0 late
    const absDelta = Math.abs(delta);
    const msOffset = Math.round(delta * r.approachDuration * 1000);

    // Difficulty-adjusted tolerance window (generous early, tighter at high levels)
    const levelTighten = Math.min(0.05, (this.level - 1) * 0.006);
    const perfectWin = 0.068 - levelTighten * 0.35;
    const greatWin = 0.145 - levelTighten * 0.55;
    const goodWin = 0.225 - levelTighten * 0.7;

    // Convert to intuitive 0..100% accuracy
    const accuracy = Math.max(0, Math.min(100, Math.round((1 - absDelta / 0.32) * 100)));

    let tier = 'miss';
    if (absDelta <= perfectWin) tier = 'perfect';
    else if (absDelta <= greatWin) tier = 'great';
    else if (absDelta <= goodWin) tier = 'good';

    this._resolveRound(tier, accuracy, delta, msOffset);
  }

  _spawnNextRound(isFirst = false) {
    this.roundCount++;

    // Choose character (occasionally Golden Mochi if player lost a heart or every 9th round)
    const shouldSpawnBonus =
      !isFirst &&
      ((this.lives < MAX_LIVES && this.roundCount % 7 === 0) ||
        (this.lives === MAX_LIVES && this.roundCount % 10 === 0));

    let char;
    if (shouldSpawnBonus) {
      char = BONUS_CHARACTER;
    } else {
      const prevId = this.round?.char?.id;
      const pool = CHARACTERS.filter((c) => c.id !== prevId);
      char = pool[Math.floor(Math.random() * pool.length)];
    }

    // Choose pattern unlocked at current level
    const available = Object.values(PATTERNS).filter((p) => p.minLevel <= this.level);
    let pattern;
    if (isFirst) {
      pattern = PATTERNS.zoom_rush;
    } else {
      // Slight preference toward zoom_rush (signature feel) while keeping variety high
      if (Math.random() < 0.32) {
        pattern = PATTERNS.zoom_rush;
      } else {
        pattern = available[Math.floor(Math.random() * available.length)];
      }
    }

    // Target radius scaled nicely to screen size
    const minDim = Math.min(this.width, this.height);
    const baseRadius = Math.max(54, Math.min(96, minDim * 0.21));
    // Slightly smaller target at higher levels for extra precision challenge
    const targetRadius = baseRadius * Math.max(0.84, 1 - (this.level - 1) * 0.018);

    // Target position: centered on early levels, gently randomized in safe zone on higher levels
    const safeSpreadX = this.level >= 3 ? Math.min(0.18, (this.level - 2) * 0.035) : 0;
    const safeSpreadY = this.level >= 4 ? Math.min(0.08, (this.level - 3) * 0.02) : 0;
    const targetX = this.width * (0.5 + (Math.random() * 2 - 1) * safeSpreadX);
    const targetY = this.height * (0.46 + (Math.random() * 2 - 1) * safeSpreadY);

    // Approach duration: starts relaxed (~1.55s) and gets brisk (~0.72s) at high levels
    const baseDur = Math.max(0.68, 1.58 - (this.level - 1) * 0.11);
    const variance = (Math.random() * 2 - 1) * 0.14;
    const approachDuration = Math.max(0.62, baseDur + variance);

    // Direction variant for arc / side / spin
    const dir = Math.random() < 0.5 ? -1 : 1;

    this.round = {
      char,
      pattern,
      targetX,
      targetY,
      targetRadius,
      approachDuration,
      overshootMax: 1.48, // progress past 1.0 before auto-miss
      elapsed: 0,
      rawProgress: 0,
      progress: 0,
      dir,
      mood: 'normal',
      resultTier: null,
      frozenX: targetX,
      frozenY: targetY,
      frozenScale: 1,
      frozenRot: 0,
    };

    // Short anticipation telegraph before object launches
    this.phase = 'intro';
    this.phaseTimer = isFirst ? 0.55 : Math.max(0.28, 0.48 - this.level * 0.02);
  }

  _resolveRound(tier, accuracy, delta, msOffset) {
    const r = this.round;
    this.phase = 'result';
    this.phaseTimer = tier === 'miss' ? 0.72 : 0.54;
    r.resultTier = tier;

    const pose = this._computeObjectPose(r, r.progress);
    r.frozenX = pose.x;
    r.frozenY = pose.y;
    r.frozenScale = pose.scale;
    r.frozenRot = pose.rot;

    const isTR = this.lang === 'tr';

    if (tier !== 'miss') {
      r.mood = 'happy';
      this.catches++;
      this.combo++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.accuracySum += accuracy;

      const wasFever = this.fever;
      this.fever = this.combo >= 5;

      const mult = Math.min(4, 1 + Math.floor(this.combo / 3)) * (this.fever ? 2 : 1);
      const basePts = tier === 'perfect' ? 100 : tier === 'great' ? 65 : 35;
      const bonusExtra = r.char.isBonus ? 150 : 0;
      const gained = basePts * mult + bonusExtra;
      this.score += gained;

      if (tier === 'perfect') this.perfects++;

      // Bonus heart restoration!
      let healed = false;
      if (r.char.isBonus && (tier === 'perfect' || tier === 'great') && this.lives < MAX_LIVES) {
        this.lives++;
        healed = true;
        this.audio.playHeartGain();
      } else {
        this.audio.playCatch(tier, this.combo);
      }

      // Haptic feedback on mobile
      if (navigator.vibrate) {
        navigator.vibrate(tier === 'perfect' ? [18, 25, 22] : 14);
      }

      // Level up every 5 catches!
      const newLevel = 1 + Math.floor(this.catches / 5);
      let leveledUp = false;
      if (newLevel > this.level) {
        this.level = newLevel;
        leveledUp = true;
        setTimeout(() => this.audio.playLevelUp(), 160);
      }

      // Visual juice
      const label =
        tier === 'perfect'
          ? isTR ? 'TAM İSABET! ✨' : 'PERFECT! ✨'
          : tier === 'great'
          ? isTR ? 'HARİKA!' : 'GREAT!'
          : isTR ? 'İYİ!' : 'GOOD!';

      const col =
        tier === 'perfect' ? '#FF5D8F' : tier === 'great' ? '#9B5DE5' : '#00BBF9';

      this._spawnParticles(r.targetX, r.targetY, tier === 'perfect' ? 32 : 18, col);
      this._addFloatingText(r.targetX, r.targetY - r.targetRadius * 0.9, label, col, 30);
      this._addFloatingText(
        r.targetX,
        r.targetY - r.targetRadius * 0.45,
        `+${gained}  (${accuracy}%)`,
        '#4A2E4B',
        18
      );

      if (healed) {
        this._addFloatingText(
          r.targetX,
          r.targetY + r.targetRadius * 0.9,
          isTR ? '+1 CAN! ❤️' : '+1 HEART! ❤️',
          '#FF4D6D',
          24
        );
      } else if (leveledUp) {
        this._addFloatingText(
          this.width * 0.5,
          this.height * 0.25,
          isTR ? `SEVİYE ${this.level}! ⚡` : `LEVEL ${this.level}! ⚡`,
          '#FF9F1C',
          32
        );
      } else if (!wasFever && this.fever) {
        this._addFloatingText(
          this.width * 0.5,
          this.height * 0.28,
          'FEVER x2! 🌈',
          '#FF5D8F',
          30
        );
      }

      this.flashColor = tier === 'perfect' ? '#FFF0F6' : '#FFFFFF';
      this.flashAlpha = tier === 'perfect' ? 0.32 : 0.16;
    } else {
      // Missed / too early / too late
      r.mood = 'dizzy';
      this.combo = 0;
      this.fever = false;
      this.lives = Math.max(0, this.lives - 1);
      this.audio.playMiss();

      if (navigator.vibrate) {
        navigator.vibrate([45, 30, 45]);
      }

      this.shakeTime = 0.28;
      this.shakeMag = 9;
      this.flashColor = '#FF6B6B';
      this.flashAlpha = 0.22;

      let missLabel;
      if (delta === null) {
        missLabel = isTR ? 'KAÇIRDIN!' : 'MISSED!';
      } else if (delta < 0) {
        missLabel = isTR ? 'ÇOK ERKEN!' : 'TOO EARLY!';
      } else {
        missLabel = isTR ? 'ÇOK GEÇ!' : 'TOO LATE!';
      }

      this._addFloatingText(r.targetX, r.targetY - r.targetRadius * 0.85, missLabel, '#E63946', 28);
      if (msOffset !== null && Number.isFinite(msOffset)) {
        const sign = msOffset > 0 ? '+' : '';
        this._addFloatingText(
          r.targetX,
          r.targetY - r.targetRadius * 0.42,
          `${sign}${msOffset}ms`,
          '#6D4C6E',
          17
        );
      }
    }

    this._emitHud();
  }

  _computeObjectPose(r, progress) {
    const p = progress;
    const tx = r.targetX;
    const ty = r.targetY;
    let x = tx;
    let y = ty;
    let scale = 1;
    let rot = 0;

    switch (r.pattern.id) {
      case 'zoom_rush': {
        // Classic Snorlax-style: starts tiny near the horizon below and rushes straight toward camera!
        // Exponential perspective feel: small in distance, accelerates visually as it gets closer
        const persp = Math.pow(Math.max(0, p), 1.85);
        scale = 0.08 + persp * 0.92;
        if (p > 1) {
          scale = 1 + (p - 1) * 2.6;
        }
        const startY = this.height * 0.84;
        y = startY + (ty - startY) * Math.min(1.25, Math.pow(Math.max(0, p), 0.92));
        x = tx;
        break;
      }
      case 'arc_toss': {
        // Launches from bottom-left or bottom-right in a cute parabolic arc right into target
        const startX = tx + r.dir * this.width * 0.44;
        const endX = tx - r.dir * this.width * 0.34;
        x = p <= 1 ? startX + (tx - startX) * p : tx + (endX - tx) * ((p - 1) / 0.48);
        const startY = this.height * 0.92;
        const arcLift = Math.sin(Math.min(Math.PI, p * Math.PI * 0.78)) * (this.height * 0.14);
        y = startY + (ty - startY) * p - arcLift * (1 - Math.abs(p - 1));
        scale = p <= 1 ? 0.22 + 0.78 * Math.pow(p, 1.35) : 1 + (p - 1) * 1.6;
        rot = (1 - p) * r.dir * 0.55;
        break;
      }
      case 'side_dash': {
        // Zips horizontally across the screen right through the silhouette!
        const travel = this.width * 0.65;
        x = tx + r.dir * travel * (1 - p);
        y = ty + Math.sin(p * Math.PI * 2) * 14 * (1 - Math.min(1, p));
        scale = 0.68 + 0.32 * Math.min(1.3, p);
        rot = -r.dir * (1 - p) * 0.18;
        break;
      }
      case 'drop_bounce': {
        // Drops from high sky into the silhouette
        const startY = -r.targetRadius * 1.4;
        y = startY + (ty - startY) * Math.pow(Math.max(0, p), 1.45);
        x = tx;
        scale = 0.55 + 0.45 * Math.min(1.35, p);
        rot = Math.sin(p * Math.PI * 3) * 0.12 * Math.max(0, 1 - p);
        break;
      }
      case 'spin_zoom': {
        // Zooms in from distance while doing a full 360° spin, landing upright at p=1!
        const persp = Math.pow(Math.max(0, p), 1.65);
        scale = 0.12 + persp * 0.88;
        if (p > 1) scale = 1 + (p - 1) * 2.3;
        const startY = this.height * 0.82;
        y = startY + (ty - startY) * Math.min(1.2, p);
        x = tx;
        rot = (1 - p) * Math.PI * 2 * r.dir;
        break;
      }
      case 'turbo_feint': {
        // Starts calm then accelerates with a turbo burst!
        const startY = this.height * 0.85;
        const eased = p < 0.55 ? p * 0.75 : 0.4125 + ((p - 0.55) / 0.45) * 0.5875;
        const persp = Math.pow(Math.max(0, eased), 1.75);
        scale = 0.1 + persp * 0.9;
        if (p > 1) scale = 1 + (p - 1) * 2.8;
        y = startY + (ty - startY) * Math.min(1.25, eased);
        x = tx;
        break;
      }
    }

    return { x, y, scale, rot };
  }

  _spawnParticles(x, y, count, primaryColor) {
    const palette = [primaryColor, '#FFE45E', '#FF8FAB', '#72EFDD', '#C77DFF', '#FFFFFF'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = 110 + Math.random() * 240;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        size: 5 + Math.random() * 7,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
        shape: Math.random() < 0.5 ? 'star' : 'circle',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
      });
    }
  }

  _addFloatingText(x, y, text, color, size = 26) {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      size,
      life: 0.78,
      maxLife: 0.78,
    });
  }

  _emitHud() {
    if (this.cb.onHudUpdate) {
      this.cb.onHudUpdate({
        score: this.score,
        lives: this.lives,
        maxLives: MAX_LIVES,
        level: this.level,
        combo: this.combo,
        fever: this.fever,
      });
    }
  }

  _triggerGameOver() {
    this.state = 'gameover';
    this.audio.playGameOver();
    const avgAccuracy = this.catches > 0 ? Math.round(this.accuracySum / this.catches) : 0;
    if (this.cb.onGameOver) {
      this.cb.onGameOver({
        score: this.score,
        level: this.level,
        catches: this.catches,
        perfects: this.perfects,
        maxCombo: this.maxCombo,
        avgAccuracy,
      });
    }
  }

  _startLoop() {
    this._lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this._lastTime) / 1000);
      this._lastTime = now;
      this._update(dt);
      this._render();
      this._rafId = requestAnimationFrame(tick);
    };
    this._rafId = requestAnimationFrame(tick);
  }

  _update(dt) {
    this.bgTime += dt;

    // Clouds always drift gently even on menu
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > 1.2) c.x = -0.2;
    }

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.4);

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 380 * dt; // soft gravity
      p.rot += p.vrot * dt;
    }

    // Update floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y -= 52 * dt;
    }

    if (this.state !== 'playing' || !this.round) return;

    const r = this.round;

    if (this.phase === 'intro') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'active';
        r.elapsed = 0;
        this.audio.playWhoosh(r.approachDuration);
      }
    } else if (this.phase === 'active') {
      r.elapsed += dt;
      r.rawProgress = r.elapsed / r.approachDuration;
      r.progress = r.rawProgress;

      // Overshot without tapping -> automatic miss!
      if (r.progress >= r.overshootMax) {
        this.attempts++;
        this._resolveRound('miss', 0, null, null);
      }
    } else if (this.phase === 'result') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.lives <= 0) {
          this._triggerGameOver();
        } else {
          this._spawnNextRound(false);
        }
      }
    }
  }

  _render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.save();

    // Screen shake on miss
    if (this.shakeTime > 0) {
      const s = (this.shakeTime / 0.28) * this.shakeMag;
      ctx.translate((Math.random() - 0.5) * s * 2, (Math.random() - 0.5) * s * 2);
    }

    this._drawBackground(ctx, w, h);

    if (this.state === 'playing' || this.state === 'paused') {
      this._drawRound(ctx);
    }

    this._drawParticles(ctx);
    this._drawFloatingTexts(ctx);

    // Impact flash overlay
    if (this.flashAlpha > 0) {
      ctx.fillStyle = this.flashColor;
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  _drawBackground(ctx, w, h) {
    // Cozy pastel sky gradient (shifts to warm rainbow glow during Fever!)
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    if (this.fever && this.state === 'playing') {
      sky.addColorStop(0, '#FFAFCC');
      sky.addColorStop(0.45, '#FFC8DD');
      sky.addColorStop(0.8, '#FFF0C2');
      sky.addColorStop(1, '#D8F3DC');
    } else {
      sky.addColorStop(0, '#A8D8FF');
      sky.addColorStop(0.52, '#DDF0FF');
      sky.addColorStop(0.82, '#FFF2F8');
      sky.addColorStop(1, '#FFE8D6');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle twinkling stars in upper sky
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    for (let i = 0; i < 10; i++) {
      const sx = ((i * 137.5) % 100) / 100 * w;
      const sy = ((i * 53.1) % 38) / 100 * h + 24;
      const pulse = 0.5 + 0.5 * Math.sin(this.bgTime * 2.5 + i * 1.7);
      ctx.beginPath();
      ctx.arc(sx, sy, 2 + pulse * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drifting puffy clouds
    for (const c of this.clouds) {
      this._drawBgCloud(ctx, c.x * w, c.y * h, 42 * c.scale, c.opacity);
    }

    // Soft pastel rolling hills at the bottom (cute cozy horizon)
    ctx.fillStyle = '#C7F0BD';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.84);
    ctx.quadraticCurveTo(w * 0.25, h * 0.77, w * 0.52, h * 0.84);
    ctx.quadraticCurveTo(w * 0.78, h * 0.91, w, h * 0.82);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#9FE29B';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.9);
    ctx.quadraticCurveTo(w * 0.35, h * 0.84, w * 0.68, h * 0.91);
    ctx.quadraticCurveTo(w * 0.86, h * 0.95, w, h * 0.88);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  _drawBgCloud(ctx, x, y, r, opacity) {
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.arc(x - r * 0.45, y + r * 0.14, r * 0.4, 0, Math.PI * 2);
    ctx.arc(x + r * 0.48, y + r * 0.12, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawRound(ctx) {
    const r = this.round;
    if (!r) return;

    const isTR = this.lang === 'tr';

    // 1. Draw target silhouette outline (back layer glow)
    ctx.save();
    ctx.translate(r.targetX, r.targetY);

    // Subtle proximity glow when object is right in the sweet spot!
    const distToSweet = Math.abs(r.progress - 1.0);
    const nearSweet = this.phase === 'active' && distToSweet < 0.16;
    const pulse = 1 + Math.sin(this.bgTime * 7) * 0.02;

    if (this.phase === 'intro') {
      const pop = Math.min(1, 1 - this.phaseTimer / 0.45);
      ctx.scale(0.85 + pop * 0.15, 0.85 + pop * 0.15);
    } else {
      ctx.scale(pulse, pulse);
    }

    // Soft translucent fill inside target silhouette so player sees exact shape clearly
    r.char.traceOutline(ctx, r.targetRadius);
    ctx.fillStyle = r.char.isBonus
      ? 'rgba(255, 224, 102, 0.22)'
      : nearSweet
      ? 'rgba(255, 107, 157, 0.2)'
      : 'rgba(255, 255, 255, 0.28)';
    ctx.fill();

    // Outer white halo for contrast
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Main vibrant target outline (changes color to gold/pink when in sweet spot!)
    ctx.lineWidth = nearSweet ? 6.5 : 5;
    ctx.strokeStyle =
      this.phase === 'result'
        ? r.resultTier === 'miss'
          ? '#E63946'
          : '#2EC4B6'
        : r.char.isBonus
        ? '#FFB703'
        : nearSweet
        ? '#FF4D8D'
        : '#FF5D8F';
    ctx.setLineDash(nearSweet ? [] : [12, 8]);
    ctx.lineDashOffset = -this.bgTime * 28;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 2. Draw small pattern hint pill above silhouette during intro / early approach
    if (this.phase === 'intro' || (this.phase === 'active' && r.rawProgress < 0.38)) {
      const hintText = r.char.isBonus
        ? isTR ? '⭐ BONUS CAN! ⭐' : '⭐ BONUS HEART! ⭐'
        : isTR ? r.pattern.labelTR : r.pattern.labelEN;

      ctx.save();
      ctx.font = '700 14px "Fredoka", "Nunito", sans-serif';
      const tw = ctx.measureText(hintText).width;
      const px = r.targetX;
      const py = r.targetY - r.targetRadius - 26;
      ctx.fillStyle = r.char.isBonus ? '#FFE45E' : 'rgba(255, 255, 255, 0.88)';
      ctx.strokeStyle = '#4A2E4B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(px - tw / 2 - 14, py - 14, tw + 28, 28, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4A2E4B';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hintText, px, py + 1);
      ctx.restore();
    }

    // 3. Draw approaching character!
    if (this.phase === 'active' || this.phase === 'result') {
      const pose =
        this.phase === 'result'
          ? { x: r.frozenX, y: r.frozenY, scale: r.frozenScale, rot: r.frozenRot }
          : this._computeObjectPose(r, r.progress);

      ctx.save();
      ctx.translate(pose.x, pose.y);
      ctx.rotate(pose.rot);

      // Cute subtle drop shadow
      ctx.shadowColor = 'rgba(74, 46, 75, 0.18)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;

      r.char.draw(ctx, r.targetRadius * pose.scale, r.mood);
      ctx.restore();

      // Re-draw crisp thin target outline on top during result so player sees exact alignment!
      if (this.phase === 'result') {
        ctx.save();
        ctx.translate(r.targetX, r.targetY);
        r.char.traceOutline(ctx, r.targetRadius);
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = r.resultTier === 'miss' ? 'rgba(230, 57, 70, 0.85)' : 'rgba(46, 196, 182, 0.9)';
        ctx.setLineDash([8, 6]);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Bottom subtle "DOKUN!" prompt on Level 1 first 2 catches
    if (this.catches < 2 && this.phase === 'active') {
      const alpha = 0.55 + 0.35 * Math.sin(this.bgTime * 6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 18px "Fredoka", "Nunito", sans-serif';
      ctx.fillStyle = '#4A2E4B';
      ctx.textAlign = 'center';
      ctx.fillText(
        isTR ? '👆 Çizgiye oturunca DOKUN!' : '👆 TAP when it fits the outline!',
        this.width * 0.5,
        this.height * 0.88
      );
      ctx.restore();
    }
  }

  _drawParticles(ctx) {
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.shape === 'star') {
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
          const x = Math.cos(a) * p.size;
          const y = Math.sin(a) * p.size;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawFloatingTexts(ctx) {
    for (const ft of this.floatingTexts) {
      const t = ft.life / ft.maxLife;
      const scale = t > 0.8 ? 0.7 + ((1 - t) / 0.2) * 0.4 : 1.0;
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.6);
      ctx.translate(ft.x, ft.y);
      ctx.scale(scale, scale);
      ctx.font = `700 ${ft.size}px "Fredoka", "Nunito", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineJoin = 'round';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
  }
}
