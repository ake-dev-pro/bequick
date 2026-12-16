/**
 * bequick v4 — High-Energy Multi-Action QTE Reflex Engine
 * Features:
 *   - 5 Action Types: Tap, Double Tap (x2), Bomb Trap (Don't Tap!), Boss Mash (Rapid Tap), Swipe (4-way)
 *   - Surprise Events: Rapid Rush (3x fast streak), Tiny Target (2x pts), Fake-Out speed shift
 *   - Classic Random Mode & Daily Seeded Challenge Mode (same sequence for all friends!)
 *   - 4 Animated Cute Worlds with snowy mountains, cozy village cottages, and beat-synced bounce
 */

import { CHARACTERS, BONUS_CHARACTER, BOMB_CHARACTER, BOSS_CHARACTER } from './characters.js';

const MAX_LIVES = 3;

const PATTERNS = {
  zoom_rush: { id: 'zoom_rush', minLevel: 1, labelTR: 'YAKLAŞIYOR!', labelEN: 'INCOMING!' },
  arc_toss: { id: 'arc_toss', minLevel: 2, labelTR: 'ZIPLIYOR!', labelEN: 'BOUNCING!' },
  side_dash: { id: 'side_dash', minLevel: 3, labelTR: 'KAYIYOR!', labelEN: 'DASHING!' },
  drop_bounce: { id: 'drop_bounce', minLevel: 4, labelTR: 'DÜŞÜYOR!', labelEN: 'DROPPING!' },
  spin_zoom: { id: 'spin_zoom', minLevel: 5, labelTR: 'DÖNÜYOR!', labelEN: 'SPINNING!' },
  turbo_feint: { id: 'turbo_feint', minLevel: 5, labelTR: 'SAHTE HIZ! ⚡', labelEN: 'FAKE-OUT! ⚡' },
};

const WORLDS = [
  { id: 'meadow', nameTR: '🌸 Pastel Çayır', nameEN: '🌸 Pastel Meadow' },
  { id: 'candy', nameTR: '🍭 Şeker Bulutlar', nameEN: '🍭 Candy Clouds' },
  { id: 'starry', nameTR: '🌙 Yıldızlı Gece', nameEN: '🌙 Starry Dream' },
  { id: 'party', nameTR: '🌈 Gökkuşağı Parti', nameEN: '🌈 Rainbow Party' },
];

const SWIPE_DIRS = [
  { id: 'left', arrow: '⬅️', labelTR: 'SOLA KAYDIR!', labelEN: 'SWIPE LEFT!', dx: -1, dy: 0 },
  { id: 'right', arrow: '➡️', labelTR: 'SAĞA KAYDIR!', labelEN: 'SWIPE RIGHT!', dx: 1, dy: 0 },
  { id: 'up', arrow: '⬆️', labelTR: 'YUKARI KAYDIR!', labelEN: 'SWIPE UP!', dx: 0, dy: -1 },
  { id: 'down', arrow: '⬇️', labelTR: 'AŞAĞI KAYDIR!', labelEN: 'SWIPE DOWN!', dx: 0, dy: 1 },
];

// Deterministic PRNG for Daily Challenge mode
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getTodaySeed() {
  const d = new Date();
  const str = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return parseInt(str, 10) * 2654435761;
}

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
    this.mode = 'classic'; // 'classic' | 'daily'
    this._rng = Math.random;

    // Game stats
    this.score = 0;
    this.lives = MAX_LIVES;
    this.level = 1;
    this.catches = 0;
    this.attempts = 0;
    this.perfects = 0;
    this.bombsDodged = 0;
    this.bossesCleared = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.accuracySum = 0;
    this.roundCount = 0;
    this.fever = false;
    this.rushRemaining = 0; // Rapid Rush mini-event counter

    // Active round state
    this.round = null;
    this.phase = 'waiting'; // 'intro' | 'active' | 'double_wait' | 'mash' | 'result'
    this.phaseTimer = 0;
    this.resultDuration = 0.54;

    // Pointer tracking for instant swipe detection
    this._ptrActive = false;
    this._ptrStartX = 0;
    this._ptrStartY = 0;
    this._ptrSwiped = false;

    // Visual effects
    this.particles = [];
    this.shockwaves = [];
    this.tapRipples = [];
    this.floatingTexts = [];
    this.banner = null;
    this.clouds = this._initClouds();
    this.ambient = this._initAmbient();
    this.shootingStars = [];
    this.beatPulse = 0;
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.flashAlpha = 0;
    this.flashColor = '#FFFFFF';
    this.bgTime = 0;

    if (this.audio && this.audio.onBeat) {
      this.audio.onBeat(() => {
        this.beatPulse = 1.0;
      });
    }

    this._lastTime = 0;
    this._rafId = null;
    this._bindResize();
    this._startLoop();
  }

  setLanguage(lang) {
    this.lang = lang;
  }

  _rand() {
    return this._rng();
  }

  _getWorldIndex() {
    if (this.state === 'idle') return 0;
    return Math.floor((this.level - 1) / 2) % WORLDS.length;
  }

  _initClouds() {
    const arr = [];
    for (let i = 0; i < 6; i++) {
      arr.push({
        x: Math.random(),
        y: 0.1 + Math.random() * 0.34,
        scale: 0.58 + Math.random() * 0.6,
        speed: 0.01 + Math.random() * 0.014,
        opacity: 0.62 + Math.random() * 0.28,
        cuteFace: i % 2 === 0,
      });
    }
    return arr;
  }

  _initAmbient() {
    const arr = [];
    for (let i = 0; i < 16; i++) {
      arr.push({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.03,
        vy: 0.02 + Math.random() * 0.035,
        size: 5 + Math.random() * 7,
        phase: Math.random() * Math.PI * 2,
        colorIdx: i % 5,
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

  start(mode = 'classic') {
    this.mode = mode;
    this._rng = mode === 'daily' ? mulberry32(getTodaySeed()) : Math.random;

    this.score = 0;
    this.lives = MAX_LIVES;
    this.level = 1;
    this.catches = 0;
    this.attempts = 0;
    this.perfects = 0;
    this.bombsDodged = 0;
    this.bossesCleared = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.accuracySum = 0;
    this.roundCount = 0;
    this.fever = false;
    this.rushRemaining = 0;
    this.particles = [];
    this.shockwaves = [];
    this.tapRipples = [];
    this.floatingTexts = [];
    this.banner = null;
    this.state = 'playing';

    this.audio.startBgm();
    this._emitHud();
    this._spawnNextRound(true);
  }

  pause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.audio.stopBgm();
    }
  }

  resume() {
    if (this.state === 'paused') {
      this.state = 'playing';
      this._lastTime = performance.now();
      this.audio.startBgm();
      this.audio.setBgmState({ fever: this.fever, level: this.level });
    }
  }

  stopToMenu() {
    this.state = 'idle';
    this.round = null;
    this.fever = false;
    this.banner = null;
    this.audio.stopBgm();
  }

  // ================= POINTER & KEY INPUT =================
  handlePointerDown(x, y) {
    if (this.state !== 'playing' || !this.round) return;
    this._ptrActive = true;
    this._ptrStartX = x;
    this._ptrStartY = y;
    this._ptrSwiped = false;

    const r = this.round;
    // For swipe rounds, wait for drag movement instead of firing immediately on touch down
    if (r.actionType === 'swipe' && this.phase === 'active') {
      this.tapRipples.push({ x, y, life: 0.28, maxLife: 0.28, color: '#72EFDD' });
      return;
    }

    this.handleTap(x, y);
  }

  handlePointerMove(x, y) {
    if (!this._ptrActive || this._ptrSwiped || this.state !== 'playing' || !this.round) return;
    const r = this.round;
    if (r.actionType !== 'swipe' || this.phase !== 'active') return;

    const dx = x - this._ptrStartX;
    const dy = y - this._ptrStartY;
    const dist = Math.hypot(dx, dy);
    if (dist >= 24) {
      this._ptrSwiped = true;
      const dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      this.handleSwipe(dir, x, y);
    }
  }

  handlePointerUp() {
    this._ptrActive = false;
  }

  handleSwipe(dirId, x = null, y = null) {
    if (this.state !== 'playing' || !this.round || this.phase !== 'active') return;
    const r = this.round;
    if (r.actionType !== 'swipe') return;
    if (r.rawProgress < 0.14) return;

    this.attempts++;
    const delta = r.progress - 1.0;
    const absDelta = Math.abs(delta);
    const msOffset = Math.round(delta * r.approachDuration * 1000);

    // Wrong swipe direction -> instant miss!
    if (dirId !== r.swipeDir.id) {
      this._resolveRound('miss', 0, delta, msOffset, 'wrong_dir');
      return;
    }

    // Generous timing window for swipe since swiping takes ~50ms longer than a tap
    const levelTighten = Math.min(0.05, (this.level - 1) * 0.005);
    const perfectWin = 0.095 - levelTighten * 0.35;
    const greatWin = 0.185 - levelTighten * 0.5;
    const goodWin = 0.265 - levelTighten * 0.6;
    const accuracy = Math.max(0, Math.min(100, Math.round((1 - absDelta / 0.36) * 100)));

    let tier = 'miss';
    if (absDelta <= perfectWin) tier = 'perfect';
    else if (absDelta <= greatWin) tier = 'great';
    else if (absDelta <= goodWin) tier = 'good';

    if (tier !== 'miss') {
      r.swipeLaunchX = r.swipeDir.dx * 220;
      r.swipeLaunchY = r.swipeDir.dy * 220;
    }
    this._resolveRound(tier, accuracy, delta, msOffset);
  }

  handleTap(localX = null, localY = null) {
    if (this.state !== 'playing' || !this.round) return;

    const r = this.round;
    const rx = localX !== null ? localX : r.targetX;
    const ry = localY !== null ? localY : r.targetY;
    this.tapRipples.push({
      x: rx,
      y: ry,
      life: 0.32,
      maxLife: 0.32,
      color: this.fever ? '#FFE45E' : '#FFFFFF',
    });

    // 1. BOSS MASH phase: rapid tap!
    if (this.phase === 'mash') {
      r.mashHits++;
      r.mashHitAnim = 1.0;
      this.audio.playMashHit(r.mashHits, r.mashGoal);
      this._spawnParticles(r.targetX, r.targetY, 7, '#C77DFF', false);
      if (navigator.vibrate) navigator.vibrate(10);

      if (r.mashHits >= r.mashGoal) {
        this.bossesCleared++;
        this._resolveRound('perfect', 100, 0, 0, 'boss_win');
      }
      return;
    }

    // 2. DOUBLE TAP second hit!
    if (this.phase === 'double_wait') {
      this._resolveRound(r.firstTier, r.firstAccuracy, r.firstDelta, r.firstMs, 'double_win');
      return;
    }

    if (this.phase !== 'active') return;
    if (r.rawProgress < 0.14) return;

    // 3. BOMB TRAP -> Tapping it explodes!
    if (r.actionType === 'bomb') {
      this.attempts++;
      this._resolveRound('miss', 0, 0, 0, 'bomb_boom');
      return;
    }

    // 4. SWIPE round tapped via Spacebar (fallback hint: must swipe!)
    if (r.actionType === 'swipe') {
      return;
    }

    // 5. Classic TAP or first hit of DOUBLE TAP
    this.attempts++;
    const delta = r.progress - 1.0;
    const absDelta = Math.abs(delta);
    const msOffset = Math.round(delta * r.approachDuration * 1000);

    const levelTighten = Math.min(0.065, (this.level - 1) * 0.0075);
    const perfectWin = Math.max(0.042, 0.068 - levelTighten * 0.38);
    const greatWin = Math.max(0.095, 0.145 - levelTighten * 0.55);
    const goodWin = Math.max(0.155, 0.22 - levelTighten * 0.7);
    const accuracy = Math.max(0, Math.min(100, Math.round((1 - absDelta / 0.32) * 100)));

    let tier = 'miss';
    if (absDelta <= perfectWin) tier = 'perfect';
    else if (absDelta <= greatWin) tier = 'great';
    else if (absDelta <= goodWin) tier = 'good';

    if (r.actionType === 'double' && tier !== 'miss') {
      // Enter quick second-tap window!
      const pose = this._computeObjectPose(r, r.progress);
      r.frozenX = pose.x;
      r.frozenY = pose.y;
      r.frozenScale = pose.scale;
      r.frozenRot = pose.rot;
      r.firstTier = tier;
      r.firstAccuracy = accuracy;
      r.firstDelta = delta;
      r.firstMs = msOffset;
      r.doubleWindow = Math.max(0.36, 0.52 - (this.level - 1) * 0.015);
      this.phase = 'double_wait';
      this.phaseTimer = r.doubleWindow;
      this.audio.playDoubleCrack();
      this._spawnShockwave(r.targetX, r.targetY, r.targetRadius * 1.4, '#C77DFF', 6, 0.3);
      this._addFloatingText(r.targetX, r.targetY - r.targetRadius * 0.9, '1/2! ⚡', '#9B5DE5', 26);
      if (navigator.vibrate) navigator.vibrate(14);
      return;
    }

    this._resolveRound(tier, accuracy, delta, msOffset);
  }

  // ================= ROUND SPAWNER & EVENTS =================
  _spawnNextRound(isFirst = false) {
    this.roundCount++;
    const isTR = this.lang === 'tr';

    // Check if we should trigger a surprise RAPID RUSH (3 fast rounds in a row!)
    if (!isFirst && this.rushRemaining === 0 && this.level >= 3 && this.roundCount % 11 === 0) {
      this.rushRemaining = 3;
      this.audio.playEventAlert();
      this._showBanner(
        isTR ? '⚡ HIZLI SERİ! x3 ⚡' : '⚡ RAPID RUSH! x3 ⚡',
        isTR ? '3 HEDEF PEŞ PEŞE!' : '3 FAST TARGETS IN A ROW!',
        '#FF9F1C'
      );
    }

    const inRush = this.rushRemaining > 0;
    if (inRush) this.rushRemaining--;

    // Decide Action Type based on level & variety
    let actionType = 'tap';
    let isTiny = false;
    let swipeDir = null;

    if (!isFirst && !inRush) {
      const roll = this._rand();
      if (this.level >= 4 && this.roundCount % 9 === 0) {
        actionType = 'mash'; // Boss Mash Rush!
      } else if (this.level >= 3 && roll < Math.min(0.22, 0.12 + (this.level - 3) * 0.02)) {
        actionType = 'bomb'; // Bomb Trap!
      } else if (this.level >= 5 && roll < 0.42) {
        actionType = 'swipe'; // 4-way Swipe!
        swipeDir = SWIPE_DIRS[Math.floor(this._rand() * SWIPE_DIRS.length)];
      } else if (this.level >= 2 && roll < 0.64) {
        actionType = 'double'; // Double Tap x2!
      }

      // Tiny Target precision modifier at Lv.4+ (for tap/double)
      if ((actionType === 'tap' || actionType === 'double') && this.level >= 4 && this._rand() < 0.22) {
        isTiny = true;
      }
    }

    // Choose Character
    let char;
    if (actionType === 'bomb') {
      char = BOMB_CHARACTER;
    } else if (actionType === 'mash') {
      char = BOSS_CHARACTER;
    } else {
      const shouldSpawnBonus =
        !isFirst &&
        !inRush &&
        actionType === 'tap' &&
        ((this.lives < MAX_LIVES && this.roundCount % 7 === 0) ||
          (this.lives === MAX_LIVES && this.roundCount % 12 === 0));

      if (shouldSpawnBonus) {
        char = BONUS_CHARACTER;
      } else {
        const prevId = this.round?.char?.id;
        const pool = CHARACTERS.filter((c) => c.id !== prevId);
        char = pool[Math.floor(this._rand() * pool.length)];
      }
    }

    // Choose Approach Pattern
    const available = Object.values(PATTERNS).filter((p) => p.minLevel <= this.level);
    let pattern;
    if (isFirst || actionType === 'mash') {
      pattern = PATTERNS.zoom_rush;
    } else if (this._rand() < 0.3) {
      pattern = PATTERNS.zoom_rush;
    } else {
      pattern = available[Math.floor(this._rand() * available.length)];
    }

    // Target radius (smaller on higher levels + extra small on Tiny Target event!)
    const minDim = Math.min(this.width, this.height);
    const baseRadius = Math.max(54, Math.min(92, minDim * 0.205));
    const levelScale = Math.max(0.8, 1 - (this.level - 1) * 0.02);
    const tinyScale = isTiny ? 0.74 : 1.0;
    const targetRadius = baseRadius * levelScale * tinyScale;

    // Target position (more dynamic placement at higher levels!)
    const safeSpreadX = this.level >= 2 ? Math.min(0.22, (this.level - 1) * 0.04) : 0;
    const safeSpreadY = this.level >= 3 ? Math.min(0.1, (this.level - 2) * 0.025) : 0;
    const targetX = actionType === 'mash' ? this.width * 0.5 : this.width * (0.5 + (this._rand() * 2 - 1) * safeSpreadX);
    const targetY = actionType === 'mash' ? this.height * 0.5 : this.height * (0.5 + (this._rand() * 2 - 1) * safeSpreadY);

    // Faster, more intense difficulty curve!
    // Starts at ~1.42s on Lv.1 -> ramps down to 0.52s on Lv.10+!
    let baseDur = Math.max(0.52, 1.44 - (this.level - 1) * 0.115);
    if (inRush) baseDur = Math.max(0.48, baseDur * 0.78);
    if (actionType === 'swipe') baseDur *= 1.15; // fair reaction room for swipe
    if (actionType === 'bomb') baseDur *= 0.92;  // cheeky fast bomb!
    const variance = (this._rand() * 2 - 1) * 0.1;
    const approachDuration = Math.max(0.48, baseDur + variance);

    const dir = this._rand() < 0.5 ? -1 : 1;
    const mashGoal = Math.min(11, 5 + Math.floor((this.level - 3) * 0.85));
    const mashDuration = Math.max(1.35, 1.95 - (this.level - 4) * 0.07);

    this.round = {
      char,
      pattern,
      actionType,
      isTiny,
      swipeDir,
      swipeLaunchX: 0,
      swipeLaunchY: 0,
      targetX,
      targetY,
      targetRadius,
      approachDuration,
      overshootMax: actionType === 'bomb' ? 1.38 : 1.44,
      elapsed: 0,
      rawProgress: 0,
      progress: 0,
      dir,
      mood: actionType === 'bomb' ? 'angry' : 'normal',
      resultTier: null,
      frozenX: targetX,
      frozenY: targetY,
      frozenScale: 1,
      frozenRot: 0,
      // Mash boss state
      mashHits: 0,
      mashGoal,
      mashDuration,
      mashHitAnim: 0,
    };

    if (actionType === 'bomb') {
      this.audio.playBombWarning();
    } else if (actionType === 'mash') {
      this.audio.playEventAlert();
    }

    this.phase = 'intro';
    this.phaseTimer = isFirst
      ? 0.5
      : inRush
      ? 0.16
      : actionType === 'mash' || actionType === 'bomb'
      ? 0.42
      : Math.max(0.22, 0.42 - this.level * 0.022);
  }

  _resolveRound(tier, accuracy, delta, msOffset, special = null) {
    const r = this.round;
    this.phase = 'result';
    this.resultDuration = tier === 'miss' ? 0.68 : tier === 'perfect' ? 0.56 : 0.46;
    this.phaseTimer = this.resultDuration;
    r.resultTier = tier;

    if (special !== 'double_win' && special !== 'boss_win') {
      const pose = this._computeObjectPose(r, r.progress);
      r.frozenX = pose.x;
      r.frozenY = pose.y;
      r.frozenScale = pose.scale;
      r.frozenRot = pose.rot;
    } else if (special === 'boss_win') {
      r.frozenX = r.targetX;
      r.frozenY = r.targetY;
      r.frozenScale = 1.05;
      r.frozenRot = 0;
    }

    const isTR = this.lang === 'tr';

    if (tier !== 'miss') {
      r.mood = 'happy';
      this.catches++;
      this.combo++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.accuracySum += accuracy;

      const wasFever = this.fever;
      this.fever = this.combo >= 5;

      const mult = Math.min(5, 1 + Math.floor(this.combo / 3)) * (this.fever ? 2 : 1);
      let basePts = tier === 'perfect' ? 100 : tier === 'great' ? 65 : 35;
      if (special === 'bomb_dodge') basePts = 140;
      if (special === 'double_win') basePts = Math.round(basePts * 1.5);
      if (special === 'boss_win') basePts = 280;
      if (r.actionType === 'swipe') basePts = Math.round(basePts * 1.6);
      if (r.isTiny) basePts = Math.round(basePts * 1.8);
      const bonusExtra = r.char.isBonus ? 150 : 0;

      const gained = basePts * mult + bonusExtra;
      this.score += gained;
      if (tier === 'perfect' && special !== 'bomb_dodge') this.perfects++;

      let healed = false;
      if (r.char.isBonus && (tier === 'perfect' || tier === 'great') && this.lives < MAX_LIVES) {
        this.lives++;
        healed = true;
        this.audio.playHeartGain();
        this._spawnHeartFountain(r.targetX, r.targetY);
      } else if (special === 'boss_win') {
        this.audio.playFeverStart();
      } else {
        this.audio.playCatch(tier, this.combo);
      }

      if (navigator.vibrate) {
        navigator.vibrate(tier === 'perfect' ? [18, 20, 26] : 14);
      }

      // Level up every 5 catches!
      const prevWorld = this._getWorldIndex();
      const newLevel = 1 + Math.floor(this.catches / 5);
      let leveledUp = false;
      if (newLevel > this.level) {
        this.level = newLevel;
        leveledUp = true;
        setTimeout(() => this.audio.playLevelUp(), 160);
      }
      const nextWorld = this._getWorldIndex();
      this.audio.setBgmState({ fever: this.fever, level: this.level });

      // Visual bursts!
      if (tier === 'perfect' || special === 'boss_win') {
        this._spawnShockwave(r.targetX, r.targetY, r.targetRadius * 2.4, '#FF5D8F', 8, 0.52);
        this._spawnShockwave(r.targetX, r.targetY, r.targetRadius * 1.9, '#FFE45E', 6, 0.42);
        this._spawnShockwave(r.targetX, r.targetY, r.targetRadius * 1.4, '#72EFDD', 4, 0.34);
        this._spawnParticles(r.targetX, r.targetY, special === 'boss_win' ? 54 : 40, '#FF5D8F', true);
      } else if (tier === 'great') {
        this._spawnShockwave(r.targetX, r.targetY, r.targetRadius * 1.7, '#9B5DE5', 6, 0.4);
        this._spawnParticles(r.targetX, r.targetY, 22, '#9B5DE5', false);
      } else {
        this._spawnShockwave(r.targetX, r.targetY, r.targetRadius * 1.35, '#00BBF9', 4, 0.3);
        this._spawnParticles(r.targetX, r.targetY, 14, '#00BBF9', false);
      }

      let label;
      if (special === 'bomb_dodge') label = isTR ? 'SOĞUKKANLI! 😎' : 'COOL DODGE! 😎';
      else if (special === 'boss_win') label = isTR ? 'BOSS PATLADI! 💥' : 'BOSS KO! 💥';
      else if (special === 'double_win') label = isTR ? 'ÇİFT İSABET! ⚡' : 'DOUBLE HIT! ⚡';
      else if (r.actionType === 'swipe') label = isTR ? 'SÜPER KAYDIRMA! 💨' : 'CLEAN SWIPE! 💨';
      else if (tier === 'perfect') label = isTR ? 'TAM İSABET! ✨' : 'PERFECT! ✨';
      else if (tier === 'great') label = isTR ? 'HARİKA! 💖' : 'GREAT! 💖';
      else label = isTR ? 'İYİ!' : 'GOOD!';

      const col =
        special === 'bomb_dodge'
          ? '#2EC4B6'
          : special === 'boss_win'
          ? '#9B5DE5'
          : tier === 'perfect'
          ? '#FF4D8D'
          : tier === 'great'
          ? '#9B5DE5'
          : '#00BBF9';

      this._addFloatingText(r.targetX, r.targetY - r.targetRadius * 0.92, label, col, 30);
      this._addFloatingText(
        r.targetX,
        r.targetY - r.targetRadius * 0.46,
        special === 'bomb_dodge' || special === 'boss_win' ? `+${gained}` : `+${gained}  (${accuracy}%)`,
        '#4A2E4B',
        18
      );

      if (!wasFever && this.fever) {
        this.audio.playFeverStart();
        this._showBanner(
          '🌈 FEVER MODU! x2 🌈',
          isTR ? 'SÜPER HIZ & ÇİFT PUAN!' : 'TURBO BEAT & 2X SCORE!',
          '#FF5D8F'
        );
        this._spawnConfettiRain(36);
      } else if (healed) {
        this._showBanner(
          isTR ? '💖 +1 CAN KAZANDIN! 💖' : '💖 +1 HEART RESTORED! 💖',
          isTR ? 'ALTIN MOCHİ BONUSU' : 'GOLDEN MOCHI BONUS',
          '#FFB703'
        );
      } else if (leveledUp) {
        const worldObj = WORLDS[nextWorld];
        let unlockSub = nextWorld !== prevWorld ? (isTR ? worldObj.nameTR : worldObj.nameEN) : isTR ? 'HIZLANIYORUZ!' : 'SPEEDING UP!';
        if (this.level === 2) unlockSub = isTR ? 'YENİ: ⚡ ÇİFT DOKUNUŞ!' : 'NEW: ⚡ DOUBLE TAP!';
        else if (this.level === 3) unlockSub = isTR ? 'YENİ: 💣 BOMBA TUZAK!' : 'NEW: 💣 BOMB TRAP!';
        else if (this.level === 4) unlockSub = isTR ? 'YENİ: 👑 BOSS HIZLI BAS!' : 'NEW: 👑 BOSS MASH!';
        else if (this.level === 5) unlockSub = isTR ? 'YENİ: 💨 YÖN KAYDIR!' : 'NEW: 💨 SWIPE QTE!';

        this._showBanner(
          isTR ? `⚡ SEVİYE ${this.level}! ⚡` : `⚡ LEVEL ${this.level}! ⚡`,
          unlockSub,
          '#9B5DE5'
        );
        this._spawnConfettiRain(24);
      }

      this.flashColor = tier === 'perfect' ? '#FFF0F7' : '#FFFFFF';
      this.flashAlpha = tier === 'perfect' ? 0.34 : 0.16;
    } else {
      r.mood = 'dizzy';
      this.combo = 0;
      this.fever = false;
      this.lives = Math.max(0, this.lives - 1);
      this.audio.setBgmState({ fever: false, level: this.level });

      if (special === 'bomb_boom') {
        this.audio.playBombExplosion();
        this._spawnParticles(r.targetX, r.targetY, 38, '#FF4D4D', false);
        this._spawnShockwave(r.targetX, r.targetY, r.targetRadius * 2.5, '#E63946', 10, 0.5);
        this.shakeTime = 0.42;
        this.shakeMag = 15;
      } else {
        this.audio.playMiss();
        this.shakeTime = 0.28;
        this.shakeMag = 9;
      }

      if (navigator.vibrate) navigator.vibrate([50, 30, 50]);
      this.flashColor = '#FF595E';
      this.flashAlpha = special === 'bomb_boom' ? 0.38 : 0.22;

      let missLabel;
      if (special === 'bomb_boom') missLabel = isTR ? 'BOOM! 💣💥' : 'BOOM! 💣💥';
      else if (special === 'wrong_dir') missLabel = isTR ? 'YANLIŞ YÖN!' : 'WRONG WAY!';
      else if (special === 'double_timeout') missLabel = isTR ? '2. DOKUNUŞ GEÇ!' : '2ND TAP TOO SLOW!';
      else if (special === 'boss_fail') missLabel = isTR ? 'SÜRE BİTTİ!' : 'TIME UP!';
      else if (delta === null) missLabel = isTR ? 'KAÇIRDIN!' : 'MISSED!';
      else if (delta < 0) missLabel = isTR ? 'ÇOK ERKEN!' : 'TOO EARLY!';
      else missLabel = isTR ? 'ÇOK GEÇ!' : 'TOO LATE!';

      this._addFloatingText(r.targetX, r.targetY - r.targetRadius * 0.85, missLabel, '#E63946', 28);
      if (msOffset !== null && Number.isFinite(msOffset) && !special) {
        const sign = msOffset > 0 ? '+' : '';
        this._addFloatingText(r.targetX, r.targetY - r.targetRadius * 0.42, `${sign}${msOffset}ms`, '#6D4C6E', 17);
      }
    }

    this._emitHud();
  }

  _showBanner(text, subtext, color) {
    this.banner = { text, subtext, color, life: 1.55, maxLife: 1.55 };
  }

  _spawnShockwave(x, y, maxR, color, lineWidth = 6, duration = 0.45) {
    this.shockwaves.push({ x, y, maxR, color, lineWidth, life: duration, maxLife: duration });
  }

  _spawnHeartFountain(x, y) {
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 40,
        y: y + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 140 - 40,
        vy: -180 - Math.random() * 190,
        size: 10 + Math.random() * 8,
        color: i % 2 === 0 ? '#FF4D6D' : '#FF8FAB',
        life: 0.9 + Math.random() * 0.4,
        maxLife: 1.3,
        shape: 'heart',
        rot: (Math.random() - 0.5) * 0.4,
        vrot: (Math.random() - 0.5) * 2,
      });
    }
  }

  _spawnConfettiRain(count) {
    const palette = ['#FF5D8F', '#FFE45E', '#72EFDD', '#C77DFF', '#FF9F1C', '#4CC9F0'];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * this.width,
        y: -10 - Math.random() * 60,
        vx: (Math.random() - 0.5) * 90,
        vy: 140 + Math.random() * 180,
        size: 6 + Math.random() * 6,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 1.2 + Math.random() * 0.7,
        maxLife: 1.9,
        shape: Math.random() < 0.45 ? 'star' : 'confetti',
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
      });
    }
  }

  _spawnParticles(x, y, count, primaryColor, includeHearts = false) {
    const palette = [primaryColor, '#FFE45E', '#FF8FAB', '#72EFDD', '#C77DFF', '#FFFFFF'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = 120 + Math.random() * 270;
      let shape = Math.random() < 0.55 ? 'star' : 'circle';
      if (includeHearts && i % 5 === 0) shape = 'heart';
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 45,
        size: 6 + Math.random() * 8,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 0.58 + Math.random() * 0.42,
        maxLife: 1.0,
        shape,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
      });
    }
  }

  _addFloatingText(x, y, text, color, size = 26) {
    this.floatingTexts.push({ x, y, text, color, size, life: 0.84, maxLife: 0.84 });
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
        const persp = Math.pow(Math.max(0, p), 1.85);
        scale = 0.08 + persp * 0.92;
        if (p > 1) scale = 1 + (p - 1) * 2.6;
        const startY = this.height * 0.84;
        y = startY + (ty - startY) * Math.min(1.25, Math.pow(Math.max(0, p), 0.92));
        break;
      }
      case 'arc_toss': {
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
        const travel = this.width * 0.65;
        x = tx + r.dir * travel * (1 - p);
        y = ty + Math.sin(p * Math.PI * 2) * 14 * (1 - Math.min(1, p));
        scale = 0.68 + 0.32 * Math.min(1.3, p);
        rot = -r.dir * (1 - p) * 0.18;
        break;
      }
      case 'drop_bounce': {
        const startY = -r.targetRadius * 1.4;
        y = startY + (ty - startY) * Math.pow(Math.max(0, p), 1.45);
        scale = 0.55 + 0.45 * Math.min(1.35, p);
        rot = Math.sin(p * Math.PI * 3) * 0.12 * Math.max(0, 1 - p);
        break;
      }
      case 'spin_zoom': {
        const persp = Math.pow(Math.max(0, p), 1.65);
        scale = 0.12 + persp * 0.88;
        if (p > 1) scale = 1 + (p - 1) * 2.3;
        const startY = this.height * 0.82;
        y = startY + (ty - startY) * Math.min(1.2, p);
        rot = (1 - p) * Math.PI * 2 * r.dir;
        break;
      }
      case 'turbo_feint': {
        const startY = this.height * 0.85;
        const eased = p < 0.55 ? p * 0.72 : 0.396 + ((p - 0.55) / 0.45) * 0.604;
        const persp = Math.pow(Math.max(0, eased), 1.78);
        scale = 0.1 + persp * 0.9;
        if (p > 1) scale = 1 + (p - 1) * 2.8;
        y = startY + (ty - startY) * Math.min(1.25, eased);
        x = tx + Math.sin(p * Math.PI * 4) * (1 - Math.min(1, p)) * 18;
        break;
      }
    }

    return { x, y, scale, rot };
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
    this.fever = false;
    this.audio.stopBgm();
    this.audio.playGameOver();
    this._emitHud();
    const avgAccuracy = this.catches > 0 ? Math.round(this.accuracySum / this.catches) : 0;
    if (this.cb.onGameOver) {
      this.cb.onGameOver({
        score: this.score,
        level: this.level,
        catches: this.catches,
        perfects: this.perfects,
        bombsDodged: this.bombsDodged,
        bossesCleared: this.bossesCleared,
        maxCombo: this.maxCombo,
        avgAccuracy,
        mode: this.mode,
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
    this.beatPulse = Math.max(0, this.beatPulse - dt * 4.5);

    const cloudBoost = this.fever ? 2.1 : 1.0;
    for (const c of this.clouds) {
      c.x += c.speed * cloudBoost * dt;
      if (c.x > 1.25) c.x = -0.25;
    }

    const worldIdx = this._getWorldIndex();
    for (const a of this.ambient) {
      if (worldIdx === 0) {
        a.x += (0.025 + Math.sin(this.bgTime * 2 + a.phase) * 0.015) * dt;
        a.y += a.vy * 1.1 * dt;
        if (a.y > 1.08) { a.y = -0.06; a.x = Math.random(); }
        if (a.x > 1.08) a.x = -0.05;
      } else {
        a.x += Math.sin(this.bgTime * 1.8 + a.phase) * 0.018 * dt;
        a.y -= a.vy * (this.fever ? 1.7 : 0.9) * dt;
        if (a.y < -0.08) { a.y = 1.08; a.x = Math.random(); }
      }
    }

    if ((worldIdx === 2 || this.fever) && Math.random() < dt * 0.75) {
      this.shootingStars.push({
        x: Math.random() * this.width * 0.85,
        y: Math.random() * this.height * 0.3,
        vx: 260 + Math.random() * 180,
        vy: 130 + Math.random() * 90,
        life: 0.65,
        maxLife: 0.65,
      });
    }
    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const s = this.shootingStars[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life <= 0) this.shootingStars.splice(i, 1);
    }

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.4);
    if (this.banner) {
      this.banner.life -= dt;
      if (this.banner.life <= 0) this.banner = null;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      this.shockwaves[i].life -= dt;
      if (this.shockwaves[i].life <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.tapRipples.length - 1; i >= 0; i--) {
      this.tapRipples[i].life -= dt;
      if (this.tapRipples[i].life <= 0) this.tapRipples.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.shape !== 'heart') p.vy += 350 * dt;
      else p.vy -= 40 * dt;
      p.rot += p.vrot * dt;
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) { this.floatingTexts.splice(i, 1); continue; }
      ft.y -= 54 * dt;
    }

    if (this.state !== 'playing' || !this.round) return;

    const r = this.round;
    if (r.mashHitAnim > 0) r.mashHitAnim = Math.max(0, r.mashHitAnim - dt * 7);

    if (this.phase === 'intro') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (r.actionType === 'mash') {
          this.phase = 'mash';
          this.phaseTimer = r.mashDuration;
        } else {
          this.phase = 'active';
          r.elapsed = 0;
          this.audio.playWhoosh(r.approachDuration);
        }
      }
    } else if (this.phase === 'active') {
      r.elapsed += dt;
      r.rawProgress = r.elapsed / r.approachDuration;
      r.progress = r.rawProgress;

      // Expressive 'alert' O_O face right inside sweet spot!
      if (r.actionType !== 'bomb') {
        r.mood = Math.abs(r.progress - 1.0) < 0.16 ? 'alert' : 'normal';
      }

      if (r.progress >= r.overshootMax) {
        if (r.actionType === 'bomb') {
          // Successfully held nerve and dodged the bomb!
          this.bombsDodged++;
          this._resolveRound('perfect', 100, 0, 0, 'bomb_dodge');
        } else {
          this.attempts++;
          this._resolveRound('miss', 0, null, null);
        }
      }
    } else if (this.phase === 'double_wait') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this._resolveRound('miss', 0, 0, 0, 'double_timeout');
      }
    } else if (this.phase === 'mash') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this._resolveRound('miss', 0, 0, 0, 'boss_fail');
      }
    } else if (this.phase === 'result') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.lives <= 0) this._triggerGameOver();
        else this._spawnNextRound(false);
      }
    }
  }

  _render() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.save();
    if (this.shakeTime > 0) {
      const s = (this.shakeTime / 0.35) * this.shakeMag;
      ctx.translate((Math.random() - 0.5) * s * 2, (Math.random() - 0.5) * s * 2);
    }

    this._drawBackground(ctx, w, h);

    if (this.state === 'playing' || this.state === 'paused') {
      this._drawRound(ctx);
    }

    this._drawShockwaves(ctx);
    this._drawTapRipples(ctx);
    this._drawParticles(ctx);
    this._drawFloatingTexts(ctx);
    this._drawBanner(ctx, w, h);

    if (this.flashAlpha > 0) {
      ctx.fillStyle = this.flashColor;
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  // ================= ANIMATED CUTE WORLDS =================
  _drawBackground(ctx, w, h) {
    const worldIdx = this._getWorldIndex();
    const sky = ctx.createLinearGradient(0, 0, 0, h);

    if (this.fever && this.state === 'playing') {
      sky.addColorStop(0, '#FF9EC7');
      sky.addColorStop(0.45, '#FFC6E0');
      sky.addColorStop(0.78, '#FFF0B8');
      sky.addColorStop(1, '#CCF5DC');
    } else if (worldIdx === 0) {
      sky.addColorStop(0, '#8ED0FF');
      sky.addColorStop(0.5, '#D4EEFF');
      sky.addColorStop(0.82, '#FFF1F7');
      sky.addColorStop(1, '#FFE8D6');
    } else if (worldIdx === 1) {
      sky.addColorStop(0, '#C7A4FF');
      sky.addColorStop(0.45, '#FFB8D9');
      sky.addColorStop(0.8, '#FFE1B5');
      sky.addColorStop(1, '#FFF3D6');
    } else if (worldIdx === 2) {
      sky.addColorStop(0, '#3F3778');
      sky.addColorStop(0.5, '#6C59A8');
      sky.addColorStop(0.82, '#C884C4');
      sky.addColorStop(1, '#F5B8D1');
    } else {
      sky.addColorStop(0, '#9BF6FF');
      sky.addColorStop(0.4, '#BDB2FF');
      sky.addColorStop(0.75, '#FFC6FF');
      sky.addColorStop(1, '#FDFFB6');
    }

    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    if ((this.fever && this.state === 'playing') || worldIdx === 3) {
      this._drawRotatingBeams(ctx, w * 0.5, h * 0.5, Math.max(w, h) * 0.9, this.fever ? 0.16 : 0.09);
    }

    const beatScale = 1 + this.beatPulse * 0.06;
    if (worldIdx === 0 || worldIdx === 3) {
      this._drawRainbowArch(ctx, w * 0.5, h * 0.85, w * 0.56);
      this._drawSmilingSun(ctx, w * 0.84, h * 0.19, 27 * beatScale);
    } else if (worldIdx === 1) {
      this._drawSmilingSun(ctx, w * 0.18, h * 0.21, 29 * beatScale, '#FFD166');
    } else if (worldIdx === 2) {
      this._drawSmilingMoon(ctx, w * 0.82, h * 0.19, 27 * beatScale);
    }

    const starCount = worldIdx === 2 ? 22 : 10;
    ctx.fillStyle = worldIdx === 2 ? 'rgba(255, 250, 210, 0.9)' : 'rgba(255, 255, 255, 0.72)';
    for (let i = 0; i < starCount; i++) {
      const sx = ((i * 137.5) % 100) / 100 * w;
      const sy = ((i * 53.1) % 44) / 100 * h + 22;
      const pulse = 0.45 + 0.55 * Math.sin(this.bgTime * 3 + i * 1.7);
      ctx.beginPath();
      ctx.arc(sx, sy, (worldIdx === 2 ? 1.8 : 1.5) + pulse * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const s of this.shootingStars) {
      const t = s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = t;
      ctx.strokeStyle = '#FFF9C4';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.14, s.y - s.vy * 0.14);
      ctx.stroke();
      ctx.restore();
    }

    for (const c of this.clouds) {
      const cy = c.y * h + Math.sin(this.bgTime * 1.6 + c.x * 10) * 5;
      this._drawBgCloud(ctx, c.x * w, cy, 40 * c.scale * (1 + this.beatPulse * 0.03), c.opacity, c.cuteFace, worldIdx === 2);
    }

    this._drawAmbient(ctx, w, h, worldIdx);
    this._drawSnowyMountains(ctx, w, h, worldIdx);
    this._drawHills(ctx, w, h, worldIdx);
  }

  _drawSnowyMountains(ctx, w, h, worldIdx) {
    const palettes = [
      { body: '#A5C8E4', bodyBack: '#BDD8EE', snow: '#FFFFFF' },
      { body: '#D9A7D4', bodyBack: '#E6BEE2', snow: '#FFF5FA' },
      { body: '#4B4485', bodyBack: '#5D559E', snow: '#E0DEFF' },
      { body: '#99D5E8', bodyBack: '#B8E5F2', snow: '#FFFFFF' },
    ];
    const pal = palettes[worldIdx] || palettes[0];
    const baseY = h * 0.87;

    const backPeaks = [
      { x: 0.16, peakY: h * 0.65, halfW: w * 0.34 },
      { x: 0.56, peakY: h * 0.62, halfW: w * 0.38 },
      { x: 0.92, peakY: h * 0.66, halfW: w * 0.32 },
    ];
    backPeaks.forEach((m) => {
      const cx = w * m.x;
      ctx.fillStyle = pal.bodyBack;
      ctx.beginPath();
      ctx.moveTo(cx - m.halfW, baseY);
      ctx.quadraticCurveTo(cx - m.halfW * 0.18, m.peakY + 12, cx, m.peakY);
      ctx.quadraticCurveTo(cx + m.halfW * 0.18, m.peakY + 12, cx + m.halfW, baseY);
      ctx.closePath();
      ctx.fill();

      const snowY = m.peakY + (baseY - m.peakY) * 0.34;
      const snowHalf = m.halfW * 0.32;
      ctx.fillStyle = pal.snow;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.moveTo(cx, m.peakY);
      ctx.lineTo(cx + snowHalf, snowY);
      ctx.quadraticCurveTo(cx + snowHalf * 0.4, snowY + 8, cx, snowY - 2);
      ctx.quadraticCurveTo(cx - snowHalf * 0.4, snowY + 8, cx - snowHalf, snowY);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    const frontPeaks = [
      { x: 0.04, peakY: h * 0.69, halfW: w * 0.28 },
      { x: 0.36, peakY: h * 0.66, halfW: w * 0.3 },
      { x: 0.76, peakY: h * 0.65, halfW: w * 0.34 },
    ];
    frontPeaks.forEach((m) => {
      const cx = w * m.x;
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.moveTo(cx - m.halfW, baseY);
      ctx.lineTo(cx, m.peakY);
      ctx.lineTo(cx + m.halfW, baseY);
      ctx.closePath();
      ctx.fill();

      const snowY = m.peakY + (baseY - m.peakY) * 0.38;
      const snowHalf = m.halfW * 0.38;
      ctx.fillStyle = pal.snow;
      ctx.beginPath();
      ctx.moveTo(cx, m.peakY);
      ctx.lineTo(cx + snowHalf, snowY);
      ctx.quadraticCurveTo(cx + snowHalf * 0.55, snowY + 9, cx + snowHalf * 0.2, snowY - 2);
      ctx.quadraticCurveTo(cx, snowY + 10, cx - snowHalf * 0.25, snowY - 2);
      ctx.quadraticCurveTo(cx - snowHalf * 0.6, snowY + 8, cx - snowHalf, snowY);
      ctx.closePath();
      ctx.fill();
    });
  }

  _drawCuteHouse(ctx, x, y, scale, roofColor, wallColor, isNight) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = '#D98E73';
    ctx.strokeStyle = '#4A2E4B';
    ctx.lineWidth = 2;
    ctx.fillRect(10, -34, 8, 14);
    ctx.strokeRect(10, -34, 8, 14);

    for (let i = 0; i < 3; i++) {
      const puffT = (this.bgTime * 0.55 + i * 0.33) % 1;
      const px = 14 + Math.sin(puffT * 5 + i) * 5;
      const py = -38 - puffT * 26;
      const pr = 3 + puffT * 5.5;
      ctx.save();
      ctx.globalAlpha = (1 - puffT) * 0.55;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = isNight ? 'rgba(30, 22, 60, 0.35)' : 'rgba(60, 120, 70, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 24, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = wallColor;
    ctx.beginPath();
    ctx.roundRect(-20, -18, 40, 28, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = roofColor;
    ctx.beginPath();
    ctx.moveTo(-25, -16);
    ctx.lineTo(0, -36);
    ctx.lineTo(25, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#B87654';
    ctx.beginPath();
    ctx.roundRect(-5, -3, 10, 13, [4, 4, 0, 0]);
    ctx.fill();
    ctx.stroke();

    const winCol = isNight ? '#FFE45E' : '#FFF7C2';
    ctx.fillStyle = winCol;
    if (isNight) {
      ctx.shadowColor = '#FFE45E';
      ctx.shadowBlur = 10;
    }
    ctx.fillRect(-15, -11, 7, 7);
    ctx.fillRect(8, -11, 7, 7);
    ctx.shadowBlur = 0;
    ctx.strokeRect(-15, -11, 7, 7);
    ctx.strokeRect(8, -11, 7, 7);
    ctx.restore();
  }

  _drawPineTree(ctx, x, y, scale, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#8D6346';
    ctx.fillRect(-3, 0, 6, 10);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(14, -8);
    ctx.lineTo(-14, -8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(17, 2);
    ctx.lineTo(-17, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawRotatingBeams(ctx, cx, cy, radius, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.bgTime * (this.fever ? 0.55 : 0.22));
    const rays = 12;
    for (let i = 0; i < rays; i++) {
      ctx.rotate((Math.PI * 2) / rays);
      ctx.fillStyle = i % 2 === 0 ? `rgba(255, 255, 255, ${alpha})` : `rgba(255, 230, 130, ${alpha * 0.8})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, -0.1, 0.1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawRainbowArch(ctx, cx, cy, r) {
    const colors = ['#FF8FAB', '#FFD166', '#B5E48C', '#90E0EF', '#CDB4DB'];
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 9;
    colors.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.arc(cx, cy, r - i * 9, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    });
    ctx.restore();
  }

  _drawSmilingSun(ctx, x, y, r, color = '#FFE45E') {
    ctx.save();
    ctx.translate(x, y);
    ctx.save();
    ctx.rotate(this.bgTime * 0.6);
    ctx.strokeStyle = 'rgba(255, 232, 115, 0.72)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(r * 1.25, 0);
      ctx.lineTo(r * 1.62, 0);
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8C5E3C';
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.08, r * 0.09, 0, Math.PI * 2);
    ctx.arc(r * 0.28, -r * 0.08, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 130, 150, 0.65)';
    ctx.beginPath();
    ctx.arc(-r * 0.44, r * 0.1, r * 0.12, 0, Math.PI * 2);
    ctx.arc(r * 0.44, r * 0.1, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8C5E3C';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, r * 0.05, r * 0.18, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.restore();
  }

  _drawSmilingMoon(ctx, x, y, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(this.bgTime * 1.2) * 0.08);
    ctx.fillStyle = '#FFF3B0';
    ctx.shadowColor = 'rgba(255, 243, 176, 0.6)';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = '#7A5C7D';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-r * 0.25, -r * 0.05, r * 0.12, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.25, -r * 0.05, r * 0.12, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, r * 0.12, r * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  _drawBgCloud(ctx, x, y, r, opacity, cuteFace, isNight) {
    ctx.save();
    ctx.globalAlpha = isNight ? opacity * 0.35 : opacity;
    ctx.fillStyle = isNight ? '#D8C8F5' : '#FFFFFF';
    [
      [x, y, r * 0.55],
      [x - r * 0.45, y + r * 0.14, r * 0.4],
      [x + r * 0.48, y + r * 0.12, r * 0.44],
    ].forEach(([cx, cy, cr]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    });

    if (cuteFace && !isNight) {
      ctx.fillStyle = 'rgba(122, 92, 125, 0.55)';
      ctx.beginPath();
      ctx.arc(x - r * 0.16, y + r * 0.06, 2.2, 0, Math.PI * 2);
      ctx.arc(x + r * 0.16, y + r * 0.06, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 143, 171, 0.5)';
      ctx.beginPath();
      ctx.arc(x - r * 0.28, y + r * 0.14, 3.2, 0, Math.PI * 2);
      ctx.arc(x + r * 0.28, y + r * 0.14, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawAmbient(ctx, w, h, worldIdx) {
    const pastelColors = ['#FFB3C6', '#FFE45E', '#A8E6CF', '#B5DEFF', '#E0BBE4'];
    for (const a of this.ambient) {
      const px = a.x * w;
      const py = a.y * h;
      ctx.save();
      ctx.translate(px, py);

      if (worldIdx === 0) {
        ctx.rotate(this.bgTime * 1.5 + a.phase);
        ctx.fillStyle = 'rgba(255, 179, 206, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 0, a.size * 0.7, a.size * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (worldIdx === 1) {
        ctx.fillStyle = pastelColors[a.colorIdx];
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, a.size * 0.9, a.size * 1.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0, a.size * 1.1);
        ctx.quadraticCurveTo(3, a.size * 1.8, 0, a.size * 2.4);
        ctx.stroke();
      } else if (worldIdx === 2) {
        const glow = 0.4 + 0.6 * Math.sin(this.bgTime * 4 + a.phase);
        ctx.globalAlpha = glow;
        ctx.fillStyle = '#FFF59D';
        ctx.shadowColor = '#FFE45E';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, a.size * 0.35, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = pastelColors[a.colorIdx];
        ctx.globalAlpha = 0.72;
        this._drawHeartShape(ctx, a.size * 0.75);
      }
      ctx.restore();
    }
  }

  _getBackHillY(xRatio, h) {
    if (xRatio <= 0.52) {
      const t = Math.max(0, Math.min(1, xRatio / 0.52));
      const inv = 1 - t;
      return h * (inv * inv * 0.84 + 2 * inv * t * 0.77 + t * t * 0.84);
    }
    const t = Math.max(0, Math.min(1, (xRatio - 0.52) / 0.48));
    const inv = 1 - t;
    return h * (inv * inv * 0.84 + 2 * inv * t * 0.91 + t * t * 0.82);
  }

  _drawHills(ctx, w, h, worldIdx) {
    const palettes = [
      ['#C7F0BD', '#9FE29B'],
      ['#FFD1E2', '#F7A8C8'],
      ['#564D8C', '#3F3870'],
      ['#B8F2E6', '#8DE4D3'],
    ];
    const [backCol, frontCol] = palettes[worldIdx] || palettes[0];

    ctx.fillStyle = backCol;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.84);
    ctx.quadraticCurveTo(w * 0.25, h * 0.77, w * 0.52, h * 0.84);
    ctx.quadraticCurveTo(w * 0.78, h * 0.91, w, h * 0.82);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    const isNight = worldIdx === 2;
    const treeCol = isNight ? '#355070' : worldIdx === 1 ? '#D689B8' : '#58B368';

    const plantTree = (xRatio, scale) => {
      const groundY = this._getBackHillY(xRatio, h);
      this._drawPineTree(ctx, w * xRatio, groundY - 6 * scale + 4, scale, treeCol);
    };
    const plantHouse = (xRatio, scale, roofCol, wallCol) => {
      const groundY = this._getBackHillY(xRatio, h);
      this._drawCuteHouse(ctx, w * xRatio, groundY - 10 * scale + 4, scale, roofCol, wallCol, isNight);
    };

    plantTree(0.08, 0.85);
    plantHouse(0.2, 0.8, isNight ? '#FF758F' : '#FF6B9D', '#FFF8EE');
    plantTree(0.32, 0.72);
    plantHouse(0.67, 0.68, '#4CC9F0', '#FFFFFF');
    plantHouse(0.81, 0.84, isNight ? '#9B5DE5' : '#FF9F1C', '#FFF3E6');
    plantTree(0.92, 0.8);

    const sway = Math.sin(this.bgTime * 2.4) * 4;
    const spots = [0.12, 0.28, 0.74, 0.89];
    spots.forEach((ratio, idx) => {
      const fx = w * ratio;
      const fy = h * (idx % 2 === 0 ? 0.85 : 0.87);
      ctx.save();
      ctx.translate(fx, fy);
      ctx.strokeStyle = worldIdx === 2 ? '#9D93D6' : '#64B66A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.quadraticCurveTo(sway * 0.5, 4, sway, -8);
      ctx.stroke();

      const topCols = ['#FF8FAB', '#FFE45E', '#CDB4DB', '#90E0EF'];
      ctx.fillStyle = topCols[idx % topCols.length];
      ctx.beginPath();
      ctx.arc(sway, -10, 6.5 + this.beatPulse * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sway, -10, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    ctx.fillStyle = frontCol;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.91);
    ctx.quadraticCurveTo(w * 0.35, h * 0.85, w * 0.68, h * 0.92);
    ctx.quadraticCurveTo(w * 0.86, h * 0.96, w, h * 0.89);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  // ================= ROUND RENDERING =================
  _drawRound(ctx) {
    const r = this.round;
    if (!r) return;
    const isTR = this.lang === 'tr';

    // Golden or Boss spotlight rays
    if (r.char.isBonus || r.actionType === 'mash') {
      this._drawRotatingBeams(ctx, r.targetX, r.targetY, r.targetRadius * 2.1, 0.26);
    }

    // 1. Target silhouette outline
    ctx.save();
    ctx.translate(r.targetX, r.targetY);

    const distToSweet = Math.abs(r.progress - 1.0);
    const nearSweet = this.phase === 'active' && distToSweet < 0.16;
    const pulse = 1 + Math.sin(this.bgTime * 7) * 0.02 + this.beatPulse * 0.025;

    if (this.phase === 'intro') {
      const pop = Math.min(1, 1 - this.phaseTimer / 0.42);
      ctx.scale(0.85 + pop * 0.15, 0.85 + pop * 0.15);
    } else {
      ctx.scale(pulse, pulse);
    }

    r.char.traceOutline(ctx, r.targetRadius);
    ctx.fillStyle =
      r.actionType === 'bomb'
        ? 'rgba(230, 57, 70, 0.2)'
        : r.actionType === 'double'
        ? 'rgba(155, 93, 229, 0.2)'
        : r.actionType === 'swipe'
        ? 'rgba(46, 196, 182, 0.22)'
        : r.char.isBonus
        ? 'rgba(255, 224, 102, 0.28)'
        : nearSweet
        ? 'rgba(255, 107, 157, 0.24)'
        : 'rgba(255, 255, 255, 0.28)';
    ctx.fill();

    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineJoin = 'round';
    ctx.stroke();

    let outlineCol = '#FF5D8F';
    if (this.phase === 'result') outlineCol = r.resultTier === 'miss' ? '#E63946' : '#2EC4B6';
    else if (r.actionType === 'bomb') outlineCol = '#E63946';
    else if (r.actionType === 'double') outlineCol = '#9B5DE5';
    else if (r.actionType === 'swipe') outlineCol = '#00BBF9';
    else if (r.actionType === 'mash') outlineCol = '#9B5DE5';
    else if (r.char.isBonus) outlineCol = '#FFB703';
    else if (nearSweet) outlineCol = '#FF3B8D';

    ctx.lineWidth = nearSweet ? 6.5 : 5;
    ctx.strokeStyle = outlineCol;
    ctx.setLineDash(nearSweet || this.phase === 'mash' ? [] : [12, 8]);
    ctx.lineDashOffset = -this.bgTime * 34;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 2. Action Pill Badge above target
    let pillText = isTR ? r.pattern.labelTR : r.pattern.labelEN;
    let pillBg = 'rgba(255, 255, 255, 0.94)';
    let pillInk = '#4A2E4B';

    if (r.actionType === 'bomb') {
      pillText = isTR ? '💣 DOKUNMA! 🚫' : "💣 DON'T TAP! 🚫";
      pillBg = '#FFE3E6';
      pillInk = '#C1121F';
    } else if (r.actionType === 'double') {
      pillText = this.phase === 'double_wait' ? (isTR ? '⚡ 2. DOKUNUŞ!' : '⚡ TAP AGAIN!') : (isTR ? '⚡ ÇİFT DOKUN! x2' : '⚡ DOUBLE TAP! x2');
      pillBg = '#F3E8FF';
      pillInk = '#6B21A8';
    } else if (r.actionType === 'mash') {
      pillText = isTR ? `👑 HIZLI BAS! (${r.mashHits}/${r.mashGoal})` : `👑 MASH TAP! (${r.mashHits}/${r.mashGoal})`;
      pillBg = '#FFE45E';
      pillInk = '#4A2E4B';
    } else if (r.actionType === 'swipe') {
      pillText = `${r.swipeDir.arrow} ${isTR ? r.swipeDir.labelTR : r.swipeDir.labelEN}`;
      pillBg = '#DCFCE7';
      pillInk = '#065F46';
    } else if (r.char.isBonus) {
      pillText = isTR ? '⭐ BONUS CAN! ⭐' : '⭐ BONUS HEART! ⭐';
      pillBg = '#FFE45E';
    } else if (r.isTiny) {
      pillText = isTR ? '🎯 MİNİ HEDEF! x2' : '🎯 TINY TARGET! x2';
      pillBg = '#FFF3B0';
    }

    const alwaysShowPill = r.actionType !== 'tap' || r.isTiny || r.char.isBonus || this.phase === 'intro' || r.rawProgress < 0.4;
    if (alwaysShowPill && this.phase !== 'result') {
      ctx.save();
      ctx.font = '700 14px "Fredoka", "Nunito", sans-serif';
      const tw = ctx.measureText(pillText).width;
      const px = r.targetX;
      const py = r.targetY - r.targetRadius - 26;
      ctx.fillStyle = pillBg;
      ctx.strokeStyle = '#4A2E4B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(px - tw / 2 - 14, py - 14, tw + 28, 28, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pillInk;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pillText, px, py + 1);
      ctx.restore();
    }

    // 3. Draw Character
    if (this.phase === 'mash') {
      // Boss sitting on target with squish + timer ring!
      const hitBounce = 1 + r.mashHitAnim * 0.18;
      const timerRatio = Math.max(0, this.phaseTimer / r.mashDuration);

      // Circular countdown timer ring around Boss!
      ctx.save();
      ctx.translate(r.targetX, r.targetY);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 0, r.targetRadius * 1.24, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = timerRatio < 0.3 ? '#E63946' : '#FFE45E';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r.targetRadius * 1.24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * timerRatio);
      ctx.stroke();

      ctx.scale(hitBounce, 2 - hitBounce);
      r.char.draw(ctx, r.targetRadius * 1.02, r.mashHitAnim > 0.3 ? 'alert' : 'normal', this.bgTime);
      ctx.restore();
    } else if (this.phase === 'active' || this.phase === 'double_wait' || this.phase === 'result') {
      const pose =
        this.phase === 'result' || this.phase === 'double_wait'
          ? { x: r.frozenX, y: r.frozenY, scale: r.frozenScale, rot: r.frozenRot }
          : this._computeObjectPose(r, r.progress);

      let sx = 1;
      let sy = 1;
      let jumpY = 0;
      let launchX = 0;
      let launchY = 0;
      if (this.phase === 'result' && r.resultTier !== 'miss') {
        const elapsed = this.resultDuration - this.phaseTimer;
        const bounce = Math.sin(Math.min(1, elapsed / 0.25) * Math.PI);
        sx = 1 + bounce * 0.14;
        sy = 1 - bounce * 0.1;
        jumpY = -bounce * 12;
        if (r.actionType === 'swipe') {
          const fly = Math.min(1, elapsed / 0.3);
          launchX = r.swipeLaunchX * fly;
          launchY = r.swipeLaunchY * fly;
        }
      }

      ctx.save();
      ctx.translate(pose.x + launchX, pose.y + jumpY + launchY);
      ctx.rotate(pose.rot);
      ctx.scale(sx, sy);

      ctx.shadowColor = r.char.isBonus ? 'rgba(255, 183, 3, 0.45)' : 'rgba(74, 46, 75, 0.2)';
      ctx.shadowBlur = r.char.isBonus ? 20 : 14;
      ctx.shadowOffsetY = 6;

      r.char.draw(ctx, r.targetRadius * pose.scale, r.mood, this.bgTime);
      ctx.restore();

      // Double-tap second-hit countdown ring!
      if (this.phase === 'double_wait') {
        const ratio = Math.max(0, this.phaseTimer / r.doubleWindow);
        ctx.save();
        ctx.translate(r.targetX, r.targetY);
        ctx.strokeStyle = '#9B5DE5';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, r.targetRadius * 1.18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        ctx.stroke();
        ctx.restore();
      }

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

    // Swipe arrow overlay inside target for instant readability!
    if (r.actionType === 'swipe' && (this.phase === 'intro' || this.phase === 'active')) {
      const bob = Math.sin(this.bgTime * 10) * 6;
      ctx.save();
      ctx.font = '700 34px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = 0.85;
      ctx.fillText(
        r.swipeDir.arrow,
        r.targetX + r.swipeDir.dx * bob,
        r.targetY + r.swipeDir.dy * bob
      );
      ctx.restore();
    }

    // 4. First-timer prompt
    if (this.catches < 2 && this.phase === 'active' && r.actionType === 'tap') {
      const alpha = 0.55 + 0.35 * Math.sin(this.bgTime * 6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 17px "Fredoka", "Nunito", sans-serif';
      ctx.fillStyle = '#4A2E4B';
      ctx.textAlign = 'center';
      ctx.fillText(
        isTR ? '👆 Çizgiye oturunca DOKUN!' : '👆 TAP when it fits the outline!',
        this.width * 0.5,
        this.height * 0.89
      );
      ctx.restore();
    }
  }

  // ================= FX RENDERING =================
  _drawShockwaves(ctx) {
    for (const s of this.shockwaves) {
      const progress = 1 - s.life / s.maxLife;
      const radius = 20 + progress * s.maxR;
      const alpha = Math.max(0, 1 - progress);
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.lineWidth * (1 - progress * 0.6);
      ctx.beginPath();
      ctx.arc(s.x, s.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawTapRipples(ctx) {
    for (const tr of this.tapRipples) {
      const p = 1 - tr.life / tr.maxLife;
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.65;
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = 3.5 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, 12 + p * 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawHeartShape(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(-s, -s * 0.35, -s * 0.6, -s * 1.15, 0, -s * 0.45);
    ctx.bezierCurveTo(s * 0.6, -s * 1.15, s, -s * 0.35, 0, s * 0.35);
    ctx.closePath();
    ctx.fill();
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
      } else if (p.shape === 'heart') {
        this._drawHeartShape(ctx, p.size * 0.85);
      } else if (p.shape === 'confetti') {
        ctx.fillRect(-p.size * 0.6, -p.size * 0.3, p.size * 1.2, p.size * 0.6);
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
      const scale = t > 0.78 ? 0.65 + ((1 - t) / 0.22) * 0.45 : 1.0;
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

  _drawBanner(ctx, w, h) {
    if (!this.banner) return;
    const b = this.banner;
    const t = b.life / b.maxLife;
    const enter = Math.min(1, (1 - t) / 0.14);
    const exit = Math.min(1, t / 0.18);
    const alpha = Math.min(enter, exit);
    const scale = 0.82 + enter * 0.18;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(w * 0.5, h * 0.27);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(255, 253, 250, 0.95)';
    ctx.strokeStyle = '#4A2E4B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-148, -32, 296, 64, 24);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 20px "Fredoka", "Nunito", sans-serif';
    ctx.fillStyle = b.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.text, 0, -8);

    ctx.font = '800 12px "Nunito", sans-serif';
    ctx.fillStyle = '#4A2E4B';
    ctx.fillText(b.subtext, 0, 14);
    ctx.restore();
  }
}
