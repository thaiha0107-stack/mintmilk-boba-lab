/**
 * Smart Anti-Duplication Question Pool Engine (`src/utils/questionPool.js`)
 * - Synchronizes Walk-in Customers, Seated Customers, BobaGo Shipper, Endless Mode,
 *   and Menu Lab Unlock Challenges directly to the selected Study Focus Grade/Units.
 * - Uses the Global Anti-Repeat Question Registry (`questionRegistry.js`) so:
 *   1) Every question is tracked by its global `uniqueKey`.
 *   2) Questions never repeat across ANY game surface until 100% of the Unit pool is asked.
 *   3) Resetting a round enforces the 25-question Cooldown Window (`recent25Keys`).
 */
import { getAllQuestionsForSelection, getUnitsForGrade } from '../data/curriculum';
import {
  clearGlobalQuestionRegistry,
  drawFromGlobalRegistry,
  getQuestionRegistrySnapshot,
  getQuestionUniqueKey,
  markQuestionKeyCompleted,
  shuffleQuestionOptions,
} from './questionRegistry';

export function resetDailyUsedQuestions() {
  // Deliberately preserve `askedQuestionHistory`, `currentRoundAskedKeys`, and
  // `questionPoolQueue` across day transitions so Day N+1 does NOT repeat Day N's questions!
  return getQuestionRegistrySnapshot();
}

export function clearQuestionPool() {
  return clearGlobalQuestionRegistry();
}

export function markQuestionCompleted(questionOrId) {
  if (!questionOrId) return;
  if (typeof questionOrId === 'object') {
    const key = getQuestionUniqueKey(questionOrId);
    if (key) markQuestionKeyCompleted(key);
    if (questionOrId.id) markQuestionKeyCompleted(String(questionOrId.id));
    return;
  }
  markQuestionKeyCompleted(String(questionOrId));
}

/**
 * Draw `count` unique questions matching `{ grade, units, allowedTypes }`:
 * - Always draws from the full merged question bank of ALL Grade/Units ticked in Study Focus.
 * - Falls back to the grade's full built-in bank ONLY when no Study Focus Unit is selected
 *   (or the selected Units contain zero questions).
 */
export function drawQuestions({
  grade = 10,
  units = [1],
  count = 4,
  allowedTypes = null, // e.g. ['choice', 'fill'] or null for all
  mistakes = [],
  deckScope = 'cafe',
}) {
  const hasExplicitUnits = Array.isArray(units) && units.length > 0;
  const sortedUnits = hasExplicitUnits
    ? Array.from(
        new Set(units.map((u) => Number(u)).filter((u) => Number.isFinite(u) && u > 0))
      ).sort((a, b) => a - b)
    : [];

  // Primary pool: ALL questions across ALL ticked Study Focus Units
  let allInSelection =
    sortedUnits.length > 0 ? getAllQuestionsForSelection(grade, sortedUnits) : [];

  // Fallback bank ONLY if the player has not ticked any Unit (or selection is empty)
  let poolUnitTag = sortedUnits.length > 0 ? sortedUnits.join('-') : 'fallback';
  if (allInSelection.length === 0) {
    const gradeUnits = getUnitsForGrade(grade);
    allInSelection = gradeUnits.flatMap((u) => u.questions || []);
    poolUnitTag = 'fallback';
  }

  if (allInSelection.length === 0) return [];

  // Extract raw IDs & uniqueKeys from Poke's Mistake Notebook for gentle priority
  const mistakeKeys = new Set();
  for (const m of mistakes || []) {
    if (m?.questionData?.uniqueKey) {
      mistakeKeys.add(m.questionData.uniqueKey);
    }
    const rawId = String(m?.id || '')
      .replace(/^quiz-/, '')
      .replace(/^unlock-/, '')
      .replace(/^bobago-/, '')
      .replace(/^practice-/, '');
    if (rawId) mistakeKeys.add(rawId);
  }

  const typePool =
    Array.isArray(allowedTypes) && allowedTypes.length > 0
      ? allInSelection.filter((q) => allowedTypes.includes(q.type))
      : allInSelection;
  const candidatePool = typePool.length > 0 ? typePool : allInSelection;

  const typeTag =
    Array.isArray(allowedTypes) && allowedTypes.length > 0
      ? [...allowedTypes].sort().join('-')
      : 'all';
  // Share a unified Study Focus pool key per `(grade, units, typeTag)` across Café,
  // BobaGo, Endless, and Menu Lab while preserving global `askedQuestionHistory`!
  const poolKey = `study_${deckScope === 'menu_unlock' ? 'unlock' : 'main'}_g${grade}_u${poolUnitTag}_${typeTag}`;

  const { drawn } = drawFromGlobalRegistry({
    poolKey,
    items: candidatePool,
    count,
    fallbackSource: `g${grade}_u${poolUnitTag}`,
    preferredTypes: Array.isArray(allowedTypes) && allowedTypes.length > 1 ? allowedTypes : null,
    prioritizeRawIds: mistakeKeys,
    shuffleOptions: true,
  });

  return drawn.map((q) => shuffleQuestionOptions(q));
}

export function getUnitPoolStats(grade, unitNum) {
  const unitObj = getUnitsForGrade(grade).find((u) => u.unit === unitNum);
  if (!unitObj) return { total: 0, remaining: 0, availableToday: 0 };
  const reg = getQuestionRegistrySnapshot();
  const completedSet = new Set(reg.completedQuestionKeys || []);
  const askedRoundSet = new Set(reg.currentRoundAskedKeys || []);
  const total = unitObj.questions.length;
  const remaining = unitObj.questions.filter((q) => {
    const k = getQuestionUniqueKey(q);
    return !completedSet.has(k) && !completedSet.has(q.id);
  }).length;
  const availableToday = unitObj.questions.filter((q) => {
    const k = getQuestionUniqueKey(q);
    return !askedRoundSet.has(k);
  }).length;
  return { total, remaining, availableToday };
}
