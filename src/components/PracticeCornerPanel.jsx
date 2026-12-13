import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  BookOpen,
  Play,
  Check,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Volume2,
  Gauge,
  Eye,
  Coins,
  Sparkles,
  Unlock,
  Award,
  FileSpreadsheet,
  Clock,
  Flag,
  Grid3X3,
  Send,
  Filter,
  Loader2,
  AlertCircle,
  Trophy,
  FileText,
} from 'lucide-react';
import { getExamCatalog, loadExamQuestions } from '../utils/examCsvLoader';
import { getAllQuestionsForSelection } from '../data/curriculum';
import { buildFillHint, formatFillPrompt, isFillAnswerCorrect } from '../utils/fillHint';
import { normalizeScrambleQuestion } from '../utils/scrambleHelper';
import {
  drawFromDeck,
  markDeckIdsUsed,
  shuffleQuestionOptions,
} from '../utils/questionDeckManager';
import { ECONOMY_CONFIG, formatCoins } from '../config/pricingConfig';
import { TEA_FLAVORS, TOPPINGS } from '../types/game';
import { sound } from '../utils/sound';
import { speakEnglish } from '../utils/speech';
import FillHintBadge from './FillHintBadge';
import UnitIcon from './UnitIcon';
import ReadingPassageBox, { splitReadingPassageAndQuestion } from './ReadingPassageBox';
import { resolvePokeSprite, handlePokeImgError } from '../utils/pokeSprites';
import { useEnterShortcut } from '../utils/useEnterShortcut';

const TIMED_EXAM_SECONDS = 50 * 60;

function speakAudio(text, isSlow = false) {
  speakEnglish(text, { slow: isSlow });
}

function formatTimerClock(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getUserAnswerText(q, state) {
  if (!q || !state) return '';
  const isDict = q.type === 'listen' && (!q.options || q.options.length === 0);
  if (q.type === 'choice' || (q.type === 'listen' && !isDict)) {
    return state.choice || '';
  }
  if (q.type === 'fill' || isDict) {
    return (state.fill || '').trim();
  }
  if (q.type === 'arrange') {
    return (state.arranged || []).map((w) => w.text).join(' ').trim();
  }
  if (q.type === 'letters') {
    return (state.lettersPicked || []).map((l) => l.char).join('');
  }
  return '';
}

function isQuestionStateCorrect(q, state) {
  const ans = getUserAnswerText(q, state);
  if (!ans) return false;
  const isDict = q.type === 'listen' && (!q.options || q.options.length === 0);
  if (q.type === 'fill' || isDict) {
    return isFillAnswerCorrect(ans, q.answer);
  }
  if (q.type === 'letters') {
    return ans.toLowerCase() === String(q.answer || '').toLowerCase();
  }
  return ans === q.answer;
}

export default function PracticeCornerPanel({
  progress,
  isMobileMode = false,
  defaultGrade = 10,
  bankVersion = 0,
  onQuestionCorrect,
  onRecordMistake,
  onCompletePracticeRewards,
  onBackToCafe,
}) {
  const examCatalog = useMemo(
    () => getExamCatalog(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bankVersion]
  );

  const availableGrades = examCatalog.grades;
  const initialGrade = availableGrades.includes(defaultGrade)
    ? defaultGrade
    : availableGrades[0] || defaultGrade;

  const [stage, setStage] = useState('setup'); // 'setup' | 'quiz' | 'summary'
  const [selectedGrade, setSelectedGrade] = useState(initialGrade);
  const [selectedUnitNums, setSelectedUnitNums] = useState([]);
  const [useMixedDeck, setUseMixedDeck] = useState(false);
  const [selectedTestId, setSelectedTestId] = useState(null);
  const [examMode, setExamMode] = useState('practice'); // 'practice' | 'timed'
  const [loadingExam, setLoadingExam] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Active session state
  const [activeExamMeta, setActiveExamMeta] = useState(null);
  const [sessionQuestions, setSessionQuestions] = useState([]);
  const [isRetryRound, setIsRetryRound] = useState(false);
  const [qIdx, setQIdx] = useState(0);
  const [answersByIdx, setAnswersByIdx] = useState({});
  const [checkedByIdx, setCheckedByIdx] = useState({});
  const [flaggedSet, setFlaggedSet] = useState(() => new Set());
  const [showNavigator, setShowNavigator] = useState(false);
  const [showCaptionByIdx, setShowCaptionByIdx] = useState({});
  const [timeLeftSec, setTimeLeftSec] = useState(TIMED_EXAM_SECONDS);
  const [incorrectOnlyReview, setIncorrectOnlyReview] = useState(false);
  const [practiceStreak, setPracticeStreak] = useState(0);

  const [reviewRows, setReviewRows] = useState([]);
  const [summaryRewards, setSummaryRewards] = useState(null);

  useEffect(() => {
    if (availableGrades.includes(defaultGrade)) {
      setSelectedGrade(defaultGrade);
    } else if (availableGrades.length > 0 && !availableGrades.includes(selectedGrade)) {
      setSelectedGrade(availableGrades[0]);
    }
  }, [defaultGrade, availableGrades, selectedGrade]);

  const gradeEntry = examCatalog.byGrade[selectedGrade] || null;
  const unitsList = useMemo(() => gradeEntry?.units || [], [gradeEntry]);

  // Keep selectedUnitNums valid whenever grade changes
  useEffect(() => {
    if (unitsList.length === 0) {
      setSelectedUnitNums([]);
      return;
    }
    const validSet = new Set(unitsList.map((u) => u.unit));
    setSelectedUnitNums((prev) => {
      const kept = prev.filter((u) => validSet.has(u));
      if (kept.length > 0) return kept;
      return [unitsList[0].unit];
    });
  }, [unitsList]);

  const sortedSelectedUnits = useMemo(
    () => [...new Set(selectedUnitNums)].sort((a, b) => a - b),
    [selectedUnitNums]
  );

  const selectedUnitEntries = useMemo(
    () => unitsList.filter((u) => sortedSelectedUnits.includes(u.unit)),
    [unitsList, sortedSelectedUnits]
  );

  const primaryUnitEntry = selectedUnitEntries[0] || unitsList[0] || null;
  const isMultiUnitMode = sortedSelectedUnits.length > 1;
  const effectiveMixedDeck = isMultiUnitMode || useMixedDeck;

  const toggleUnit = (unitNum) => {
    sound.playPop();
    setLoadError('');
    setSelectedUnitNums((prev) => {
      if (prev.includes(unitNum)) {
        return prev.length > 1 ? prev.filter((u) => u !== unitNum) : prev;
      }
      return [...prev, unitNum].sort((a, b) => a - b);
    });
  };

  const handleToggleAllUnits = () => {
    sound.playPop();
    setLoadError('');
    if (sortedSelectedUnits.length === unitsList.length) {
      setSelectedUnitNums(unitsList.length > 0 ? [unitsList[0].unit] : []);
    } else {
      setSelectedUnitNums(unitsList.map((u) => u.unit));
    }
  };

  const testsInSelectedUnit = useMemo(
    () => primaryUnitEntry?.tests || [],
    [primaryUnitEntry]
  );

  const combinedCheckedTests = useMemo(
    () => selectedUnitEntries.flatMap((u) => u.tests || []),
    [selectedUnitEntries]
  );

  const combinedCheckedQuestionsCount = useMemo(
    () => combinedCheckedTests.reduce((sum, t) => sum + (Number(t.questionCount) || 0), 0),
    [combinedCheckedTests]
  );

  // Keep selectedTestId valid whenever unit changes
  useEffect(() => {
    if (testsInSelectedUnit.length === 0) {
      setSelectedTestId(null);
      return;
    }
    if (!testsInSelectedUnit.some((t) => t.id === selectedTestId)) {
      setSelectedTestId(testsInSelectedUnit[0].id);
    }
  }, [testsInSelectedUnit, selectedTestId]);

  const selectedExam = useMemo(
    () => testsInSelectedUnit.find((t) => t.id === selectedTestId) || testsInSelectedUnit[0] || null,
    [testsInSelectedUnit, selectedTestId]
  );

  const examTestRecords = progress?.examTestRecords || {};

  const buildInitialQuestionStates = (questionsList) => {
    const map = {};
    questionsList.forEach((q, idx) => {
      map[idx] = {
        choice: null,
        fill: '',
        arranged: [],
        arrangeBank: q.words ? [...q.words] : [],
        lettersPicked: [],
        letterBank: q.letters ? [...q.letters] : [],
      };
    });
    return map;
  };

  const finalizeSession = useCallback(() => {
    const rows = sessionQuestions.map((q, idx) => {
      const state = answersByIdx[idx];
      const userAnswer = getUserAnswerText(q, state) || '(Not answered)';
      const isCorrect = isQuestionStateCorrect(q, state);
      const alreadyRecorded = Boolean(checkedByIdx[idx]);

      if (!alreadyRecorded) {
        if (isCorrect) {
          onQuestionCorrect?.(q.uniqueKey || q.id);
        } else {
          onRecordMistake?.({
            id: `practice-${q.id}`,
            source: `Self-Learning Corner (G${q.grade || selectedGrade} · U${q.unit})`,
            type: q.type,
            prompt: q.prompt,
            questionData: q,
            explanationVi: q.explanationVi,
          });
        }
      }

      return {
        idx,
        question: q,
        userAnswer,
        correct: isCorrect,
        flagged: flaggedSet.has(idx),
      };
    });

    const finalCorrect = rows.filter((r) => r.correct).length;
    const baseTestReward = ECONOMY_CONFIG.selfLearningTestReward || 50000;
    const earnedCoins = isRetryRound
      ? Math.round((finalCorrect / Math.max(1, rows.length)) * (baseTestReward * 0.5))
      : baseTestReward;
    const earnedExp = isRetryRound ? finalCorrect * 5 : finalCorrect * 10;
    const earnedUnlockPts = isRetryRound ? finalCorrect * 3 : finalCorrect * 6;
    const rewardResult = onCompletePracticeRewards?.({
      testId: isRetryRound ? null : activeExamMeta?.id || null,
      correctCount: finalCorrect,
      totalCount: rows.length,
      earnedCoins,
      earnedExp,
      earnedUnlockPts,
    });

    setReviewRows(rows);
    setSummaryRewards({
      correctCount: finalCorrect,
      totalCount: rows.length,
      earnedCoins,
      earnedExp,
      earnedUnlockPts,
      unlockedItem: rewardResult?.unlockedItem || null,
    });
    sound.playCoins();
    setShowNavigator(false);
    setIncorrectOnlyReview(false);
    setStage('summary');
  }, [
    activeExamMeta,
    answersByIdx,
    checkedByIdx,
    flaggedSet,
    isRetryRound,
    onCompletePracticeRewards,
    onQuestionCorrect,
    onRecordMistake,
    selectedGrade,
    sessionQuestions,
  ]);

  // Countdown for Timed Exam (50m)
  useEffect(() => {
    if (stage !== 'quiz' || examMode !== 'timed') return undefined;
    if (timeLeftSec <= 0) {
      finalizeSession();
      return undefined;
    }
    const timer = setInterval(() => {
      setTimeLeftSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [stage, examMode, timeLeftSec, finalizeSession]);

  const startSessionWithList = (questionsList, retryFlag = false, examMeta = activeExamMeta) => {
    if (!questionsList || questionsList.length === 0) return;
    sound.playPop();
    const normalizedList = questionsList.map((q) =>
      shuffleQuestionOptions(normalizeScrambleQuestion(q))
    );
    setActiveExamMeta(examMeta || null);
    setSessionQuestions(normalizedList);
    setIsRetryRound(retryFlag);
    setQIdx(0);
    setAnswersByIdx(buildInitialQuestionStates(normalizedList));
    setCheckedByIdx({});
    setFlaggedSet(new Set());
    setShowNavigator(false);
    setShowCaptionByIdx({});
    setTimeLeftSec(TIMED_EXAM_SECONDS);
    setReviewRows([]);
    setSummaryRewards(null);
    setPracticeStreak(0);
    setStage('quiz');
  };

  const handleStartTest = async () => {
    if (loadingExam) return;
    setLoadingExam(true);
    setLoadError('');
    try {
      if (effectiveMixedDeck) {
        if (combinedCheckedTests.length === 0 && sortedSelectedUnits.length === 0) {
          setLoadError('Please select at least one Unit to start practicing.');
          return;
        }
        const loadedArrays = await Promise.all(
          combinedCheckedTests.map(async (test) => {
            try {
              const qs = await loadExamQuestions(test);
              return (qs || []).map((q, idx) => ({
                ...q,
                id: q.id || `${test.id}-q${idx + 1}`,
                unit: q.unit || test.unit,
                grade: q.grade || test.grade || selectedGrade,
              }));
            } catch {
              return [];
            }
          })
        );
        let mergedPool = loadedArrays.flat().filter((q) => Boolean(q?.prompt));
        if (mergedPool.length === 0) {
          mergedPool = getAllQuestionsForSelection(selectedGrade, sortedSelectedUnits);
        }
        if (mergedPool.length === 0) {
          setLoadError('No valid questions found across the selected Units.');
          return;
        }
        const unitKey = sortedSelectedUnits.join('-');
        const deckKey = `practice_mix_g${selectedGrade}_u${unitKey}`;
        const drawCount = Math.min(25, mergedPool.length);
        const { drawn } = drawFromDeck(deckKey, mergedPool, drawCount, {
          shuffleOptions: true,
        });
        const unitLabel = `U${sortedSelectedUnits.join(', U')}`;
        const mixedMeta = {
          id: deckKey,
          deckKey,
          grade: selectedGrade,
          unit: sortedSelectedUnits.join(','),
          label: `Mixed Deck (${unitLabel})`,
          questionCount: drawn.length,
          isMixedDeck: true,
        };
        startSessionWithList(drawn, false, mixedMeta);
        return;
      }

      if (!selectedExam) return;
      const parsedQuestions = await loadExamQuestions(selectedExam);
      if (!parsedQuestions || parsedQuestions.length === 0) {
        setLoadError(`No valid questions found in ${selectedExam.fileName}.`);
        return;
      }
      const normalizedParsed = parsedQuestions.map((q, idx) => ({
        ...q,
        id: q.id || `${selectedExam.id}-q${idx + 1}`,
      }));
      const deckKey = `practice_test_${selectedExam.id}`;
      const sessionQs =
        examMode === 'practice'
          ? drawFromDeck(deckKey, normalizedParsed, normalizedParsed.length, {
              shuffleOptions: true,
            }).drawn
          : normalizedParsed.map((q) => shuffleQuestionOptions(q));

      startSessionWithList(sessionQs, false, { ...selectedExam, deckKey });
    } catch (err) {
      setLoadError(err?.message || 'Unable to load exam CSV file.');
    } finally {
      setLoadingExam(false);
    }
  };

  const currentQ = sessionQuestions[qIdx];
  const currentState = answersByIdx[qIdx] || {};
  const checkedFeedback = checkedByIdx[qIdx] || null;
  const isDictationListen =
    currentQ?.type === 'listen' && (!currentQ.options || currentQ.options.length === 0);

  const updateCurrentState = (patch) => {
    setAnswersByIdx((prev) => ({
      ...prev,
      [qIdx]: { ...(prev[qIdx] || {}), ...patch },
    }));
  };

  const handleCheckPracticeAnswer = () => {
    if (!currentQ || checkedFeedback) return;
    const userAnswer = getUserAnswerText(currentQ, currentState);
    if (!userAnswer) return;
    const isCorrect = isQuestionStateCorrect(currentQ, currentState);
    if (isCorrect) {
      sound.playCorrect();
      setPracticeStreak((s) => s + 1);
      onQuestionCorrect?.(currentQ.uniqueKey || currentQ.id);
    } else {
      sound.playWrong();
      setPracticeStreak(0);
      onRecordMistake?.({
        id: `practice-${currentQ.id}`,
        source: `Self-Learning Corner (G${currentQ.grade || selectedGrade} · U${currentQ.unit})`,
        type: currentQ.type,
        prompt: currentQ.prompt,
        questionData: currentQ,
        explanationVi: currentQ.explanationVi,
      });
    }
    if (activeExamMeta?.deckKey && (currentQ.uniqueKey || currentQ.id)) {
      markDeckIdsUsed(activeExamMeta.deckKey, [currentQ.uniqueKey || currentQ.id]);
    }
    setCheckedByIdx((prev) => ({
      ...prev,
      [qIdx]: {
        correct: isCorrect,
        correctAnswer: currentQ.answer,
        explanationVi: currentQ.explanationVi,
      },
    }));
  };

  const toggleFlagCurrent = () => {
    sound.playPop();
    setFlaggedSet((prev) => {
      const next = new Set(prev);
      if (next.has(qIdx)) next.delete(qIdx);
      else next.add(qIdx);
      return next;
    });
  };

  const unlockPts = (progress?.unlockProgressPoints || 0) % 100;
  const lockedCount =
    TEA_FLAVORS.filter((t) => !(progress?.unlockedTeas || []).includes(t.id)).length +
    TOPPINGS.filter((t) => !(progress?.unlockedToppings || []).includes(t.id)).length;

  const canCheckPractice =
    stage === 'quiz' &&
    Boolean(currentQ) &&
    examMode === 'practice' &&
    !checkedFeedback &&
    Boolean(getUserAnswerText(currentQ, currentState));

  useEnterShortcut(() => {
    if (stage !== 'quiz' || !currentQ) return;
    if (examMode === 'practice' && !checkedFeedback) {
      if (canCheckPractice) handleCheckPracticeAnswer();
      return;
    }
    if ((examMode === 'timed' || checkedFeedback) && qIdx + 1 < sessionQuestions.length) {
      sound.playPop();
      setQIdx((i) => Math.min(sessionQuestions.length - 1, i + 1));
    }
  }, stage === 'quiz' && Boolean(currentQ));

  // STAGE 1: SETUP SCREEN (FULLSCREEN SELF-LEARNING CORNER)
  if (stage === 'setup') {
    const selectedQuestionCount = selectedExam?.questionCount || 0;
    const completedTotalInCatalog = Object.keys(examTestRecords).length;

    return (
      <div
        className={`h-full w-full max-w-full flex flex-col justify-between bg-gradient-to-b from-mint-50 via-cream-50 to-blush-50/60 px-3 overflow-hidden overflow-x-hidden ${
          isMobileMode ? 'pt-2.5 pb-6' : 'pt-2.5 pb-6 md:py-2.5'
        }`}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2 pb-1 shrink-0">
          <button
            type="button"
            onClick={onBackToCafe}
            className="rounded-xl bg-white px-2.5 py-1.5 text-xs font-extrabold text-mint-800 border-2 border-mint-200 shadow-sm flex items-center gap-1 active:scale-95"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Café</span>
          </button>

          <div className="flex items-center gap-1.5 min-w-0">
            <BookOpen className="w-4 h-4 text-blush-500 shrink-0" />
            <span className="font-display text-sm font-bold text-slate-800 truncate">
              Self-Learning Corner
            </span>
          </div>

          <span className="rounded-full bg-amber-50 border border-amber-300 px-2 py-1 text-[10px] font-extrabold text-amber-700 flex items-center gap-1 shrink-0">
            <Unlock className="w-3 h-3" />
            <span>{unlockPts}/100</span>
          </span>
        </div>

        {/* Scrollable Config Body */}
        <div className="flex-1 overflow-y-auto thin-scroll my-1 space-y-2 pr-0.5">
          {/* Welcome Banner */}
          <div className="rounded-2xl bg-white p-2.5 border-2 border-mint-200 shadow-pixar-sm flex items-center gap-2.5">
            <img
              src="/poke/poke-study.png"
              onError={handlePokeImgError}
              alt="Poke Study Desk"
              className="w-12 h-12 object-contain shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <div className="font-display text-xs font-bold text-mint-800">
                  CSV Mock Exam Bank · Self-Learning Corner
                </div>
                <span className="rounded-full bg-mint-100 border border-mint-300 px-2 py-0.5 text-[9px] font-extrabold text-mint-800 inline-flex items-center gap-1">
                  <FileSpreadsheet className="w-2.5 h-2.5" />
                  <span>{examCatalog.totalTests} Tests · {completedTotalInCatalog} Done</span>
                </span>
              </div>
              <p className="text-[10px] font-semibold text-slate-600 leading-snug mt-0.5">
                Pick a Grade, Unit, and Mock Test to earn Mint Coins &amp; unlock points ({lockedCount} New Stock items locked).
              </p>
            </div>
          </div>

          {availableGrades.length === 0 ? (
            <div className="rounded-2xl bg-white p-4 border-2 border-amber-200 text-center space-y-1.5">
              <AlertCircle className="w-6 h-6 text-amber-500 mx-auto" />
              <div className="text-xs font-extrabold text-slate-800">
                No CSV Exam Files Detected
              </div>
              <p className="text-[10px] font-semibold text-slate-500">
                Add CSV test files under public/exams/ (for example g10/g10_unit1_test1.csv) to populate the Self-Learning Corner.
              </p>
            </div>
          ) : (
            <>
              {/* 1. Select Grade & Unit */}
              <div className="rounded-2xl bg-white p-2.5 border border-mint-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-slate-700">
                    1. Select Grade &amp; Unit ({sortedSelectedUnits.length} checked)
                  </span>
                  <div className="flex items-center gap-1.5">
                    {unitsList.length > 1 && (
                      <button
                        type="button"
                        data-testid="practice-select-all-units-btn"
                        onClick={handleToggleAllUnits}
                        className="rounded-lg bg-mint-50 border border-mint-300 px-2 py-0.5 text-[10px] font-extrabold text-mint-800 active:scale-95"
                      >
                        {sortedSelectedUnits.length === unitsList.length ? 'Only First' : 'All Units'}
                      </button>
                    )}
                    {gradeEntry && (
                      <span className="text-[9.5px] font-extrabold text-mint-700">
                        {gradeEntry.totalTests} Tests
                      </span>
                    )}
                  </div>
                </div>

                {/* Dynamic Grade Tabs (auto-hides grades without CSV files) */}
                <div
                  className={`grid gap-1.5 ${
                    availableGrades.length === 1
                      ? 'grid-cols-1'
                      : availableGrades.length === 2
                      ? 'grid-cols-2'
                      : availableGrades.length === 4
                      ? 'grid-cols-4'
                      : 'grid-cols-3'
                  }`}
                >
                  {availableGrades.map((g) => {
                    const gCount = examCatalog.byGrade[g]?.totalTests || 0;
                    const active = selectedGrade === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        data-testid={`grade-tab-${g}`}
                        onClick={() => {
                          sound.playPop();
                          setSelectedGrade(g);
                          setLoadError('');
                        }}
                        className={`rounded-xl px-2 font-extrabold border-2 transition flex items-center justify-center gap-1 ${
                          isMobileMode ? 'min-h-[48px] py-2 text-base' : 'py-1.5 text-xs'
                        } ${
                          active
                            ? 'bg-blush-400 text-white border-blush-500 shadow-sm'
                            : 'bg-cream-50 text-slate-600 border-cream-200 hover:border-blush-200'
                        }`}
                      >
                        <span>Grade {g}</span>
                        <span
                          className={`text-[9px] px-1.5 py-0.2 rounded-full ${
                            active ? 'bg-white/25 text-white' : 'bg-white text-slate-500'
                          }`}
                        >
                          {gCount}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Unit Selector Grid with Dynamic Test Count & Completion Badges */}
                <div
                  className={`grid gap-1.5 overflow-y-auto thin-scroll pt-0.5 ${
                    isMobileMode ? 'grid-cols-1 max-h-[210px]' : 'grid-cols-1 sm:grid-cols-2 max-h-[168px]'
                  }`}
                >
                  {unitsList.map((u) => {
                    const active = sortedSelectedUnits.includes(u.unit);
                    const testCount = u.tests.length;
                    const doneCount = u.tests.filter((t) => Boolean(examTestRecords[t.id])).length;
                    return (
                      <button
                        key={`${selectedGrade}-${u.unit}`}
                        type="button"
                        data-testid={`unit-card-g${selectedGrade}-u${u.unit}`}
                        onClick={() => toggleUnit(u.unit)}
                        className={`rounded-xl px-2.5 border-2 text-left transition flex items-center justify-between gap-2 ${
                          isMobileMode ? 'min-h-[48px] py-2' : 'py-1.5'
                        } ${
                          active
                            ? 'bg-mint-50 border-mint-500 text-mint-900 shadow-sm'
                            : 'bg-cream-50/70 border-cream-200 text-slate-700 hover:border-mint-300'
                        }`}
                      >
                        <UnitIcon grade={selectedGrade} unit={u.unit} size={28} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <span className={isMobileMode ? 'text-base font-extrabold' : 'text-[10.5px] font-extrabold'}>
                              Unit {u.unit}
                            </span>
                            {doneCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-mint-100 border border-mint-300 px-1.5 py-0.2 text-[8.5px] font-extrabold text-mint-800">
                                <CheckCircle2 className="w-2.5 h-2.5 text-mint-600" />
                                <span>{doneCount}/{testCount}</span>
                              </span>
                            )}
                          </div>
                          <div className="text-[9.5px] font-semibold text-slate-500 truncate">
                            {u.title}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold border ${
                              active
                                ? 'bg-mint-500 text-white border-mint-600'
                                : 'bg-white text-slate-600 border-cream-300'
                            }`}
                          >
                            {testCount}T
                          </span>
                          <span
                            className={`w-5 h-5 rounded-md border-2 flex items-center justify-center ${
                              active
                                ? 'bg-mint-500 border-mint-600 text-white'
                                : 'bg-white border-slate-300 text-transparent'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Dynamic Test List (or Combined Multi-Unit Shuffled Deck) */}
              {primaryUnitEntry && (
                <div className="rounded-2xl bg-white p-2.5 border border-blush-200 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] font-extrabold text-slate-700">
                      {isMultiUnitMode
                        ? `2. Multi-Unit Deck · Units ${sortedSelectedUnits.join(', ')} (${combinedCheckedTests.length} Tests)`
                        : `2. Select Test · Unit ${primaryUnitEntry.unit} (${testsInSelectedUnit.length} ${
                            testsInSelectedUnit.length === 1 ? 'Test' : 'Tests'
                          })`}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {!isMultiUnitMode && (
                        <button
                          type="button"
                          onClick={() => {
                            sound.playPop();
                            setUseMixedDeck((v) => !v);
                          }}
                          className={`rounded-full px-2 py-0.5 text-[9.5px] font-extrabold border transition ${
                            useMixedDeck
                              ? 'bg-mint-500 text-white border-mint-600'
                              : 'bg-mint-50 text-mint-800 border-mint-300'
                          }`}
                        >
                          {useMixedDeck ? 'Mixed Deck: ON' : 'Mix Unit Tests'}
                        </button>
                      )}
                      {effectiveMixedDeck ? (
                        <span className="rounded-full bg-blush-50 border border-blush-200 px-2 py-0.5 text-[9.5px] font-extrabold text-blush-700">
                          {combinedCheckedQuestionsCount} Qs Pool
                        </span>
                      ) : selectedExam ? (
                        <span className="rounded-full bg-blush-50 border border-blush-200 px-2 py-0.5 text-[9.5px] font-extrabold text-blush-700">
                          {selectedExam.questionCount} Qs
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {effectiveMixedDeck ? (
                    <div className="rounded-xl bg-gradient-to-r from-mint-50 via-cream-50 to-blush-50 border-2 border-mint-300 p-2.5 space-y-1">
                      <div className="text-xs font-extrabold text-mint-900 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-blush-500 shrink-0" />
                        <span>
                          Fisher–Yates Anti-Repeat Deck · G{selectedGrade} (U{sortedSelectedUnits.join(', U')})
                        </span>
                      </div>
                      <p className="text-[10.5px] font-semibold text-slate-600 leading-snug">
                        Merges all {combinedCheckedTests.length} tests ({combinedCheckedQuestionsCount} Qs) from checked Units, draws unseen questions first, and shuffles A/B/C/D options cleanly!
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Dynamic Test Cards (supports 5, 10, or any number of CSV tests) */}
                      <div
                        className={`grid gap-1.5 overflow-y-auto thin-scroll pr-0.5 ${
                          isMobileMode ? 'grid-cols-2 max-h-[190px]' : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5 max-h-[156px]'
                        }`}
                      >
                        {testsInSelectedUnit.map((test) => {
                          const active = selectedExam?.id === test.id;
                          const rec = examTestRecords[test.id];
                          return (
                            <button
                              key={test.id}
                              type="button"
                              data-testid={`exam-test-${test.id}`}
                              onClick={() => {
                                sound.playPop();
                                setSelectedTestId(test.id);
                                setLoadError('');
                              }}
                              className={`rounded-xl px-2.5 border-2 text-left transition flex flex-col justify-between gap-0.5 ${
                                isMobileMode ? 'min-h-[48px] py-2' : 'py-1.5'
                              } ${
                                active
                                  ? 'bg-blush-400 text-white border-blush-500 shadow-sm'
                                  : rec
                                  ? 'bg-mint-50/75 text-slate-800 border-mint-300 hover:border-blush-300'
                                  : 'bg-cream-50 text-slate-700 border-cream-200 hover:border-blush-300'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1 w-full">
                                <span className={isMobileMode ? 'text-base font-extrabold truncate' : 'text-[10.5px] font-extrabold truncate'}>
                                  {test.label}
                                </span>
                                {rec ? (
                                  <CheckCircle2
                                    className={`w-3 h-3 shrink-0 ${
                                      active ? 'text-white' : 'text-mint-600'
                                    }`}
                                  />
                                ) : (
                                  <FileText
                                    className={`w-3 h-3 shrink-0 opacity-60 ${
                                      active ? 'text-white' : 'text-slate-400'
                                    }`}
                                  />
                                )}
                              </div>
                              <div className="flex items-center justify-between gap-1 w-full text-[8.5px] font-bold">
                                <span className={active ? 'text-white/90' : 'text-slate-500'}>
                                  {test.questionCount} Qs
                                </span>
                                {rec ? (
                                  <span
                                    className={`inline-flex items-center gap-0.5 font-extrabold ${
                                      active ? 'text-amber-100' : 'text-mint-700'
                                    }`}
                                  >
                                    <Trophy className="w-2.5 h-2.5" />
                                    <span>{rec.bestScore}/{rec.bestTotal}</span>
                                  </span>
                                ) : (
                                  <span className={active ? 'text-white/75' : 'text-slate-400'}>
                                    New
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Selected Test Details Strip */}
                      {selectedExam && (
                        <div className="rounded-xl bg-cream-50 border border-cream-200 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px]">
                          <div className="min-w-0">
                            <div className="font-extrabold text-slate-700 truncate">
                              Grade {selectedExam.grade} · Unit {selectedExam.unit} · {selectedExam.label}
                            </div>
                            {selectedExam.topic && (
                              <div className="text-[9.5px] font-semibold text-slate-500 truncate">
                                Topic: {selectedExam.topic}
                              </div>
                            )}
                          </div>
                          {examTestRecords[selectedExam.id] && (
                            <span className="shrink-0 rounded-full bg-mint-100 border border-mint-300 px-2 py-0.5 text-[9px] font-extrabold text-mint-800 inline-flex items-center gap-1">
                              <Trophy className="w-2.5 h-2.5 text-amber-500" />
                              <span>
                                Best {examTestRecords[selectedExam.id].bestScore}/
                                {examTestRecords[selectedExam.id].bestTotal} (
                                {examTestRecords[selectedExam.id].bestPct}%)
                              </span>
                            </span>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  {/* Exam Mode Switcher */}
                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setExamMode('practice');
                      }}
                      className={`rounded-xl px-2 font-extrabold border-2 flex items-center justify-center gap-1 transition ${
                        isMobileMode ? 'min-h-[48px] py-2 text-base' : 'py-2 text-xs'
                      } ${
                        examMode === 'practice'
                          ? 'bg-mint-500 text-white border-mint-600 shadow-sm'
                          : 'bg-cream-50 text-slate-700 border-cream-200'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Practice</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setExamMode('timed');
                      }}
                      className={`rounded-xl px-2 font-extrabold border-2 flex items-center justify-center gap-1 transition ${
                        isMobileMode ? 'min-h-[48px] py-2 text-base' : 'py-2 text-xs'
                      } ${
                        examMode === 'timed'
                          ? 'bg-blush-400 text-white border-blush-500 shadow-sm'
                          : 'bg-cream-50 text-slate-700 border-cream-200'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">50m Exam</span>
                    </button>
                  </div>
                </div>
              )}

              {loadError && (
                <div className="rounded-xl bg-rose-50 border border-rose-300 px-3 py-2 text-[11px] font-bold text-rose-700 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{loadError}</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Bottom Start CTA */}
        <div className="pt-1.5 shrink-0">
          <button
            type="button"
            disabled={(!effectiveMixedDeck && !selectedExam) || loadingExam}
            onClick={handleStartTest}
            className={`w-full rounded-2xl py-3 font-display font-bold border-b-4 shadow-pixar-sm flex items-center justify-center gap-1.5 transition ${
              isMobileMode ? 'min-h-[48px] text-base' : 'text-sm'
            } ${
              (effectiveMixedDeck || selectedExam) && !loadingExam
                ? 'bg-gradient-to-r from-mint-400 to-mint-500 text-white border-mint-600 active:translate-y-0.5'
                : 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
            }`}
          >
            {loadingExam ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Loading Exam CSV...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>
                  {effectiveMixedDeck
                    ? `Start Mixed Practice (U${sortedSelectedUnits.join(', U')})`
                    : selectedExam
                    ? `Start ${selectedExam.label} · ${
                        examMode === 'timed' ? 'Timed Exam (50m)' : 'Practice Mode'
                      } (${selectedQuestionCount} Qs)`
                    : 'Select a Test to Begin'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  // STAGE 3: REVIEW ANSWERS / SUMMARY SCREEN
  if (stage === 'summary') {
    const total = summaryRewards?.totalCount || reviewRows.length || 1;
    const correctCount = summaryRewards?.correctCount || 0;
    const accuracy = Math.round((correctCount / total) * 100);
    const wrongRows = reviewRows.filter((r) => !r.correct);
    const displayedRows = incorrectOnlyReview ? wrongRows : reviewRows;

    return (
      <div className="h-full w-full max-w-full flex flex-col justify-between bg-gradient-to-b from-mint-50 to-blush-50/70 px-3 pt-2.5 pb-6 md:py-2.5 overflow-hidden">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2 pb-1.5 shrink-0">
          <button
            type="button"
            onClick={onBackToCafe}
            className="rounded-xl bg-white px-2.5 py-1.5 text-xs font-extrabold text-mint-800 border-2 border-mint-200 shadow-sm flex items-center gap-1 active:scale-95"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Café</span>
          </button>
          <span className="font-display text-sm font-bold text-slate-800">
            Review Answers
          </span>
          <button
            type="button"
            onClick={() => setStage('setup')}
            className="rounded-xl bg-white px-2.5 py-1.5 text-xs font-extrabold text-blush-600 border-2 border-blush-200 active:scale-95"
          >
            New Test
          </button>
        </div>

        <div className="flex-1 overflow-y-auto thin-scroll space-y-2.5 pr-0.5">
          {/* Score & Rewards */}
          <div className="rounded-3xl bg-white p-3 border-2 border-mint-300 shadow-pixar-sm text-center space-y-2">
            <div className="flex items-center justify-center gap-2.5">
              <img
                src={resolvePokeSprite(
                  summaryRewards?.unlockedItem
                    ? 'cheer'
                    : accuracy >= 85
                    ? 'love'
                    : accuracy >= 70
                    ? 'thumbsup'
                    : 'think'
                )}
                onError={handlePokeImgError}
                alt="Poke celebration"
                className="w-14 h-14 object-contain"
              />
              <div className="text-left">
                <div className="inline-flex items-center gap-1 rounded-full bg-mint-100 text-mint-800 px-2 py-0.5 text-[10px] font-extrabold">
                  <Award className="w-3 h-3" />
                  <span>
                    {activeExamMeta
                      ? `G${activeExamMeta.grade} · U${activeExamMeta.unit} · ${activeExamMeta.label}`
                      : 'Mock Test'}{' '}
                    Result
                  </span>
                </div>
                <div className="font-display text-xl font-bold text-slate-800">
                  {correctCount} / {total} Correct ({accuracy}%)
                </div>
              </div>
            </div>

            {summaryRewards && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-300 px-2.5 py-1 text-[11px] font-extrabold text-amber-800">
                  <Coins className="w-3.5 h-3.5 text-amber-500" />
                  <span>+{formatCoins(summaryRewards.earnedCoins, true)} Mint Coins</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-mint-50 border border-mint-300 px-2.5 py-1 text-[11px] font-extrabold text-mint-800">
                  <Sparkles className="w-3.5 h-3.5 text-mint-500" />
                  <span>+{summaryRewards.earnedExp} EXP</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-blush-50 border border-blush-300 px-2.5 py-1 text-[11px] font-extrabold text-blush-700">
                  <Unlock className="w-3.5 h-3.5 text-blush-500" />
                  <span>+{summaryRewards.earnedUnlockPts} Unlock Pts</span>
                </span>
              </div>
            )}

            {summaryRewards?.unlockedItem && (
              <div className="rounded-xl bg-gradient-to-r from-mint-100 to-blush-100 border border-mint-300 px-3 py-1.5 text-xs font-extrabold text-mint-900 flex items-center justify-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>New Stock Unlocked: {summaryRewards.unlockedItem.name}!</span>
              </div>
            )}
          </div>

          {/* Review Controls + List */}
          <div className="rounded-2xl bg-white p-2.5 border-2 border-blush-200 space-y-2">
            <div className="flex items-center justify-between gap-1.5 flex-wrap">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIncorrectOnlyReview(false)}
                  className={`rounded-xl px-2.5 py-1 text-[10px] font-extrabold border transition ${
                    !incorrectOnlyReview
                      ? 'bg-mint-500 text-white border-mint-600'
                      : 'bg-cream-50 text-slate-600 border-cream-300'
                  }`}
                >
                  Review Answers ({reviewRows.length})
                </button>
                <button
                  type="button"
                  onClick={() => setIncorrectOnlyReview(true)}
                  className={`rounded-xl px-2.5 py-1 text-[10px] font-extrabold border flex items-center gap-1 transition ${
                    incorrectOnlyReview
                      ? 'bg-rose-500 text-white border-rose-600'
                      : 'bg-cream-50 text-rose-600 border-rose-200'
                  }`}
                >
                  <Filter className="w-3 h-3" />
                  <span>Incorrect Only ({wrongRows.length})</span>
                </button>
              </div>

              {wrongRows.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    startSessionWithList(
                      wrongRows.map((m) => m.question),
                      true
                    )
                  }
                  className="rounded-xl bg-blush-400 text-white px-2.5 py-1 text-[10px] font-extrabold flex items-center gap-1 active:scale-95"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Retry {wrongRows.length} Wrong</span>
                </button>
              )}
            </div>

            {displayedRows.length === 0 ? (
              <div className="rounded-xl bg-mint-50 border border-mint-200 p-3 text-center text-xs font-extrabold text-mint-800 flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-mint-600" />
                <span>Zero wrong answers! Awesome job!</span>
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[300px] overflow-y-auto thin-scroll pr-0.5">
                {displayedRows.map((row) => (
                  <div
                    key={`${row.question.id}-${row.idx}`}
                    className={`rounded-xl p-2 border text-[11px] space-y-0.5 ${
                      row.correct
                        ? 'bg-mint-50/60 border-mint-200'
                        : 'bg-rose-50/50 border-rose-200'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-extrabold">
                      <span className="text-slate-500">
                        Q{row.idx + 1} · G{row.question.grade || selectedGrade} · U{row.question.unit}
                      </span>
                      <span className={row.correct ? 'text-mint-700' : 'text-rose-600'}>
                        {row.correct ? 'Correct' : 'Incorrect'}
                      </span>
                    </div>
                    <p className="font-extrabold text-slate-800">{row.question.prompt}</p>
                    <div className="flex flex-wrap gap-2 text-[10px] font-bold">
                      <span className={row.correct ? 'text-mint-700' : 'text-rose-600'}>
                        Your answer: {row.userAnswer}
                      </span>
                      {!row.correct && (
                        <span className="text-mint-700">Correct: {row.question.answer}</span>
                      )}
                    </div>
                    {row.question.explanationVi && (
                      <p className="text-[10px] font-semibold text-slate-600">
                        Explanation: {row.question.explanationVi}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="grid grid-cols-2 gap-2 pt-2 shrink-0">
          <button
            type="button"
            onClick={() => setStage('setup')}
            className="rounded-2xl py-2.5 font-display text-xs font-bold bg-white text-mint-700 border-2 border-mint-300 flex items-center justify-center gap-1 active:scale-95"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Back to Tests</span>
          </button>
          <button
            type="button"
            onClick={onBackToCafe}
            className="rounded-2xl py-2.5 font-display text-xs font-bold bg-gradient-to-r from-blush-400 to-blush-500 text-white border-b-4 border-rose-600 flex items-center justify-center gap-1 active:translate-y-0.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Café</span>
          </button>
        </div>
      </div>
    );
  }

  // STAGE 2: ACTIVE RUNNER
  if (!currentQ) return null;

  const isFlagged = flaggedSet.has(qIdx);
  const answeredCount = sessionQuestions.filter((q, idx) =>
    Boolean(getUserAnswerText(q, answersByIdx[idx]))
  ).length;
  const pct = Math.round((answeredCount / sessionQuestions.length) * 100);
  const runnerPokeMood =
    examMode === 'timed'
      ? 'focus'
      : checkedFeedback
      ? checkedFeedback.correct
        ? practiceStreak >= 2
          ? 'cheer'
          : 'happy'
        : 'dizzy'
      : 'think';

  return (
    <div
      className={`h-full w-full max-w-full flex flex-col justify-between bg-gradient-to-b from-mint-50 to-cream-50 px-3 overflow-hidden overflow-x-hidden ${
        isMobileMode ? 'pt-2.5 pb-6' : 'pt-2.5 pb-6 md:py-2.5'
      }`}
    >
      {/* Top Runner Header */}
      <div className="rounded-2xl bg-white px-2.5 py-2 border-2 border-mint-200 shadow-pixar-sm space-y-1.5 shrink-0">
        <div className="flex items-center justify-between gap-1.5 text-[11px] font-extrabold">
          <button
            type="button"
            data-enter-self="true"
            onClick={onBackToCafe}
            className="rounded-lg bg-cream-100 text-slate-700 border border-cream-300 px-2 py-1 text-[10px] font-extrabold flex items-center gap-1 active:scale-95 shrink-0"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>Back to Café</span>
          </button>

          <div className="flex items-center gap-1 min-w-0">
            <img
              src={resolvePokeSprite(runnerPokeMood)}
              onError={handlePokeImgError}
              alt={`Poke (${runnerPokeMood})`}
              className="w-6 h-6 object-contain shrink-0 drop-shadow-sm"
            />
            <UnitIcon grade={currentQ.grade || selectedGrade} unit={currentQ.unit} size={22} />
            <span className="text-mint-800 truncate">
              Q{qIdx + 1}/{sessionQuestions.length} · G{currentQ.grade || selectedGrade} · U{currentQ.unit}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {examMode === 'timed' && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold inline-flex items-center gap-1 border ${
                  timeLeftSec <= 300
                    ? 'bg-rose-50 text-rose-600 border-rose-300'
                    : 'bg-blush-50 text-blush-600 border-blush-200'
                }`}
              >
                <Clock className="w-3 h-3" />
                <span>{formatTimerClock(timeLeftSec)}</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                setShowNavigator((v) => !v);
              }}
              aria-label="Question Navigator"
              className={`rounded-lg px-2 py-1 text-[10px] font-extrabold border flex items-center gap-1 ${
                showNavigator
                  ? 'bg-mint-500 text-white border-mint-600'
                  : 'bg-mint-50 text-mint-800 border-mint-200'
              }`}
            >
              <Grid3X3 className="w-3 h-3" />
              <span>{answeredCount}/{sessionQuestions.length}</span>
            </button>
          </div>
        </div>

        <div className="w-full h-1.5 rounded-full bg-cream-200 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-mint-400 to-blush-400 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Collapsible Question Navigator */}
      {showNavigator && (
        <div className="mt-1.5 rounded-2xl bg-white p-2.5 border-2 border-mint-300 shadow-md shrink-0 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-700">
            <span>Question Navigator</span>
            <span className="text-amber-600 flex items-center gap-1">
              <Flag className="w-3 h-3" />
              <span>Flagged: {flaggedSet.size}</span>
            </span>
          </div>
          <div className="grid grid-cols-8 gap-1 max-h-[116px] overflow-y-auto thin-scroll">
            {sessionQuestions.map((q, idx) => {
              const answered = Boolean(getUserAnswerText(q, answersByIdx[idx]));
              const flagged = flaggedSet.has(idx);
              const checked = checkedByIdx[idx];
              const isCurrent = idx === qIdx;
              let colorCls = 'bg-cream-50 border-cream-300 text-slate-600';
              if (checked) {
                colorCls = checked.correct
                  ? 'bg-mint-100 border-mint-500 text-mint-800'
                  : 'bg-rose-100 border-rose-400 text-rose-700';
              } else if (flagged) {
                colorCls = 'bg-amber-100 border-amber-400 text-amber-800';
              } else if (answered) {
                colorCls = 'bg-mint-500 border-mint-600 text-white';
              }
              return (
                <button
                  key={q.id || idx}
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    setQIdx(idx);
                    setShowNavigator(false);
                  }}
                  className={`rounded-lg py-1 text-[10px] font-extrabold border relative ${colorCls} ${
                    isCurrent ? 'ring-2 ring-blush-400' : ''
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Question Card */}
      <div className="flex-1 overflow-y-auto thin-scroll my-1.5 space-y-2 pr-0.5">
        <div className="rounded-2xl bg-white p-3 border-2 border-blush-200 shadow-pixar-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-blush-600">
              {currentQ.type === 'choice'
                ? 'Multiple Choice'
                : currentQ.type === 'fill'
                ? 'Fill in the Blank'
                : currentQ.type === 'arrange'
                ? 'Sentence Order'
                : currentQ.type === 'letters'
                ? 'Word Scramble'
                : isDictationListen
                ? 'Listen & Type · Dictation'
                : 'Listen & Choose'}
            </span>
            <button
              type="button"
              data-enter-self="true"
              onClick={toggleFlagCurrent}
              className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold border flex items-center gap-1 transition ${
                isFlagged
                  ? 'bg-amber-100 border-amber-400 text-amber-800'
                  : 'bg-cream-50 border-cream-300 text-slate-500'
              }`}
            >
              <Flag className="w-3 h-3" />
              <span>{isFlagged ? 'Flagged' : 'Flag for Review'}</span>
            </button>
          </div>

          {currentQ.sectionInstruction && (
            <div className="rounded-xl bg-mint-50/80 border border-mint-200 px-2.5 py-1.5 text-[11px] font-bold text-mint-900 leading-snug">
              {currentQ.sectionInstruction}
            </div>
          )}

          {(() => {
            const { passage: resolvedPassage, questionText } = splitReadingPassageAndQuestion(currentQ);
            const displayPrompt =
              currentQ.type === 'fill'
                ? formatFillPrompt(questionText, currentQ.answer)
                : questionText;
            return (
              <div className="space-y-2">
                {resolvedPassage && (
                  <ReadingPassageBox passage={resolvedPassage} isMobileMode={isMobileMode} />
                )}
                <p
                  className={`font-extrabold text-slate-800 whitespace-pre-line break-words ${
                    isMobileMode ? 'text-base leading-relaxed' : 'text-base md:text-[13px] leading-relaxed md:leading-snug'
                  }`}
                >
                  {displayPrompt}
                </p>
              </div>
            );
          })()}

          {/* MCQ */}
          {currentQ.type === 'choice' && (
            <div className={`grid ${isMobileMode ? 'grid-cols-1 gap-2.5' : 'grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-1.5'}`}>
              {(currentQ.options || []).map((opt, idx) => {
                const picked = currentState.choice === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={Boolean(checkedFeedback)}
                    onClick={() => {
                      sound.playPop();
                      updateCurrentState({ choice: opt });
                    }}
                    className={`rounded-xl font-bold border-2 text-left transition flex items-center break-words ${
                      isMobileMode ? 'min-h-[48px] px-3.5 py-3 text-base' : 'min-h-[48px] md:min-h-0 px-3.5 md:px-2.5 py-3 md:py-2 text-base md:text-xs'
                    } ${
                      checkedFeedback && opt === currentQ.answer
                        ? 'bg-mint-100 border-mint-500 text-mint-800'
                        : checkedFeedback && picked && !checkedFeedback.correct
                        ? 'bg-rose-100 border-rose-400 text-rose-700'
                        : picked
                        ? 'bg-blush-100 border-blush-400 text-blush-700'
                        : 'bg-cream-50 border-cream-200 text-slate-700'
                    }`}
                  >
                    <span className={`mr-2 shrink-0 font-extrabold opacity-65 ${isMobileMode ? 'text-base' : 'md:mr-1.5 text-sm md:text-[10px]'}`}>
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    <span className="min-w-0 break-words">{opt}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Fill in the Blank */}
          {currentQ.type === 'fill' && (
            <div className="space-y-1.5">
              <FillHintBadge answer={currentQ.answer} />
              <input
                type="text"
                disabled={Boolean(checkedFeedback)}
                value={currentState.fill || ''}
                onChange={(e) => updateCurrentState({ fill: e.target.value })}
                placeholder={
                  buildFillHint(currentQ.answer, {
                    hasWordBank: Boolean(currentQ.wordBank?.length),
                  }).placeholder
                }
                className={`w-full rounded-xl border-2 border-mint-200 bg-mint-50/40 px-3.5 md:px-3 font-bold text-slate-800 focus:border-mint-400 focus:outline-none ${
                  isMobileMode ? 'min-h-[48px] py-2.5 text-base' : 'min-h-[46px] md:min-h-0 py-2.5 md:py-2 text-[16px] md:text-xs'
                }`}
              />
              {currentQ.wordBank?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {currentQ.wordBank.map((w) => (
                    <button
                      key={w}
                      type="button"
                      disabled={Boolean(checkedFeedback)}
                      onClick={() => {
                        sound.playPop();
                        updateCurrentState({ fill: w });
                      }}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold border transition ${
                        (currentState.fill || '').trim().toLowerCase() === w.toLowerCase()
                          ? 'bg-mint-500 text-white border-mint-600'
                          : 'bg-cream-50 border-cream-300 text-slate-700'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Sentence Order */}
          {currentQ.type === 'arrange' && (
            <div className="space-y-1.5">
              <div className="min-h-[38px] rounded-xl border-2 border-dashed border-mint-300 bg-mint-50/50 p-1.5 flex flex-wrap gap-1">
                {(currentState.arranged || []).length === 0 ? (
                  <span className="text-[10px] text-slate-400 font-bold">
                    Tap words in the right order...
                  </span>
                ) : (
                  (currentState.arranged || []).map((w, idx) => (
                    <button
                      key={w.id}
                      type="button"
                      disabled={Boolean(checkedFeedback)}
                      onClick={() => {
                        const nextArr = [...(currentState.arranged || [])];
                        const [rem] = nextArr.splice(idx, 1);
                        updateCurrentState({
                          arranged: nextArr,
                          arrangeBank: [...(currentState.arrangeBank || []), rem.text],
                        });
                      }}
                      className="rounded-lg bg-mint-500 text-white px-2 py-1 text-[11px] font-bold"
                    >
                      {w.text}
                    </button>
                  ))
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                {(currentState.arrangeBank || []).map((w, idx) => (
                  <button
                    key={`${w}-${idx}`}
                    type="button"
                    disabled={Boolean(checkedFeedback)}
                    onClick={() => {
                      sound.playPop();
                      const nextBank = [...(currentState.arrangeBank || [])];
                      nextBank.splice(idx, 1);
                      updateCurrentState({
                        arrangeBank: nextBank,
                        arranged: [
                          ...(currentState.arranged || []),
                          { id: `${w}-${Date.now()}-${idx}`, text: w },
                        ],
                      });
                    }}
                    className="rounded-lg bg-cream-100 border border-cream-300 px-2 py-1 text-[11px] font-bold text-slate-700"
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Letter Scramble */}
          {currentQ.type === 'letters' && (
            <div className="space-y-1.5">
              <div className="min-h-[38px] rounded-xl border-2 border-dashed border-mint-300 bg-mint-50/50 p-1.5 flex flex-wrap gap-1 justify-center">
                {(currentState.lettersPicked || []).length === 0 ? (
                  <span className="text-[10px] text-slate-400 font-bold">
                    Tap letters to spell the word...
                  </span>
                ) : (
                  (currentState.lettersPicked || []).map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={Boolean(checkedFeedback)}
                      onClick={() => {
                        const nextPicked = [...(currentState.lettersPicked || [])];
                        const [rem] = nextPicked.splice(idx, 1);
                        updateCurrentState({
                          lettersPicked: nextPicked,
                          letterBank: [...(currentState.letterBank || []), rem.char],
                        });
                      }}
                      className="w-7 h-7 rounded-lg bg-mint-500 text-white text-xs font-extrabold uppercase shadow-sm"
                    >
                      {item.char}
                    </button>
                  ))
                )}
              </div>
              <div className="flex flex-wrap gap-1 justify-center">
                {(currentState.letterBank || []).map((ch, idx) => (
                  <button
                    key={`${ch}-${idx}`}
                    type="button"
                    disabled={Boolean(checkedFeedback)}
                    onClick={() => {
                      sound.playPop();
                      const nextBank = [...(currentState.letterBank || [])];
                      nextBank.splice(idx, 1);
                      updateCurrentState({
                        letterBank: nextBank,
                        lettersPicked: [
                          ...(currentState.lettersPicked || []),
                          { id: `${ch}-${Date.now()}-${idx}`, char: ch },
                        ],
                      });
                    }}
                    className="w-7 h-7 rounded-lg bg-cream-100 border border-cream-300 text-xs font-extrabold uppercase text-slate-700"
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Listen & Type / Choose */}
          {currentQ.type === 'listen' && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-enter-self="true"
                  onClick={() => speakAudio(currentQ.audioText, false)}
                  className={`flex-1 rounded-xl px-3 bg-gradient-to-r from-mint-400 to-mint-500 text-white font-display font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 ${
                    isMobileMode ? 'min-h-[48px] py-2.5 text-base' : 'min-h-[44px] md:min-h-0 py-2 text-sm md:text-xs'
                  }`}
                >
                  <Volume2 className="w-4 h-4 shrink-0" />
                  <span>Listen</span>
                </button>
                <button
                  type="button"
                  data-enter-self="true"
                  onClick={() => speakAudio(currentQ.audioText, true)}
                  className={`rounded-xl px-3 bg-amber-100 text-amber-800 border border-amber-300 font-extrabold flex items-center gap-1 shrink-0 active:scale-95 ${
                    isMobileMode ? 'min-h-[48px] py-2.5 text-base' : 'min-h-[44px] md:min-h-0 py-2 md:px-2.5 text-xs md:text-[11px]'
                  }`}
                >
                  <Gauge className="w-4 h-4 shrink-0" />
                  <span>0.75x</span>
                </button>
                <button
                  type="button"
                  data-enter-self="true"
                  onClick={() =>
                    setShowCaptionByIdx((prev) => ({ ...prev, [qIdx]: !prev[qIdx] }))
                  }
                  title="Show English transcript"
                  className={`rounded-xl bg-cream-100 text-slate-600 border border-cream-300 font-bold flex items-center justify-center gap-1 shrink-0 ${
                    isMobileMode ? 'min-h-[48px] min-w-[48px] px-3 text-base' : 'min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 py-2 px-2.5 md:px-2 text-xs md:text-[10px]'
                  }`}
                >
                  <Eye className="w-4 h-4 shrink-0" />
                </button>
              </div>

              {showCaptionByIdx[qIdx] && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-xs md:text-[11px] font-semibold italic text-amber-900">
                  {currentQ.audioText}
                </div>
              )}

              {isDictationListen ? (
                <input
                  type="text"
                  disabled={Boolean(checkedFeedback)}
                  value={currentState.fill || ''}
                  onChange={(e) => updateCurrentState({ fill: e.target.value })}
                  placeholder="Type the word or sentence you hear..."
                  className={`w-full rounded-xl border-2 border-mint-200 bg-mint-50/40 px-3.5 md:px-3 font-bold text-slate-800 focus:border-mint-400 focus:outline-none ${
                    isMobileMode ? 'min-h-[48px] py-2.5 text-base' : 'min-h-[46px] md:min-h-0 py-2.5 md:py-2 text-[16px] md:text-xs'
                  }`}
                />
              ) : (
                <div className={`grid ${isMobileMode ? 'grid-cols-1 gap-2.5' : 'grid-cols-1 md:grid-cols-2 gap-2 md:gap-1.5'}`}>
                  {(currentQ.options || []).map((opt, idx) => {
                    const picked = currentState.choice === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(checkedFeedback)}
                        onClick={() => {
                          sound.playPop();
                          updateCurrentState({ choice: opt });
                        }}
                        className={`rounded-xl font-bold border-2 text-left transition flex items-center break-words ${
                          isMobileMode ? 'min-h-[48px] px-3.5 py-3 text-base' : 'min-h-[46px] md:min-h-0 px-3.5 md:px-2.5 py-2.5 md:py-2 text-sm md:text-xs'
                        } ${
                          checkedFeedback && opt === currentQ.answer
                            ? 'bg-mint-100 border-mint-500 text-mint-800'
                            : picked
                            ? 'bg-blush-100 border-blush-400 text-blush-700'
                            : 'bg-cream-50 border-cream-200 text-slate-700'
                        }`}
                      >
                        <span className={`mr-2 shrink-0 font-extrabold opacity-65 ${isMobileMode ? 'text-base' : 'md:mr-1.5 text-xs md:text-[10px]'}`}>
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        <span className="min-w-0 break-words">{opt}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Immediate Feedback (Practice Mode) */}
        {checkedFeedback && (
          <div
            className={`rounded-2xl p-2.5 border-2 text-[11px] font-bold flex items-start gap-2 ${
              checkedFeedback.correct
                ? 'bg-mint-100 border-mint-400 text-mint-900'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            {checkedFeedback.correct ? (
              <CheckCircle2 className="w-4 h-4 text-mint-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
            )}
            <div className="space-y-0.5">
              <div>
                {checkedFeedback.correct
                  ? `Correct! Answer: ${checkedFeedback.correctAnswer}`
                  : `Incorrect — Correct answer: ${checkedFeedback.correctAnswer}`}
              </div>
              {(currentQ.levelCefr || currentQ.knowledgePoint) && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {currentQ.levelCefr && (
                    <span className="rounded-full bg-white/80 border border-mint-300 px-1.5 py-0.2 text-[9px] font-extrabold text-mint-800">
                      CEFR {currentQ.levelCefr}
                    </span>
                  )}
                  {currentQ.knowledgePoint && (
                    <span className="rounded-full bg-white/80 border border-blush-200 px-1.5 py-0.2 text-[9px] font-extrabold text-blush-700">
                      {currentQ.knowledgePoint}
                    </span>
                  )}
                </div>
              )}
              {checkedFeedback.explanationVi && (
                <p className="font-semibold text-slate-700">
                  Explanation: {checkedFeedback.explanationVi}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Runner Controls */}
      <div className="flex items-center gap-1.5 shrink-0 pt-1 w-full max-w-full">
        <button
          type="button"
          data-enter-self="true"
          disabled={qIdx === 0}
          onClick={() => setQIdx((i) => Math.max(0, i - 1))}
          className={`rounded-xl font-extrabold border-2 flex items-center justify-center shrink-0 ${
            isMobileMode ? 'min-h-[48px] min-w-[48px] px-3 text-base' : 'px-2.5 py-2.5 text-xs'
          } ${
            qIdx === 0
              ? 'bg-slate-100 text-slate-300 border-slate-200 cursor-not-allowed'
              : 'bg-white text-slate-700 border-cream-300 active:scale-95'
          }`}
          aria-label="Previous question"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
        </button>

        {examMode === 'practice' && !checkedFeedback && (
          <button
            type="button"
            disabled={!canCheckPractice}
            onClick={handleCheckPracticeAnswer}
            className={`flex-1 min-w-0 rounded-2xl font-display font-bold border-b-4 flex items-center justify-center gap-1 transition ${
              isMobileMode ? 'min-h-[48px] py-2.5 px-2 text-base' : 'py-2.5 text-xs'
            } ${
              canCheckPractice
                ? 'bg-mint-500 text-white border-mint-600 active:translate-y-0.5'
                : 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
            }`}
          >
            <Check className="w-4 h-4 shrink-0" />
            <span className="truncate">{isMobileMode ? 'Check' : 'Check Answer'}</span>
          </button>
        )}

        {qIdx + 1 < sessionQuestions.length && (examMode === 'timed' || checkedFeedback) && (
          <button
            type="button"
            onClick={() => setQIdx((i) => Math.min(sessionQuestions.length - 1, i + 1))}
            className={`flex-1 min-w-0 rounded-2xl font-display font-bold bg-gradient-to-r from-mint-400 to-mint-500 text-white border-b-4 border-mint-600 flex items-center justify-center gap-1 active:translate-y-0.5 ${
              isMobileMode ? 'min-h-[48px] py-2.5 px-2 text-base' : 'py-2.5 text-xs'
            }`}
          >
            <span className="truncate">{isMobileMode ? 'Next' : 'Next Question'}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        )}

        <button
          type="button"
          onClick={finalizeSession}
          className={`rounded-2xl font-display font-bold bg-gradient-to-r from-blush-400 to-blush-500 text-white border-b-4 border-rose-600 flex items-center justify-center gap-1 active:translate-y-0.5 shrink-0 ${
            isMobileMode ? 'min-h-[48px] px-3 py-2.5 text-base' : 'px-3 py-2.5 text-xs'
          }`}
        >
          <Send className="w-3.5 h-3.5 shrink-0" />
          <span>{isMobileMode ? 'Submit' : 'Submit Test'}</span>
        </button>
      </div>
    </div>
  );
}
