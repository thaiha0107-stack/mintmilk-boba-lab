import {
  CUSTOMERS,
  CUSTOMER_PROFILES,
  REGULAR_CUSTOMER_IDS,
  VIP_CUSTOMER_IDS,
} from './customers';
import { GRADE_10_UNITS } from './grade10';
import { GRADE_11_UNITS } from './grade11';
import { GRADE_12_UNITS } from './grade12';
import {
  deduplicateQuestions,
  getCsvQuestionsCache,
  loadTeacherQuestions,
} from '../utils/questionBankStore';
import {
  fisherYatesShuffle,
  shuffleQuestionOptions,
} from '../utils/questionDeckManager';
import {
  attachQuestionUniqueKey,
  deduplicateQuestionPool,
} from '../utils/questionRegistry';
import {
  CUP_SIZES,
  ICE_LEVELS,
  STARTER_TEA_IDS,
  STARTER_TOPPING_IDS,
  SUGAR_LEVELS,
  TEA_FLAVORS,
  TOPPINGS,
} from '../types/game';

export const CURRICULUM_BY_GRADE = {
  10: GRADE_10_UNITS,
  11: GRADE_11_UNITS,
  12: GRADE_12_UNITS,
};

// Keep SEASON_DAYS mapped to Grade 10 day story metadata (Day 1..10 customers & events)
export const SEASON_DAYS = GRADE_10_UNITS.map((u, idx) => ({
  day: idx + 1,
  unit: u.unit,
  title: u.title,
  grammarFocus: u.grammarFocus,
  customers: [
    ['17', '01', '04', '11'],
    ['03', '02', '05', '16'],
    ['07', '06', '19', '09'],
    ['10', '15', '14', '20'],
    ['17', '13', '08', '01'],
    ['04', '19', '11', '05'],
    ['02', '07', '20', '03'],
    ['15', '14', '09', '16'],
    ['06', '13', '10', '08'],
    ['12', '12', '12', '12'],
  ][idx],
  questions: u.questions,
}));

export function getUnitsForGrade(grade = 10) {
  const baseUnits = CURRICULUM_BY_GRADE[grade] || GRADE_10_UNITS;
  const csvAll = getCsvQuestionsCache();
  const teacherAll = loadTeacherQuestions();

  const knownUnitNums = new Set(baseUnits.map((u) => u.unit));
  const extraUnits = Array.from(
    new Set(
      [...csvAll, ...teacherAll]
        .filter((q) => q.grade === grade && !knownUnitNums.has(q.unit))
        .map((q) => q.unit)
    )
  )
    .sort((a, b) => a - b)
    .map((unitNum) => ({
      unit: unitNum,
      title: `Unit ${unitNum}`,
      grammarFocus: 'Custom CSV Pack',
      questions: [],
    }));

  const combinedUnits = [...baseUnits, ...extraUnits];

  return combinedUnits.map((u) => {
    const csvForUnit = csvAll.filter((q) => q.grade === grade && q.unit === u.unit);
    const teacherForUnit = teacherAll.filter((q) => q.grade === grade && q.unit === u.unit);

    // If CSV exists for this (grade, unit), use CSV + Teacher pasted questions (deduped);
    // otherwise use built-in fallback + Teacher pasted questions (deduped).
    const rawPool =
      csvForUnit.length > 0
        ? [...csvForUnit, ...teacherForUnit]
        : [...u.questions, ...teacherForUnit];

    const sourceTag = csvForUnit.length > 0 ? `csv_g${grade}_u${u.unit}` : `builtin_g${grade}_u${u.unit}`;
    const taggedRaw = rawPool.map((q) =>
      attachQuestionUniqueKey(
        {
          ...q,
          grade,
          unit: u.unit,
          unitTitle: u.title,
          sourceOrigin: q.sourceOrigin || sourceTag,
        },
        sourceTag
      )
    );

    const mergedQuestions = deduplicateQuestionPool(deduplicateQuestions(taggedRaw), sourceTag);

    return {
      ...u,
      hasCsvSource: csvForUnit.length > 0,
      questions: mergedQuestions,
    };
  });
}

export function getAllQuestionsForSelection(grade = 10, units = [1]) {
  if (!Array.isArray(units) || units.length === 0) return [];
  const gradeUnits = getUnitsForGrade(grade);
  const unitSet = new Set(units.map((u) => Number(u)).filter((u) => Number.isFinite(u)));
  if (unitSet.size === 0) return [];
  return gradeUnits
    .filter((u) => unitSet.has(u.unit))
    .flatMap((u) => u.questions);
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function formatSpokenOrderSentence(recipe, isTakeaway = false) {
  const cup = CUP_SIZES.find((c) => c.id === recipe.cupSize) || CUP_SIZES[1];
  const tea = TEA_FLAVORS.find((t) => t.id === recipe.teaId) || TEA_FLAVORS[0];
  const sugar = SUGAR_LEVELS.find((s) => s.id === recipe.sugarLevel) || SUGAR_LEVELS[2];
  const ice = ICE_LEVELS.find((i) => i.id === recipe.iceLevel) || ICE_LEVELS[2];

  const toppingText =
    recipe.toppings && recipe.toppings.length > 0
      ? recipe.toppings
          .map((id) => TOPPINGS.find((t) => t.id === id)?.name || id)
          .join(' and ')
      : 'no toppings';

  if (isTakeaway) {
    const takeawayTemplates = [
      `Could I please get a ${cup.label} (${cup.id}) ${tea.name} with ${sugar.spoken}, ${toppingText}, and ${ice.spoken} to go?`,
      `I'd love a ${cup.label} (${cup.id}) ${tea.name} for takeaway, please! Make it ${sugar.spoken}, add ${toppingText}, and ${ice.spoken}.`,
      `Hi! Can I order a ${cup.label} (${cup.id}) ${tea.name} with ${sugar.spoken}, ${toppingText}, and ${ice.spoken} to take away?`,
    ];
    return pickRandom(takeawayTemplates);
  }

  const templates = [
    `Could I please get a ${cup.label} (${cup.id}) ${tea.name} with ${sugar.spoken}, ${toppingText}, and ${ice.spoken}?`,
    `I'd love a ${cup.label} (${cup.id}) ${tea.name}, please! Make it ${sugar.spoken}, add ${toppingText}, and ${ice.spoken}.`,
    `Hi! Can I order a ${cup.label} (${cup.id}) ${tea.name} with ${sugar.spoken}, ${toppingText}, and ${ice.spoken}?`,
  ];

  return pickRandom(templates);
}

export function generateRecipeForCustomer(
  customerId,
  dayNumber = 1,
  unlockedTeas = STARTER_TEA_IDS,
  unlockedToppings = STARTER_TOPPING_IDS,
  isTakeaway = false
) {
  const sizes = dayNumber <= 2 ? ['S', 'M'] : CUP_SIZES.map((s) => s.id);
  const cupSize = pickRandom(sizes);

  const availableTeas = unlockedTeas?.length ? unlockedTeas : STARTER_TEA_IDS;
  const matchingFavs = (CUSTOMERS[customerId]?.favoriteTeas || []).filter((id) =>
    availableTeas.includes(id)
  );
  const teaId =
    Math.random() < 0.7 && matchingFavs.length > 0
      ? pickRandom(matchingFavs)
      : pickRandom(availableTeas);

  const availTops = unlockedToppings?.length ? unlockedToppings : STARTER_TOPPING_IDS;
  const toppingRoll = Math.random();
  let toppings = [];
  if (toppingRoll < 0.55) {
    toppings = [pickRandom(availTops)];
  } else if (toppingRoll < 0.88 && availTops.length >= 2) {
    const first = pickRandom(availTops);
    const second = pickRandom(availTops.filter((t) => t !== first));
    toppings = [first, second];
  } else {
    toppings = [];
  }

  const sugarLevel = pickRandom(SUGAR_LEVELS).id;
  const iceLevel = pickRandom(ICE_LEVELS).id;
  const targetFillPct = pickRandom([75, 80, 85]);

  const recipe = {
    cupSize,
    teaId,
    sugarLevel,
    toppings,
    iceLevel,
    targetFillPct,
  };
  recipe.spokenOrderEn = formatSpokenOrderSentence(recipe, isTakeaway);
  return recipe;
}

export const DUO_ORDER_PROBABILITY = 0.30;

function pickTwoDistinctProfiles(preferredFirstId = null, excludedIds = []) {
  const excluded = new Set(excludedIds);
  const pool = CUSTOMER_PROFILES;
  const preferred = preferredFirstId ? CUSTOMERS[preferredFirstId] : null;
  const firstCandidates = pool.filter((p) => !excluded.has(p.id));
  const first =
    preferred && !excluded.has(preferred.id)
      ? preferred
      : preferred || pickRandom(firstCandidates.length > 0 ? firstCandidates : pool);
  const remaining = pool.filter((p) => p.id !== first.id && !excluded.has(p.id));
  const fallbackRemaining = pool.filter((p) => p.id !== first.id);
  const second = pickRandom(remaining.length > 0 ? remaining : fallbackRemaining);
  return [first, second];
}

function createDuoOrderObject({
  orderId,
  day,
  baseQuestion,
  extraQuestions,
  firstCustomerId,
  unlockedTeas,
  unlockedToppings,
  usedCustomerIds = [],
}) {
  const [profileA, profileB] = pickTwoDistinctProfiles(firstCustomerId, usedCustomerIds);
  usedCustomerIds.push(profileA.id, profileB.id);

  const qPool = [baseQuestion, ...(Array.isArray(extraQuestions) ? extraQuestions : [])].filter(Boolean);
  const takeQ = (idx) => qPool[idx % qPool.length] || baseQuestion;

  const recipeA = generateRecipeForCustomer(profileA.id, day || 10, unlockedTeas, unlockedToppings);
  const recipeB = generateRecipeForCustomer(profileB.id, day || 10, unlockedTeas, unlockedToppings);

  return {
    orderId,
    isDuo: true,
    day,
    grade: baseQuestion.grade || 10,
    unit: baseQuestion.unit,
    unitTitle: baseQuestion.unitTitle,
    customerId: profileA.id,
    customerName: profileA.name,
    customerSpriteCode: profileA.code,
    orderImg: profileA.orderImg,
    sitImg: profileA.sitImg,
    pairLabel: `${profileA.name} & ${profileB.name}`,
    question: baseQuestion,
    recipe: recipeA,
    cups: [
      {
        cupIndex: 0,
        customerId: profileA.id,
        customerName: profileA.name,
        badge: profileA.badge,
        coinMultiplier: profileA.coinMultiplier || 1,
        greetings: profileA.greetings || [],
        reactions: profileA.reactions || {},
        orderImg: profileA.orderImg,
        sitImg: profileA.sitImg,
        recipe: recipeA,
        questions: [takeQ(0), takeQ(1), takeQ(2)],
      },
      {
        cupIndex: 1,
        customerId: profileB.id,
        customerName: profileB.name,
        badge: profileB.badge,
        coinMultiplier: profileB.coinMultiplier || 1,
        greetings: profileB.greetings || [],
        reactions: profileB.reactions || {},
        orderImg: profileB.orderImg,
        sitImg: profileB.sitImg,
        recipe: recipeB,
        questions: [takeQ(3), takeQ(4), takeQ(5)],
      },
    ],
  };
}

export function buildOrderQueueForDay(
  dayNumber,
  unlockedTeas = STARTER_TEA_IDS,
  unlockedToppings = STARTER_TOPPING_IDS,
  drawnQuestions = null,
  extraQuestionsPool = [],
  excludedCustomerIds = [],
  drawQuestionsFn = null
) {
  const dayConfig = SEASON_DAYS.find((d) => d.day === dayNumber) || SEASON_DAYS[0];
  const primaryCount = 4;
  const initialDrawn =
    Array.isArray(drawnQuestions) && drawnQuestions.length > 0
      ? drawnQuestions
      : typeof drawQuestionsFn === 'function'
      ? drawQuestionsFn(primaryCount)
      : fisherYatesShuffle(dayConfig.questions).slice(0, primaryCount);
  const questions = (initialDrawn.length > 0 ? initialDrawn : fisherYatesShuffle(dayConfig.questions).slice(0, primaryCount)).map((q) =>
    shuffleQuestionOptions(q)
  );

  const usedCustomerIds = [...(Array.isArray(excludedCustomerIds) ? excludedCustomerIds : [])];
  const extras = Array.isArray(extraQuestionsPool) ? [...extraQuestionsPool] : [];
  let assignedTakeawayCount = 0;

  return questions.map((question, idx) => {
    const usedSet = new Set(usedCustomerIds);
    const availableProfiles = CUSTOMER_PROFILES.filter((p) => !usedSet.has(p.id));
    const profile = pickRandom(availableProfiles.length > 0 ? availableProfiles : CUSTOMER_PROFILES);
    const shouldBeDuo =
      !(dayConfig.day === 1 && idx < 3) && idx > 0 && Math.random() < DUO_ORDER_PROBABILITY;

    if (shouldBeDuo) {
      let fiveMore = [];
      if (extras.length >= 5) {
        fiveMore = extras.splice(0, 5);
      } else if (typeof drawQuestionsFn === 'function') {
        fiveMore = drawQuestionsFn(5);
      }
      return createDuoOrderObject({
        orderId: `d${dayConfig.day}-duo-o${idx + 1}-${Date.now()}-${idx}`,
        day: dayConfig.day,
        baseQuestion: question,
        extraQuestions: fiveMore.length > 0 ? fiveMore : dayConfig.questions,
        firstCustomerId: profile.id,
        unlockedTeas,
        unlockedToppings,
        usedCustomerIds,
      });
    }

    // Guarantee lively dining tables (3 Dine-in orders first) + 1 Takeaway order (Order 4) per day
    const isLastOrder = idx === questions.length - 1;
    const isTakeaway =
      idx < 3
        ? false
        : isLastOrder && assignedTakeawayCount === 0
        ? true
        : Math.random() < 0.45;
    if (isTakeaway) assignedTakeawayCount += 1;

    usedCustomerIds.push(profile.id);
    return {
      orderId: `d${dayConfig.day}-g${question.grade || 10}-u${question.unit}-o${idx + 1}-${Date.now()}`,
      isDuo: false,
      orderType: isTakeaway ? 'takeaway' : 'dine_in',
      isTakeaway,
      day: dayConfig.day,
      grade: question.grade || 10,
      unit: question.unit,
      unitTitle: question.unitTitle || dayConfig.title,
      customerId: profile.id,
      customerName: profile.name,
      customerSpriteCode: profile.code,
      orderImg: profile.orderImg,
      sitImg: profile.sitImg,
      question,
      recipe: generateRecipeForCustomer(
        profile.id,
        dayConfig.day,
        unlockedTeas,
        unlockedToppings,
        isTakeaway
      ),
    };
  });
}

export function generateEndlessOrder(
  index = 1,
  unlockedTeas = STARTER_TEA_IDS,
  unlockedToppings = STARTER_TOPPING_IDS,
  drawnQuestion = null,
  extraQuestionsPool = [],
  excludedCustomerIds = [],
  studyGrade = 10,
  studyUnits = [1]
) {
  const selectedQuestions = getAllQuestionsForSelection(studyGrade, studyUnits);
  const allQuestions =
    selectedQuestions.length > 0
      ? selectedQuestions
      : getUnitsForGrade(studyGrade).flatMap((u) => u.questions);
  const question = shuffleQuestionOptions(drawnQuestion || pickRandom(allQuestions));
  const shouldBeDuo = Math.random() < DUO_ORDER_PROBABILITY;
  const excludedList = Array.isArray(excludedCustomerIds) ? [...excludedCustomerIds] : [];

  if (shouldBeDuo) {
    const fallbackExtras = fisherYatesShuffle(
      allQuestions.filter((q) => (q.uniqueKey || q.id) !== (question?.uniqueKey || question?.id))
    ).slice(0, 5);
    const extras = (
      Array.isArray(extraQuestionsPool) && extraQuestionsPool.length >= 5
        ? extraQuestionsPool.slice(0, 5)
        : fallbackExtras
    ).map((q) => shuffleQuestionOptions(q));
    return createDuoOrderObject({
      orderId: `endless-duo-${Date.now()}-${index}`,
      day: 0,
      baseQuestion: question,
      extraQuestions: extras,
      firstCustomerId: null,
      unlockedTeas,
      unlockedToppings,
      usedCustomerIds: excludedList,
    });
  }

  const excludedSet = new Set(excludedList);
  const isVip = Math.random() < 0.15;
  const preferredIds = isVip ? VIP_CUSTOMER_IDS : REGULAR_CUSTOMER_IDS;
  const freshPreferred = preferredIds.filter((id) => !excludedSet.has(id));
  const freshAll = CUSTOMER_PROFILES.map((p) => p.id).filter((id) => !excludedSet.has(id));
  const customerId =
    freshPreferred.length > 0
      ? pickRandom(freshPreferred)
      : freshAll.length > 0
      ? pickRandom(freshAll)
      : pickRandom(CUSTOMER_PROFILES).id;
  const profile = CUSTOMERS[customerId] || CUSTOMER_PROFILES[0];
  const isTakeaway = Math.random() < 0.4;
  return {
    orderId: `endless-${Date.now()}-${index}`,
    isDuo: false,
    orderType: isTakeaway ? 'takeaway' : 'dine_in',
    isTakeaway,
    day: 0,
    grade: question.grade || 10,
    unit: question.unit,
    unitTitle: question.unitTitle,
    customerId: profile.id,
    customerName: profile.name,
    customerSpriteCode: profile.code,
    orderImg: profile.orderImg,
    sitImg: profile.sitImg,
    question,
    recipe: generateRecipeForCustomer(profile.id, 10, unlockedTeas, unlockedToppings, isTakeaway),
  };
}
