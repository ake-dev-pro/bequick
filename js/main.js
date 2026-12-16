/**
 * bequick — Main Entry Point & UI Controller
 */

import { SoundManager } from './audio.js';
import { BeQuickEngine } from './engine.js';
import {
  AVATARS,
  getPlayerProfile,
  savePlayerProfile,
  loadLeaderboard,
  getBestScore,
  addScore,
  clearUserScores,
  buildChallengeUrl,
  parseIncomingChallenge,
  getRankTitle,
} from './leaderboard.js';

const I18N = {
  tr: {
    presents: 'SUNAR ✨',
    skipIntro: 'Geç ⏭',
    loadingTips: [
      "Mochi'ler ısıtılıyor...",
      'Karlı dağlar süsleniyor...',
      'Bulutlar kabartılıyor...',
      'Refleksler hazırlanıyor! ⚡',
    ],
    tagline: 'Tam isabetle yakala, refleksini kanıtla! ⚡',
    yourBest: 'En İyi Skorun',
    namePlaceholder: 'Oyuncu adın...',
    playBtn: 'OYNA! ▶',
    leaderboardBtn: '🏆 Skor Tablosu',
    howToPlayBtn: '❓ Nasıl Oynanır',
    footerTip: 'Mobil: Ekrana dokun · PC: Tıkla veya Boşluk (Space)',
    pausedTitle: 'Duraklatıldı ⏸',
    pausedDesc: 'Bir nefes al, hazırsan devam edelim!',
    resumeBtn: 'Devam Et ▶',
    restartBtn: 'Baştan Başla 🔄',
    menuBtn: 'Ana Menü 🏠',
    howTitle: 'Nasıl Oynanır? ✨',
    rule1Title: 'Tam İzine Oturt!',
    rule1Desc: 'Sevimli karakter üzerine gelirken kesikli çizgiye tam oturduğu anda ekrana dokun!',
    rule2Title: '3 Canın Var',
    rule2Desc: 'Çok erken, çok geç basarsan veya kaçırırsan 1 can gider. Altın Mochi yakalarsan +1 can kazanırsın!',
    rule3Title: 'Kombo & Fever Modu',
    rule3Desc: 'Üst üste 5 isabet yaparsan Fever x2 başlar! Her 5 yakalamada oyun hızlanır ve yeni hareketler açılır.',
    gotItBtn: 'Anladım! 🚀',
    lbTitle: '🏆 Skor Tablosu',
    lbHint: 'Skorunu paylaşıp arkadaşlarına meydan oku!',
    resetLbBtn: 'Skorları Sıfırla',
    closeBtn: 'Kapat',
    newBest: '🎉 YENİ REKOR!',
    gameOverTitle: 'Oyun Bitti!',
    scoreLabel: 'SKOR',
    statAccuracy: 'İsabet',
    statPerfects: 'Tam İsabet',
    statCombo: 'Max Kombo',
    statLevel: 'Seviye',
    playAgainBtn: 'Tekrar Oyna! 🔄',
    shareBtn: '🔗 Meydan Oku',
    leaderboardShort: '🏆 Tablo',
    copiedToast: 'Meydan okuma linki kopyalandı! 🔗',
    resetToast: 'Skor tablosu sıfırlandı.',
    challengeBanner: (f) => `⚡ ${f.avatar} ${f.name} sana meydan okudu! Hedef skor: ${f.score}`,
    shareText: (p, s) =>
      `⚡ bequick'te ${s.score} puan yaptım! (Seviye ${s.level}, %${s.avgAccuracy} isabet, ${s.maxCombo} kombo) Beni geçebilir misin?`,
  },
  en: {
    presents: 'PRESENTS ✨',
    skipIntro: 'Skip ⏭',
    loadingTips: [
      'Warming up Mochis...',
      'Dusting snowy peaks...',
      'Fluffing pastel clouds...',
      'Calibrating reflexes! ⚡',
    ],
    tagline: 'Catch on the mark, prove your reflexes! ⚡',
    yourBest: 'Your Best Score',
    namePlaceholder: 'Your nickname...',
    playBtn: 'PLAY! ▶',
    leaderboardBtn: '🏆 Leaderboard',
    howToPlayBtn: '❓ How to Play',
    footerTip: 'Mobile: Tap screen · PC: Click or Spacebar',
    pausedTitle: 'Paused ⏸',
    pausedDesc: 'Take a breather, ready when you are!',
    resumeBtn: 'Resume ▶',
    restartBtn: 'Restart 🔄',
    menuBtn: 'Main Menu 🏠',
    howTitle: 'How to Play ✨',
    rule1Title: 'Match the Outline!',
    rule1Desc: 'Tap anywhere the exact moment the incoming cutie fits inside the dashed outline!',
    rule2Title: '3 Hearts',
    rule2Desc: 'Tap too early, too late, or miss and lose 1 heart. Catch Golden Mochi to restore +1 heart!',
    rule3Title: 'Combo & Fever Mode',
    rule3Desc: '5 hits in a row activates Fever x2! Every 5 catches speeds up the game and unlocks new QTE moves.',
    gotItBtn: 'Got it! 🚀',
    lbTitle: '🏆 Leaderboard',
    lbHint: 'Share your score link to challenge friends!',
    resetLbBtn: 'Reset Scores',
    closeBtn: 'Close',
    newBest: '🎉 NEW BEST!',
    gameOverTitle: 'Game Over!',
    scoreLabel: 'SCORE',
    statAccuracy: 'Accuracy',
    statPerfects: 'Perfects',
    statCombo: 'Max Combo',
    statLevel: 'Level',
    playAgainBtn: 'Play Again! 🔄',
    shareBtn: '🔗 Challenge',
    leaderboardShort: '🏆 Board',
    copiedToast: 'Challenge link copied! 🔗',
    resetToast: 'Leaderboard reset.',
    challengeBanner: (f) => `⚡ ${f.avatar} ${f.name} challenged you! Target score: ${f.score}`,
    shareText: (p, s) =>
      `⚡ I scored ${s.score} in bequick! (Lv.${s.level}, ${s.avgAccuracy}% accuracy, ${s.maxCombo} combo) Can you beat me?`,
  },
};

// DOM references
const canvas = document.getElementById('gameCanvas');
const hud = document.getElementById('hud');
const livesDisplay = document.getElementById('livesDisplay');
const scoreDisplay = document.getElementById('scoreDisplay');
const comboBadge = document.getElementById('comboBadge');
const levelPill = document.getElementById('levelPill');

const menuScreen = document.getElementById('menuScreen');
const challengeBanner = document.getElementById('challengeBanner');
const menuBestScore = document.getElementById('menuBestScore');
const avatarPicker = document.getElementById('avatarPicker');
const playerNameInput = document.getElementById('playerNameInput');

const pauseModal = document.getElementById('pauseModal');
const howToPlayModal = document.getElementById('howToPlayModal');
const leaderboardModal = document.getElementById('leaderboardModal');
const leaderboardList = document.getElementById('leaderboardList');
const gameOverScreen = document.getElementById('gameOverScreen');
const toastEl = document.getElementById('toast');

const splashScreen = document.getElementById('splashScreen');
const splashPublisher = document.getElementById('splashPublisher');
const splashLoading = document.getElementById('splashLoading');
const loadingBarFill = document.getElementById('loadingBarFill');
const loadingStatusText = document.getElementById('loadingStatusText');
const skipSplashBtn = document.getElementById('skipSplashBtn');

const soundBtns = [document.getElementById('menuSoundBtn'), document.getElementById('hudSoundBtn')];
const musicBtns = [document.getElementById('menuMusicBtn'), document.getElementById('hudMusicBtn')];
const appShell = document.querySelector('.app-shell');
let prevHudScore = 0;

// State
let lang = localStorage.getItem('bequick_lang') || 'tr';
let profile = getPlayerProfile();
let lastRunSummary = null;
let lastEntryId = null;
let incomingChallenge = parseIncomingChallenge();

const audio = new SoundManager();
const engine = new BeQuickEngine(canvas, audio, {
  onHudUpdate: renderHud,
  onGameOver: handleGameOver,
});

// ================= INIT =================
function init() {
  engine.setLanguage(lang);
  applyLanguage();
  renderAvatarPicker();
  playerNameInput.value = profile.name;
  updateBestScoreUI();
  updateSoundButtons();

  if (incomingChallenge) {
    challengeBanner.textContent = I18N[lang].challengeBanner(incomingChallenge);
    challengeBanner.classList.remove('hidden');
  }

  bindEvents();
  runIntroSplash();
}

function runIntroSplash() {
  if (!splashScreen) return;
  let skipped = false;
  let loadingInterval = null;
  let phaseTimer = null;

  const finishSplash = () => {
    if (skipped) return;
    skipped = true;
    clearTimeout(phaseTimer);
    clearInterval(loadingInterval);
    splashScreen.classList.add('fade-out');
    setTimeout(() => splashScreen.classList.add('hidden'), 420);
  };

  skipSplashBtn.addEventListener('click', finishSplash);

  // Phase 1: akepunch publisher logo (~1.4s) -> Phase 2: bequick dummy loading (~1.5s)
  phaseTimer = setTimeout(() => {
    if (skipped) return;
    splashPublisher.classList.add('hidden');
    splashLoading.classList.remove('hidden');

    const tips = I18N[lang].loadingTips;
    let pct = 0;
    loadingInterval = setInterval(() => {
      if (skipped) return;
      pct = Math.min(100, pct + 4 + Math.floor(Math.random() * 6));
      loadingBarFill.style.width = `${pct}%`;
      const tipIdx = Math.min(tips.length - 1, Math.floor((pct / 100) * tips.length));
      loadingStatusText.textContent = `${tips[tipIdx]} ${pct}%`;
      if (pct >= 100) {
        clearInterval(loadingInterval);
        setTimeout(finishSplash, 240);
      }
    }, 65);
  }, 1400);
}

function applyLanguage() {
  const dict = I18N[lang];
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.textContent = dict[key];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (dict[key]) el.placeholder = dict[key];
  });
  if (incomingChallenge) {
    challengeBanner.textContent = dict.challengeBanner(incomingChallenge);
  }
}

function renderAvatarPicker() {
  avatarPicker.innerHTML = '';
  AVATARS.forEach((av) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'avatar-chip' + (av === profile.avatar ? ' selected' : '');
    btn.textContent = av;
    btn.setAttribute('aria-label', av);
    btn.addEventListener('click', () => {
      audio.playButton();
      profile = savePlayerProfile(playerNameInput.value, av);
      renderAvatarPicker();
    });
    avatarPicker.appendChild(btn);
  });
}

function updateBestScoreUI() {
  menuBestScore.textContent = getBestScore().toLocaleString();
}

function updateSoundButtons() {
  const icon = audio.muted ? '🔇' : '🔊';
  soundBtns.forEach((b) => {
    b.textContent = icon;
    b.classList.toggle('muted-off', audio.muted);
  });
  musicBtns.forEach((b) => {
    b.textContent = audio.bgmEnabled && !audio.muted ? '🎵' : '🎶';
    b.classList.toggle('muted-off', !audio.bgmEnabled || audio.muted);
  });
}

function renderHud({ score, lives, maxLives, level, combo, fever }) {
  scoreDisplay.textContent = score.toLocaleString();
  if (score > prevHudScore) {
    scoreDisplay.classList.remove('score-pop');
    void scoreDisplay.offsetWidth;
    scoreDisplay.classList.add('score-pop');
  }
  prevHudScore = score;

  levelPill.textContent = `Lv.${level}`;
  appShell.classList.toggle('fever-active', Boolean(fever));

  // Hearts
  livesDisplay.innerHTML = '';
  livesDisplay.setAttribute('aria-label', `${lives} / ${maxLives}`);
  for (let i = 0; i < maxLives; i++) {
    const span = document.createElement('span');
    span.className = 'heart-icon' + (i >= lives ? ' lost' : '');
    span.textContent = '❤️';
    livesDisplay.appendChild(span);
  }

  // Combo / Fever pill
  if (combo >= 2) {
    comboBadge.classList.remove('hidden');
    comboBadge.classList.toggle('fever', fever);
    comboBadge.textContent = fever ? `🌈 FEVER x${combo}` : `✨ x${combo} COMBO`;
  } else {
    comboBadge.classList.add('hidden');
  }
}

function startGame() {
  audio.playButton();
  profile = savePlayerProfile(playerNameInput.value || (lang === 'tr' ? 'Oyuncu' : 'Player'), profile.avatar);
  menuScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  pauseModal.classList.add('hidden');
  hud.classList.remove('hidden');
  engine.start();
}

function handleGameOver(summary) {
  lastRunSummary = summary;
  hud.classList.add('hidden');

  const res = addScore({
    name: profile.name || (lang === 'tr' ? 'Oyuncu' : 'Player'),
    avatar: profile.avatar,
    score: summary.score,
    level: summary.level,
    maxCombo: summary.maxCombo,
    accuracy: summary.avgAccuracy,
  });
  lastEntryId = res.entryId || null;
  updateBestScoreUI();

  const rankInfo = getRankTitle(summary.score, lang);
  document.getElementById('rankEmoji').textContent = rankInfo.badge;
  document.getElementById('rankTitleText').textContent = rankInfo.title;
  document.getElementById('finalScore').textContent = summary.score.toLocaleString();
  document.getElementById('statAccuracy').textContent = `${summary.avgAccuracy}%`;
  document.getElementById('statPerfects').textContent = summary.perfects;
  document.getElementById('statCombo').textContent = summary.maxCombo;
  document.getElementById('statLevel').textContent = summary.level;

  document.getElementById('newBestBadge').classList.toggle('hidden', !res.isNewBest);
  gameOverScreen.classList.remove('hidden');
}

function renderLeaderboard() {
  const entries = loadLeaderboard();
  leaderboardList.innerHTML = '';
  const medals = ['🥇', '🥈', '🥉'];

  entries.slice(0, 15).forEach((entry, idx) => {
    const row = document.createElement('div');
    row.className = 'lb-row';
    if (idx === 0) row.classList.add('top-1');
    else if (idx === 1) row.classList.add('top-2');
    else if (idx === 2) row.classList.add('top-3');
    if (entry.id === lastEntryId) row.classList.add('highlight');

    const tag = entry.isChallenge ? ' · 🔗' : entry.isBot ? ' · 🤖' : '';
    row.innerHTML = `
      <div class="lb-rank">${medals[idx] || idx + 1}</div>
      <div class="lb-avatar">${entry.avatar || '🐱'}</div>
      <div class="lb-info">
        <div class="lb-name">${escapeHtml(entry.name)}${tag}</div>
        <div class="lb-meta">Lv.${entry.level || 1} · %${entry.accuracy || 0} · x${entry.maxCombo || 0}</div>
      </div>
      <div class="lb-score">${Number(entry.score).toLocaleString()}</div>
    `;
    leaderboardList.appendChild(row);
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2400);
}

async function shareChallenge() {
  if (!lastRunSummary) return;
  audio.playButton();
  const url = buildChallengeUrl({
    name: profile.name || (lang === 'tr' ? 'Oyuncu' : 'Player'),
    avatar: profile.avatar,
    score: lastRunSummary.score,
    level: lastRunSummary.level,
    maxCombo: lastRunSummary.maxCombo,
    accuracy: lastRunSummary.avgAccuracy,
  });
  const text = I18N[lang].shareText(profile, lastRunSummary);

  if (navigator.share) {
    try {
      await navigator.share({ title: 'bequick', text, url });
      return;
    } catch (_) {
      // Fall back to clipboard
    }
  }

  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    showToast(I18N[lang].copiedToast);
  } catch (_) {
    prompt('Link:', url);
  }
}

// ================= EVENTS =================
function bindEvents() {
  // Instant zero-delay touch/mouse tap on canvas (with exact tap coordinates for ripple FX!)
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    engine.handleTap(e.clientX - rect.left, e.clientY - rect.top);
  });

  // Keyboard support (Space / Enter to catch, Esc to pause)
  window.addEventListener('keydown', (e) => {
    if (document.activeElement === playerNameInput) return;
    if (e.code === 'Space' || e.code === 'Enter') {
      if (engine.state === 'playing') {
        e.preventDefault();
        engine.handleTap();
      }
    } else if (e.code === 'Escape') {
      if (engine.state === 'playing') {
        engine.pause();
        pauseModal.classList.remove('hidden');
      } else if (engine.state === 'paused') {
        pauseModal.classList.add('hidden');
        engine.resume();
      }
    }
  });

  playerNameInput.addEventListener('input', () => {
    profile = savePlayerProfile(playerNameInput.value, profile.avatar);
  });

  document.getElementById('playBtn').addEventListener('click', startGame);
  document.getElementById('playAgainBtn').addEventListener('click', startGame);

  document.getElementById('pauseBtn').addEventListener('click', () => {
    audio.playButton();
    engine.pause();
    pauseModal.classList.remove('hidden');
  });

  document.getElementById('resumeBtn').addEventListener('click', () => {
    audio.playButton();
    pauseModal.classList.add('hidden');
    engine.resume();
  });

  document.getElementById('restartFromPauseBtn').addEventListener('click', startGame);

  const goMenu = () => {
    audio.playButton();
    engine.stopToMenu();
    hud.classList.add('hidden');
    pauseModal.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    updateBestScoreUI();
    menuScreen.classList.remove('hidden');
  };

  document.getElementById('quitToMenuBtn').addEventListener('click', goMenu);
  document.getElementById('goMenuBtn').addEventListener('click', goMenu);

  // Modals
  document.getElementById('howToPlayBtn').addEventListener('click', () => {
    audio.playButton();
    howToPlayModal.classList.remove('hidden');
  });

  const openLeaderboard = () => {
    audio.playButton();
    renderLeaderboard();
    leaderboardModal.classList.remove('hidden');
  };

  document.getElementById('leaderboardBtn').addEventListener('click', openLeaderboard);
  document.getElementById('goLeaderboardBtn').addEventListener('click', openLeaderboard);

  document.getElementById('resetLbBtn').addEventListener('click', () => {
    audio.playButton();
    clearUserScores();
    lastEntryId = null;
    renderLeaderboard();
    updateBestScoreUI();
    showToast(I18N[lang].resetToast);
  });

  document.getElementById('shareScoreBtn').addEventListener('click', shareChallenge);

  document.querySelectorAll('.close-modal-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.playButton();
      const targetId = btn.getAttribute('data-close');
      document.getElementById(targetId).classList.add('hidden');
    });
  });

  // Sound & Music toggles
  soundBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.toggleMute();
      updateSoundButtons();
    });
  });

  musicBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.toggleBgm();
      updateSoundButtons();
    });
  });

  // Auto-pause if player switches tabs or locks phone
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && engine.state === 'playing') {
      engine.pause();
      pauseModal.classList.remove('hidden');
    }
  });

  // Language toggle (TR / EN)
  document.getElementById('langToggleBtn').addEventListener('click', () => {
    audio.playButton();
    lang = lang === 'tr' ? 'en' : 'tr';
    localStorage.setItem('bequick_lang', lang);
    engine.setLanguage(lang);
    applyLanguage();
  });
}

init();
