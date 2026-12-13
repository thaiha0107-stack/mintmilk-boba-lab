/**
 * Global Anti-Repeat Question Registry (`src/utils/questionRegistry.js`)
 * - Assigns a globally unique key (`uniqueKey`) to every question:
 *   `${sourceFileOrUnit}_${questionId}_${questionText.slice(0, 30).trim()}`
 * - Deduplicates questions upon ingestion by `uniqueKey` and content signature.
 * - Maintains singleton in-memory + `localStorage` state (`questionPoolQueue`,
 *   `askedQuestionHistory` with timestamps, `currentRoundAskedKeys`, `completedQuestionKeys`)
 *   at the root application level so modal mount/unmount cycles NEVER reset queues.
 * - Enforces non-replacement drawing plus a strict 25-question Cooldown Window
 *   (`recent25Keys`) whenever a pool exhausts 100% and resets to a new round.
 */

const REGISTRY_STORAGE_KEY = 'mintmilk_global_question_registry_v1';
const STUDY_FOCUS_STORAGE_KEY = 'mintmilk_study_focus_v1';
const COOLDOWN_WINDOW_SIZE = 25;
const MAX_HISTORY_ENTRIES = 1500;

export function fisherYatesShuffle(arr) {
  const copy = Array.isArray(arr) ? [...arr] : [];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function shuffleQuestionOptions(item) {
  if (!item || typeof item !== 'object') return item;
  const clone = { ...item };
  if (Array.isArray(item.options) && item.options.length > 1) {
    clone.options = fisherYatesShuffle(item.options);
  }
  if (Array.isArray(item.wordBank) && item.wordBank.length > 1) {
    clone.wordBank = fisherYatesShuffle(item.wordBank);
  }
  if (Array.isArray(item.replies) && item.replies.length > 1) {
    clone.replies = fisherYatesShuffle(item.replies);
  }
  if (Array.isArray(item.pairs)) {
    clone.pairs = item.pairs.map((p) => ({ ...p }));
  }
  return clone;
}

/**
 * Derive global `uniqueKey` per spec:
 * `${sourceFileOrUnit}_${questionId}_${questionText.slice(0, 30).trim()}`
 */
export function buildQuestionUniqueKey(q, fallbackSource = '') {
  if (!q || typeof q !== 'object') return '';
  const sourceFileOrUnit = String(
    q.sourceFile ||
      q.sourceOrigin ||
      q.testId ||
      fallbackSource ||
      `g${q.grade || 10}_u${q.unit || 1}`
  ).trim();
  const questionId = String(q.questionNumber ?? q.id ?? '0').trim();
  const questionText = String(q.prompt || q.question || q.audioText || q.text || '')
    .replace(/\s+/g, ' ')
    .slice(0, 30)
    .trim();
  return `${sourceFileOrUnit}_${questionId}_${questionText}`;
}

export function getQuestionUniqueKey(q, fallbackSource = '') {
  if (!q || typeof q !== 'object') return '';
  if (typeof q.uniqueKey === 'string' && q.uniqueKey.trim()) {
    return q.uniqueKey.trim();
  }
  return buildQuestionUniqueKey(q, fallbackSource);
}

export function attachQuestionUniqueKey(q, fallbackSource = '') {
  if (!q || typeof q !== 'object') return q;
  const uniqueKey = getQuestionUniqueKey(q, fallbackSource);
  return q.uniqueKey === uniqueKey ? q : { ...q, uniqueKey };
}

export function buildContentSignature(q) {
  const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const answerVal = q?.answer || q?.text || '';
  const needsPassageQNum = Boolean(q?.passage) || q?.hasExplicitQuestionText === false;
  const extraNumber = needsPassageQNum && q?.questionNumber ? `|q${q.questionNumber}` : '';
  return `${q?.grade || 0}|${q?.unit || 0}|${q?.type || ''}|${norm(q?.prompt || q?.question || q?.text)}|${norm(answerVal)}${extraNumber}`;
}

/**
 * Deduplicate an array of questions by BOTH global `uniqueKey` and content signature.
 */
export function deduplicateQuestionPool(questions = [], fallbackSource = '') {
  if (!Array.isArray(questions) || questions.length === 0) return [];
  const seenKeys = new Set();
  const seenSigs = new Set();
  const result = [];

  for (const raw of questions) {
    if (!raw || typeof raw !== 'object') continue;
    const item = attachQuestionUniqueKey(raw, fallbackSource);
    const key = item.uniqueKey;
    const sig = buildContentSignature(item);
    if (!key || seenKeys.has(key) || seenSigs.has(sig)) continue;
    seenKeys.add(key);
    seenSigs.add(sig);
    result.push(item);
  }
  return result;
}

function createEmptyRegistry() {
  return {
    questionPoolQueue: {},
    askedQuestionHistory: [],
    currentRoundAskedKeys: [],
    completedQuestionKeys: [],
  };
}

let singletonRegistry = null;
const listeners = new Set();

function normalizeRegistryShape(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return createEmptyRegistry();
  }
  const questionPoolQueue =
    parsed.questionPoolQueue &&
    typeof parsed.questionPoolQueue === 'object' &&
    !Array.isArray(parsed.questionPoolQueue)
      ? { ...parsed.questionPoolQueue }
      : {};

  const askedQuestionHistory = Array.isArray(parsed.askedQuestionHistory)
    ? parsed.askedQuestionHistory
        .filter((e) => e && typeof e.uniqueKey === 'string' && e.uniqueKey.trim())
        .slice(-MAX_HISTORY_ENTRIES)
        .map((e) => ({
          uniqueKey: e.uniqueKey.trim(),
          timestamp: Number(e.timestamp) || Date.now(),
        }))
    : [];

  const currentRoundAskedKeys = Array.isArray(parsed.currentRoundAskedKeys)
    ? Array.from(
        new Set(
          parsed.currentRoundAskedKeys.filter((k) => typeof k === 'string' && k.trim())
        )
      )
    : [];

  const completedQuestionKeys = Array.isArray(parsed.completedQuestionKeys)
    ? Array.from(
        new Set(
          parsed.completedQuestionKeys.filter((k) => typeof k === 'string' && k.trim())
        )
      )
    : [];

  return {
    questionPoolQueue,
    askedQuestionHistory,
    currentRoundAskedKeys,
    completedQuestionKeys,
  };
}

export function loadGlobalRegistry() {
  if (singletonRegistry) return singletonRegistry;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(REGISTRY_STORAGE_KEY);
      if (raw) {
        singletonRegistry = normalizeRegistryShape(JSON.parse(raw));
        return singletonRegistry;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  singletonRegistry = createEmptyRegistry();
  return singletonRegistry;
}

function emitRegistryChange(state) {
  for (const fn of listeners) {
    try {
      fn(state);
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function saveGlobalRegistry(nextState) {
  const normalized = normalizeRegistryShape(nextState);
  singletonRegistry = normalized;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(REGISTRY_STORAGE_KEY, JSON.stringify(normalized));
    }
  } catch {
    // Ignore storage quota errors
  }
  emitRegistryChange(normalized);
  return normalized;
}

export function getQuestionRegistrySnapshot() {
  return loadGlobalRegistry();
}

export function subscribeQuestionRegistry(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function clearGlobalQuestionRegistry() {
  return saveGlobalRegistry(createEmptyRegistry());
}

export function clearRegistryQueue(poolKey) {
  if (!poolKey) return;
  const reg = loadGlobalRegistry();
  if (reg.questionPoolQueue[poolKey]) {
    const nextQueue = { ...reg.questionPoolQueue };
    delete nextQueue[poolKey];
    saveGlobalRegistry({
      ...reg,
      questionPoolQueue: nextQueue,
    });
  }
}

export function getRecentAskedKeys(limit = COOLDOWN_WINDOW_SIZE, regOverride = null) {
  const reg = regOverride || loadGlobalRegistry();
  const tail = reg.askedQuestionHistory.slice(-Math.max(0, limit));
  return tail.map((e) => e.uniqueKey);
}

export function markQuestionKeyCompleted(keyOrId) {
  if (!keyOrId) return;
  const normalized = String(keyOrId).trim();
  if (!normalized) return;
  const reg = loadGlobalRegistry();
  if (!reg.completedQuestionKeys.includes(normalized)) {
    saveGlobalRegistry({
      ...reg,
      completedQuestionKeys: [...reg.completedQuestionKeys, normalized],
    });
  }
}

export function markQuestionKeysAsked(keys = []) {
  if (!Array.isArray(keys) || keys.length === 0) return;
  const reg = loadGlobalRegistry();
  const now = Date.now();
  const cleanKeys = keys.map((k) => String(k || '').trim()).filter(Boolean);
  if (cleanKeys.length === 0) return;

  const nextRoundSet = new Set(reg.currentRoundAskedKeys);
  const nextHistory = [...reg.askedQuestionHistory];

  for (const key of cleanKeys) {
    nextRoundSet.add(key);
    nextHistory.push({ uniqueKey: key, timestamp: now });
  }

  saveGlobalRegistry({
    ...reg,
    askedQuestionHistory: nextHistory.slice(-MAX_HISTORY_ENTRIES),
    currentRoundAskedKeys: Array.from(nextRoundSet),
  });
}

/**
 * Persist and load Study Focus `{ grade, units }` so table customers,
 * BobaGo, Endless Mode, and Menu Lab stay locked to the ticked Study Focus units.
 */
export function loadStudyFocus(fallbackGrade = 10) {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STUDY_FOCUS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const grade = [10, 11, 12].includes(Number(parsed?.grade))
          ? Number(parsed.grade)
          : fallbackGrade;
        const units = Array.isArray(parsed?.units)
          ? Array.from(
              new Set(parsed.units.map((u) => Number(u)).filter((u) => Number.isFinite(u) && u > 0))
            ).sort((a, b) => a - b)
          : [1];
        return { grade, units: units.length > 0 ? units : [1] };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return { grade: fallbackGrade, units: [1] };
}

export function saveStudyFocus(grade, units) {
  const cleanGrade = [10, 11, 12].includes(Number(grade)) ? Number(grade) : 10;
  const cleanUnits = Array.isArray(units)
    ? Array.from(new Set(units.map((u) => Number(u)).filter((u) => Number.isFinite(u) && u > 0))).sort(
        (a, b) => a - b
      )
    : [];
  const payload = { grade: cleanGrade, units: cleanUnits };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STUDY_FOCUS_STORAGE_KEY, JSON.stringify(payload));
    }
  } catch {
    // Ignore quota errors
  }
  return payload;
}

function buildCooldownBlockedSet(poolKeys, historyList, cooldownCount = COOLDOWN_WINDOW_SIZE) {
  const recentAll = historyList.slice(-cooldownCount).map((e) => e.uniqueKey);
  const blocked = new Set(recentAll);

  // Check how many keys in this pool survive the 25-question cooldown
  let surviving = poolKeys.filter((k) => !blocked.has(k));
  if (surviving.length > 0) {
    return blocked;
  }

  // Tiny pool edge-case (poolKeys.length <= 25): exclude as many most-recent
  // pool keys as possible while leaving at least 1 oldest-asked candidate.
  const poolSet = new Set(poolKeys);
  const recentInPoolOrdered = [];
  const seen = new Set();
  for (let i = historyList.length - 1; i >= 0; i -= 1) {
    const k = historyList[i].uniqueKey;
    if (poolSet.has(k) && !seen.has(k)) {
      seen.add(k);
      recentInPoolOrdered.push(k);
    }
  }

  const maxBlock = Math.max(0, poolKeys.length - 1);
  return new Set(recentInPoolOrdered.slice(0, Math.min(cooldownCount, maxBlock)));
}

/**
 * Core non-replacement draw using Global Anti-Repeat Question Registry:
 * - Filters out ALL `uniqueKey`s already present in `currentRoundAskedKeys`
 * - Only resets the current round for this pool when 100% of items in the pool have been asked
 * - On round reset (and always when possible), strictly forbids drawing any key from `recent25Keys`
 */
export function drawFromGlobalRegistry({
  poolKey,
  items = [],
  count = 1,
  fallbackSource = '',
  preferredTypes = null,
  prioritizeRawIds = null,
  shuffleOptions = true,
} = {}) {
  if (!Array.isArray(items) || items.length === 0 || count <= 0) {
    return {
      drawn: [],
      remainingInQueue: 0,
      poolTotal: 0,
      didResetRound: false,
    };
  }

  const deduped = deduplicateQuestionPool(items, fallbackSource || poolKey);
  if (deduped.length === 0) {
    return {
      drawn: [],
      remainingInQueue: 0,
      poolTotal: 0,
      didResetRound: false,
    };
  }

  const itemByKey = new Map();
  const allKeys = [];
  for (const item of deduped) {
    itemByKey.set(item.uniqueKey, item);
    allKeys.push(item.uniqueKey);
  }
  const allKeySet = new Set(allKeys);

  const reg = loadGlobalRegistry();
  const askedRoundSet = new Set(reg.currentRoundAskedKeys);
  const historyList = [...reg.askedQuestionHistory];
  const nextQueues = { ...reg.questionPoolQueue };

  let queue = Array.isArray(nextQueues[poolKey])
    ? nextQueues[poolKey].filter((k) => allKeySet.has(k))
    : [];

  const prioRawSet =
    prioritizeRawIds instanceof Set
      ? prioritizeRawIds
      : Array.isArray(prioritizeRawIds)
      ? new Set(prioritizeRawIds.map((x) => String(x)))
      : null;

  const drawn = [];
  const drawnThisBatch = new Set();
  let didResetRound = false;

  for (let step = 0; step < count; step += 1) {
    const recent25Set = new Set(
      historyList.slice(-COOLDOWN_WINDOW_SIZE).map((e) => e.uniqueKey)
    );
    const notDrawnThisBatch =
      drawnThisBatch.size < allKeys.length
        ? allKeys.filter((k) => !drawnThisBatch.has(k))
        : allKeys;

    // 1. Primary eligibility: not asked in current round AND not in last 25 questions
    let eligibleKeys = notDrawnThisBatch.filter(
      (k) => !askedRoundSet.has(k) && !recent25Set.has(k)
    );

    // 2. If unasked items exist in current round, exclude recent25Keys whenever possible
    if (eligibleKeys.length === 0) {
      const unaskedKeys = notDrawnThisBatch.filter((k) => !askedRoundSet.has(k));
      if (unaskedKeys.length > 0) {
        const cooled = buildCooldownBlockedSet(unaskedKeys, historyList, COOLDOWN_WINDOW_SIZE);
        eligibleKeys = unaskedKeys.filter((k) => !cooled.has(k));
      } else {
        // 3. 100% of items in this pool have been asked -> reset current round for these keys
        //    and STRICTLY exclude recent25Keys!
        for (const k of allKeys) {
          askedRoundSet.delete(k);
        }
        didResetRound = true;
        const cooled = buildCooldownBlockedSet(
          notDrawnThisBatch,
          historyList,
          COOLDOWN_WINDOW_SIZE
        );
        eligibleKeys = notDrawnThisBatch.filter((k) => !cooled.has(k));
      }
    }

    const eligibleSet = new Set(eligibleKeys);

    // Keep existing queue items that remain eligible, append newly eligible items shuffled
    queue = queue.filter((k) => eligibleSet.has(k));
    const queuedSet = new Set(queue);
    const missingFromQueue = eligibleKeys.filter((k) => !queuedSet.has(k));
    if (missingFromQueue.length > 0) {
      queue = [...queue, ...fisherYatesShuffle(missingFromQueue)];
    }

    // Prioritize Mistake Notebook items inside current eligible queue
    if (prioRawSet && prioRawSet.size > 0) {
      const front = [];
      const rest = [];
      for (const k of queue) {
        const rawItem = itemByKey.get(k);
        const rawId = String(rawItem?.id || '');
        if (prioRawSet.has(k) || (rawId && prioRawSet.has(rawId))) {
          front.push(k);
        } else {
          rest.push(k);
        }
      }
      queue = [...front, ...rest];
    }

    if (queue.length === 0) break;

    let pickIdx = 0;
    if (Array.isArray(preferredTypes) && preferredTypes.length > 0) {
      const targetType = preferredTypes[step % preferredTypes.length];
      const matchIdx = queue.findIndex((k) => itemByKey.get(k)?.type === targetType);
      if (matchIdx !== -1) {
        pickIdx = matchIdx;
      }
    }

    const [chosenKey] = queue.splice(pickIdx, 1);
    if (!chosenKey) break;

    drawnThisBatch.add(chosenKey);
    askedRoundSet.add(chosenKey);
    historyList.push({ uniqueKey: chosenKey, timestamp: Date.now() });

    const rawItem = itemByKey.get(chosenKey);
    const outItem = shuffleOptions ? shuffleQuestionOptions(rawItem) : { ...rawItem };
    drawn.push(outItem);
  }

  nextQueues[poolKey] = queue;
  saveGlobalRegistry({
    ...reg,
    questionPoolQueue: nextQueues,
    askedQuestionHistory: historyList.slice(-MAX_HISTORY_ENTRIES),
    currentRoundAskedKeys: Array.from(askedRoundSet),
  });

  return {
    drawn,
    remainingInQueue: queue.length,
    poolTotal: allKeys.length,
    didResetRound,
  };
}
