import React, { useState, useEffect, useMemo } from 'react';
import {
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  BookOpen,
  Lightbulb,
  AlertCircle,
  Volume2,
  Eye,
  Gauge,
  MessageSquare,
  Users,
  Check,
  Coffee,
  ShoppingBag,
} from 'lucide-react';
import { CUSTOMERS } from '../data/customers';
import {
  resolveCustomerOrderImg,
  handleCustomerOrderImgError,
} from '../utils/customerSprites';
import { TEA_FLAVORS } from '../types/game';
import { calculateDrinkBaseSellPrice, formatCoins } from '../config/pricingConfig';
import { getTotalToppingsCount } from '../utils/storage';
import { buildFillHint, formatFillPrompt, isFillAnswerCorrect } from '../utils/fillHint';
import {
  buildUnderscoreMask,
  extractHintClue,
  normalizeScrambleQuestion,
} from '../utils/scrambleHelper';
import { sound } from '../utils/sound';
import { speakEnglish } from '../utils/speech';
import FillHintBadge from './FillHintBadge';
import UnitIcon from './UnitIcon';
import ReadingPassageBox, { splitReadingPassageAndQuestion } from './ReadingPassageBox';
import { useEnterShortcut } from '../utils/useEnterShortcut';

const DUO_STAGE_LABELS = {
  1: 'Cup Size & Tea Base',
  2: 'Syrup & Topping',
  3: 'Ice & Poke Seal',
};

export default function EnglishQuizPanel({
  order,
  isMobileMode = false,
  duoCupIdx = 0,
  duoStage = 1,
  duoCompletedCups = [null, null],
  inventory,
  hasHintLamp,
  onUnlockCounter,
  onAnswerStatusChange,
  onQuestionCorrect,
  onRecordMistake,
  onCantMakeOrder,
  onBackToCafe,
}) {
  const isDuo = Boolean(order.isDuo && order.cups?.length === 2);
  const activeDuoCup = isDuo ? order.cups[duoCupIdx] || order.cups[0] : null;
  const customer = isDuo
    ? CUSTOMERS[activeDuoCup.customerId] || { name: activeDuoCup.customerName, badge: activeDuoCup.badge, greetings: activeDuoCup.greetings }
    : CUSTOMERS[order.customerId];
  const recipe = isDuo ? activeDuoCup.recipe : order.recipe;
  const rawQuestion = isDuo
    ? activeDuoCup.questions?.[Math.max(0, Math.min(2, duoStage - 1))] || order.question
    : order.question;
  const question = useMemo(() => normalizeScrambleQuestion(rawQuestion), [rawQuestion]);

  const sellPrice = isDuo
    ? Math.round(
        (calculateDrinkBaseSellPrice(order.cups[0].recipe) +
          calculateDrinkBaseSellPrice(order.cups[1].recipe)) *
          1.15
      )
    : calculateDrinkBaseSellPrice(recipe);

  const [selectedChoice, setSelectedChoice] = useState(null);
  const [fillValue, setFillValue] = useState('');
  const [arrangedWords, setArrangedWords] = useState([]);
  const [availableWords, setAvailableWords] = useState([]);
  const [pickedLetters, setPickedLetters] = useState([]);
  const [letterBank, setLetterBank] = useState([]);
  const [status, setStatus] = useState('unanswered'); // 'unanswered' | 'correct' | 'wrong'
  const [greetingLine, setGreetingLine] = useState('');
  const [eliminatedOpts, setEliminatedOpts] = useState([]);
  const [hintUsed, setHintUsed] = useState(false);
  const [hintBanner, setHintBanner] = useState(null);
  const [showCaption, setShowCaption] = useState(false);

  const isDictationListen =
    question.type === 'listen' && (!question.options || question.options.length === 0);

  // Check if any required ingredient is out of stock
  const totalToppings = getTotalToppingsCount(inventory);
  const needsIce = recipe.iceLevel && recipe.iceLevel !== 'none';
  const missingReasons = [];
  if ((inventory?.cups || 0) <= 0) missingReasons.push('cups');
  if ((inventory?.tea || 0) <= 0) missingReasons.push('tea base');
  if ((inventory?.syrup || 0) <= 0) missingReasons.push('flavor syrup');
  if (needsIce && (inventory?.ice || 0) <= 0) missingReasons.push('ice');
  if (recipe.toppings.length > 0 && totalToppings < recipe.toppings.length) {
    missingReasons.push('fresh toppings');
  }
  const isOutOfStock = missingReasons.length > 0;

  useEffect(() => {
    setSelectedChoice(null);
    setFillValue('');
    setStatus('unanswered');
    setArrangedWords([]);
    setAvailableWords(question.type === 'arrange' ? [...question.words] : []);
    setPickedLetters([]);
    setLetterBank(question.type === 'letters' ? [...question.letters] : []);
    setEliminatedOpts([]);
    setHintUsed(false);
    setHintBanner(null);
    setShowCaption(false);
    const lines = customer?.greetings || ["Hello! I'd like a boba tea, please!"];
    setGreetingLine(lines[Math.floor(Math.random() * lines.length)]);
  }, [order.orderId, duoCupIdx, duoStage, question, customer]);

  const speakAudio = (text, isSlow = false) => {
    speakEnglish(text, { slow: isSlow });
  };

  const handleUseHintLamp = () => {
    if (!hasHintLamp || hintUsed || status !== 'unanswered') return;
    sound.playPop();
    setHintUsed(true);
    const clue = extractHintClue(question);

    if (question.type === 'listen') {
      speakAudio(question.audioText, true);
      const mask = buildUnderscoreMask(question.answer);
      if (question.options?.length) {
        const wrongs = question.options.filter((o) => o !== question.answer);
        const eliminated = wrongs.slice(0, 1);
        setEliminatedOpts(eliminated);
        if (eliminated.includes(selectedChoice)) {
          setSelectedChoice(null);
        }
      }
      setHintBanner({
        mode: 'listen',
        pattern: mask.label,
        partOfSpeech: clue?.partOfSpeech || null,
      });
    } else if (question.type === 'choice') {
      const wrongs = question.options.filter((o) => o !== question.answer);
      const eliminated = wrongs.slice(0, 1);
      setEliminatedOpts(eliminated);
      if (eliminated.includes(selectedChoice)) {
        setSelectedChoice(null);
      }
      setHintBanner({
        mode: 'mcq',
        message: '1 wrong option eliminated.',
      });
    } else if (question.type === 'fill') {
      if (question.wordBank?.length) {
        const wrongs = question.wordBank.filter(
          (w) => w.toLowerCase() !== question.answer.toLowerCase()
        );
        setEliminatedOpts(wrongs.slice(0, 1));
      }
      setFillValue(question.answer.slice(0, 1));
      setHintBanner({
        mode: 'clue',
        firstLetter: clue?.firstLetter,
        partOfSpeech: clue?.partOfSpeech,
        contextNote: clue?.contextNote,
      });
    } else if (question.type === 'letters') {
      const firstChar = question.answer.slice(0, 1).toUpperCase();
      const rem = [...question.letters];
      const idx = rem.indexOf(firstChar);
      const placed = [];
      if (idx >= 0) {
        rem.splice(idx, 1);
        placed.push({ id: `hint-${firstChar}-${Date.now()}`, ch: firstChar });
      }
      setPickedLetters(placed);
      setLetterBank(rem);
      setHintBanner({
        mode: 'clue',
        firstLetter: clue?.firstLetter,
        partOfSpeech: clue?.partOfSpeech,
        contextNote: clue?.contextNote,
      });
    } else if (question.type === 'arrange') {
      const targetWords = question.answer.split(' ');
      const firstWord = targetWords.slice(0, 1);
      const remaining = [...question.words];
      const placed = [];
      for (const w of firstWord) {
        const idx = remaining.indexOf(w);
        if (idx >= 0) {
          remaining.splice(idx, 1);
          placed.push({ id: `hint-${w}-${Math.random()}`, text: w });
        }
      }
      setArrangedWords(placed);
      setAvailableWords(remaining);
      setHintBanner({
        mode: 'clue',
        partOfSpeech: 'Sentence Order',
        contextNote: clue?.contextNote,
      });
    }
  };

  const handleCheckAnswer = () => {
    let isCorrect = false;
    if (question.type === 'choice' || (question.type === 'listen' && !isDictationListen)) {
      if (!selectedChoice) return;
      isCorrect = selectedChoice === question.answer;
    } else if (question.type === 'fill' || isDictationListen) {
      if (!fillValue.trim()) return;
      isCorrect = isFillAnswerCorrect(fillValue, question.answer);
    } else if (question.type === 'letters') {
      if (pickedLetters.length === 0) return;
      isCorrect = pickedLetters.map((l) => l.ch).join('').toLowerCase() === question.answer.toLowerCase();
    } else if (question.type === 'arrange') {
      if (arrangedWords.length === 0) return;
      const built = arrangedWords.map((w) => w.text).join(' ').trim();
      isCorrect = built === question.answer;
    }

    if (isCorrect) {
      sound.playCorrect();
      setStatus('correct');
      onAnswerStatusChange?.('correct');
      onQuestionCorrect?.(question.uniqueKey || question.id);
    } else {
      sound.playWrong();
      setStatus('wrong');
      onAnswerStatusChange?.('wrong');
      onRecordMistake?.({
        id: `quiz-${question.id}`,
        source: `Order Quiz (Unit ${order.unit})`,
        type: question.type,
        prompt: question.prompt,
        questionData: question,
        explanationVi: question.explanationVi,
      });
    }
  };

  const handleRetry = () => {
    setStatus('unanswered');
    onAnswerStatusChange?.('unanswered');
    if (question.type === 'choice' || (question.type === 'listen' && !isDictationListen)) {
      setSelectedChoice(null);
    }
    if (question.type === 'fill' || isDictationListen) setFillValue('');
    if (question.type === 'letters') {
      setPickedLetters([]);
      setLetterBank([...question.letters]);
    }
    if (question.type === 'arrange') {
      setArrangedWords([]);
      setAvailableWords([...question.words]);
    }
  };

  const handlePickWord = (wordText, idx) => {
    if (status !== 'unanswered') return;
    sound.playPop();
    const nextAvail = [...availableWords];
    nextAvail.splice(idx, 1);
    setAvailableWords(nextAvail);
    setArrangedWords([...arrangedWords, { id: `${wordText}-${Date.now()}-${idx}`, text: wordText }]);
  };

  const handleRemoveArrangedWord = (idx) => {
    if (status !== 'unanswered') return;
    sound.playPop();
    const removed = arrangedWords[idx];
    const nextArr = [...arrangedWords];
    nextArr.splice(idx, 1);
    setArrangedWords(nextArr);
    setAvailableWords([...availableWords, removed.text]);
  };

  const canSubmit =
    ((question.type === 'choice' || (question.type === 'listen' && !isDictationListen)) &&
      Boolean(selectedChoice)) ||
    ((question.type === 'fill' || isDictationListen) && Boolean(fillValue.trim())) ||
    (question.type === 'letters' && pickedLetters.length === question.answer.length) ||
    (question.type === 'arrange' && arrangedWords.length === question.words.length);

  useEnterShortcut(() => {
    if (status === 'unanswered') {
      if (canSubmit) handleCheckAnswer();
    } else if (status === 'correct') {
      onUnlockCounter?.();
    } else if (status === 'wrong') {
      handleRetry();
    }
  });

  return (
    <div
      className={`h-full w-full max-w-full flex flex-col justify-between bg-gradient-to-b from-mint-50 to-cream-50 px-3.5 overflow-hidden ${
        isMobileMode ? 'pt-2.5 pb-6' : 'py-2'
      }`}
    >
      {/* Mobile Single-Focus Header with Back to Café */}
      {onBackToCafe && isMobileMode && (
        <div className="flex items-center justify-between gap-2 pb-2 shrink-0">
          <button
            type="button"
            data-enter-self="true"
            onClick={onBackToCafe}
            className="min-h-[40px] rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-mint-800 border-2 border-mint-200 shadow-sm inline-flex items-center gap-1.5 active:scale-95"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to Café</span>
          </button>
          <span className="text-xs font-extrabold text-blush-600 truncate">
            Order Question · G{question.grade || order.grade || 10} · U{question.unit || order.unit}
          </span>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto thin-scroll space-y-2.5 pr-0.5">
        {/* Customer Spoken English Order OR Duo 2-Cup Order Ticket */}
        {isDuo ? (
          <div className="rounded-2xl bg-white p-2.5 shadow-pixar-sm border-2 border-blush-200 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5 flex-wrap">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="inline-flex items-center gap-1 rounded-full bg-blush-400 text-white px-2 py-0.5 text-[9.5px] font-extrabold shrink-0">
                  <Users className="w-3 h-3" />
                  <span>Duo Order · 2 Cups</span>
                </span>
                <span className="text-xs font-extrabold font-display text-mint-700 truncate">
                  {order.pairLabel}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[9.5px] font-extrabold text-mint-800 bg-mint-100 px-2 py-0.5 rounded-full border border-mint-300">
                  Cup {duoCupIdx + 1} of 2 · Q{duoStage}/3
                </span>
                <span className="text-[9.5px] font-extrabold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-full border border-amber-200">
                  {formatCoins(sellPrice, true)} (+15%)
                </span>
              </div>
            </div>

            {/* 2-Column Cup 1 & Cup 2 Ticket */}
            <div className="grid grid-cols-2 gap-1.5">
              {order.cups.map((c, idx) => {
                const isActive = idx === duoCupIdx;
                const isDone = Boolean(duoCompletedCups?.[idx]);
                const teaShort =
                  TEA_FLAVORS.find((t) => t.id === c.recipe.teaId)?.shortName || c.recipe.teaId;
                return (
                  <div
                    key={`${c.customerId}-${idx}`}
                    className={`rounded-xl p-1.5 border transition ${
                      isDone
                        ? 'bg-mint-50 border-mint-400'
                        : isActive
                        ? 'bg-cream-50 border-blush-400 ring-1 ring-blush-200 shadow-sm'
                        : 'bg-cream-50/60 border-cream-200 opacity-85'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <div className="flex items-center gap-1 min-w-0">
                        {(c.orderImg || CUSTOMERS[c.customerId]?.orderImg) && (
                          <img
                            src={resolveCustomerOrderImg(c.orderImg, c.customerId)}
                            onError={handleCustomerOrderImgError}
                            alt={c.customerName}
                            className="w-5 h-5 rounded-full object-cover object-top border border-mint-200 shrink-0"
                          />
                        )}
                        <span className="text-[10px] font-extrabold text-slate-800 truncate">
                          Cup {idx + 1} · {c.customerName}
                        </span>
                      </div>
                      <span
                        className={`text-[8px] font-extrabold px-1.5 py-0.2 rounded-full shrink-0 inline-flex items-center gap-0.5 ${
                          isDone
                            ? 'bg-mint-500 text-white'
                            : isActive
                            ? 'bg-blush-400 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {isDone ? (
                          <>
                            <Check className="w-2.5 h-2.5" />
                            <span>Ready</span>
                          </>
                        ) : isActive ? (
                          <span>Active</span>
                        ) : (
                          <span>Next</span>
                        )}
                      </span>
                    </div>
                    <div className="text-[9px] font-extrabold text-mint-700 truncate flex items-center gap-1">
                      <Coffee className="w-2.5 h-2.5 shrink-0" />
                      <span>
                        {c.recipe.cupSize} · {teaShort} · {c.recipe.sugarLevel}
                        {c.recipe.toppings?.length ? ` · +${c.recipe.toppings.length}T` : ''}
                      </span>
                    </div>
                    <p className="text-[9px] font-semibold text-slate-600 leading-tight line-clamp-2 mt-0.5">
                      “{c.recipe.spokenOrderEn}”
                    </p>
                  </div>
                );
              })}
            </div>

            {isOutOfStock && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-rose-700">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Out of: {missingReasons.join(', ')}</span>
                </div>
                <button
                  type="button"
                  data-enter-self="true"
                  onClick={() => onCantMakeOrder(missingReasons[0])}
                  className="shrink-0 rounded-lg bg-rose-500 text-white px-2.5 py-1 text-[10px] font-extrabold shadow-sm active:scale-95"
                >
                  Can&apos;t make this order
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl bg-white p-2.5 shadow-pixar-sm border-2 border-mint-200">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-2 min-w-0">
                {(order.orderImg || customer?.orderImg) && (
                  <img
                    src={resolveCustomerOrderImg(order.orderImg || customer?.orderImg, order.customerId)}
                    onError={handleCustomerOrderImgError}
                    alt={customer?.name || order.customerName || 'Customer'}
                    className="w-9 h-9 rounded-full object-cover object-top bg-mint-50 border border-mint-200 shrink-0"
                  />
                )}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs font-extrabold font-display text-mint-600">
                    {customer?.name || order.customerName}
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-blush-100 text-blush-500">
                    {customer?.badge}
                  </span>
                  <span
                    className={`text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5 border ${
                      order.isTakeaway
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                        : 'bg-sky-50 text-sky-700 border-sky-200'
                    }`}
                  >
                    {order.isTakeaway ? (
                      <>
                        <ShoppingBag className="w-2.5 h-2.5" />
                        <span>Takeaway</span>
                      </>
                    ) : (
                      <>
                        <Coffee className="w-2.5 h-2.5" />
                        <span>Dine-in</span>
                      </>
                    )}
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-extrabold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-full border border-amber-200 shrink-0">
                {formatCoins(sellPrice, true)} Mint Coins
              </span>
            </div>

            <p className="text-[11px] font-semibold text-slate-500 leading-snug italic">
              “{greetingLine}”
            </p>

            <div className="mt-1.5 rounded-xl bg-cream-100 px-2.5 py-2 border border-cream-300 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-extrabold uppercase tracking-wider text-blush-600 inline-flex items-center gap-1">
                  <MessageSquare className="w-3 h-3" />
                  <span>Spoken Order (Read &amp; Memorize!)</span>
                </span>
              </div>
              <p className="text-xs font-extrabold text-slate-800 leading-snug">
                “{recipe.spokenOrderEn}”
              </p>
            </div>

            {/* Out-of-stock polite refusal alert */}
            {isOutOfStock && (
              <div className="mt-2 rounded-xl bg-rose-50 border border-rose-200 p-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-rose-700">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Out of: {missingReasons.join(', ')}</span>
                </div>
                <button
                  type="button"
                  data-enter-self="true"
                  onClick={() => onCantMakeOrder(missingReasons[0])}
                  className="shrink-0 rounded-lg bg-rose-500 text-white px-2.5 py-1 text-[10px] font-extrabold shadow-sm active:scale-95"
                >
                  Can&apos;t make this order
                </button>
              </div>
            )}
          </div>
        )}

        {/* English Question Card */}
        <div className="rounded-2xl bg-white p-3 shadow-pixar-sm border-2 border-blush-200">
          <div className="flex items-center justify-between mb-1.5 gap-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-blush-500 bg-blush-50 px-2 py-0.5 rounded-full">
              <BookOpen className="w-3 h-3" />
              {question.type === 'choice'
                ? 'Multiple Choice'
                : question.type === 'fill'
                ? 'Fill in the Blank'
                : question.type === 'listen'
                ? isDictationListen
                  ? 'Listen & Type'
                  : 'Listen & Choose'
                : question.type === 'letters'
                ? 'Letter Scramble'
                : 'Sentence Order'}
            </span>

            <div className="flex items-center gap-1.5">
              {hasHintLamp && (
                <button
                  type="button"
                  data-enter-self="true"
                  disabled={hintUsed || status !== 'unanswered'}
                  onClick={handleUseHintLamp}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold border transition ${
                    hintUsed
                      ? 'bg-slate-100 text-slate-400 border-slate-200'
                      : 'bg-amber-100 text-amber-800 border-amber-300 active:scale-95'
                  }`}
                >
                  <Lightbulb className="w-3 h-3" />
                  <span>{hintUsed ? 'Hint Used' : 'Hint Lamp'}</span>
                </button>
              )}
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-mint-700">
                <UnitIcon
                  grade={question.grade || order.grade || 10}
                  unit={question.unit || order.unit}
                  size={20}
                  className="rounded-md"
                />
                <span>G{question.grade || order.grade || 10} · U{question.unit || order.unit}</span>
              </span>
            </div>
          </div>

          {(() => {
            const { passage: resolvedPassage, questionText } = splitReadingPassageAndQuestion(question);
            const displayPrompt =
              question.type === 'fill'
                ? formatFillPrompt(questionText, question.answer)
                : questionText;
            return (
              <div className="space-y-2 mb-2.5">
                {resolvedPassage && (
                  <ReadingPassageBox passage={resolvedPassage} isMobileMode={isMobileMode} />
                )}
                <p
                  className={`font-extrabold text-slate-800 whitespace-pre-line break-words ${
                    isMobileMode ? 'text-base leading-relaxed' : 'text-[13px] leading-snug'
                  }`}
                >
                  {displayPrompt}
                </p>
              </div>
            );
          })()}

          {hintBanner && status === 'unanswered' && (
            <div className="mb-2.5 rounded-xl bg-amber-50 border border-amber-300 px-2.5 py-2 text-[11px] font-semibold text-amber-900 flex items-start gap-2">
              <Lightbulb className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                {hintBanner.mode === 'mcq' && (
                  <p className="font-bold">{hintBanner.message}</p>
                )}
                {hintBanner.mode === 'listen' && (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5 font-bold">
                      <span>Replayed at 0.75x</span>
                      {hintBanner.partOfSpeech && (
                        <span className="rounded-full bg-amber-200/70 px-1.5 py-0.2 text-[9.5px] font-extrabold text-amber-900">
                          {hintBanner.partOfSpeech}
                        </span>
                      )}
                    </div>
                    <p className="font-mono font-extrabold tracking-wide text-amber-800">
                      {hintBanner.pattern}
                    </p>
                  </>
                )}
                {hintBanner.mode === 'clue' && (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5 font-bold">
                      {hintBanner.firstLetter && (
                        <span className="rounded-full bg-amber-200/80 px-1.5 py-0.2 text-[10px] font-extrabold text-amber-900">
                          1st letter: {hintBanner.firstLetter}
                        </span>
                      )}
                      {hintBanner.partOfSpeech && (
                        <span className="rounded-full bg-mint-100 border border-mint-300 px-1.5 py-0.2 text-[10px] font-extrabold text-mint-800">
                          {hintBanner.partOfSpeech}
                        </span>
                      )}
                    </div>
                    {hintBanner.contextNote && (
                      <p className="text-[10.5px] leading-snug text-amber-900/90">
                        {hintBanner.contextNote}
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {(question.type === 'choice' || question.type === 'listen') && (
            <div className="space-y-2">
              {question.type === 'listen' && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-enter-self="true"
                      onClick={() => speakAudio(question.audioText, false)}
                      className={`flex-1 rounded-xl px-3 bg-gradient-to-r from-mint-400 to-mint-500 text-white font-display font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 ${
                        isMobileMode ? 'min-h-[48px] py-2.5 text-base' : 'py-1.5 text-xs'
                      }`}
                    >
                      <Volume2 className="w-4 h-4 shrink-0" />
                      <span>Listen</span>
                    </button>
                    <button
                      type="button"
                      data-enter-self="true"
                      onClick={() => speakAudio(question.audioText, true)}
                      className={`rounded-xl px-3 bg-amber-100 text-amber-800 border border-amber-300 font-extrabold inline-flex items-center gap-1 shrink-0 active:scale-95 ${
                        isMobileMode ? 'min-h-[48px] py-2.5 text-base' : 'py-1.5 px-2.5 text-[11px]'
                      }`}
                    >
                      <Gauge className="w-4 h-4 shrink-0" />
                      <span>0.75x</span>
                    </button>
                    <button
                      type="button"
                      data-enter-self="true"
                      onClick={() => setShowCaption((v) => !v)}
                      title="Show audio caption"
                      className={`rounded-xl bg-cream-100 text-slate-600 border border-cream-300 font-bold flex items-center justify-center shrink-0 ${
                        isMobileMode ? 'min-h-[48px] min-w-[48px] px-3' : 'py-1.5 px-2 text-[10px]'
                      }`}
                    >
                      <Eye className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                  {showCaption && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-xs md:text-[11px] font-semibold italic text-amber-900 flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span>“{question.audioText}”</span>
                    </div>
                  )}
                </div>
              )}

              {isDictationListen ? (
                <input
                  type="text"
                  disabled={status !== 'unanswered'}
                  value={fillValue}
                  onChange={(e) => setFillValue(e.target.value)}
                  placeholder="Type the word you heard..."
                  className={`w-full rounded-xl border-2 border-mint-200 bg-mint-50/50 px-3.5 font-bold text-slate-800 focus:border-mint-400 focus:outline-none ${
                    isMobileMode ? 'min-h-[48px] py-2.5 text-base' : 'py-2 text-xs'
                  }`}
                />
              ) : (
                <div className={`grid ${isMobileMode ? 'grid-cols-1 gap-2.5' : 'grid-cols-2 gap-2'}`}>
                  {(question.options || []).map((opt, i) => {
                    const isEliminated = eliminatedOpts.includes(opt);
                    const active = selectedChoice === opt;
                    const isRightOpt = status !== 'unanswered' && opt === question.answer;
                    const isWrongOpt = status === 'wrong' && active && opt !== question.answer;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={status !== 'unanswered' || isEliminated}
                        onClick={() => {
                          sound.playPop();
                          setSelectedChoice(opt);
                        }}
                        className={`text-left rounded-xl font-bold border-2 transition-all active:scale-95 flex items-center ${
                          isMobileMode ? 'min-h-[48px] px-3.5 py-3 text-base' : 'px-2.5 py-2 text-xs'
                        } ${
                          isEliminated
                            ? 'bg-slate-100 border-slate-200 text-slate-300 line-through cursor-not-allowed'
                            : isRightOpt
                            ? 'bg-mint-100 border-mint-500 text-mint-700'
                            : isWrongOpt
                            ? 'bg-rose-100 border-rose-400 text-rose-700'
                            : active
                            ? 'bg-blush-100 border-blush-400 text-blush-600 shadow-sm'
                            : 'bg-cream-50 border-cream-200 text-slate-700 hover:border-mint-300'
                        }`}
                      >
                        <span
                          className={`opacity-65 shrink-0 font-extrabold ${
                            isMobileMode ? 'mr-2 text-sm' : 'mr-1.5 text-[10px]'
                          }`}
                        >
                          {String.fromCharCode(65 + i)}.
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {question.type === 'fill' && (
            <div className="space-y-2">
              <FillHintBadge answer={question.answer} />
              <input
                type="text"
                disabled={status !== 'unanswered'}
                value={fillValue}
                onChange={(e) => setFillValue(e.target.value)}
                placeholder={
                  buildFillHint(question.answer, {
                    hasWordBank: Boolean(question.wordBank?.length),
                  }).placeholder
                }
                className={`w-full rounded-xl border-2 border-mint-200 bg-mint-50/50 px-3.5 font-bold text-slate-800 focus:border-mint-400 focus:outline-none ${
                  isMobileMode ? 'min-h-[48px] py-2.5 text-base' : 'py-2 text-xs'
                }`}
              />
              {question.wordBank?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {question.wordBank.map((word) => {
                    const isEliminated = eliminatedOpts.includes(word);
                    const chosen = fillValue.trim().toLowerCase() === word.toLowerCase();
                    return (
                      <button
                        key={word}
                        type="button"
                        disabled={status !== 'unanswered' || isEliminated}
                        onClick={() => {
                          sound.playPop();
                          setFillValue(word);
                        }}
                        className={`min-h-[40px] md:min-h-0 rounded-lg px-3 md:px-2.5 py-2 md:py-1 text-sm md:text-xs font-bold border transition-all active:scale-95 ${
                          isEliminated
                            ? 'bg-slate-100 text-slate-300 border-slate-200 line-through cursor-not-allowed'
                            : chosen
                            ? 'bg-mint-400 text-white border-mint-500 shadow-sm'
                            : 'bg-cream-50 text-slate-700 border-cream-300 hover:border-mint-300'
                        }`}
                      >
                        {word}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {question.type === 'letters' && (
            <div className="space-y-2">
              <div className="min-h-[40px] rounded-xl border-2 border-dashed border-mint-300 bg-mint-50/50 p-1.5 flex flex-wrap gap-1 justify-center items-center">
                {pickedLetters.length === 0 ? (
                  <span className="text-[11px] font-semibold text-slate-400">
                    Tap letters below to spell the word...
                  </span>
                ) : (
                  pickedLetters.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={status !== 'unanswered'}
                      onClick={() => {
                        sound.playPop();
                        const next = [...pickedLetters];
                        const [rem] = next.splice(idx, 1);
                        setPickedLetters(next);
                        setLetterBank([...letterBank, rem.ch]);
                      }}
                      className="w-7 h-7 rounded-lg bg-mint-500 text-white font-display text-xs font-bold shadow-sm"
                    >
                      {item.ch}
                    </button>
                  ))
                )}
              </div>
              <div className="flex flex-wrap gap-1 justify-center">
                {letterBank.map((ch, idx) => (
                  <button
                    key={`${ch}-${idx}`}
                    type="button"
                    disabled={status !== 'unanswered'}
                    onClick={() => {
                      sound.playPop();
                      const next = [...letterBank];
                      next.splice(idx, 1);
                      setLetterBank(next);
                      setPickedLetters([...pickedLetters, { id: `${ch}-${Date.now()}-${idx}`, ch }]);
                    }}
                    className="w-7 h-7 rounded-lg bg-cream-100 border border-cream-300 text-slate-800 font-display text-xs font-bold"
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>
          )}

          {question.type === 'arrange' && (
            <div className="space-y-2">
              <div className="min-h-[42px] rounded-xl border-2 border-dashed border-mint-300 bg-mint-50/50 p-1.5 flex flex-wrap gap-1.5 items-center">
                {arrangedWords.length === 0 ? (
                  <span className="text-[11px] font-semibold text-slate-400 px-1">
                    Tap words below in order...
                  </span>
                ) : (
                  arrangedWords.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={status !== 'unanswered'}
                      onClick={() => handleRemoveArrangedWord(idx)}
                      className="rounded-lg bg-mint-400 text-white px-2 py-1 text-xs font-bold shadow-sm active:scale-95"
                    >
                      {item.text}
                    </button>
                  ))
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableWords.map((w, idx) => (
                  <button
                    key={`${w}-${idx}`}
                    type="button"
                    disabled={status !== 'unanswered'}
                    onClick={() => handlePickWord(w, idx)}
                    className="rounded-lg bg-cream-100 border border-cream-300 text-slate-700 px-2.5 py-1 text-xs font-bold hover:border-blush-300 active:scale-95"
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Vietnamese Grammar & Vocabulary Explanation Feedback */}
        {status !== 'unanswered' && (
          <div
            className={`rounded-2xl p-2.5 border-2 text-xs leading-snug shadow-sm ${
              status === 'correct'
                ? 'bg-mint-100/90 border-mint-400 text-mint-900'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <div className="flex items-center gap-1.5 font-extrabold mb-1">
              {status === 'correct' ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-mint-600 shrink-0" />
                  <span>
                    {isDuo
                      ? `Spot on! Unlocked: ${DUO_STAGE_LABELS[duoStage]}`
                      : 'Spot on! Counter unlocked!'}
                  </span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>Not quite — review & try again!</span>
                </>
              )}
            </div>
            <p className="text-[11px] font-semibold leading-relaxed">
              <strong className="text-mint-700">Explanation:</strong> {question.explanationVi}
            </p>
          </div>
        )}
      </div>

      {/* Bottom CTA Button pinned cleanly inside panel */}
      <div className="pt-2 shrink-0">
        {status === 'unanswered' && (
          <button
            type="button"
            disabled={!canSubmit}
            onClick={handleCheckAnswer}
            className={`w-full min-h-[48px] rounded-2xl py-3 md:py-2.5 font-display ${
              isMobileMode ? 'text-base' : 'text-sm'
            } font-bold tracking-wide shadow-pixar-sm transition-all flex items-center justify-center gap-1.5 ${
              canSubmit
                ? 'bg-gradient-to-r from-mint-400 to-mint-500 text-white border-b-4 border-mint-600 active:translate-y-0.5'
                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Check English Answer</span>
          </button>
        )}

        {status === 'wrong' && (
          <button
            type="button"
            onClick={handleRetry}
            className={`w-full min-h-[48px] rounded-2xl py-3 md:py-2.5 font-display ${
              isMobileMode ? 'text-base' : 'text-sm'
            } font-bold bg-blush-400 text-white border-b-4 border-blush-500 shadow-pixar-sm active:translate-y-0.5 flex items-center justify-center gap-1.5`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Try Again to Unlock Counter</span>
          </button>
        )}

        {status === 'correct' && (
          <button
            type="button"
            onClick={onUnlockCounter}
            className={`w-full min-h-[48px] rounded-2xl py-3 md:py-2.5 font-display ${
              isMobileMode ? 'text-base' : 'text-sm'
            } font-bold bg-gradient-to-r from-blush-400 to-pink-500 text-white border-b-4 border-rose-600 shadow-pixar-sm active:translate-y-0.5 flex items-center justify-center gap-1.5 animate-pulse`}
          >
            <span>
              {isDuo
                ? `Craft Cup ${duoCupIdx + 1} · ${DUO_STAGE_LABELS[duoStage]}`
                : 'Open Boba Counter!'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
