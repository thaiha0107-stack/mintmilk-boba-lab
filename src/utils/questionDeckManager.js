/**
 * Fisher–Yates Shuffle Deck Manager (`questionDeckManager.js`)
 * Backed by the Global Anti-Repeat Question Registry (`questionRegistry.js`) so
 * every deck shares persistent `questionPoolQueue`, `askedQuestionHistory` (timestamps),
 * `uniqueKey` deduplication, and the 25-question Cooldown Window across modal cycles.
 */
import {
  clearGlobalQuestionRegistry,
  clearRegistryQueue,
  drawFromGlobalRegistry,
  fisherYatesShuffle,
  getQuestionRegistrySnapshot,
  getQuestionUniqueKey,
  markQuestionKeysAsked,
  saveGlobalRegistry,
  shuffleQuestionOptions,
} from './questionRegistry';

export { fisherYatesShuffle, shuffleQuestionOptions };

export function loadAllDecks() {
  return getQuestionRegistrySnapshot().questionPoolQueue || {};
}

export function saveAllDecks(decks) {
  const reg = getQuestionRegistrySnapshot();
  saveGlobalRegistry({
    ...reg,
    questionPoolQueue: decks && typeof decks === 'object' ? decks : {},
  });
}

export function clearAllDecks() {
  clearGlobalQuestionRegistry();
}

export function clearDeck(deckKey) {
  clearRegistryQueue(deckKey);
}

/**
 * Draw `count` unique items without replacement from `deckKey` via Global Registry.
 */
export function drawFromDeck(deckKey, items, count = 1, options = {}) {
  if (!Array.isArray(items) || items.length === 0 || count <= 0) {
    return {
      drawn: [],
      deckState: { remainingIds: [], usedQuestionIds: [], lastDrawnId: null },
    };
  }

  const {
    preferredTypes = null,
    prioritizeIds = null,
    shuffleOptions = true,
  } = options;

  const { drawn } = drawFromGlobalRegistry({
    poolKey: deckKey,
    items,
    count,
    fallbackSource: deckKey,
    preferredTypes,
    prioritizeRawIds: prioritizeIds,
    shuffleOptions,
  });

  const reg = getQuestionRegistrySnapshot();
  const remainingIds = reg.questionPoolQueue[deckKey] || [];
  const usedQuestionIds = reg.currentRoundAskedKeys || [];
  const lastDrawnId =
    reg.askedQuestionHistory.length > 0
      ? reg.askedQuestionHistory[reg.askedQuestionHistory.length - 1].uniqueKey
      : null;

  return {
    drawn,
    deckState: {
      remainingIds,
      usedQuestionIds,
      lastDrawnId,
    },
  };
}

/**
 * Record IDs/uniqueKeys as already asked in Global Registry & remove from `deckKey`'s queue.
 */
export function markDeckIdsUsed(deckKey, ids = []) {
  if (!Array.isArray(ids) || ids.length === 0) return;
  const cleanKeys = ids.map((id) => String(id || '').trim()).filter(Boolean);
  if (cleanKeys.length === 0) return;

  markQuestionKeysAsked(cleanKeys);

  if (deckKey) {
    const reg = getQuestionRegistrySnapshot();
    const prevQueue = reg.questionPoolQueue[deckKey];
    if (Array.isArray(prevQueue) && prevQueue.length > 0) {
      const markSet = new Set(cleanKeys);
      saveGlobalRegistry({
        ...reg,
        questionPoolQueue: {
          ...reg.questionPoolQueue,
          [deckKey]: prevQueue.filter((k) => !markSet.has(k)),
        },
      });
    }
  }
}

export function getDeckStats(deckKey, items = []) {
  const keys = Array.from(
    new Set(items.map((x) => getQuestionUniqueKey(x, deckKey)).filter(Boolean))
  );
  const total = keys.length;
  if (!deckKey || total === 0) return { total, remaining: total, used: 0 };

  const reg = getQuestionRegistrySnapshot();
  const askedSet = new Set(reg.currentRoundAskedKeys || []);
  const used = keys.filter((k) => askedSet.has(k)).length;
  const remaining = Math.max(0, total - used);
  return { total, remaining, used };
}
