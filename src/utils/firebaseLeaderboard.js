import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { normalizeGrade } from './storage';
import { resolveAvatarUrl } from './avatars';

export const LEADERBOARD_COLLECTION = 'leaderboard';
const DEVICE_LB_ID_KEY = 'mintmilk_device_lb_id_v1';

const firebaseConfig = {
  apiKey: 'AIzaSyAJ6vLK1CoRAg0uxk5FMTQfA40s5V4acco',
  authDomain: 'mintmilk-boba-lab.firebaseapp.com',
  projectId: 'mintmilk-boba-lab',
  storageBucket: 'mintmilk-boba-lab.firebasestorage.app',
  messagingSenderId: '300880009273',
  appId: '1:300880009273:web:f78c21875af16294c495e8',
};

let cachedDb = null;
const lastSyncedSignatures = new Map();

export function getLeaderboardDb() {
  if (typeof window === 'undefined') return null;
  if (cachedDb) return cachedDb;
  try {
    const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    cachedDb = getFirestore(app);
    return cachedDb;
  } catch {
    return null;
  }
}

function getOrCreateDeviceFallbackId() {
  const generated = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    if (typeof localStorage === 'undefined') return generated;
    const existing = localStorage.getItem(DEVICE_LB_ID_KEY);
    if (existing && existing.trim()) return existing.trim();
    localStorage.setItem(DEVICE_LB_ID_KEY, generated);
    return generated;
  } catch {
    return generated;
  }
}

/**
 * Resolve a globally unique, stable Firestore document ID for each student profile
 * so students on different devices never overwrite each other.
 */
export function resolveStudentLeaderboardId(progress) {
  const pid = String(progress?.profileId || '').trim();
  if (pid && pid !== 'prof-primary') {
    return pid;
  }
  return getOrCreateDeviceFallbackId();
}

/**
 * Sync the student's profile & highest score (`exp`, `coins`, `totalThreeStars`)
 * to Firestore `leaderboard` collection automatically when entering name or scoring.
 */
export async function syncStudentScoreToFirestore(progress, options = {}) {
  if (!progress || !progress.hasSeenOnboarding) return { synced: false, reason: 'not_onboarded' };
  const playerName = String(progress.playerName || '').trim();
  if (!playerName) return { synced: false, reason: 'missing_name' };

  const db = getLeaderboardDb();
  if (!db) return { synced: false, reason: 'no_db' };

  const docId = resolveStudentLeaderboardId(progress);
  const classCode = String(progress.classCode || '10A1').trim().toUpperCase() || '10A1';
  const grade = normalizeGrade(progress.grade, classCode);
  const avatar = resolveAvatarUrl(progress.avatar);
  const exp = Math.max(0, Number(progress.exp) || 0);
  const coins = Math.max(0, Number(progress.coins) || 0);
  const totalThreeStars = Math.max(0, Number(progress.totalThreeStars) || 0);

  const sig = `${docId}|${playerName}|${grade}|${classCode}|${avatar}|${exp}|${coins}|${totalThreeStars}`;
  if (!options.force && lastSyncedSignatures.get(docId) === sig) {
    return { synced: false, reason: 'unchanged' };
  }
  lastSyncedSignatures.set(docId, sig);

  try {
    const docRef = doc(db, LEADERBOARD_COLLECTION, docId);
    let existing = null;
    try {
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        existing = snap.data();
      }
    } catch {
      // Proceed with direct merge write if offline/read fails
    }

    const bestExp = existing ? Math.max(Number(existing.exp) || 0, exp) : exp;
    const bestCoins = existing ? Math.max(Number(existing.coins) || 0, coins) : coins;
    const bestThreeStars = existing
      ? Math.max(Number(existing.totalThreeStars) || 0, totalThreeStars)
      : totalThreeStars;

    await setDoc(
      docRef,
      {
        id: docId,
        profileId: docId,
        playerName,
        grade,
        classCode,
        avatar,
        exp: bestExp,
        coins: bestCoins,
        totalThreeStars: bestThreeStars,
        updatedAt: serverTimestamp(),
        updatedAtMs: Date.now(),
      },
      { merge: true }
    );

    return { synced: true, docId, exp: bestExp, coins: bestCoins };
  } catch (err) {
    // Allow future retry if write failed
    if (lastSyncedSignatures.get(docId) === sig) {
      lastSyncedSignatures.delete(docId);
    }
    return { synced: false, reason: 'error', error: err };
  }
}

/**
 * Subscribe to real-time top leaderboard updates from Firestore `leaderboard` collection.
 */
export function subscribeLiveLeaderboard(onEntries, onError, maxEntries = 100) {
  const db = getLeaderboardDb();
  if (!db) {
    onError?.(new Error('Firestore is unavailable in this environment.'));
    return () => {};
  }

  try {
    const q = query(
      collection(db, LEADERBOARD_COLLECTION),
      orderBy('exp', 'desc'),
      limit(maxEntries)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() || {};
          const classCode = String(data.classCode || '10A1').trim().toUpperCase() || '10A1';
          const grade = normalizeGrade(data.grade, classCode);
          list.push({
            id: docSnap.id,
            profileId: data.profileId || docSnap.id,
            playerName: String(data.playerName || 'Mint Barista').trim() || 'Mint Barista',
            grade,
            classCode,
            avatar: resolveAvatarUrl(data.avatar),
            exp: Math.max(0, Number(data.exp) || 0),
            coins: Math.max(0, Number(data.coins) || 0),
            totalThreeStars: Math.max(0, Number(data.totalThreeStars) || 0),
            updatedAtMs: Number(data.updatedAtMs) || 0,
          });
        });
        list.sort((a, b) => (b.exp - a.exp) || (b.coins - a.coins));
        onEntries?.(list);
      },
      (err) => {
        onError?.(err);
      }
    );

    return unsubscribe;
  } catch (err) {
    onError?.(err);
    return () => {};
  }
}
