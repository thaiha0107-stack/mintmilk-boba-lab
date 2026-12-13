import {
  RANKS,
  TOTAL_SEASON_DAYS,
  STARTER_TEA_IDS,
  STARTER_TOPPING_IDS,
  MAX_MORNING_UNLOCK_ATTEMPTS,
} from '../types/game';
import { ECONOMY_CONFIG } from '../config/pricingConfig';
import { DEFAULT_AVATAR, resolveAvatarUrl } from './avatars';
import {
  TEA_MILESTONE_RULES,
  TOPPING_MILESTONE_RULES,
  collectEligibleNewTeas,
  collectEligibleNewToppings,
} from './teaProgression';

const STORAGE_KEY = 'mintmilk_boba_lab_rpg_v2';
const PROFILES_KEY = 'mintmilk_profiles_v2';
const LEADERBOARD_KEY = 'mintmilk_leaderboard_v2';
const LEGACY_CACHE_KEYS = [
  'mintmilk_boba_lab_rpg_v1',
  'mintmilk_profiles_v1',
  'mintmilk_leaderboard_v1',
  'mintmilk_order_queue',
  'mintmilk_orders_v1',
];

export function clearLegacyOrderCaches() {
  try {
    LEGACY_CACHE_KEYS.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Ignore storage errors
  }
}

export function genProfileId() {
  return `prof_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function inferGradeFromClassCode(classCode) {
  const str = String(classCode || '').trim();
  if (str.startsWith('12')) return 12;
  if (str.startsWith('11')) return 11;
  return 10;
}

export function normalizeGrade(grade, classCode) {
  const num = Number(grade);
  if (num === 10 || num === 11 || num === 12) return num;
  return inferGradeFromClassCode(classCode);
}

export const DEFAULT_INVENTORY = {
  cups: 6,
  tea: 6,
  syrup: 6,
  ice: 6,
  toppingBatches: [{ qty: 6, boughtDay: 1, expiresAfterDay: 3 }],
};

export const DEFAULT_PROGRESS = {
  saveVersion: 5,
  profileId: null,
  playerName: 'Mint Barista',
  grade: 10,
  classCode: '10A1',
  avatar: DEFAULT_AVATAR,
  coins: ECONOMY_CONFIG.startingCoins,
  loanDebt: 0,
  exp: 0,
  unlockProgressPoints: 0,
  qualifiedSets: 0,
  unlockedTables: 2,
  currentDay: 1,
  completedDays: [],
  mode: 'season', // 'season' | 'endless'
  inventory: DEFAULT_INVENTORY,
  unlockedTeas: [...STARTER_TEA_IDS],
  unlockedToppings: [...STARTER_TOPPING_IDS],
  upgrades: {
    hintLamp: false,
    goldenTap: false,
    neonSign: false,
  },
  decorations: [],
  ownedDecor: [],
  placedDecor: [],
  ownedThemes: ['classic'],
  activeTheme: 'classic',
  morningUnlockAttemptsLeft: MAX_MORNING_UNLOCK_ATTEMPTS,
  reputation: 100,
  mistakes: [],
  resolvedMistakesCount: 0,
  totalServed: 0,
  totalThreeStars: 0,
  bestAnswerStreak: 0,
  selfLearningSessionsCompleted: 0,
  examTestRecords: {},
  duoOrdersCompleted: 0,
  bobaGoDeliveriesCompleted: 0,
  soundEnabled: true,
  hasSeenOnboarding: false,
};

export function getTotalToppingsCount(inventory) {
  const batches = inventory?.toppingBatches || [];
  return batches.reduce((sum, b) => sum + Math.max(0, b.qty || 0), 0);
}

export function getExpiringSoonToppingsCount(inventory, activeDay) {
  const batches = inventory?.toppingBatches || [];
  return batches
    .filter((b) => b.qty > 0 && b.expiresAfterDay - activeDay <= 1)
    .reduce((sum, b) => sum + b.qty, 0);
}

export function pruneExpiredToppings(inventory, activeDay) {
  const batches = inventory?.toppingBatches || [];
  let expiredQty = 0;
  const freshBatches = [];
  for (const b of batches) {
    if (b.qty <= 0) continue;
    if (activeDay >= b.expiresAfterDay) {
      expiredQty += b.qty;
    } else {
      freshBatches.push(b);
    }
  }
  return {
    expiredQty,
    inventory: {
      ...inventory,
      toppingBatches: freshBatches,
    },
  };
}

export function consumeToppingsFIFO(toppingBatches, count) {
  let remaining = count;
  const next = [];
  for (const b of toppingBatches || []) {
    if (b.qty <= 0) continue;
    if (remaining <= 0) {
      next.push(b);
      continue;
    }
    const take = Math.min(b.qty, remaining);
    remaining -= take;
    if (b.qty - take > 0) {
      next.push({ ...b, qty: b.qty - take });
    }
  }
  return next;
}

function normalizeLoadedProgress(parsed) {
  const isPhase1Save = !parsed.saveVersion || parsed.saveVersion < 2;
  const needsTeaProgressionMigration = !parsed.saveVersion || parsed.saveVersion < 4;
  const needsToppingProgressionMigration = !parsed.saveVersion || parsed.saveVersion < 5;
  const migratedCoins = isPhase1Save
    ? Math.max(ECONOMY_CONFIG.startingCoins, (Number(parsed.coins) || 80) * 1000)
    : Number(parsed.coins ?? ECONOMY_CONFIG.startingCoins);
  const classCode = String(parsed.classCode || '10A1').trim().toUpperCase() || '10A1';
  const grade = normalizeGrade(parsed.grade, classCode);
  const currentDay = Math.min(TOTAL_SEASON_DAYS, Math.max(1, Number(parsed.currentDay) || 1));

  const rawLegacyDecor = Array.isArray(parsed.decorations) ? parsed.decorations : [];
  const ownedDecor = Array.isArray(parsed.ownedDecor)
    ? Array.from(new Set([...parsed.ownedDecor, ...rawLegacyDecor]))
    : Array.from(new Set(rawLegacyDecor));
  const placedDecor = Array.isArray(parsed.placedDecor)
    ? Array.from(new Set(parsed.placedDecor.filter((id) => ownedDecor.includes(id))))
    : [...ownedDecor];

  const baseNormalized = {
    ...DEFAULT_PROGRESS,
    ...parsed,
    saveVersion: 5,
    profileId: parsed.profileId || (parsed.hasSeenOnboarding ? 'prof-primary' : null),
    grade,
    classCode,
    avatar: resolveAvatarUrl(parsed.avatar),
    coins: migratedCoins,
    loanDebt: Number(parsed.loanDebt) || 0,
    unlockProgressPoints: Math.max(0, Number(parsed.unlockProgressPoints) || 0),
    qualifiedSets: Math.max(0, Number(parsed.qualifiedSets) || 0),
    unlockedTables: Math.min(4, Math.max(2, Number(parsed.unlockedTables) || 2)),
    currentDay,
    completedDays: Array.isArray(parsed.completedDays) ? parsed.completedDays : [],
    inventory: parsed.inventory?.toppingBatches
      ? parsed.inventory
      : DEFAULT_INVENTORY,
    bestAnswerStreak: Math.max(0, Number(parsed.bestAnswerStreak) || 0),
    selfLearningSessionsCompleted: Math.max(0, Number(parsed.selfLearningSessionsCompleted) || 0),
    examTestRecords:
      parsed.examTestRecords && typeof parsed.examTestRecords === 'object' && !Array.isArray(parsed.examTestRecords)
        ? parsed.examTestRecords
        : {},
    duoOrdersCompleted: Math.max(0, Number(parsed.duoOrdersCompleted) || 0),
    bobaGoDeliveriesCompleted: Math.max(0, Number(parsed.bobaGoDeliveriesCompleted) || 0),
    unlockedToppings: Array.isArray(parsed.unlockedToppings)
      ? Array.from(new Set([...STARTER_TOPPING_IDS, ...parsed.unlockedToppings]))
      : [...STARTER_TOPPING_IDS],
    upgrades: {
      ...DEFAULT_PROGRESS.upgrades,
      ...(parsed.upgrades || {}),
    },
    decorations: placedDecor,
    ownedDecor,
    placedDecor,
    ownedThemes: Array.isArray(parsed.ownedThemes)
      ? Array.from(new Set(['classic', ...parsed.ownedThemes]))
      : ['classic'],
    activeTheme:
      typeof parsed.activeTheme === 'string' && parsed.activeTheme.trim()
        ? parsed.activeTheme.trim()
        : 'classic',
    reputation:
      typeof parsed.reputation === 'number'
        ? Math.min(100, Math.max(0, parsed.reputation))
        : 100,
    mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
    resolvedMistakesCount: Number(parsed.resolvedMistakesCount) || 0,
    morningUnlockAttemptsLeft:
      typeof parsed.morningUnlockAttemptsLeft === 'number'
        ? parsed.morningUnlockAttemptsLeft
        : MAX_MORNING_UNLOCK_ATTEMPTS,
  };

  if (needsTeaProgressionMigration) {
    // Re-seed from strictly the 2 Day-1 starter teas, preserving specialty challenge unlocks on Day 2+
    const preservedNonMilestone = currentDay >= 2 && Array.isArray(parsed.unlockedTeas)
      ? parsed.unlockedTeas.filter((id) => !TEA_MILESTONE_RULES[id])
      : [];
    const { nextUnlockedTeas } = collectEligibleNewTeas({
      ...baseNormalized,
      unlockedTeas: Array.from(new Set([...STARTER_TEA_IDS, ...preservedNonMilestone])),
    });
    baseNormalized.unlockedTeas = nextUnlockedTeas;
  } else {
    const rawTeas = Array.isArray(parsed.unlockedTeas)
      ? Array.from(new Set([...STARTER_TEA_IDS, ...parsed.unlockedTeas]))
      : [...STARTER_TEA_IDS];
    const { nextUnlockedTeas } = collectEligibleNewTeas({
      ...baseNormalized,
      unlockedTeas: rawTeas,
    });
    baseNormalized.unlockedTeas = nextUnlockedTeas;
  }

  if (needsToppingProgressionMigration) {
    const { nextUnlockedToppings } = collectEligibleNewToppings({
      ...baseNormalized,
      unlockedToppings: [...STARTER_TOPPING_IDS],
    });
    baseNormalized.unlockedToppings = nextUnlockedToppings;
  } else {
    const rawToppings = Array.isArray(parsed.unlockedToppings)
      ? Array.from(new Set([...STARTER_TOPPING_IDS, ...parsed.unlockedToppings]))
      : [...STARTER_TOPPING_IDS];
    const { nextUnlockedToppings } = collectEligibleNewToppings({
      ...baseNormalized,
      unlockedToppings: rawToppings,
    });
    baseNormalized.unlockedToppings = nextUnlockedToppings;
  }

  return baseNormalized;
}

export function hasExistingSaveData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(
      parsed &&
        (parsed.hasSeenOnboarding ||
          parsed.exp > 0 ||
          parsed.currentDay > 1 ||
          parsed.totalServed > 0 ||
          (parsed.playerName && parsed.playerName !== 'Mint Barista'))
    );
  } catch {
    return false;
  }
}

export function loadProgress() {
  clearLegacyOrderCaches();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw);
    return normalizeLoadedProgress(parsed);
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

/**
 * Add or increment an English mistake in Poke's Mistake Notebook
 */
export function recordMistakeInList(mistakes, newMistake) {
  const existing = (mistakes || []).find((m) => m.id === newMistake.id);
  if (existing) {
    return mistakes.map((m) =>
      m.id === newMistake.id
        ? {
            ...m,
            wrongCount: (m.wrongCount || 1) + 1,
            lastWrongAt: Date.now(),
          }
        : m
    );
  }
  return [
    {
      ...newMistake,
      wrongCount: 1,
      lastWrongAt: Date.now(),
    },
    ...(mistakes || []),
  ];
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetProgress() {
  clearLegacyOrderCaches();
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(PROFILES_KEY);
    localStorage.removeItem(LEADERBOARD_KEY);
  } catch {
    // Ignore
  }
  return { ...DEFAULT_PROGRESS };
}

export function getRankInfo(exp) {
  let current = RANKS[0];
  let next = RANKS[1] || null;
  for (let i = 0; i < RANKS.length; i++) {
    if (exp >= RANKS[i].minExp) {
      current = RANKS[i];
      next = RANKS[i + 1] || null;
    }
  }
  const prevMin = current.minExp;
  const nextMin = next ? next.minExp : current.minExp;
  const pct = next
    ? Math.min(100, Math.round(((exp - prevMin) / (nextMin - prevMin)) * 100))
    : 100;

  return { current, next, pct };
}

/**
 * UTF-8 safe Save Code export/import including playerName, grade, classCode, avatar, and full progress.
 */
export function exportSaveCode(progress) {
  try {
    const payload = {
      ...progress,
      hasSeenOnboarding: true,
    };
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return `MMBL1:${btoa(binary)}`;
  } catch {
    return '';
  }
}

export function importSaveCode(codeStr) {
  const trimmed = String(codeStr || '').trim();
  if (!trimmed.startsWith('MMBL1:')) {
    throw new Error('Invalid Save Code format (must start with MMBL1:).');
  }
  const b64 = trimmed.slice(6).trim();
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const json = new TextDecoder().decode(bytes);
  const parsed = JSON.parse(json);
  const normalized = normalizeLoadedProgress({ ...parsed, hasSeenOnboarding: true });
  saveProgress(normalized);
  upsertLeaderboardEntry(normalized);
  return normalized;
}

const SAMPLE_LEADERBOARD_ROSTER = [
  { id: 'npc-10-1', playerName: 'Bao Ngoc', grade: 10, classCode: '10A1', avatar: '/avatars/avatar-3.png', exp: 340, coins: 245000, totalThreeStars: 14 },
  { id: 'npc-10-2', playerName: 'Minh Khoi', grade: 10, classCode: '10A1', avatar: '/avatars/avatar-8.png', exp: 210, coins: 188000, totalThreeStars: 9 },
  { id: 'npc-10-3', playerName: 'Gia Han', grade: 10, classCode: '10A2', avatar: '/avatars/avatar-12.png', exp: 145, coins: 142000, totalThreeStars: 6 },
  { id: 'npc-10-4', playerName: 'Tuan Kiet', grade: 10, classCode: '10A3', avatar: '/avatars/avatar-17.png', exp: 80, coins: 112000, totalThreeStars: 4 },
  { id: 'npc-11-1', playerName: 'Thao Vy', grade: 11, classCode: '11A1', avatar: '/avatars/avatar-5.png', exp: 420, coins: 310000, totalThreeStars: 18 },
  { id: 'npc-11-2', playerName: 'Hoang Nam', grade: 11, classCode: '11A2', avatar: '/avatars/avatar-14.png', exp: 275, coins: 205000, totalThreeStars: 11 },
  { id: 'npc-11-3', playerName: 'Khanh Linh', grade: 11, classCode: '11A3', avatar: '/avatars/avatar-21.png', exp: 160, coins: 156000, totalThreeStars: 7 },
  { id: 'npc-12-1', playerName: 'Phuong Anh', grade: 12, classCode: '12A1', avatar: '/avatars/avatar-7.png', exp: 580, coins: 410000, totalThreeStars: 24 },
  { id: 'npc-12-2', playerName: 'Duc Minh', grade: 12, classCode: '12A2', avatar: '/avatars/avatar-19.png', exp: 360, coins: 268000, totalThreeStars: 15 },
  { id: 'npc-12-3', playerName: 'Thanh Truc', grade: 12, classCode: '12A3', avatar: '/avatars/avatar-25.png', exp: 195, coins: 175000, totalThreeStars: 8 },
];

export function loadLeaderboardEntries() {
  try {
    const raw = localStorage.getItem(LEADERBOARD_KEY);
    const saved = raw ? JSON.parse(raw) : [];
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function loadSavedProfiles() {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const safeList = Array.isArray(list) ? list : [];
    if (safeList.length === 0) {
      const active = loadProgress();
      if (active.hasSeenOnboarding) {
        const seeded = {
          profileId: active.profileId || 'prof-primary',
          playerName: active.playerName,
          grade: normalizeGrade(active.grade, active.classCode),
          classCode: active.classCode,
          avatar: resolveAvatarUrl(active.avatar),
          exp: Number(active.exp) || 0,
          coins: Number(active.coins) || 0,
          currentDay: Number(active.currentDay) || 1,
          updatedAt: Date.now(),
          snapshot: { ...active, profileId: active.profileId || 'prof-primary' },
        };
        localStorage.setItem(PROFILES_KEY, JSON.stringify([seeded]));
        return [seeded];
      }
    }
    return safeList.map((p) => ({
      ...p,
      avatar: resolveAvatarUrl(p.avatar),
      grade: normalizeGrade(p.grade, p.classCode),
    }));
  } catch {
    return [];
  }
}

export function upsertProfileSnapshot(progress) {
  if (!progress || !progress.hasSeenOnboarding) return [];
  try {
    const profileId = progress.profileId || 'prof-primary';
    const nextProgress = {
      ...progress,
      profileId,
      grade: normalizeGrade(progress.grade, progress.classCode),
      avatar: resolveAvatarUrl(progress.avatar),
    };
    const existing = loadSavedProfiles().filter((p) => p.profileId !== profileId);
    const entry = {
      profileId,
      playerName: nextProgress.playerName,
      grade: nextProgress.grade,
      classCode: nextProgress.classCode,
      avatar: nextProgress.avatar,
      exp: Number(nextProgress.exp) || 0,
      coins: Number(nextProgress.coins) || 0,
      currentDay: Number(nextProgress.currentDay) || 1,
      updatedAt: Date.now(),
      snapshot: nextProgress,
    };
    const updated = [entry, ...existing].slice(0, 12);
    localStorage.setItem(PROFILES_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}

export function switchToProfile(profileId) {
  const profiles = loadSavedProfiles();
  const target = profiles.find((p) => p.profileId === profileId);
  if (!target?.snapshot) return null;
  const normalized = normalizeLoadedProgress({
    ...target.snapshot,
    profileId: target.profileId,
    hasSeenOnboarding: true,
  });
  saveProgress(normalized);
  upsertLeaderboardEntry(normalized);
  return normalized;
}

export function createFreshProfileProgress({ playerName, grade, classCode, avatar }) {
  const profileId = genProfileId();
  const fresh = normalizeLoadedProgress({
    ...DEFAULT_PROGRESS,
    profileId,
    playerName: String(playerName || '').trim() || 'Mint Barista',
    grade: normalizeGrade(grade, classCode),
    classCode: String(classCode || `${grade || 10}A1`).trim().toUpperCase(),
    avatar: resolveAvatarUrl(avatar),
    hasSeenOnboarding: true,
  });
  saveProgress(fresh);
  upsertProfileSnapshot(fresh);
  upsertLeaderboardEntry(fresh);
  return fresh;
}

export function deleteSavedProfile(profileId) {
  try {
    const remaining = loadSavedProfiles().filter((p) => p.profileId !== profileId);
    localStorage.setItem(PROFILES_KEY, JSON.stringify(remaining));
    const lb = loadLeaderboardEntries().filter((e) => e.id !== `local-${profileId}`);
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(lb));
    return remaining;
  } catch {
    return [];
  }
}

export function upsertLeaderboardEntry(progress) {
  if (!progress || !progress.hasSeenOnboarding) return;
  try {
    const name = String(progress.playerName || '').trim();
    if (!name) return;
    const pid = progress.profileId || 'prof-primary';
    const entryId = `local-${pid}`;
    const classCode = String(progress.classCode || '10A1').trim().toUpperCase() || '10A1';
    const grade = normalizeGrade(progress.grade, classCode);
    const avatar = resolveAvatarUrl(progress.avatar);
    const entry = {
      id: entryId,
      profileId: pid,
      playerName: name,
      grade,
      classCode,
      avatar,
      exp: Number(progress.exp) || 0,
      coins: Number(progress.coins) || 0,
      totalThreeStars: Number(progress.totalThreeStars) || 0,
      updatedAt: Date.now(),
    };
    const existing = loadLeaderboardEntries().filter(
      (e) => e.id !== entryId && e.id !== 'local-player'
    );
    const next = [entry, ...existing].slice(0, 30);
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCombinedLeaderboard(currentProgress) {
  const localSaved = loadLeaderboardEntries();
  const activePid = currentProgress?.profileId || 'prof-primary';
  const activeEntryId = `local-${activePid}`;
  const hasLocal = localSaved.some((e) => e.id === activeEntryId || e.id === 'local-player');
  const merged = [...localSaved];
  if (!hasLocal && currentProgress) {
    merged.push({
      id: activeEntryId,
      profileId: activePid,
      playerName: currentProgress.playerName || 'Mint Barista',
      grade: normalizeGrade(currentProgress.grade, currentProgress.classCode),
      classCode: String(currentProgress.classCode || '10A1').toUpperCase(),
      avatar: resolveAvatarUrl(currentProgress.avatar),
      exp: Number(currentProgress.exp) || 0,
      coins: Number(currentProgress.coins) || 0,
      totalThreeStars: Number(currentProgress.totalThreeStars) || 0,
    });
  }
  const combined = [
    ...merged.map((e) => ({
      ...e,
      isCurrentPlayer: e.id === activeEntryId || e.id === 'local-player',
      avatar: resolveAvatarUrl(e.avatar),
    })),
    ...SAMPLE_LEADERBOARD_ROSTER.map((e) => ({
      ...e,
      isCurrentPlayer: false,
      avatar: resolveAvatarUrl(e.avatar),
    })),
  ];
  return combined.sort((a, b) => (b.exp - a.exp) || (b.coins - a.coins));
}
