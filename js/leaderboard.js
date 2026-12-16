/**
 * bequick — Local Leaderboard & Friend Challenge Link Manager
 * Works 100% statically on GitHub Pages via localStorage + shareable challenge URLs.
 */

const STORAGE_KEY = 'bequick_leaderboard_v1';
const PROFILE_KEY = 'bequick_player_v1';
const MAX_ENTRIES = 25;

// Cute starter rivals so the board feels lively on first visit
const SEED_SCORES = [
  { id: 'seed_1', name: 'MochiMaster', score: 4200, level: 5, maxCombo: 11, accuracy: 93, avatar: '🐱', isBot: true },
  { id: 'seed_2', name: 'ZıpzıpCan', score: 2950, level: 4, maxCombo: 8, accuracy: 89, avatar: '🐰', isBot: true },
  { id: 'seed_3', name: 'BobaKraliçe', score: 1900, level: 3, maxCombo: 6, accuracy: 85, avatar: '🧋', isBot: true },
  { id: 'seed_4', name: 'TostikBey', score: 1150, level: 2, maxCombo: 4, accuracy: 81, avatar: '🍞', isBot: true },
  { id: 'seed_5', name: 'PamukBulut', score: 650, level: 2, maxCombo: 3, accuracy: 78, avatar: '☁️', isBot: true },
];

export const AVATARS = [
  '🐱', '🐰', '🐻', '🐼', '🦊', '🐸', '🐥', '🦄',
  '🐙', '🦋', '⭐', '☁️', '🍓', '🧋', '🍞', '👑',
];

export function getPlayerProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        name: (parsed.name || '').slice(0, 16),
        avatar: parsed.avatar || '🐱',
      };
    }
  } catch (_) {}
  return { name: '', avatar: '🐱' };
}

export function savePlayerProfile(name, avatar) {
  const cleanName = (name || '').trim().slice(0, 16);
  const profile = { name: cleanName, avatar: avatar || '🐱' };
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  return profile;
}

export function loadLeaderboard() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.sort((a, b) => b.score - a.score);
      }
    }
  } catch (_) {}
  localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_SCORES));
  return [...SEED_SCORES];
}

export function getBestScore() {
  const list = loadLeaderboard().filter((e) => !e.isBot && !e.isChallenge);
  return list.length > 0 ? list[0].score : 0;
}

export function addScore({ name, avatar, score, level, maxCombo, accuracy }) {
  if (score <= 0) return { entries: loadLeaderboard(), isNewBest: false, rank: null };

  const prevBest = getBestScore();
  const isNewBest = score > prevBest;
  const entry = {
    id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: (name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu',
    avatar: avatar || '🐱',
    score,
    level,
    maxCombo,
    accuracy,
    date: Date.now(),
    isBot: false,
  };

  const list = loadLeaderboard();
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  const trimmed = list.slice(0, MAX_ENTRIES);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));

  const rank = trimmed.findIndex((e) => e.id === entry.id) + 1;
  return { entries: trimmed, isNewBest, rank: rank || null, entryId: entry.id };
}

export function clearUserScores() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_SCORES));
  return [...SEED_SCORES];
}

/**
 * Encode a friend challenge into a compact shareable URL (?c=...)
 */
export function buildChallengeUrl({ name, avatar, score, level, maxCombo, accuracy }) {
  const payload = { n: name || 'Oyuncu', a: avatar || '🐱', s: score, l: level, c: maxCombo, ac: accuracy };
  const json = JSON.stringify(payload);
  const b64 = btoa(unescape(encodeURIComponent(json)));
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('c', b64);
  return url.toString();
}

/**
 * Parse incoming ?c=... friend challenge link & add friend to local leaderboard if not already present
 */
export function parseIncomingChallenge() {
  try {
    const params = new URLSearchParams(window.location.search);
    const c = params.get('c');
    if (!c) return null;
    const json = decodeURIComponent(escape(atob(c)));
    const data = JSON.parse(json);
    if (!data || typeof data.s !== 'number') return null;

    const friendEntry = {
      id: `ch_${data.n}_${data.s}`,
      name: String(data.n || 'Arkadaş').slice(0, 16),
      avatar: String(data.a || '⚡'),
      score: Math.max(0, Math.round(data.s)),
      level: Math.max(1, Math.round(data.l || 1)),
      maxCombo: Math.max(0, Math.round(data.c || 0)),
      accuracy: Math.max(0, Math.min(100, Math.round(data.ac || 0))),
      isBot: false,
      isChallenge: true,
    };

    const list = loadLeaderboard();
    if (!list.some((e) => e.id === friendEntry.id)) {
      list.push(friendEntry);
      list.sort((a, b) => b.score - a.score);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_ENTRIES)));
    }
    return friendEntry;
  } catch (_) {
    return null;
  }
}

export function getRankTitle(score, lang = 'tr') {
  const isTR = lang === 'tr';
  if (score >= 5000) return { title: isTR ? 'Refleks Efsanesi ⚡' : 'Reflex Legend ⚡', badge: '👑' };
  if (score >= 3000) return { title: isTR ? 'Şimşek Mochi 🌟' : 'Lightning Mochi 🌟', badge: '⚡' };
  if (score >= 1800) return { title: isTR ? 'Süper Tavşan 🐰' : 'Turbo Bunny 🐰', badge: '🔥' };
  if (score >= 900) return { title: isTR ? 'Hızlı Pati 🐾' : 'Quick Paws 🐾', badge: '✨' };
  return { title: isTR ? 'Uykulu Kedi 😴' : 'Sleepy Kitty 😴', badge: '🌸' };
}
