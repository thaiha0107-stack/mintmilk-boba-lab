import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowRight, Star, BookOpen, Coins, Users, Unlock, ShoppingBag, Sparkles, Monitor, Smartphone } from 'lucide-react';
import CafeScene25D from './components/CafeScene25D';
import MorningStudyPicker from './components/MorningStudyPicker';
import MorningSupplyPanel from './components/MorningSupplyPanel';
import MenuUnlockPanel from './components/MenuUnlockPanel';
import EnglishQuizPanel from './components/EnglishQuizPanel';
import CraftingCounter from './components/CraftingCounter';
import ProfileSetupModal from './components/ProfileSetupModal';
import DaySummaryModal from './components/DaySummaryModal';
import MistakeNotebookModal from './components/MistakeNotebookModal';
import RandomEventModal from './components/RandomEventModal';
import BobaGoPanel from './components/BobaGoPanel';
import TeacherQuestionBankModal from './components/TeacherQuestionBankModal';
import LeaderboardModal from './components/LeaderboardModal';
import PracticeCornerPanel from './components/PracticeCornerPanel';
import ShopDecorModal from './components/ShopDecorModal';
import HowToPlayModal from './components/HowToPlayModal';
import { CUSTOMERS, MS_KHANH_NPC } from './data/customers';
import { buildOrderQueueForDay, generateEndlessOrder } from './data/curriculum';
import { pickRandomEvent } from './data/randomEvents';
import { generateBobaGoOrder } from './data/bobaGoData';
import {
  TEA_MILESTONE_RULES,
  TOPPING_MILESTONE_RULES,
  collectEligibleNewTeas,
  collectEligibleNewToppings,
} from './utils/teaProgression';
import {
  INGREDIENT_META,
  MAX_MORNING_UNLOCK_ATTEMPTS,
  ORDERS_PER_DAY,
  TEA_FLAVORS,
  TOPPINGS,
  TOTAL_SEASON_DAYS,
} from './types/game';
import {
  DECOR_CATALOG,
  ECONOMY_CONFIG,
  INGREDIENT_BASE_PRICES,
  STAR_TIP_BONUS,
  TABLE_UPGRADE_COSTS,
  UPGRADE_CATALOG,
  calculateDrinkBaseSellPrice,
  evaluateDecorItemUnlock,
  evaluateShopTierUnlock,
  formatCoins,
} from './config/pricingConfig';
import {
  consumeToppingsFIFO,
  createFreshProfileProgress,
  deleteSavedProfile,
  genProfileId,
  getRankInfo,
  hasExistingSaveData,
  loadProgress,
  loadSavedProfiles,
  pruneExpiredToppings,
  recordMistakeInList,
  resetProgress,
  saveProgress,
  switchToProfile,
  upsertLeaderboardEntry,
  upsertProfileSnapshot,
} from './utils/storage';
import {
  clearQuestionPool,
  drawQuestions,
  markQuestionCompleted,
  resetDailyUsedQuestions,
} from './utils/questionPool';
import {
  getQuestionRegistrySnapshot,
  loadStudyFocus,
  saveStudyFocus,
  subscribeQuestionRegistry,
} from './utils/questionRegistry';
import { syncStudentScoreToFirestore } from './utils/firebaseLeaderboard';
import { initCsvQuestionBank } from './utils/questionBankStore';
import { sound } from './utils/sound';
import { warmupSpeechVoices } from './utils/speech';
import { resolvePokeSprite, handlePokeImgError } from './utils/pokeSprites';
import {
  CAFE_THEMES,
  DEFAULT_THEME_ID,
  evaluateThemeUnlock,
  getThemeById,
} from './data/cafeThemes';
import { useEnterShortcut } from './utils/useEnterShortcut';

const SEATED_GUEST_ORDER_LIFESPAN = 3;
const GUIDE_SEEN_STORAGE_KEY = 'mintmilk_has_seen_guide';

function buildUnlockedSeatsList() {
  // Panoramic Seasonal Theme Layout:
  // Table 1 (Left 2-Seat Pink Round Table): 2 seats (seatIndex 0..1)
  // Table 2 (Right 4-Seat Mint-Pink Round Table): 4 seats (seatIndex 0..3)
  return [
    { tableNum: 1, seatIndex: 0 },
    { tableNum: 1, seatIndex: 1 },
    { tableNum: 2, seatIndex: 0 },
    { tableNum: 2, seatIndex: 1 },
    { tableNum: 2, seatIndex: 2 },
    { tableNum: 2, seatIndex: 3 },
  ];
}

function compareLongestSeated(a, b) {
  const remDiff = (a.ordersRemaining ?? SEATED_GUEST_ORDER_LIFESPAN) - (b.ordersRemaining ?? SEATED_GUEST_ORDER_LIFESPAN);
  if (remDiff !== 0) return remDiff;
  return (a.seatedAt || 0) - (b.seatedAt || 0);
}

function seatSoloGuestRandomly(prevGuests, unlockedTables, guestBase, now) {
  const allSeats = buildUnlockedSeatsList(unlockedTables);
  const validSeatKeys = new Set(allSeats.map((s) => `${s.tableNum}-${s.seatIndex}`));
  let activePrev = prevGuests.filter((g) => validSeatKeys.has(`${g.tableNum}-${g.seatIndex}`));

  const occupiedKeys = new Set(activePrev.map((g) => `${g.tableNum}-${g.seatIndex}`));
  const freeSlots = allSeats.filter((s) => !occupiedKeys.has(`${s.tableNum}-${s.seatIndex}`));

  let chosenSlot;
  if (freeSlots.length > 0) {
    chosenSlot = freeSlots[Math.floor(Math.random() * freeSlots.length)];
  } else if (activePrev.length > 0) {
    // All seats occupied: only the longest-seated guest leaves to make room
    const oldest = [...activePrev].sort(compareLongestSeated)[0];
    chosenSlot = { tableNum: oldest.tableNum, seatIndex: oldest.seatIndex };
    activePrev = activePrev.filter((g) => g.id !== oldest.id);
  } else {
    chosenSlot = allSeats[0];
  }

  const nextGuest = {
    ...guestBase,
    id: `${now}-${Math.random().toString(36).slice(2, 6)}`,
    tableNum: chosenSlot.tableNum,
    seatIndex: chosenSlot.seatIndex,
    seatedAt: now,
    ordersRemaining: SEATED_GUEST_ORDER_LIFESPAN,
  };

  return [...activePrev, nextGuest];
}

function seatDuoPairAtSameTable(prevGuests, unlockedTables, guestABase, guestBBase, now) {
  const allSeats = buildUnlockedSeatsList(unlockedTables);
  const validSeatKeys = new Set(allSeats.map((s) => `${s.tableNum}-${s.seatIndex}`));
  let activePrev = prevGuests.filter((g) => validSeatKeys.has(`${g.tableNum}-${g.seatIndex}`));
  const tableNums = Array.from(new Set(allSeats.map((s) => s.tableNum)));

  const findRandomTableWithTwoFreeSeats = (guests) => {
    const occupied = new Set(guests.map((g) => `${g.tableNum}-${g.seatIndex}`));
    const candidates = [];
    for (const tNum of tableNums) {
      const freeForTable = allSeats.filter(
        (s) => s.tableNum === tNum && !occupied.has(`${s.tableNum}-${s.seatIndex}`)
      );
      if (freeForTable.length >= 2) {
        candidates.push({ tableNum: tNum, slots: freeForTable.slice(0, 2) });
      }
    }
    if (candidates.length === 0) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  };

  let target = findRandomTableWithTwoFreeSeats(activePrev);
  if (!target && activePrev.length > 0) {
    // Only when no table has 2 free seats: ask the longest-seated guest(s) on their table to depart
    const oldest = [...activePrev].sort(compareLongestSeated)[0];
    if (oldest.groupId) {
      activePrev = activePrev.filter((g) => g.groupId !== oldest.groupId);
    } else {
      const oldestTable = oldest.tableNum;
      const sameTable = activePrev
        .filter((g) => g.tableNum === oldestTable)
        .sort(compareLongestSeated);
      const toRemoveIds = new Set(sameTable.slice(0, 2).map((g) => g.id));
      activePrev = activePrev.filter((g) => !toRemoveIds.has(g.id));
    }
    target = findRandomTableWithTwoFreeSeats(activePrev);
  }

  const chosenTable = target?.tableNum || 1;
  const chosenSlots = target?.slots || [
    { tableNum: 1, seatIndex: 0 },
    { tableNum: 1, seatIndex: 1 },
  ];
  const groupId = `duo-${now}-${Math.random().toString(36).slice(2, 6)}`;
  const slotKeys = new Set(
    chosenSlots.map((s) => `${s.tableNum}-${s.seatIndex}`)
  );
  const cleanedPrev = activePrev.filter(
    (g) => !slotKeys.has(`${g.tableNum}-${g.seatIndex}`)
  );

  return [
    ...cleanedPrev,
    {
      ...guestABase,
      id: `${groupId}-a`,
      groupId,
      tableNum: chosenTable,
      seatIndex: chosenSlots[0].seatIndex,
      seatedAt: now,
      ordersRemaining: SEATED_GUEST_ORDER_LIFESPAN,
    },
    {
      ...guestBBase,
      id: `${groupId}-b`,
      groupId,
      tableNum: chosenTable,
      seatIndex: chosenSlots[1].seatIndex,
      seatedAt: now + 1,
      ordersRemaining: SEATED_GUEST_ORDER_LIFESPAN,
    },
  ];
}

function generateDailyMarketPrices() {
  const result = {};
  for (const item of INGREDIENT_META) {
    const base = INGREDIENT_BASE_PRICES[item.id] || 2000;
    const pctShift = (Math.random() * 2 - 1) * ECONOMY_CONFIG.priceFluctuationPct;
    const unitPrice = Math.max(500, Math.round((base * (1 + pctShift)) / 100) * 100);
    result[item.id] = {
      unitPrice,
      trend: pctShift <= -0.05 ? 'down' : pctShift >= 0.05 ? 'up' : 'flat',
    };
  }
  return result;
}

export default function App() {
  const [progress, setProgress] = useState(() => loadProgress());
  const [savedProfiles, setSavedProfiles] = useState(() => loadSavedProfiles());
  const [activeCorner, setActiveCorner] = useState('cafe'); // 'cafe' | 'practice'
  const [hasExistingSave, setHasExistingSave] = useState(() => hasExistingSaveData());
  const [showSettings, setShowSettings] = useState(() => !loadProgress().hasSeenOnboarding);
  const [showNotebook, setShowNotebook] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [showTeacherBank, setShowTeacherBank] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(() => {
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(GUIDE_SEEN_STORAGE_KEY) !== 'true';
    } catch {
      return false;
    }
  });
  const [bankVersion, setBankVersion] = useState(0);

  const handleCloseHowToPlay = useCallback(() => {
    sound.playPop();
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(GUIDE_SEEN_STORAGE_KEY, 'true');
      }
    } catch {
      // Ignore storage write failure
    }
    setShowHowToPlay(false);
  }, []);

  const handleOpenHowToPlay = useCallback(() => {
    sound.playPop();
    setShowHowToPlay(true);
  }, []);

  const [marketPrices, setMarketPrices] = useState(() => generateDailyMarketPrices());
  const [expiredAlertQty, setExpiredAlertQty] = useState(0);

  const [initialStudyFocus] = useState(() => loadStudyFocus(progress.grade || 10));
  const [studyGrade, setStudyGrade] = useState(initialStudyFocus.grade);
  const [studyUnits, setStudyUnits] = useState(initialStudyFocus.units);
  // Root-level Global Anti-Repeat Question Registry mirror (persisted in localStorage & singleton)
  const [, setQuestionRegistryState] = useState(() => getQuestionRegistrySnapshot());

  useEffect(() => {
    const unsub = subscribeQuestionRegistry((nextState) => {
      setQuestionRegistryState(nextState);
    });
    return unsub;
  }, []);

  const [orderQueue, setOrderQueue] = useState(() => {
    const drawForStudyFocus = (cnt) =>
      drawQuestions({
        grade: initialStudyFocus.grade,
        units: initialStudyFocus.units,
        count: cnt,
        mistakes: progress.mistakes,
        deckScope: progress.mode === 'endless' ? 'endless' : 'cafe',
      });
    if (progress.mode === 'endless') {
      const drawnPool = drawForStudyFocus(6);
      return [
        generateEndlessOrder(
          1,
          progress.unlockedTeas,
          progress.unlockedToppings,
          drawnPool[0],
          drawnPool.slice(1),
          [],
          initialStudyFocus.grade,
          initialStudyFocus.units
        ),
      ];
    }
    return buildOrderQueueForDay(
      progress.currentDay,
      progress.unlockedTeas,
      progress.unlockedToppings,
      null,
      [],
      [],
      drawForStudyFocus
    );
  });
  const [orderIndex, setOrderIndex] = useState(0);
  const [duoCupIdx, setDuoCupIdx] = useState(0);
  const [duoStage, setDuoStage] = useState(1);
  const [duoCraftStates, setDuoCraftStates] = useState([null, null]);
  const [duoCompletedCups, setDuoCompletedCups] = useState([null, null]);
  // Phases: 'MORNING_TOPIC' | 'MORNING_SUPPLY' | 'MENU_UNLOCK' | 'ORDER_QUIZ' | 'CRAFTING' | 'SERVE_RESULT' | 'DAY_SUMMARY' | 'BOBAGO_BRIEF' | 'BOBAGO_CRAFT' | 'BOBAGO_REVIEW'
  const [phase, setPhase] = useState(() =>
    progress.mode === 'endless' ? 'ORDER_QUIZ' : 'MORNING_TOPIC'
  );
  const [quizFeedback, setQuizFeedback] = useState('unanswered');

  const [seatedGuests, setSeatedGuests] = useState([]);
  const [previewFullCafe, setPreviewFullCafe] = useState(false);
  const [previewThemeId, setPreviewThemeId] = useState(null);
  // Single-Focus Mode for Mobile (<768px or Force Mobile Preview): 'cafe' | 'brewing' | 'quiz'
  const [isSmallScreen, setIsSmallScreen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [forceMobilePreview, setForceMobilePreview] = useState(false);
  const isMobileMode = isSmallScreen || forceMobilePreview;
  const [mobileView, setMobileView] = useState('cafe');
  const activeOrderIdForMobile = orderQueue[orderIndex]?.orderId || null;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(max-width: 767px)');
    const handleChange = (e) => setIsSmallScreen(e.matches);
    setIsSmallScreen(mq.matches);
    if (mq.addEventListener) {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  // Auto-sync mobileView with phase / corner transitions
  useEffect(() => {
    if (activeCorner === 'practice') {
      setMobileView('quiz');
      return;
    }
    if (phase === 'CRAFTING' || phase === 'BOBAGO_CRAFT') {
      setMobileView('brewing');
      return;
    }
    setMobileView('cafe');
  }, [activeCorner, phase, activeOrderIdForMobile]);
  const [leavingGuest, setLeavingGuest] = useState(null);
  const [floatingTip, setFloatingTip] = useState(null);
  const [lastResult, setLastResult] = useState(null);
  const [loanSettlement, setLoanSettlement] = useState(null);
  const [dayStats, setDayStats] = useState({
    revenue: 0,
    variableCost: 0,
    rent: ECONOMY_CONFIG.dailyRent,
    exp: 0,
    served: 0,
    total: ORDERS_PER_DAY,
  });

  // Phase 3 States: Random Events & BobaGo Delivery
  const [activeRandomEvent, setActiveRandomEvent] = useState(null);
  const [bobaGoOrder, setBobaGoOrder] = useState(null);
  const [bobaGoTimeLeft, setBobaGoTimeLeft] = useState(0);
  const [bobaGoGraceLeft, setBobaGoGraceLeft] = useState(15);
  const [bobaGoOnTimeStreak, setBobaGoOnTimeStreak] = useState(0);
  const [bobaGoCancelNotice, setBobaGoCancelNotice] = useState(null);
  const [bobaGoDeliveryResult, setBobaGoDeliveryResult] = useState(null);
  const [returnPhaseAfterBobaGo, setReturnPhaseAfterBobaGo] = useState('ORDER_QUIZ');
  const bobaGoRespawnTimerRef = useRef(null);
  const bobaGoCancelToastTimerRef = useRef(null);
  const bobaGoIsLate = Boolean(bobaGoOrder && bobaGoOrder.status === 'pending' && bobaGoTimeLeft <= 0);
  const bobaGoLiveRef = useRef({});
  bobaGoLiveRef.current = {
    phase,
    activeCorner,
    bobaGoOrder,
    studyGrade,
    studyUnits,
    progress,
    hasModalOpen: Boolean(
      showShop ||
        showNotebook ||
        showSettings ||
        showTeacherBank ||
        showLeaderboard ||
        showHowToPlay ||
        activeRandomEvent
    ),
  };

  // Poke Expression & Activity States
  const [answerStreak, setAnswerStreak] = useState(0);
  const [unlockedTeaBanner, setUnlockedTeaBanner] = useState(null);
  const [isIdleSleeping, setIsIdleSleeping] = useState(false);
  const [greetWaveActive, setGreetWaveActive] = useState(true);
  const [pokePulseMood, setPokePulseMood] = useState(null);
  const pokePulseTimerRef = useRef(null);
  const prevSeatedCountRef = useRef(0);

  const triggerPokePulse = useCallback((mood, durationMs = 2400) => {
    if (pokePulseTimerRef.current) clearTimeout(pokePulseTimerRef.current);
    setPokePulseMood(mood);
    pokePulseTimerRef.current = setTimeout(() => {
      setPokePulseMood(null);
    }, durationMs);
  }, []);

  useEffect(() => () => {
    if (pokePulseTimerRef.current) clearTimeout(pokePulseTimerRef.current);
    if (bobaGoRespawnTimerRef.current) clearTimeout(bobaGoRespawnTimerRef.current);
    if (bobaGoCancelToastTimerRef.current) clearTimeout(bobaGoCancelToastTimerRef.current);
  }, []);

  // Switch Poke to sleep mode after 30s without user interaction
  useEffect(() => {
    let timer = setTimeout(() => setIsIdleSleeping(true), 30000);
    const resetIdle = () => {
      setIsIdleSleeping(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIsIdleSleeping(true), 30000);
    };
    const events = ['pointerdown', 'keydown', 'touchstart', 'wheel'];
    events.forEach((ev) => window.addEventListener(ev, resetIdle, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetIdle));
    };
  }, []);

  const clearBobaGoRespawnTimer = useCallback(() => {
    if (bobaGoRespawnTimerRef.current) {
      clearTimeout(bobaGoRespawnTimerRef.current);
      bobaGoRespawnTimerRef.current = null;
    }
  }, []);

  const scheduleNextBobaGoOrder = useCallback(
    (minDelayMs = 20000, maxDelayMs = 30000) => {
      clearBobaGoRespawnTimer();
      const span = Math.max(0, maxDelayMs - minDelayMs);
      const delayMs = minDelayMs + Math.floor(Math.random() * (span + 1));

      bobaGoRespawnTimerRef.current = setTimeout(() => {
        bobaGoRespawnTimerRef.current = null;
        const snap = bobaGoLiveRef.current;
        if (!snap || snap.bobaGoOrder) return;

        // Do not spawn on End-of-Day summary, morning prep, or while reviewing/crafting BobaGo
        const blockedPhases = new Set([
          'DAY_SUMMARY',
          'MORNING_TOPIC',
          'MORNING_SUPPLY',
          'MENU_UNLOCK',
          'BOBAGO_BRIEF',
          'BOBAGO_CRAFT',
          'BOBAGO_REVIEW',
        ]);
        if (blockedPhases.has(snap.phase)) return;

        // Pause respawn if player currently has a modal open or is outside Café tab
        if (snap.hasModalOpen || snap.activeCorner !== 'cafe') {
          scheduleNextBobaGoOrder(8000, 12000);
          return;
        }

        const [drawnBobaQ] = drawQuestions({
          grade: snap.studyGrade,
          units: snap.studyUnits,
          count: 1,
          allowedTypes: ['choice', 'fill', 'listen'],
          mistakes: snap.progress?.mistakes || [],
          deckScope: 'bobago',
        });
        const nextOrder = generateBobaGoOrder(
          snap.progress?.currentDay || 1,
          snap.progress?.unlockedTeas,
          snap.progress?.unlockedToppings,
          drawnBobaQ
        );
        setBobaGoOrder(nextOrder);
        setBobaGoTimeLeft(nextOrder.countdownSeconds);
        setBobaGoGraceLeft(nextOrder.graceSeconds || 15);
        if (nextOrder.countdownSeconds <= 45) {
          triggerPokePulse('shock', 2200);
        }
      }, delayMs);
    },
    [clearBobaGoRespawnTimer, triggerPokePulse]
  );

  useEffect(() => {
    saveProgress(progress);
    upsertLeaderboardEntry(progress);
    if (progress.hasSeenOnboarding) {
      setSavedProfiles(upsertProfileSnapshot(progress));
      syncStudentScoreToFirestore(progress);
    }
    sound.setEnabled(progress.soundEnabled);
  }, [progress]);

  // Sync any newly eligible Tea Bases & Toppings safely when progression changes
  useEffect(() => {
    const teaEval = collectEligibleNewTeas(progress);
    const toppingEval = collectEligibleNewToppings(progress);
    const newTeaIds = teaEval?.newlyUnlockedIds || teaEval?.newlyUnlocked || [];
    const newToppingIds = toppingEval?.newlyUnlockedIds || toppingEval?.newlyUnlocked || [];
    const totalNewCount = newTeaIds.length + newToppingIds.length;
    if (totalNewCount === 0) return;

    const names = [
      ...newTeaIds.map((id) => TEA_FLAVORS.find((t) => t.id === id)?.name || id),
      ...newToppingIds.map((id) => TOPPINGS.find((t) => t.id === id)?.name || id),
    ].filter(Boolean);

    sound.playCoins();
    triggerPokePulse('cheer', 3000);
    setUnlockedTeaBanner(names);
    setProgress((prev) => ({
      ...prev,
      unlockedTeas: Array.from(
        new Set([...(prev.unlockedTeas || []), ...(teaEval?.nextUnlockedTeas || [])])
      ),
      unlockedToppings: Array.from(
        new Set([...(prev.unlockedToppings || []), ...(toppingEval?.nextUnlockedToppings || [])])
      ),
      exp: (prev.exp || 0) + totalNewCount * 25,
    }));
  }, [
    progress,
    triggerPokePulse,
  ]);

  useEffect(() => {
    if (!unlockedTeaBanner) return undefined;
    const timer = setTimeout(() => setUnlockedTeaBanner(null), 4200);
    return () => clearTimeout(timer);
  }, [unlockedTeaBanner]);

  useEffect(() => {
    let active = true;
    warmupSpeechVoices();
    initCsvQuestionBank().then((status) => {
      if (!active) return;
      setBankVersion((v) => v + 1);
      // If CSV questions loaded after initial mount while sitting on an unanswered CSV-less initial Endless order, refresh from Study Focus CSV bank
      if (status?.totalCsvQuestions > 0) {
        setOrderQueue((prevQueue) => {
          const first = prevQueue?.[0];
          const src = first?.question?.sourceOrigin || '';
          if (
            prevQueue?.length === 1 &&
            first?.day === 0 &&
            !String(src).startsWith('csv')
          ) {
            const snap = bobaGoLiveRef.current;
            const g = snap?.studyGrade || 10;
            const u = snap?.studyUnits || [1];
            const prog = snap?.progress || {};
            const drawnPool = drawQuestions({
              grade: g,
              units: u,
              count: 6,
              mistakes: prog.mistakes || [],
              deckScope: 'endless',
            });
            if (drawnPool.length > 0) {
              return [
                generateEndlessOrder(
                  1,
                  prog.unlockedTeas,
                  prog.unlockedToppings,
                  drawnPool[0],
                  drawnPool.slice(1),
                  [],
                  g,
                  u
                ),
              ];
            }
          }
          return prevQueue;
        });
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Seated guests persist across 3 subsequent orders (managed per turn in handleNextCustomer, never cleared by wall-clock timeout)

  // Countdown timer for active BobaGo order:
  // 1) Main countdown (bobaGoTimeLeft -> 0s)
  // 2) When 0s reached, enters Late state (bobaGoIsLate = true) with 15s grace countdown (bobaGoGraceLeft -> 0s)
  // 3) If grace expires before delivery, auto-cancels order (-5 Reputation, resets On-time Streak, Jayden returns in 15–20s)
  useEffect(() => {
    if (!bobaGoOrder || phase === 'BOBAGO_REVIEW' || phase === 'DAY_SUMMARY') return undefined;

    if (bobaGoTimeLeft > 0) {
      const timer = setInterval(() => {
        setBobaGoTimeLeft((prev) => Math.max(0, prev - 1));
      }, 1000);
      return () => clearInterval(timer);
    }

    if (bobaGoGraceLeft > 0) {
      const graceTimer = setInterval(() => {
        setBobaGoGraceLeft((prev) => Math.max(0, prev - 1));
      }, 1000);
      return () => clearInterval(graceTimer);
    }

    // Grace period reached 0s -> Auto-cancel BobaGo order!
    sound.playWrong();
    setBobaGoOnTimeStreak(0);
    setProgress((prev) => ({
      ...prev,
      reputation: Math.max(0, (prev.reputation ?? 100) - 5),
    }));
    setBobaGoOrder(null);
    setBobaGoTimeLeft(0);
    setBobaGoGraceLeft(15);
    setBobaGoDeliveryResult(null);
    triggerPokePulse('cry', 2400);

    if (phase === 'BOBAGO_BRIEF' || phase === 'BOBAGO_CRAFT') {
      setPhase(returnPhaseAfterBobaGo || 'ORDER_QUIZ');
      setMobileView('cafe');
    }

    setBobaGoCancelNotice(
      'Customer cancelled the BobaGo order after waiting too long! (-5 Reputation)'
    );
    if (bobaGoCancelToastTimerRef.current) clearTimeout(bobaGoCancelToastTimerRef.current);
    bobaGoCancelToastTimerRef.current = setTimeout(() => {
      setBobaGoCancelNotice(null);
    }, 4500);

    // Schedule Jayden to return with a fresh BobaGo order after 20–30 seconds
    scheduleNextBobaGoOrder(20000, 30000);

    return undefined;
  }, [
    bobaGoOrder,
    bobaGoTimeLeft,
    bobaGoGraceLeft,
    phase,
    returnPhaseAfterBobaGo,
    scheduleNextBobaGoOrder,
    triggerPokePulse,
  ]);

  const currentOrder = orderQueue[orderIndex] || orderQueue[0];

  // Wave greeting briefly whenever a new customer arrives or morning opens
  useEffect(() => {
    if (phase === 'ORDER_QUIZ' || phase === 'MORNING_TOPIC' || phase === 'MORNING_SUPPLY') {
      setGreetWaveActive(true);
      const t = setTimeout(() => setGreetWaveActive(false), 2600);
      return () => clearTimeout(t);
    }
    setGreetWaveActive(false);
    return undefined;
  }, [currentOrder?.orderId, phase]);

  // Wave farewell when a seated customer finishes and leaves a table
  useEffect(() => {
    if (
      prevSeatedCountRef.current > seatedGuests.length &&
      phase !== 'DAY_SUMMARY' &&
      phase !== 'MORNING_TOPIC'
    ) {
      triggerPokePulse('bye', 2000);
    }
    prevSeatedCountRef.current = seatedGuests.length;
  }, [seatedGuests.length, phase, triggerPokePulse]);

  const resetDuoState = useCallback(() => {
    setDuoCupIdx(0);
    setDuoStage(1);
    setDuoCraftStates([null, null]);
    setDuoCompletedCups([null, null]);
  }, []);

  const startFreshDay = useCallback(
    (dayNum, mode = 'season', teasOverride = null, toppingsOverride = null) => {
      setSeatedGuests([]);
      setLeavingGuest(null);
      setLastResult(null);
      setLoanSettlement(null);
      setActiveRandomEvent(null);
      clearBobaGoRespawnTimer();
      setBobaGoOrder(null);
      setBobaGoTimeLeft(0);
      setBobaGoGraceLeft(15);
      setBobaGoDeliveryResult(null);
      setQuizFeedback('unanswered');
      resetDuoState();
      resetDailyUsedQuestions();
      setOrderIndex(0);
      setMarketPrices(generateDailyMarketPrices());
      setDayStats({
        revenue: 0,
        variableCost: 0,
        rent: mode === 'endless' ? 0 : ECONOMY_CONFIG.dailyRent,
        exp: 0,
        served: 0,
        total: ORDERS_PER_DAY,
      });

      setProgress((prev) => {
        const { expiredQty, inventory: prunedInv } = pruneExpiredToppings(
          prev.inventory,
          dayNum
        );
        setExpiredAlertQty(expiredQty);
        const activeTeas = teasOverride || prev.unlockedTeas;
        const activeTops = toppingsOverride || prev.unlockedToppings;
        if (mode === 'endless') {
          const drawnPool = drawQuestions({
            grade: studyGrade,
            units: studyUnits,
            count: 6,
            mistakes: prev.mistakes,
            deckScope: 'endless',
          });
          setOrderQueue([
            generateEndlessOrder(
              1,
              activeTeas,
              activeTops,
              drawnPool[0],
              drawnPool.slice(1),
              [],
              studyGrade,
              studyUnits
            ),
          ]);
          setPhase('ORDER_QUIZ');
        } else {
          setPhase('MORNING_TOPIC');
        }
        return {
          ...prev,
          inventory: prunedInv,
          morningUnlockAttemptsLeft: MAX_MORNING_UNLOCK_ATTEMPTS,
        };
      });
    },
    [studyGrade, studyUnits, resetDuoState]
  );

  // Mistake & Streak handlers
  const handleQuestionCorrect = useCallback(
    (questionId) => {
      markQuestionCompleted(questionId);
      const nextStreak = answerStreak + 1;
      setAnswerStreak(nextStreak);
      setProgress((prev) =>
        nextStreak > (prev.bestAnswerStreak || 0)
          ? { ...prev, bestAnswerStreak: nextStreak }
          : prev
      );
    },
    [answerStreak]
  );

  const handleRecordMistake = useCallback((mistakePayload) => {
    setAnswerStreak(0);
    setProgress((prev) => ({
      ...prev,
      mistakes: recordMistakeInList(prev.mistakes, mistakePayload),
    }));
  }, []);

  const handleResolveMistake = (mistakeId) => {
    setProgress((prev) => ({
      ...prev,
      coins: prev.coins + 15000,
      exp: prev.exp + 20,
      mistakes: (prev.mistakes || []).filter((m) => m.id !== mistakeId),
      resolvedMistakesCount: (prev.resolvedMistakesCount || 0) + 1,
    }));
  };

  const handleIncrementMistakeWrong = (mistakeId) => {
    setProgress((prev) => ({
      ...prev,
      mistakes: (prev.mistakes || []).map((m) =>
        m.id === mistakeId ? { ...m, wrongCount: (m.wrongCount || 1) + 1 } : m
      ),
    }));
  };

  const handleToggleSound = () => {
    setProgress((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
  };

  const handleSaveProfile = ({ playerName, grade, classCode, avatar }) => {
    sound.playCorrect();
    const resolvedGrade = grade || 10;
    setProgress((prev) => ({
      ...prev,
      profileId:
        prev.profileId && prev.profileId !== 'prof-primary' ? prev.profileId : genProfileId(),
      playerName,
      grade: resolvedGrade,
      classCode,
      avatar: avatar || prev.avatar,
      hasSeenOnboarding: true,
    }));
    setStudyGrade(resolvedGrade);
    setHasExistingSave(true);
    setShowSettings(false);
  };

  const handleCreateNewProfile = ({ playerName, grade, classCode, avatar }) => {
    sound.playCorrect();
    const freshProfile = createFreshProfileProgress({
      playerName,
      grade,
      classCode,
      avatar,
    });
    setProgress(freshProfile);
    setSavedProfiles(loadSavedProfiles());
    setStudyGrade(freshProfile.grade || 10);
    setStudyUnits([1]);
    setHasExistingSave(true);
    setActiveCorner('cafe');
    setShowSettings(false);
    startFreshDay(1, 'season', freshProfile.unlockedTeas, freshProfile.unlockedToppings);
  };

  const handleSwitchProfile = (profileId) => {
    const switched = switchToProfile(profileId);
    if (!switched) return;
    sound.playCorrect();
    setProgress(switched);
    setSavedProfiles(loadSavedProfiles());
    setStudyGrade(switched.grade || 10);
    setStudyUnits([1]);
    setHasExistingSave(true);
    setActiveCorner('cafe');
    setShowSettings(false);
    startFreshDay(
      switched.currentDay || 1,
      switched.mode || 'season',
      switched.unlockedTeas,
      switched.unlockedToppings
    );
  };

  const handleDeleteProfile = (profileId) => {
    const remaining = deleteSavedProfile(profileId);
    setSavedProfiles(remaining);
  };

  const handleContinueExisting = () => {
    sound.playCorrect();
    setProgress((prev) => ({
      ...prev,
      profileId: prev.profileId || genProfileId(),
      hasSeenOnboarding: true,
    }));
    setStudyGrade(progress.grade || 10);
    setHasExistingSave(true);
    setShowSettings(false);
  };

  const handleImportSaveCode = (restored) => {
    const withId = {
      ...restored,
      profileId: restored.profileId || genProfileId(),
    };
    setProgress(withId);
    setSavedProfiles(upsertProfileSnapshot(withId));
    setStudyGrade(withId.grade || 10);
    setHasExistingSave(true);
    setShowSettings(false);
    startFreshDay(
      withId.currentDay || 1,
      withId.mode || 'season',
      withId.unlockedTeas,
      withId.unlockedToppings
    );
  };

  const handleCompletePracticeRewards = ({
    testId = null,
    correctCount = 0,
    totalCount = 0,
    earnedCoins = 0,
    earnedExp = 0,
    earnedUnlockPts = 0,
  }) => {
    let totalPts = (progress.unlockProgressPoints || 0) + earnedUnlockPts;
    let bonusStudyCoins = 0;
    while (totalPts >= 100) {
      totalPts -= 100;
      bonusStudyCoins += 25000;
    }

    setProgress((prev) => {
      let nextExamRecords = prev.examTestRecords || {};
      if (testId && totalCount > 0) {
        const prevRec = nextExamRecords[testId] || {};
        const pct = Math.round((correctCount / totalCount) * 100);
        const isBetter =
          prevRec.bestPct === undefined ||
          pct > prevRec.bestPct ||
          (pct === prevRec.bestPct && correctCount > (prevRec.bestScore || 0));
        nextExamRecords = {
          ...nextExamRecords,
          [testId]: {
            bestScore: isBetter ? correctCount : prevRec.bestScore,
            bestTotal: isBetter ? totalCount : prevRec.bestTotal,
            bestPct: isBetter ? pct : prevRec.bestPct,
            attempts: (prevRec.attempts || 0) + 1,
            completedAt: Date.now(),
          },
        };
      }

      return {
        ...prev,
        coins: prev.coins + earnedCoins + bonusStudyCoins,
        exp: prev.exp + earnedExp,
        selfLearningSessionsCompleted: (prev.selfLearningSessionsCompleted || 0) + 1,
        examTestRecords: nextExamRecords,
        unlockProgressPoints: totalPts,
      };
    });

    if (bonusStudyCoins > 0) {
      triggerPokePulse('cheer', 2400);
    }

    return { unlockedItem: null, bonusStudyCoins, nextUnlockPts: totalPts };
  };

  const handleCompleteSupply = ({ cart, totalCost }) => {
    setProgress((prev) => {
      let nextCoins = prev.coins - totalCost;
      let nextDebt = prev.loanDebt;
      if (nextCoins < 0) {
        nextCoins += ECONOMY_CONFIG.emergencyLoanAmount;
        nextDebt += ECONOMY_CONFIG.emergencyLoanAmount;
      }

      const nextBatches = [...(prev.inventory.toppingBatches || [])];
      if ((cart.topping || 0) > 0) {
        nextBatches.push({
          qty: cart.topping,
          boughtDay: prev.currentDay,
          expiresAfterDay: prev.currentDay + ECONOMY_CONFIG.toppingShelfLifeDays,
        });
      }

      return {
        ...prev,
        coins: nextCoins,
        loanDebt: nextDebt,
        inventory: {
          cups: (prev.inventory.cups || 0) + (cart.cups || 0),
          tea: (prev.inventory.tea || 0) + (cart.tea || 0),
          syrup: (prev.inventory.syrup || 0) + (cart.syrup || 0),
          ice: (prev.inventory.ice || 0) + (cart.ice || 0),
          toppingBatches: nextBatches,
        },
      };
    });
    setExpiredAlertQty(0);
    setPhase('MENU_UNLOCK');
  };

  const handleUseUnlockAttempt = () => {
    setProgress((prev) => ({
      ...prev,
      morningUnlockAttemptsLeft: Math.max(0, prev.morningUnlockAttemptsLeft - 1),
    }));
  };

  const handleUnlockMenuItem = (kind, itemId) => {
    const catalog = kind === 'tea' ? TEA_FLAVORS : TOPPINGS;
    const item = catalog.find((entry) => entry.id === itemId);
    if (!item) return false;
    const reqDay = Number(item.unlockDay) || 2;
    const reqCoins = Number(item.unlockCoins) || 0;
    if ((progress.currentDay || 1) < reqDay || (progress.coins || 0) < reqCoins) {
      return false;
    }

    triggerPokePulse('cheer', 2800);
    sound.playCoins();
    setProgress((prev) => {
      if ((prev.coins || 0) < reqCoins) return prev;
      const alreadyOwned =
        kind === 'tea'
          ? prev.unlockedTeas.includes(itemId)
          : prev.unlockedToppings.includes(itemId);
      if (alreadyOwned) return prev;
      const nextTeas =
        kind === 'tea'
          ? Array.from(new Set([...prev.unlockedTeas, itemId]))
          : prev.unlockedTeas;
      const nextToppings =
        kind === 'topping'
          ? Array.from(new Set([...prev.unlockedToppings, itemId]))
          : prev.unlockedToppings;
      return {
        ...prev,
        coins: Math.max(0, prev.coins - reqCoins),
        exp: prev.exp + 25,
        unlockedTeas: nextTeas,
        unlockedToppings: nextToppings,
      };
    });
    return true;
  };

  const maybeSpawnBobaGo = useCallback(
    (forceSpawn = false) => {
      const snap = bobaGoLiveRef.current;
      if (bobaGoOrder || bobaGoRespawnTimerRef.current) return;
      if (snap?.hasModalOpen || snap?.activeCorner !== 'cafe') return;
      if (phase === 'DAY_SUMMARY' || phase === 'MORNING_TOPIC' || phase === 'MORNING_SUPPLY' || phase === 'MENU_UNLOCK') {
        return;
      }
      if (forceSpawn || Math.random() < 0.45) {
        const [drawnBobaQ] = drawQuestions({
          grade: studyGrade,
          units: studyUnits,
          count: 1,
          allowedTypes: ['choice', 'fill', 'listen'],
          mistakes: progress.mistakes,
          deckScope: 'bobago',
        });
        const order = generateBobaGoOrder(
          progress.currentDay,
          progress.unlockedTeas,
          progress.unlockedToppings,
          drawnBobaQ
        );
        setBobaGoOrder(order);
        setBobaGoTimeLeft(order.countdownSeconds);
        setBobaGoGraceLeft(order.graceSeconds || 15);
        if (order.countdownSeconds <= 45) {
          triggerPokePulse('shock', 2200);
        }
      }
    },
    [
      bobaGoOrder,
      phase,
      progress.currentDay,
      progress.unlockedTeas,
      progress.unlockedToppings,
      progress.mistakes,
      studyGrade,
      studyUnits,
      triggerPokePulse,
    ]
  );

  const handleConfirmStudyTopic = ({ grade, units }) => {
    const saved = saveStudyFocus(grade, units);
    setStudyGrade(saved.grade);
    setStudyUnits(saved.units);
    setPhase('MORNING_SUPPLY');
  };

  const handleFinishMorning = () => {
    resetDuoState();
    setOrderQueue(
      buildOrderQueueForDay(
        progress.currentDay,
        progress.unlockedTeas,
        progress.unlockedToppings,
        null,
        [],
        [],
        (cnt) =>
          drawQuestions({
            grade: studyGrade,
            units: studyUnits,
            count: cnt,
            mistakes: progress.mistakes,
            deckScope: 'cafe',
          })
      )
    );
    setOrderIndex(0);
    setPhase('ORDER_QUIZ');
    // ~20% chance for a morning Random Event right after opening!
    if (Math.random() < 0.2) {
      setActiveRandomEvent(pickRandomEvent());
    }
  };

  const handleResolveRandomEvent = (event, chosenOpt) => {
    if (!chosenOpt.isBest) {
      const bestOpt = event.options.find((o) => o.isBest);
      handleRecordMistake({
        id: `event-${event.id}`,
        source: 'Random Event',
        type: 'event',
        prompt: `${event.title}: "${event.dialogue}"`,
        questionData: {
          type: 'event',
          options: event.options.map((o) => o.text),
          answer: bestOpt?.text || event.options[0].text,
        },
        explanationVi: bestOpt?.feedbackVi || chosenOpt.feedbackVi,
      });
    }

    setProgress((prev) => ({
      ...prev,
      coins: Math.max(0, prev.coins + (chosenOpt.coinsDelta || 0)),
      exp: prev.exp + (chosenOpt.expDelta || 5),
      reputation: Math.min(100, Math.max(0, (prev.reputation ?? 100) + (chosenOpt.repDelta || 0))),
    }));
    setActiveRandomEvent(null);
  };

  const handleUnlockTable = (tableNum) => {
    const cost = TABLE_UPGRADE_COSTS[tableNum];
    const tierCheck = evaluateShopTierUnlock(3, progress);
    if (
      !cost ||
      !tierCheck.isUnlocked ||
      progress.unlockedTables >= tableNum ||
      progress.unlockedTables < tableNum - 1 ||
      progress.coins < cost
    ) {
      return;
    }
    sound.playCoins();
    setProgress((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      unlockedTables: tableNum,
    }));
  };

  const handleBuyUpgrade = (upgradeId) => {
    const item = UPGRADE_CATALOG.find((u) => u.id === upgradeId);
    const tierCheck = evaluateShopTierUnlock(item?.tier || 1, progress);
    if (!item || !tierCheck.isUnlocked || progress.upgrades?.[upgradeId] || progress.coins < item.price) {
      return;
    }
    sound.playCoins();
    setProgress((prev) => ({
      ...prev,
      coins: prev.coins - item.price,
      upgrades: {
        ...prev.upgrades,
        [upgradeId]: true,
      },
    }));
  };

  const handleBuyTheme = (themeId) => {
    const theme = CAFE_THEMES.find((t) => t.id === themeId);
    const ownedThemes = Array.isArray(progress.ownedThemes)
      ? progress.ownedThemes
      : [DEFAULT_THEME_ID];
    const unlockCheck = evaluateThemeUnlock(theme, progress);
    if (
      !theme ||
      !unlockCheck.isUnlocked ||
      ownedThemes.includes(themeId) ||
      progress.coins < theme.price
    ) {
      return;
    }
    sound.playCoins();
    setPreviewThemeId(null);
    setProgress((prev) => {
      const prevOwned = Array.isArray(prev.ownedThemes)
        ? prev.ownedThemes
        : [DEFAULT_THEME_ID];
      const nextOwned = Array.from(new Set([DEFAULT_THEME_ID, ...prevOwned, themeId]));
      return {
        ...prev,
        coins: prev.coins - theme.price,
        ownedThemes: nextOwned,
        activeTheme: themeId,
      };
    });
  };

  const handleApplyTheme = (themeId) => {
    const ownedThemes = Array.isArray(progress.ownedThemes)
      ? progress.ownedThemes
      : [DEFAULT_THEME_ID];
    if (!ownedThemes.includes(themeId)) return;
    sound.playPop();
    setPreviewThemeId(null);
    setProgress((prev) => ({
      ...prev,
      activeTheme: themeId,
    }));
  };

  const handlePreviewTheme = (themeId) => {
    sound.playPop();
    const resolved = getThemeById(themeId);
    setPreviewThemeId(resolved?.id || null);
    setShowShop(false);
  };

  const handleBuyDecoration = (decorId) => {
    const item = DECOR_CATALOG.find((d) => d.id === decorId);
    const ownedList = progress.ownedDecor || progress.decorations || [];
    const unlockCheck = evaluateDecorItemUnlock(item, progress);
    if (
      !item ||
      !unlockCheck.isUnlocked ||
      ownedList.includes(decorId) ||
      progress.coins < item.price
    ) {
      return;
    }
    sound.playCoins();
    setProgress((prev) => {
      const prevOwned = prev.ownedDecor || prev.decorations || [];
      const prevPlaced = prev.placedDecor || prev.decorations || [];
      const nextOwned = Array.from(new Set([...prevOwned, decorId]));
      const nextPlaced = Array.from(new Set([...prevPlaced, decorId]));
      return {
        ...prev,
        coins: prev.coins - item.price,
        ownedDecor: nextOwned,
        placedDecor: nextPlaced,
        decorations: nextPlaced,
      };
    });
  };

  const handleTogglePlaceDecoration = (decorId) => {
    const ownedList = progress.ownedDecor || progress.decorations || [];
    if (!ownedList.includes(decorId)) return;
    sound.playPop();
    setProgress((prev) => {
      const prevPlaced = prev.placedDecor || prev.decorations || [];
      const isCurrentlyPlaced = prevPlaced.includes(decorId);
      const nextPlaced = isCurrentlyPlaced
        ? prevPlaced.filter((id) => id !== decorId)
        : [...prevPlaced, decorId];
      return {
        ...prev,
        placedDecor: nextPlaced,
        decorations: nextPlaced,
      };
    });
  };

  const handleEquipAllOwnedInSeason = (seasonId = 'all') => {
    sound.playPop();
    setProgress((prev) => {
      const ownedList = prev.ownedDecor || prev.decorations || [];
      const prevPlaced = prev.placedDecor || prev.decorations || [];
      const matchingOwnedIds = DECOR_CATALOG.filter(
        (d) =>
          ownedList.includes(d.id) &&
          (seasonId === 'all' || d.season === seasonId)
      ).map((d) => d.id);
      if (matchingOwnedIds.length === 0) return prev;
      const nextPlaced = Array.from(new Set([...prevPlaced, ...matchingOwnedIds]));
      return {
        ...prev,
        placedDecor: nextPlaced,
        decorations: nextPlaced,
      };
    });
  };

  const handleSwitchMode = (newMode) => {
    sound.playPop();
    setProgress((prev) => ({ ...prev, mode: newMode }));
    startFreshDay(progress.currentDay, newMode);
    setShowSettings(false);
  };

  const handleSelectDay = (dayNum) => {
    sound.playPop();
    setProgress((prev) => ({ ...prev, mode: 'season', currentDay: dayNum }));
    startFreshDay(dayNum, 'season');
    setShowSettings(false);
  };

  const handleResetAll = () => {
    clearQuestionPool();
    saveStudyFocus(10, [1]);
    const fresh = resetProgress();
    setProgress(fresh);
    setSavedProfiles([]);
    setHasExistingSave(false);
    setStudyGrade(10);
    setStudyUnits([1]);
    startFreshDay(1, 'season', fresh.unlockedTeas, fresh.unlockedToppings);
    setShowSettings(true);
  };

  const handleCantMakeOrder = (missingName) => {
    sound.playWrong();
    if (currentOrder?.isDuo && currentOrder.cups?.length === 2) {
      setLeavingGuest({
        isDuo: true,
        cups: currentOrder.cups,
        customerId: currentOrder.customerId,
        orderImg: currentOrder.orderImg,
        reason: 'out_of_stock',
      });
      setLastResult({
        stars: 0,
        coins: 0,
        exp: 5,
        outOfStock: true,
        isDuo: true,
        customerName: currentOrder.pairLabel,
        message: `I'm very sorry! We ran out of ${missingName} today. Please visit us again tomorrow!`,
      });
      resetDuoState();
      setProgress((prev) => ({ ...prev, exp: prev.exp + 5 }));
      setDayStats((prev) => ({ ...prev, exp: prev.exp + 5 }));
      setPhase('SERVE_RESULT');
      return;
    }

    const customer = CUSTOMERS[currentOrder.customerId];
    setLeavingGuest({
      customerId: currentOrder.customerId,
      orderImg: currentOrder.orderImg,
      reason: 'out_of_stock',
    });
    setLastResult({
      stars: 0,
      coins: 0,
      exp: 5,
      outOfStock: true,
      customerName: customer?.name || currentOrder.customerName || 'Guest',
      message: `I'm very sorry! We ran out of ${missingName} today. Please visit us again tomorrow!`,
    });
    setProgress((prev) => ({ ...prev, exp: prev.exp + 5 }));
    setDayStats((prev) => ({ ...prev, exp: prev.exp + 5 }));
    setPhase('SERVE_RESULT');
  };

  const deductUsedIngredients = (used) => {
    const drinkCogs =
      used.cups * (marketPrices.cups?.unitPrice || INGREDIENT_BASE_PRICES.cups) +
      used.tea * (marketPrices.tea?.unitPrice || INGREDIENT_BASE_PRICES.tea) +
      used.syrup * (marketPrices.syrup?.unitPrice || INGREDIENT_BASE_PRICES.syrup) +
      used.ice * (marketPrices.ice?.unitPrice || INGREDIENT_BASE_PRICES.ice) +
      used.toppingsCount * (marketPrices.topping?.unitPrice || INGREDIENT_BASE_PRICES.topping);

    setProgress((prev) => ({
      ...prev,
      inventory: {
        cups: Math.max(0, (prev.inventory.cups || 0) - used.cups),
        tea: Math.max(0, (prev.inventory.tea || 0) - used.tea),
        syrup: Math.max(0, (prev.inventory.syrup || 0) - used.syrup),
        ice: Math.max(0, (prev.inventory.ice || 0) - used.ice),
        toppingBatches: consumeToppingsFIFO(prev.inventory.toppingBatches, used.toppingsCount),
      },
    }));

    return drinkCogs;
  };

  const handleDuoStageComplete = (craftSnapshot) => {
    sound.playPop();
    setDuoCraftStates((prev) => {
      const next = [...prev];
      next[duoCupIdx] = craftSnapshot;
      return next;
    });
    setDuoStage((s) => Math.min(3, s + 1));
    setQuizFeedback('unanswered');
    setPhase('ORDER_QUIZ');
  };

  const applyUnlockPtsAndQualifiedSets = (prev, addedPts, addedSets) => {
    let totalPts = (prev.unlockProgressPoints || 0) + addedPts;
    const nextTeas = [...(prev.unlockedTeas || [])];
    const nextToppings = [...(prev.unlockedToppings || [])];

    if (totalPts >= 100) {
      const currDay = prev.currentDay || 1;
      const lockedTea = TEA_FLAVORS.find(
        (t) =>
          !nextTeas.includes(t.id) &&
          !TEA_MILESTONE_RULES[t.id] &&
          currDay >= (t.unlockDay || 2)
      );
      const lockedTop = TOPPINGS.find(
        (t) =>
          !nextToppings.includes(t.id) &&
          !TOPPING_MILESTONE_RULES[t.id] &&
          currDay >= (t.unlockDay || 2)
      );
      if (lockedTea) {
        nextTeas.push(lockedTea.id);
        totalPts -= 100;
      } else if (lockedTop) {
        nextToppings.push(lockedTop.id);
        totalPts -= 100;
      } else {
        totalPts = 0;
      }
    }

    return {
      unlockProgressPoints: totalPts,
      qualifiedSets: (prev.qualifiedSets || 0) + addedSets,
      unlockedTeas: nextTeas,
      unlockedToppings: nextToppings,
    };
  };

  const handleServeComplete = ({
    stars,
    cupSize,
    teaId,
    toppings = null,
    usedIngredients,
    packedTakeaway = false,
    packBonusCoins = 0,
  }) => {
    // Handle Duo Order: Cup 1 moves to Ready Tray and switches to Cup 2; Cup 2 finishes Duo Combo
    if (currentOrder?.isDuo && currentOrder.cups?.length === 2) {
      const activeCup = currentOrder.cups[duoCupIdx];
      const used = usedIngredients || { cups: 1, tea: 1, syrup: 1, ice: 0, toppingsCount: 0 };
      const drinkCogs = deductUsedIngredients(used);

      if (duoCupIdx === 0) {
        sound.playPop();
        setDuoCompletedCups([
          {
            stars,
            cupSize: cupSize || activeCup.recipe.cupSize,
            teaId,
            drinkCogs,
            recipe: activeCup.recipe,
            customerId: activeCup.customerId,
            customerName: activeCup.customerName,
            orderImg: activeCup.orderImg,
            sitImg: activeCup.sitImg,
            coinMultiplier: activeCup.coinMultiplier || 1,
          },
          null,
        ]);
        setDayStats((prev) => ({
          ...prev,
          variableCost: prev.variableCost + drinkCogs,
        }));
        setDuoCupIdx(1);
        setDuoStage(1);
        setQuizFeedback('unanswered');
        setPhase('ORDER_QUIZ');
        return;
      }

      const cup1Res = duoCompletedCups[0] || {
        stars: 2,
        cupSize: currentOrder.cups[0].recipe.cupSize,
        teaId: currentOrder.cups[0].recipe.teaId,
        recipe: currentOrder.cups[0].recipe,
        customerId: currentOrder.cups[0].customerId,
        customerName: currentOrder.cups[0].customerName,
        orderImg: currentOrder.cups[0].orderImg,
        sitImg: currentOrder.cups[0].sitImg,
        coinMultiplier: currentOrder.cups[0].coinMultiplier || 1,
      };
      const cup2Meta = currentOrder.cups[1];
      const cup2Res = {
        stars,
        cupSize: cupSize || cup2Meta.recipe.cupSize,
        teaId,
        recipe: cup2Meta.recipe,
        customerId: cup2Meta.customerId,
        customerName: cup2Meta.customerName,
        orderImg: cup2Meta.orderImg,
        sitImg: cup2Meta.sitImg,
        coinMultiplier: cup2Meta.coinMultiplier || 1,
      };

      const decorMult = (progress.decorations?.length || 0) * ECONOMY_CONFIG.decorBonusPerItem;
      const neonMult = progress.upgrades?.neonSign ? ECONOMY_CONFIG.neonSignBonus : 0;

      const calcCupCoins = (res) => {
        if (!res.stars || res.stars <= 0) return 0;
        const base = calculateDrinkBaseSellPrice(res.recipe);
        const tip = STAR_TIP_BONUS[res.stars] || 0;
        return Math.round((base + tip) * (1 + decorMult + neonMult) * (res.coinMultiplier || 1));
      };

      const subtotalCoins = calcCupCoins(cup1Res) + calcCupCoins(cup2Res);
      const duoComboBonusCoins =
        subtotalCoins > 0
          ? Math.round(subtotalCoins * (ECONOMY_CONFIG.duoComboBonusRate ?? 0.15))
          : 0;
      const totalCoins = subtotalCoins + duoComboBonusCoins;

      const combinedStarsRaw = (cup1Res.stars || 0) + (cup2Res.stars || 0);
      const duoStars =
        combinedStarsRaw === 0 ? 0 : Math.max(1, Math.min(3, Math.round(combinedStarsRaw / 2)));
      const gainedExp = (cup1Res.stars + cup2Res.stars) * 15 + 20;

      if (duoStars === 0) {
        sound.playWrong();
        setLeavingGuest({
          isDuo: true,
          cups: currentOrder.cups,
          customerId: cup1Res.customerId,
          orderImg: cup1Res.orderImg,
          reason: 'spoiled',
        });
        setLastResult({
          stars: 0,
          coins: 0,
          exp: 10,
          isDuo: true,
          customerName: currentOrder.pairLabel,
          message: "Oh no, both drinks missed the mark! We'll come back another time.",
        });
        setProgress((prev) => ({ ...prev, exp: prev.exp + 10 }));
        setDayStats((prev) => ({
          ...prev,
          variableCost: prev.variableCost + drinkCogs,
          exp: prev.exp + 10,
        }));
        resetDuoState();
        setPhase('SERVE_RESULT');
        return;
      }

      sound.playCoins();
      const firstHalfCoins = Math.round(totalCoins / 2);
      const secondHalfCoins = totalCoins - firstHalfCoins;
      const now = Date.now();

      setSeatedGuests((prev) =>
        seatDuoPairAtSameTable(
          prev,
          progress.unlockedTables,
          {
            customerId: cup1Res.customerId,
            orderImg: cup1Res.orderImg,
            sitImg: cup1Res.sitImg,
            cupSize: cup1Res.cupSize,
            stars: cup1Res.stars,
            coins: firstHalfCoins,
            teaId: cup1Res.teaId,
            toppings: cup1Res.recipe?.toppings || [],
          },
          {
            customerId: cup2Res.customerId,
            orderImg: cup2Res.orderImg,
            sitImg: cup2Res.sitImg,
            cupSize: cup2Res.cupSize,
            stars: cup2Res.stars,
            coins: secondHalfCoins,
            teaId: cup2Res.teaId,
            toppings: cup2Res.recipe?.toppings || [],
          },
          now
        )
      );

      setFloatingTip({
        id: now,
        coins: totalCoins,
        exp: gainedExp,
        stars: duoStars,
      });
      setTimeout(() => setFloatingTip(null), 1850);

      const prevRank = getRankInfo(progress.exp);
      const nextRank = getRankInfo(progress.exp + gainedExp);
      const didRankUp = nextRank.current.name !== prevRank.current.name;
      const unlockedNewViaPoints =
        (progress.unlockProgressPoints || 0) + 20 >= 100 &&
        (TEA_FLAVORS.some((t) => !(progress.unlockedTeas || []).includes(t.id)) ||
          TOPPINGS.some((t) => !(progress.unlockedToppings || []).includes(t.id)));

      if (unlockedNewViaPoints) {
        triggerPokePulse('cheer', 2800);
      } else if (didRankUp) {
        triggerPokePulse('love', 3000);
      }

      const cust1Profile = CUSTOMERS[cup1Res.customerId];
      setLastResult({
        stars: duoStars,
        coins: totalCoins,
        duoComboBonusCoins,
        qualifiedSetsAdded: 2,
        achievedMilestone: didRankUp,
        exp: gainedExp,
        isDuo: true,
        teaId: cup2Res.teaId,
        cup1TeaId: cup1Res.teaId,
        customerName: currentOrder.pairLabel,
        message:
          cust1Profile?.reactions?.[duoStars] ||
          'Double the sweetness! Both cups taste amazing!',
      });

      setProgress((prev) => {
        const unlockDelta = applyUnlockPtsAndQualifiedSets(prev, 20, 2);
        return {
          ...prev,
          coins: prev.coins + totalCoins,
          exp: prev.exp + gainedExp,
          totalServed: prev.totalServed + 2,
          totalThreeStars: prev.totalThreeStars + (duoStars === 3 ? 1 : 0),
          duoOrdersCompleted: (prev.duoOrdersCompleted || 0) + 1,
          unlockProgressPoints: unlockDelta.unlockProgressPoints,
          qualifiedSets: unlockDelta.qualifiedSets,
          unlockedTeas: unlockDelta.unlockedTeas,
          unlockedToppings: unlockDelta.unlockedToppings,
        };
      });

      setDayStats((prev) => ({
        ...prev,
        revenue: prev.revenue + totalCoins,
        variableCost: prev.variableCost + drinkCogs,
        exp: prev.exp + gainedExp,
        served: prev.served + 1,
      }));

      resetDuoState();
      setPhase('SERVE_RESULT');
      return;
    }

    const customer = CUSTOMERS[currentOrder.customerId];
    const used = usedIngredients || { cups: 1, tea: 1, syrup: 1, ice: 0, toppingsCount: 0 };
    const drinkCogs = deductUsedIngredients(used);

    if (stars === 0) {
      sound.playWrong();
      setLeavingGuest({
        customerId: currentOrder.customerId,
        orderImg: currentOrder.orderImg,
        reason: 'spoiled',
      });
      setLastResult({
        stars: 0,
        coins: 0,
        exp: 5,
        customerName: customer?.name || currentOrder.customerName || 'Guest',
        message: customer.reactions[0],
      });
      setProgress((prev) => ({ ...prev, exp: prev.exp + 5 }));
      setDayStats((prev) => ({
        ...prev,
        variableCost: prev.variableCost + drinkCogs,
        exp: prev.exp + 5,
      }));
      setPhase('SERVE_RESULT');
      return;
    }

    const basePrice = calculateDrinkBaseSellPrice(currentOrder.recipe);
    const tipBonus = STAR_TIP_BONUS[stars] || 0;
    const decorMult = (progress.decorations?.length || 0) * ECONOMY_CONFIG.decorBonusPerItem;
    const neonMult = progress.upgrades?.neonSign ? ECONOMY_CONFIG.neonSignBonus : 0;
    const appliedPackBonus = packedTakeaway
      ? packBonusCoins || ECONOMY_CONFIG.takeawayPackBonus || 5000
      : 0;
    const totalCoins =
      Math.round(
        (basePrice + tipBonus) * (1 + decorMult + neonMult) * (customer?.coinMultiplier || 1)
      ) + appliedPackBonus;
    const gainedExp = stars * 20 + 10;

    sound.playCoins();

    if (!currentOrder.isTakeaway) {
      setSeatedGuests((prev) =>
        seatSoloGuestRandomly(
          prev,
          progress.unlockedTables,
          {
            customerId: currentOrder.customerId,
            orderImg: currentOrder.orderImg,
            sitImg: currentOrder.sitImg,
            cupSize: cupSize || currentOrder.recipe.cupSize,
            stars,
            coins: totalCoins,
            teaId,
            toppings: toppings || currentOrder.recipe?.toppings || [],
          },
          Date.now()
        )
      );
    }

    setFloatingTip({
      id: Date.now(),
      coins: totalCoins,
      exp: gainedExp,
      stars,
    });
    setTimeout(() => setFloatingTip(null), 1850);

    const prevRank = getRankInfo(progress.exp);
    const nextRank = getRankInfo(progress.exp + gainedExp);
    const didRankUp = nextRank.current.name !== prevRank.current.name;
    const hitServedMilestone = [5, 10, 20, 30, 50].includes((progress.totalServed || 0) + 1);
    const isHighTip = stars === 3 && ((customer?.coinMultiplier || 1) > 1 || totalCoins >= 58000);
    const unlockedNewViaPoints =
      (progress.unlockProgressPoints || 0) + 10 >= 100 &&
      (TEA_FLAVORS.some((t) => !(progress.unlockedTeas || []).includes(t.id)) ||
        TOPPINGS.some((t) => !(progress.unlockedToppings || []).includes(t.id)));

    if (unlockedNewViaPoints) {
      triggerPokePulse('cheer', 2800);
    }

    setLastResult({
      stars,
      coins: totalCoins,
      packBonusCoins: appliedPackBonus,
      isTakeaway: Boolean(currentOrder.isTakeaway),
      exp: gainedExp,
      qualifiedSetsAdded: 1,
      isHighTip,
      achievedMilestone: didRankUp || hitServedMilestone,
      teaId,
      customerName: customer?.name || currentOrder.customerName || 'Guest',
      message: customer.reactions[stars],
    });

    setProgress((prev) => {
      const unlockDelta = applyUnlockPtsAndQualifiedSets(prev, 10, 1);
      return {
        ...prev,
        coins: prev.coins + totalCoins,
        exp: prev.exp + gainedExp,
        totalServed: prev.totalServed + 1,
        totalThreeStars: prev.totalThreeStars + (stars === 3 ? 1 : 0),
        unlockProgressPoints: unlockDelta.unlockProgressPoints,
        qualifiedSets: unlockDelta.qualifiedSets,
        unlockedTeas: unlockDelta.unlockedTeas,
        unlockedToppings: unlockDelta.unlockedToppings,
      };
    });

    setDayStats((prev) => ({
      ...prev,
      revenue: prev.revenue + totalCoins,
      variableCost: prev.variableCost + drinkCogs,
      exp: prev.exp + gainedExp,
      served: prev.served + 1,
    }));

    setPhase('SERVE_RESULT');
  };

  // BobaGo Delivery Handlers
  const handleOpenBobaGo = () => {
    if (!bobaGoOrder) return;
    sound.playPop();
    if (
      phase === 'ORDER_QUIZ' ||
      phase === 'CRAFTING' ||
      phase === 'SERVE_RESULT'
    ) {
      setReturnPhaseAfterBobaGo(phase);
    }
    setPhase('BOBAGO_BRIEF');
  };

  const handleBobaGoServeComplete = ({
    stars,
    usedIngredients,
    packedTakeaway = false,
    packBonusCoins = 0,
  }) => {
    const completedOrder = bobaGoOrder;
    const used = usedIngredients || { cups: 1, tea: 1, syrup: 1, ice: 0, toppingsCount: 0 };
    const drinkCogs = deductUsedIngredients(used);
    const wasLate = bobaGoTimeLeft <= 0;
    const finalStars = Math.max(0, wasLate ? stars - 1 : stars);

    const basePrice = calculateDrinkBaseSellPrice(completedOrder.recipe);
    const tipBonus = wasLate ? 0 : STAR_TIP_BONUS[finalStars] || 0;
    const deliveryBonus = ECONOMY_CONFIG.bobaGoDeliveryBonus || 12000;
    const decorMult = (progress.decorations?.length || 0) * ECONOMY_CONFIG.decorBonusPerItem;
    const neonMult = progress.upgrades?.neonSign ? ECONOMY_CONFIG.neonSignBonus : 0;
    const appliedPackBonus =
      finalStars > 0 && packedTakeaway
        ? packBonusCoins || ECONOMY_CONFIG.takeawayPackBonus || 5000
        : 0;
    const fullCoins =
      finalStars > 0
        ? Math.round((basePrice + tipBonus + deliveryBonus) * (1 + decorMult + neonMult)) +
          appliedPackBonus
        : 0;
    // Late delivery penalty: 50% coin reduction, zero tip, and On-time Streak reset to 0
    const earnedCoins = wasLate ? Math.round(fullCoins * 0.5) : fullCoins;
    const nextOnTimeStreak = wasLate ? 0 : bobaGoOnTimeStreak + 1;
    setBobaGoOnTimeStreak(nextOnTimeStreak);

    setProgress((prev) => ({
      ...prev,
      coins: prev.coins + earnedCoins,
      exp: prev.exp + (finalStars > 0 ? 25 : 5),
      totalServed: prev.totalServed + (finalStars > 0 ? 1 : 0),
      bobaGoDeliveriesCompleted:
        (prev.bobaGoDeliveriesCompleted || 0) + (finalStars > 0 ? 1 : 0),
    }));

    setDayStats((prev) => ({
      ...prev,
      revenue: prev.revenue + earnedCoins,
      variableCost: prev.variableCost + drinkCogs,
      exp: prev.exp + (finalStars > 0 ? 25 : 5),
    }));

    // Immediately dismiss Jayden from BobaGo Pickup window upon handoff, and schedule next order in 20–30s
    setBobaGoOrder(null);
    setBobaGoTimeLeft(0);
    setBobaGoGraceLeft(15);
    scheduleNextBobaGoOrder(20000, 30000);

    setBobaGoDeliveryResult({
      stars: finalStars,
      coins: earnedCoins,
      fullCoins,
      packBonusCoins: appliedPackBonus,
      wasLate,
      lostTip: wasLate,
      onTimeStreak: nextOnTimeStreak,
      orderSnapshot: completedOrder,
    });
    setPhase('BOBAGO_REVIEW');
  };

  const handleCantMakeBobaGo = () => {
    sound.playWrong();
    setBobaGoOnTimeStreak(0);
    setBobaGoOrder(null);
    setBobaGoTimeLeft(0);
    setBobaGoGraceLeft(15);
    setBobaGoDeliveryResult(null);
    scheduleNextBobaGoOrder(20000, 30000);
    setPhase(returnPhaseAfterBobaGo || 'ORDER_QUIZ');
  };

  const handleBobaGoReplySubmit = (replyObj) => {
    const activeOrderSnapshot = bobaGoDeliveryResult?.orderSnapshot || bobaGoOrder;
    const activeChallenge = bobaGoDeliveryResult?.wasLate
      ? activeOrderSnapshot?.lateApology
      : activeOrderSnapshot?.review;
    if (!replyObj.isPolite && activeChallenge) {
      const politeReply = activeChallenge.replies.find((r) => r.isPolite);
      const promptMsg = bobaGoDeliveryResult?.wasLate
        ? activeChallenge.customerMessage
        : activeChallenge.goodText;
      handleRecordMistake({
        id: `bobago-reply-${activeChallenge.id}`,
        source: bobaGoDeliveryResult?.wasLate ? 'BobaGo Late Apology' : 'BobaGo Review',
        type: 'event',
        prompt: `Customer message: "${promptMsg}"`,
        questionData: {
          type: 'event',
          options: activeChallenge.replies.map((r) => r.text),
          answer: politeReply?.text || activeChallenge.replies[0].text,
        },
        explanationVi: politeReply?.feedbackVi || replyObj.feedbackVi,
      });
    }

    setProgress((prev) => ({
      ...prev,
      coins: prev.coins + (replyObj.coinsBonus || 0),
      exp: prev.exp + (replyObj.isPolite ? 15 : 5),
      reputation: Math.min(100, Math.max(0, (prev.reputation ?? 100) + (replyObj.repDelta || 0))),
    }));
  };

  const handleDoneBobaGo = () => {
    sound.playPop();
    setBobaGoOrder(null);
    setBobaGoTimeLeft(0);
    setBobaGoDeliveryResult(null);
    setPhase(returnPhaseAfterBobaGo || 'ORDER_QUIZ');
  };

  const handleNextCustomer = () => {
    sound.playPop();
    const hadHappyDeparture = !leavingGuest && (lastResult?.stars || 0) > 0;
    setLeavingGuest(null);
    setQuizFeedback('unanswered');
    resetDuoState();
    // Keep existing seated guests for 3 subsequent orders; only guests who finished all 3 orders depart
    setSeatedGuests((prev) =>
      prev
        .map((g) => ({
          ...g,
          ordersRemaining: (g.ordersRemaining ?? SEATED_GUEST_ORDER_LIFESPAN) - 1,
        }))
        .filter((g) => g.ordersRemaining >= 0)
    );
    if (hadHappyDeparture) {
      triggerPokePulse('bye', 1100);
    }

    if (progress.mode === 'endless') {
      const drawnPool = drawQuestions({
        grade: studyGrade,
        units: studyUnits,
        count: 6,
        mistakes: progress.mistakes,
        deckScope: 'endless',
      });
      const nextEndless = generateEndlessOrder(
        orderIndex + 2,
        progress.unlockedTeas,
        progress.unlockedToppings,
        drawnPool[0],
        drawnPool.slice(1),
        seatedGuests.map((g) => g.customerId).filter(Boolean),
        studyGrade,
        studyUnits
      );
      setOrderQueue([nextEndless]);
      setOrderIndex(0);
      setPhase('ORDER_QUIZ');
      maybeSpawnBobaGo(false);
      if (Math.random() < 0.2) setActiveRandomEvent(pickRandomEvent());
      return;
    }

    if (orderIndex + 1 < orderQueue.length) {
      const nextIdx = orderIndex + 1;
      setOrderIndex(nextIdx);
      setPhase('ORDER_QUIZ');
      // Ensure BobaGo appears cleanly during each day (guaranteed by Order 2 if none active yet)
      maybeSpawnBobaGo(nextIdx === 1);
      // ~20% chance for a Random Event per turn
      if (Math.random() < 0.2) {
        setActiveRandomEvent(pickRandomEvent());
      }
    } else {
      // Close shop, clear pending unaccepted BobaGo + scheduled respawn timer, and settle End-of-Day P&L
      clearBobaGoRespawnTimer();
      setBobaGoOrder(null);
      setBobaGoTimeLeft(0);
      const rent = dayStats.rent;
      const netProfit = dayStats.revenue - dayStats.variableCost - rent;

      setProgress((prev) => {
        let nextCoins = prev.coins - rent;
        let nextDebt = prev.loanDebt || 0;
        let repaidAmount = 0;
        let grantedLoan = 0;

        if (nextDebt > 0 && netProfit > 0) {
          repaidAmount = Math.min(nextDebt, netProfit, Math.max(0, nextCoins));
          nextCoins -= repaidAmount;
          nextDebt -= repaidAmount;
        }

        if (nextCoins < 0) {
          grantedLoan = ECONOMY_CONFIG.emergencyLoanAmount;
          nextCoins += grantedLoan;
          nextDebt += grantedLoan;
        }

        setLoanSettlement({ grantedLoan, repaidAmount });

        const nextCompleted = prev.completedDays.includes(prev.currentDay)
          ? prev.completedDays
          : [...prev.completedDays, prev.currentDay];

        return {
          ...prev,
          coins: nextCoins,
          loanDebt: nextDebt,
          completedDays: nextCompleted,
        };
      });

      setPhase('DAY_SUMMARY');
    }
  };

  useEnterShortcut(() => {
    handleNextCustomer();
  }, phase === 'SERVE_RESULT' && activeCorner === 'cafe');

  const handleNextDay = () => {
    const nextDay = Math.min(TOTAL_SEASON_DAYS, progress.currentDay + 1);
    setProgress((prev) => ({ ...prev, currentDay: nextDay, mode: 'season' }));
    startFreshDay(nextDay, 'season');
  };

  const handleEnterEndless = () => {
    setProgress((prev) => ({ ...prev, mode: 'endless' }));
    startFreshDay(progress.currentDay, 'endless');
  };

  const serveResultPokeMood = lastResult
    ? lastResult.outOfStock || lastResult.stars === 0
      ? 'cry'
      : lastResult.isDuo
      ? 'serve-duo'
      : lastResult.isHighTip || lastResult.achievedMilestone
      ? 'love'
      : 'thumbsup'
    : 'wave';

  const isUrgentBobaGo = Boolean(bobaGoOrder && bobaGoTimeLeft > 0 && bobaGoTimeLeft <= 15);
  const randomEventPokeMood = activeRandomEvent
    ? activeRandomEvent.id === 'hygiene_inspector' ||
      activeRandomEvent.id === 'fake_stomachache'
      ? 'shock'
      : 'laugh'
    : null;

  const pokeMood = isIdleSleeping
    ? 'sleep'
    : pokePulseMood
    ? pokePulseMood
    : randomEventPokeMood
    ? randomEventPokeMood
    : isUrgentBobaGo && phase !== 'CRAFTING' && phase !== 'BOBAGO_CRAFT'
    ? 'shock'
    : phase === 'CRAFTING' || phase === 'BOBAGO_CRAFT'
    ? 'focus'
    : phase === 'SERVE_RESULT'
    ? serveResultPokeMood
    : phase === 'BOBAGO_REVIEW'
    ? bobaGoDeliveryResult?.stars === 0
      ? 'cry'
      : bobaGoDeliveryResult?.stars === 3
      ? 'love'
      : 'thumbsup'
    : phase === 'ORDER_QUIZ'
    ? quizFeedback === 'correct'
      ? answerStreak >= 2
        ? 'cheer'
        : 'happy'
      : quizFeedback === 'wrong'
      ? 'dizzy'
      : greetWaveActive
      ? 'wave'
      : 'think'
    : phase === 'MENU_UNLOCK' || phase === 'BOBAGO_BRIEF'
    ? 'think'
    : phase === 'DAY_SUMMARY'
    ? dayStats.revenue - dayStats.variableCost - dayStats.rent >= 50000
      ? 'love'
      : 'sip'
    : greetWaveActive
    ? 'wave'
    : 'sip';

  const isMobileFullFocus = isMobileMode && (mobileView === 'brewing' || mobileView === 'quiz');
  const showMobileLobbyCard =
    isMobileMode &&
    mobileView === 'cafe' &&
    ((phase === 'ORDER_QUIZ' && Boolean(currentOrder)) ||
      (phase === 'CRAFTING' && Boolean(currentOrder)) ||
      (phase === 'BOBAGO_CRAFT' && Boolean(bobaGoOrder)));

  const handleToggleMobilePreview = () => {
    sound.playPop();
    setForceMobilePreview((prev) => !prev);
  };

  return (
    <div className="relative min-h-[100dvh] w-full max-w-full overflow-x-hidden bg-slate-900 sm:bg-gradient-to-br sm:from-mint-100 sm:via-cream-50 sm:to-blush-100 flex items-center justify-center sm:p-2">
      {/* Floating Desktop/Mobile Switcher Pill when Force Mobile Preview is active on wide screens */}
      {!isSmallScreen && forceMobilePreview && (
        <button
          type="button"
          data-testid="floating-desktop-switch-btn"
          onClick={handleToggleMobilePreview}
          title="Switch back to Desktop View"
          className="fixed top-3 right-3 z-[60] rounded-full bg-slate-900/95 text-white border-2 border-mint-300 px-3 py-1.5 text-xs font-extrabold shadow-xl inline-flex items-center gap-1.5 hover:bg-slate-800 active:scale-95 transition"
        >
          <Monitor className="w-3.5 h-3.5 text-mint-300 shrink-0" />
          <span>Desktop</span>
        </button>
      )}

      {/* Responsive Shell: Phone Frame when forceMobilePreview is ON, otherwise standard responsive layout */}
      <main
        className={`relative w-full bg-cream-50 shadow-2xl overflow-hidden flex flex-col transition-all duration-300 ${
          forceMobilePreview
            ? 'max-w-[412px] h-[min(840px,96dvh)] mx-auto border-4 border-slate-800/90 rounded-[36px]'
            : 'h-[100dvh] md:h-[min(860px,97.5dvh)] max-w-full md:max-w-[480px] sm:rounded-[32px] sm:border-[6px] sm:border-white/95'
        }`}
      >
        {activeCorner === 'practice' ? (
          <section className="flex-1 w-full max-w-full h-full overflow-hidden flex flex-col">
            <PracticeCornerPanel
              progress={progress}
              isMobileMode={isMobileMode}
              defaultGrade={studyGrade}
              bankVersion={bankVersion}
              onQuestionCorrect={handleQuestionCorrect}
              onRecordMistake={handleRecordMistake}
              onCompletePracticeRewards={handleCompletePracticeRewards}
              onBackToCafe={() => {
                sound.playPop();
                setActiveCorner('cafe');
                setMobileView('cafe');
              }}
            />
          </section>
        ) : (
          <>
            {/* TOP: 2.5D Café Scene (Hidden in Mobile Single-Focus Mode during Brewing/Quiz) */}
            {!isMobileFullFocus && (
              <div className="shrink-0">
                <CafeScene25D
                  progress={progress}
                  isMobileMode={isMobileMode}
                  isSmallScreen={isSmallScreen}
                  forceMobilePreview={forceMobilePreview}
                  onToggleMobilePreview={handleToggleMobilePreview}
                  currentOrder={currentOrder}
                  duoCupIdx={duoCupIdx}
                  duoCompletedCups={duoCompletedCups}
                  lastResult={lastResult}
                  studyGrade={studyGrade}
                  studyUnits={studyUnits}
                  phase={phase}
                  pokeMood={pokeMood}
                  seatedGuests={seatedGuests}
                  previewFullCafe={previewFullCafe}
                  onTogglePreviewFullCafe={() => {
                    sound.playPop();
                    setPreviewFullCafe((prev) => !prev);
                  }}
                  previewThemeId={previewThemeId}
                  onChangePreviewTheme={(tId) => setPreviewThemeId(tId)}
                  onExitThemePreview={() => {
                    sound.playPop();
                    setPreviewThemeId(null);
                  }}
                  onBuyTheme={handleBuyTheme}
                  onApplyTheme={handleApplyTheme}
                  leavingGuest={leavingGuest}
                  floatingTip={floatingTip}
                  orderIndex={orderIndex}
                  ordersPerDay={orderQueue.length}
                  bobaGoOrder={bobaGoOrder}
                  bobaGoTimeLeft={bobaGoTimeLeft}
                  bobaGoIsLate={bobaGoIsLate}
                  bobaGoGraceLeft={bobaGoGraceLeft}
                  bobaGoCancelNotice={bobaGoCancelNotice}
                  onOpenPractice={() => {
                    sound.playPop();
                    setActiveCorner('practice');
                  }}
                  onOpenShop={() => {
                    sound.playPop();
                    setShowShop(true);
                  }}
                  onOpenBobaGo={() => {
                    setActiveCorner('cafe');
                    handleOpenBobaGo();
                  }}
                  onOpenNotebook={() => {
                    sound.playPop();
                    setShowNotebook(true);
                  }}
                  onOpenLeaderboard={() => {
                    sound.playPop();
                    setShowLeaderboard(true);
                  }}
                  onToggleSound={handleToggleSound}
                  onOpenSettings={() => setShowSettings(true)}
                  onOpenHowToPlay={handleOpenHowToPlay}
                />
              </div>
            )}

            {/* BOTTOM WORKSPACE (Expands to 100% height in Mobile Single-Focus Mode) */}
            <section className="flex-1 min-h-0 w-full max-w-full overflow-hidden flex flex-col">
              {/* MOBILE CAFÉ LOBBY ORDER CARD (shown in Mobile Mode when mobileView === 'cafe' during active Order/Crafting) */}
              {showMobileLobbyCard && (
                <div
                  data-testid="mobile-cafe-order-card"
                  className="flex flex-1 min-h-0 flex-col justify-between bg-gradient-to-b from-mint-50 via-cream-50 to-blush-50/70 px-4 py-3.5 pb-6 overflow-y-auto"
                >
                  <div className="rounded-3xl bg-white p-4 border-2 border-mint-200 shadow-pixar-sm space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-blush-100 border border-blush-300 px-2.5 py-1 text-xs font-extrabold text-blush-700">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {phase === 'BOBAGO_CRAFT'
                            ? 'BobaGo Delivery Order'
                            : phase === 'CRAFTING'
                            ? 'Ready to Brew!'
                            : currentOrder?.isDuo
                            ? 'Duo Order · 2 Cups'
                            : 'New Customer Order'}
                        </span>
                      </span>
                      <span className="text-xs font-extrabold text-mint-700">
                        {phase === 'BOBAGO_CRAFT'
                          ? 'Jayden Waiting'
                          : currentOrder?.isDuo
                          ? currentOrder.pairLabel
                          : CUSTOMERS[currentOrder?.customerId]?.name || 'Guest'}
                      </span>
                    </div>

                    <p className="text-base font-extrabold text-slate-800 leading-snug">
                      {phase === 'BOBAGO_CRAFT'
                        ? `“${bobaGoOrder?.noteEn || 'Express BobaGo delivery order ready to brew!'}”`
                        : `“${
                            (currentOrder?.isDuo
                              ? currentOrder.cups?.[duoCupIdx]?.recipe?.spokenOrderEn
                              : currentOrder?.recipe?.spokenOrderEn) ||
                            'One fresh boba milk tea, please!'
                          }”`}
                    </p>
                    <p className="text-xs font-semibold text-slate-500">
                      {phase === 'ORDER_QUIZ'
                        ? 'Answer the English question to unlock the Boba Crafting Counter.'
                        : 'Tap below to open the fullscreen Boba Crafting Counter.'}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-3 shrink-0">
                    {phase === 'ORDER_QUIZ' ? (
                      <button
                        type="button"
                        data-testid="mobile-open-quiz-btn"
                        onClick={() => {
                          sound.playPop();
                          setMobileView('quiz');
                        }}
                        className="w-full min-h-[52px] rounded-2xl px-4 py-3 bg-gradient-to-r from-mint-400 to-mint-500 text-white font-display text-base font-bold border-b-4 border-mint-600 shadow-pixar-sm flex items-center justify-center gap-2 active:translate-y-0.5 transition"
                      >
                        <BookOpen className="w-5 h-5 shrink-0" />
                        <span>Answer Question to Brew</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid="mobile-open-brewing-btn"
                        onClick={() => {
                          sound.playPop();
                          setMobileView('brewing');
                        }}
                        className="w-full min-h-[52px] rounded-2xl px-4 py-3 bg-gradient-to-r from-blush-400 to-blush-500 text-white font-display text-base font-bold border-b-4 border-rose-600 shadow-pixar-sm flex items-center justify-center gap-2 active:translate-y-0.5 transition"
                      >
                        <Sparkles className="w-5 h-5 shrink-0" />
                        <span>Open Crafting Counter</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setActiveCorner('practice');
                      }}
                      className="w-full min-h-[48px] rounded-2xl px-4 py-2.5 bg-white text-mint-800 border-2 border-mint-300 font-display text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition"
                    >
                      <BookOpen className="w-4 h-4 text-blush-500 shrink-0" />
                      <span>Open Self-Learning Corner</span>
                    </button>
                  </div>
                </div>
              )}

              {phase === 'MORNING_TOPIC' && (
            <MorningStudyPicker
              dayNumber={progress.currentDay}
              initialGrade={studyGrade}
              initialUnits={studyUnits}
              bankVersion={bankVersion}
              onOpenTeacherBank={() => {
                sound.playPop();
                setShowTeacherBank(true);
              }}
              onConfirmTopic={handleConfirmStudyTopic}
            />
          )}

          {phase === 'MORNING_SUPPLY' && (
            <MorningSupplyPanel
              dayNumber={progress.currentDay}
              coins={progress.coins}
              inventory={progress.inventory}
              marketPrices={marketPrices}
              expiredAlertQty={expiredAlertQty}
              onCompleteSupply={handleCompleteSupply}
            />
          )}

          {phase === 'MENU_UNLOCK' && (
            <MenuUnlockPanel
              progress={progress}
              studyGrade={studyGrade}
              studyUnits={studyUnits}
              mistakes={progress.mistakes}
              unlockedTeas={progress.unlockedTeas}
              unlockedToppings={progress.unlockedToppings}
              qualifiedSets={progress.qualifiedSets || 0}
              attemptsLeft={progress.morningUnlockAttemptsLeft}
              onUseAttempt={handleUseUnlockAttempt}
              onUnlockItem={handleUnlockMenuItem}
              onQuestionCorrect={handleQuestionCorrect}
              onRecordMistake={handleRecordMistake}
              onFinishMorning={handleFinishMorning}
            />
          )}

          {phase === 'ORDER_QUIZ' && currentOrder && !showMobileLobbyCard && (
            <div className="flex flex-1 min-h-0 h-full w-full">
              <EnglishQuizPanel
                order={currentOrder}
                isMobileMode={isMobileMode}
                duoCupIdx={duoCupIdx}
                duoStage={duoStage}
                duoCompletedCups={duoCompletedCups}
                inventory={progress.inventory}
                hasHintLamp={Boolean(progress.upgrades?.hintLamp)}
                onAnswerStatusChange={setQuizFeedback}
                onQuestionCorrect={handleQuestionCorrect}
                onRecordMistake={handleRecordMistake}
                onCantMakeOrder={handleCantMakeOrder}
                onBackToCafe={() => {
                  sound.playPop();
                  setMobileView('cafe');
                }}
                onUnlockCounter={() => {
                  sound.playPop();
                  setQuizFeedback('unanswered');
                  setPhase('CRAFTING');
                  setMobileView('brewing');
                }}
              />
            </div>
          )}

          {phase === 'CRAFTING' && currentOrder && !showMobileLobbyCard && (() => {
            const activeDuoCup = currentOrder.isDuo ? currentOrder.cups?.[duoCupIdx] : null;
            const craftOrder = activeDuoCup
              ? {
                  ...currentOrder,
                  isDuo: false,
                  customerId: activeDuoCup.customerId,
                  orderImg: activeDuoCup.orderImg,
                  sitImg: activeDuoCup.sitImg,
                  recipe: activeDuoCup.recipe,
                }
              : currentOrder;
            return (
              <div className="flex flex-1 min-h-0 h-full w-full">
                <CraftingCounter
                  order={craftOrder}
                  isMobileMode={isMobileMode}
                  progress={progress}
                  duoContext={
                    activeDuoCup
                      ? {
                          cupIndex: duoCupIdx,
                          stage: duoStage,
                          customerName: activeDuoCup.customerName,
                          pairLabel: currentOrder.pairLabel,
                          readyCup: duoCompletedCups[0],
                        }
                      : null
                  }
                  initialCraftState={activeDuoCup ? duoCraftStates[duoCupIdx] : null}
                  onStageComplete={activeDuoCup ? handleDuoStageComplete : null}
                  inventory={progress.inventory}
                  unlockedTeas={progress.unlockedTeas}
                  unlockedToppings={progress.unlockedToppings}
                  hasGoldenTap={Boolean(progress.upgrades?.goldenTap)}
                  onCantMakeOrder={handleCantMakeOrder}
                  onBackToCafe={() => {
                    sound.playPop();
                    setMobileView('cafe');
                  }}
                  onServeComplete={handleServeComplete}
                />
              </div>
            );
          })()}

          {(phase === 'BOBAGO_BRIEF' || phase === 'BOBAGO_REVIEW') &&
            (bobaGoOrder || bobaGoDeliveryResult?.orderSnapshot) && (
            <BobaGoPanel
              bobaGoOrder={
                phase === 'BOBAGO_REVIEW'
                  ? bobaGoDeliveryResult?.orderSnapshot || bobaGoOrder
                  : bobaGoOrder
              }
              stage={phase === 'BOBAGO_BRIEF' ? 'brief' : 'review'}
              timeLeft={bobaGoTimeLeft}
              isLate={bobaGoIsLate}
              graceLeft={bobaGoGraceLeft}
              deliveryResult={bobaGoDeliveryResult}
              inventory={progress.inventory}
              onStartCraftBobaGo={() => setPhase('BOBAGO_CRAFT')}
              onCantMakeBobaGo={handleCantMakeBobaGo}
              onQuestionCorrect={handleQuestionCorrect}
              onRecordMistake={handleRecordMistake}
              onReplySubmit={handleBobaGoReplySubmit}
              onDoneBobaGo={handleDoneBobaGo}
            />
          )}

          {phase === 'BOBAGO_CRAFT' && bobaGoOrder && !showMobileLobbyCard && (
            <div className="flex flex-1 min-h-0 h-full w-full">
              <CraftingCounter
                order={bobaGoOrder}
                isMobileMode={isMobileMode}
                progress={progress}
                inventory={progress.inventory}
                unlockedTeas={progress.unlockedTeas}
                unlockedToppings={progress.unlockedToppings}
                hasGoldenTap={Boolean(progress.upgrades?.goldenTap)}
                onCantMakeOrder={handleCantMakeBobaGo}
                onBackToCafe={() => {
                  sound.playPop();
                  setMobileView('cafe');
                }}
                onServeComplete={handleBobaGoServeComplete}
              />
            </div>
          )}

          {phase === 'SERVE_RESULT' && lastResult && (
            <div className="h-full w-full flex flex-col justify-between bg-gradient-to-b from-mint-50 to-blush-50 p-3.5">
              <div className="rounded-3xl bg-white p-3.5 border-2 border-mint-200 shadow-pixar-sm text-center space-y-2.5 my-auto">
                <img
                  src={resolvePokeSprite(serveResultPokeMood)}
                  onError={handlePokeImgError}
                  alt={`Poke (${serveResultPokeMood})`}
                  className="w-16 h-16 object-contain mx-auto drop-shadow-sm"
                />

                <div className="flex items-center justify-center gap-1">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`w-6 h-6 ${
                        s <= lastResult.stars
                          ? 'text-amber-400 fill-amber-400 drop-shadow-sm'
                          : 'text-slate-200 fill-slate-200'
                      }`}
                    />
                  ))}
                </div>

                <div>
                  <h3 className="font-display text-base font-bold text-slate-800">
                    {lastResult.outOfStock
                      ? 'Polite Out-of-Stock Refusal'
                      : lastResult.stars === 3
                      ? 'Masterpiece Boba!'
                      : lastResult.stars === 2
                      ? 'Tasty Cup Served!'
                      : lastResult.stars === 1
                      ? 'Drinkable, Room to Improve'
                      : 'Drink Spoiled! Guest Left'}
                  </h3>
                  <p className="mt-1 text-xs font-semibold italic text-slate-600">
                    {lastResult.outOfStock
                      ? `You: “${lastResult.message}”`
                      : `${lastResult.customerName}: “${lastResult.message}”`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-700 border border-amber-300 inline-flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5" />
                    <span>+{formatCoins(lastResult.coins, true)} Mint Coins</span>
                  </span>
                  <span className="rounded-full bg-mint-100 px-3 py-1 text-xs font-extrabold text-mint-700 border border-mint-300">
                    +{lastResult.exp} EXP
                  </span>
                  {lastResult.packBonusCoins > 0 && !lastResult.outOfStock && lastResult.stars > 0 && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 border border-emerald-300 inline-flex items-center gap-1">
                      <ShoppingBag className="w-3 h-3" />
                      <span>Takeaway Pack +{formatCoins(lastResult.packBonusCoins, true)}</span>
                    </span>
                  )}
                  {lastResult.isDuo && !lastResult.outOfStock && lastResult.stars > 0 && (
                    <>
                      <span className="rounded-full bg-blush-100 px-2.5 py-1 text-[11px] font-extrabold text-blush-600 border border-blush-300 inline-flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        <span>Duo Combo Bonus +15%</span>
                      </span>
                      <span className="rounded-full bg-sky-100 px-2.5 py-1 text-[11px] font-extrabold text-sky-700 border border-sky-300 inline-flex items-center gap-1">
                        <Unlock className="w-3 h-3" />
                        <span>+{lastResult.qualifiedSetsAdded || 2} Qualified Sets</span>
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={handleNextCustomer}
                  className="w-full rounded-2xl py-2.5 font-display text-sm font-bold bg-gradient-to-r from-mint-400 to-mint-500 text-white border-b-4 border-mint-600 shadow-pixar-sm active:translate-y-0.5 flex items-center justify-center gap-1.5"
                >
                  <span>
                    {progress.mode === 'season' && orderIndex + 1 >= orderQueue.length
                      ? 'Close Shop · View P&L'
                      : 'Next Customer'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    setActiveCorner('practice');
                  }}
                  className="w-full rounded-xl py-2 font-display text-xs font-bold bg-white text-mint-700 border-2 border-mint-300 flex items-center justify-center gap-1.5 active:scale-95"
                >
                  <BookOpen className="w-3.5 h-3.5 text-blush-500" />
                  <span>Go to Self-Learning Corner</span>
                </button>
              </div>
            </div>
          )}

          {phase === 'DAY_SUMMARY' && (
            <DaySummaryModal
              dayNumber={progress.currentDay}
              dayStats={dayStats}
              progress={progress}
              loanSettlement={loanSettlement}
              onBuyUpgrade={handleBuyUpgrade}
              onBuyTheme={handleBuyTheme}
              onApplyTheme={handleApplyTheme}
              onUnlockTable={handleUnlockTable}
              onNextDay={handleNextDay}
              onEnterEndless={handleEnterEndless}
              onReplayDay={() => startFreshDay(progress.currentDay, 'season')}
            />
          )}
            </section>
          </>
        )}

        {/* Café Themes Shop Modal (opened from HUD cart/shop icon) */}
        {showShop && (
          <ShopDecorModal
            progress={progress}
            previewThemeId={previewThemeId}
            onBuyTheme={handleBuyTheme}
            onApplyTheme={handleApplyTheme}
            onPreviewTheme={handlePreviewTheme}
            onClose={() => setShowShop(false)}
          />
        )}

        {/* Poke's Mistake Notebook Modal */}
        {showNotebook && (
          <MistakeNotebookModal
            mistakes={progress.mistakes || []}
            resolvedCount={progress.resolvedMistakesCount || 0}
            onResolveMistake={handleResolveMistake}
            onIncrementWrong={handleIncrementMistakeWrong}
            onClose={() => setShowNotebook(false)}
          />
        )}

        {/* Surprise Random Event Modal (~20% chance per turn) */}
        {activeRandomEvent && (
          <RandomEventModal
            event={activeRandomEvent}
            onResolveEvent={handleResolveRandomEvent}
          />
        )}

        {/* Onboarding / Profile / Mode Modal */}
        {showSettings && (
          <ProfileSetupModal
            progress={progress}
            savedProfiles={savedProfiles}
            isFirstLaunch={!progress.hasSeenOnboarding}
            hasExistingSave={hasExistingSave}
            onSaveProfile={handleSaveProfile}
            onCreateNewProfile={handleCreateNewProfile}
            onSwitchProfile={handleSwitchProfile}
            onDeleteProfile={handleDeleteProfile}
            onContinueExisting={handleContinueExisting}
            onImportSaveCode={handleImportSaveCode}
            onSwitchMode={handleSwitchMode}
            onSelectDay={handleSelectDay}
            onUnlockTable={handleUnlockTable}
            onOpenLeaderboard={() => {
              sound.playPop();
              setShowSettings(false);
              setShowLeaderboard(true);
            }}
            onOpenTeacherBank={() => {
              sound.playPop();
              setShowSettings(false);
              setShowTeacherBank(true);
            }}
            onResetAll={handleResetAll}
            onClose={() => setShowSettings(false)}
          />
        )}

        {/* Class Leaderboard Modal */}
        {showLeaderboard && (
          <LeaderboardModal
            progress={progress}
            onClose={() => setShowLeaderboard(false)}
          />
        )}

        {/* Teacher CSV Question Bank Modal */}
        {showTeacherBank && (
          <TeacherQuestionBankModal
            onBankUpdated={() => setBankVersion((v) => v + 1)}
            onClose={() => setShowTeacherBank(false)}
          />
        )}

        {/* How to Play / Onboarding Guide Modal */}
        {showHowToPlay && (
          <HowToPlayModal onClose={handleCloseHowToPlay} />
        )}

        {/* Milestone Menu Unlock Celebration Banner (Ms. Khanh Farm Delivery) */}
        {unlockedTeaBanner && unlockedTeaBanner.length > 0 && (
          <div
            data-testid="ms-khanh-milestone-toast"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 pointer-events-none max-w-[92vw]"
          >
            <div className="rounded-2xl bg-gradient-to-r from-mint-500 to-blush-400 text-white px-3 py-2 shadow-pixar border-2 border-white flex items-center gap-2.5 animate-bounce">
              <div className="w-10 h-11 rounded-xl bg-white p-0.5 shrink-0 flex items-center justify-center overflow-hidden shadow-xs">
                <img
                  src={MS_KHANH_NPC.avatar}
                  alt={`${MS_KHANH_NPC.name} - ${MS_KHANH_NPC.role}`}
                  draggable={false}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0 text-left">
                <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide text-cream-50">
                  <Unlock className="w-3 h-3 shrink-0" />
                  <span>{MS_KHANH_NPC.name} · Fresh Farm Delivery</span>
                </div>
                <div className="text-xs font-extrabold leading-tight truncate">
                  New Menu Unlocked: {unlockedTeaBanner.join(', ')}!
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
