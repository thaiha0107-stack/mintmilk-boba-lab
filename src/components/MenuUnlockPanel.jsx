import React, { useState, useMemo } from 'react';
import {
  Lock,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Award,
  Volume2,
  Eye,
  Gauge,
  BookOpen,
  Leaf,
  Coins,
  Calendar,
} from 'lucide-react';
import { TEA_FLAVORS, TOPPINGS } from '../types/game';
import { formatCoins } from '../config/pricingConfig';
import { MS_KHANH_NPC } from '../data/customers';
import { drawQuestions } from '../utils/questionPool';
import { drawFromDeck, shuffleQuestionOptions } from '../utils/questionDeckManager';
import { buildFillHint, formatFillPrompt, isFillAnswerCorrect } from '../utils/fillHint';
import { normalizeScrambleQuestion } from '../utils/scrambleHelper';
import {
  evaluateTeaUnlockStatus,
  evaluateToppingUnlockStatus,
} from '../utils/teaProgression';
import { sound } from '../utils/sound';
import { speakEnglish } from '../utils/speech';
import FillHintBadge from './FillHintBadge';
import UnitIcon from './UnitIcon';
import { resolvePokeSprite, handlePokeImgError } from '../utils/pokeSprites';
import { useEnterShortcut } from '../utils/useEnterShortcut';

const UNLOCK_CHALLENGE_RULE = {
  label: '3/3 English Challenge',
  count: 3,
  types: ['choice', 'fill', 'arrange'],
  passNeeded: 3,
};

// Practical café brewing & customer service English scenarios mixed into every 3-question unlock test
const BREWING_SCENARIO_QUESTIONS = [
  {
    id: 'brew-scen-1',
    grade: 10,
    unit: 1,
    type: 'choice',
    prompt: 'A customer says "Less ice, half sugar, please." What should you select at the counter?',
    options: ['Less Ice & 50% Sugar', 'Extra Ice & 100% Sugar', 'No Ice & 0% Sugar', 'Normal Ice & 70% Sugar'],
    answer: 'Less Ice & 50% Sugar',
    explanationVi: '"Less ice" corresponds to Less Ice, and "half sugar" equals 50% Sugar.',
  },
  {
    id: 'brew-scen-2',
    grade: 10,
    unit: 1,
    type: 'choice',
    prompt: 'Which polite phrase should a barista say when handing a sealed boba cup to a guest?',
    options: [
      'Here is your fresh milk tea! Enjoy your drink!',
      'Take your cup quickly and move away from the counter.',
      'I already finished pouring, so stop waiting right here.',
      'Next time make your own milk tea at home.',
    ],
    answer: 'Here is your fresh milk tea! Enjoy your drink!',
    explanationVi: '"Here is your fresh milk tea! Enjoy your drink!" is warm and polite café English.',
  },
  {
    id: 'brew-scen-3',
    grade: 10,
    unit: 1,
    type: 'choice',
    prompt: 'Before sealing a takeaway boba order for BobaGo Delivery, what must you include in the bag?',
    options: ['A mint straw and printed receipt', 'An open cup with no lid', 'Loose ice cubes in the bag', 'Only an empty paper napkin'],
    answer: 'A mint straw and printed receipt',
    explanationVi: 'Takeaway & BobaGo orders require sealing the cup and packing a straw and receipt.',
  },
  {
    id: 'brew-scen-4',
    grade: 10,
    unit: 1,
    type: 'choice',
    prompt: 'A customer asks for "unsweetened tea with no ice." Which combination matches their order?',
    options: ['0% Sugar & No Ice', '30% Sugar & Less Ice', '50% Sugar & Normal Ice', '100% Sugar & Extra Ice'],
    answer: '0% Sugar & No Ice',
    explanationVi: '"Unsweetened" means 0% Sugar (no sugar), and "no ice" means 0 ice cubes.',
  },
  {
    id: 'brew-scen-5',
    grade: 10,
    unit: 1,
    type: 'choice',
    prompt: 'How do you politely inform a guest that fresh toppings are currently out of stock?',
    options: [
      'I am very sorry, we are out of fresh toppings today.',
      'We have no toppings left, so order somewhere else.',
      'Stop asking for toppings because we ran out already.',
      'It is your fault for coming too late for toppings.',
    ],
    answer: 'I am very sorry, we are out of fresh toppings today.',
    explanationVi: 'Using "I am very sorry, we are out of..." is polite and professional customer service.',
  },
  {
    id: 'brew-scen-6',
    grade: 10,
    unit: 1,
    type: 'choice',
    prompt: 'When a guest orders "a Large cup for takeaway," which cup size and packing step are needed?',
    options: ['Size L (700ml) + Paper Bag Packing', 'Size S (350ml) + Dine-In Tray', 'Size M (500ml) + Dine-In Tray', 'Size S (350ml) + No Seal'],
    answer: 'Size L (700ml) + Paper Bag Packing',
    explanationVi: 'Large is Size L (700ml), and takeaway orders require packing in a paper bag.',
  },
  {
    id: 'brew-scen-7',
    grade: 10,
    unit: 1,
    type: 'choice',
    prompt: 'A customer says "Could you seal my milk tea tightly so it does not spill on my commute?" Which step completes that?',
    options: ['Run the Cup Sealer Machine (Step 6)', 'Skip the lid and add extra ice', 'Serve in an open cup on a tray', 'Pour tea before choosing a cup'],
    answer: 'Run the Cup Sealer Machine (Step 6)',
    explanationVi: 'Step 6 seals the cup rim cleanly with protective film to prevent spills.',
  },
  {
    id: 'brew-scen-8',
    grade: 10,
    unit: 1,
    type: 'choice',
    prompt: 'Which sweetener choice matches the English phrase "seventy percent sweetness, please"?',
    options: ['70% Sugar', '0% Sugar', '30% Sugar', '100% Sugar'],
    answer: '70% Sugar',
    explanationVi: '"Seventy percent sweetness" = 70% Sugar (Normal sweetness).',
  },
  {
    id: 'brew-scen-9',
    grade: 10,
    unit: 1,
    type: 'choice',
    prompt: 'A friend orders a Duo Order (2 cups). What should the barista hand over when only Cup 1 is ready?',
    options: ['Hold Cup 1 on the Ready Tray and brew Cup 2 next', 'Ask both customers to share 1 cup', 'Cancel Cup 2 immediately', 'Seal an empty paper bag first'],
    answer: 'Hold Cup 1 on the Ready Tray and brew Cup 2 next',
    explanationVi: 'In Duo Orders, Cup 1 rests on the Ready Tray while you complete Cup 2.',
  },
  {
    id: 'brew-scen-10',
    grade: 10,
    unit: 1,
    type: 'choice',
    prompt: 'Which polite expression should you use when an ingredient expires and you apologize to a guest?',
    options: [
      'Please accept my apologies; we keep only fresh toppings and ran out today.',
      'Why did you come so late when the toppings were finished?',
      'Nobody likes toppings anyway, so pick plain tea.',
      'Wait outside until tomorrow morning without asking.',
    ],
    answer: 'Please accept my apologies; we keep only fresh toppings and ran out today.',
    explanationVi: '"Please accept my apologies..." is polite, honest, and reassures quality standards.',
  },
];

function speakAudio(text, isSlow = false) {
  speakEnglish(text, { slow: isSlow });
}

export default function MenuUnlockPanel({
  progress,
  studyGrade,
  studyUnits,
  mistakes,
  unlockedTeas,
  unlockedToppings,
  qualifiedSets = 0,
  attemptsLeft,
  onUseAttempt,
  onUnlockItem,
  onQuestionCorrect,
  onRecordMistake,
  onFinishMorning,
}) {
  const [filterTab, setFilterTab] = useState('teas'); // 'teas' | 'toppings'
  const [activeTarget, setActiveTarget] = useState(null); // { kind: 'tea'|'topping', item, rule }
  const [questions, setQuestions] = useState([]);
  const [qIdx, setQIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [qFeedback, setQFeedback] = useState(null);
  const [challengeDone, setChallengeDone] = useState(false);

  // Interactive states
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [fillValue, setFillValue] = useState('');
  const [arrangeBank, setArrangeBank] = useState([]);
  const [arrangedWords, setArrangedWords] = useState([]);
  const [letterBank, setLetterBank] = useState([]);
  const [pickedLetters, setPickedLetters] = useState([]);
  const [showCaption, setShowCaption] = useState(false);

  const lockedTeas = useMemo(
    () => TEA_FLAVORS.filter((t) => !t.starter && !unlockedTeas.includes(t.id)),
    [unlockedTeas]
  );
  const lockedToppings = useMemo(
    () => TOPPINGS.filter((t) => !t.starter && !unlockedToppings.includes(t.id)),
    [unlockedToppings]
  );

  const initQuestionState = (q) => {
    setQFeedback(null);
    setSelectedChoice(null);
    setFillValue('');
    setArrangedWords([]);
    setArrangeBank(q?.words ? [...q.words] : []);
    setPickedLetters([]);
    setLetterBank(q?.letters ? [...q.letters] : []);
    setShowCaption(false);
  };

  const handleStartChallenge = (kind, item) => {
    const unlockStatus =
      kind === 'tea'
        ? evaluateTeaUnlockStatus(item, { ...(progress || {}), unlockedTeas })
        : evaluateToppingUnlockStatus(item, { ...(progress || {}), unlockedToppings });
    if (attemptsLeft <= 0 || !unlockStatus.isEligible) return;
    sound.playPop();
    onUseAttempt();
    const rule = UNLOCK_CHALLENGE_RULE;
    const curriculumQs = drawQuestions({
      grade: studyGrade,
      units: studyUnits,
      count: 2,
      allowedTypes: rule.types,
      mistakes,
      markAsUsed: true,
      deckScope: 'menu_unlock',
    }).map((q) => shuffleQuestionOptions(normalizeScrambleQuestion(q)));
    const { drawn: [drawnScenario] } = drawFromDeck(
      'unlock_brewing_scenarios',
      BREWING_SCENARIO_QUESTIONS,
      1,
      { shuffleOptions: true }
    );
    const scenarioQ = shuffleQuestionOptions(drawnScenario || BREWING_SCENARIO_QUESTIONS[0]);
    const qs = [...curriculumQs, scenarioQ].slice(0, rule.count);
    setActiveTarget({ kind, item, rule });
    setQuestions(qs);
    setQIdx(0);
    setScore(0);
    setChallengeDone(false);
    initQuestionState(qs[0]);
  };

  const currentQ = questions[qIdx];
  const isDictationListen =
    currentQ?.type === 'listen' && (!currentQ.options || currentQ.options.length === 0);

  const canSubmitCurrent = () => {
    if (!currentQ || qFeedback) return false;
    if (currentQ.type === 'choice' || (currentQ.type === 'listen' && !isDictationListen)) {
      return Boolean(selectedChoice);
    }
    if (currentQ.type === 'fill' || isDictationListen) return Boolean(fillValue.trim());
    if (currentQ.type === 'arrange') return arrangedWords.length === currentQ.words.length;
    if (currentQ.type === 'letters') return pickedLetters.length === currentQ.answer.length;
    return false;
  };

  const handleSubmitQuestion = () => {
    if (!currentQ || qFeedback) return;
    let isCorrect = false;
    if (currentQ.type === 'choice' || (currentQ.type === 'listen' && !isDictationListen)) {
      isCorrect = selectedChoice === currentQ.answer;
    } else if (currentQ.type === 'fill' || isDictationListen) {
      isCorrect = isFillAnswerCorrect(fillValue, currentQ.answer);
    } else if (currentQ.type === 'arrange') {
      isCorrect = arrangedWords.map((w) => w.text).join(' ').trim() === currentQ.answer;
    } else if (currentQ.type === 'letters') {
      isCorrect = pickedLetters.map((l) => l.char).join('').toLowerCase() === currentQ.answer.toLowerCase();
    }

    if (isCorrect) {
      sound.playCorrect();
      setScore((s) => s + 1);
      onQuestionCorrect?.(currentQ.uniqueKey || currentQ.id);
    } else {
      sound.playWrong();
      onRecordMistake?.({
        id: `unlock-${currentQ.id}`,
        source: `Menu Unlock (G${studyGrade} U${currentQ.unit})`,
        type: currentQ.type,
        prompt: currentQ.prompt,
        questionData: currentQ,
        explanationVi: currentQ.explanationVi,
      });
    }
    setQFeedback({ correct: isCorrect, explanationVi: currentQ.explanationVi });
  };

  const handleNextQuestion = () => {
    if (qIdx + 1 < questions.length) {
      const next = qIdx + 1;
      setQIdx(next);
      initQuestionState(questions[next]);
    } else {
      const passNeeded = activeTarget?.rule?.passNeeded || Math.ceil(questions.length * 0.8);
      if (score >= passNeeded && activeTarget) {
        sound.playCoins();
        onUnlockItem(activeTarget.kind, activeTarget.item.id);
      }
      setChallengeDone(true);
    }
  };

  useEnterShortcut(() => {
    if (activeTarget && !challengeDone && currentQ) {
      if (!qFeedback) {
        if (canSubmitCurrent()) handleSubmitQuestion();
      } else {
        handleNextQuestion();
      }
    }
  }, Boolean(activeTarget && !challengeDone && currentQ));

  // Challenge Active Screen
  if (activeTarget && !challengeDone && currentQ) {
    const totalCount = questions.length;
    const passNeeded = activeTarget.rule.passNeeded;
    const pctProgress = Math.round(((qIdx + (qFeedback ? 1 : 0)) / totalCount) * 100);

    return (
      <div className="h-full w-full flex flex-col justify-between bg-gradient-to-b from-blush-50 to-cream-50 px-3 py-2 overflow-y-auto thin-scroll">
        <div className="space-y-2">
          {/* Progress Header */}
          <div className="rounded-2xl bg-white px-3 py-2 border border-blush-200 shadow-sm space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-extrabold text-blush-600 truncate">
                {activeTarget.item.name} ({activeTarget.rule.label})
              </span>
              <span className="text-[10px] font-extrabold bg-mint-100 text-mint-700 px-2 py-0.5 rounded-full shrink-0">
                Score: {score}
              </span>
            </div>
            <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-600">
              <span>
                Question {qIdx + 1}/{totalCount} • Pass: {passNeeded}/{totalCount} (100%)
              </span>
              <span className="inline-flex items-center gap-1 text-mint-700">
                <UnitIcon grade={currentQ.grade} unit={currentQ.unit} size={20} className="rounded-md" />
                <span>G{currentQ.grade} · U{currentQ.unit}</span>
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-cream-200 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-mint-400 to-blush-400 transition-all duration-300"
                style={{ width: `${pctProgress}%` }}
              />
            </div>
          </div>

          {/* Question Card */}
          <div className="rounded-2xl bg-white p-3 border-2 border-mint-200 shadow-pixar-sm space-y-2">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-mint-600">
              {currentQ.type === 'choice'
                ? 'MCQ · Choose Correct Answer'
                : currentQ.type === 'fill'
                ? 'Fill in the Blank'
                : currentQ.type === 'arrange'
                ? 'Scramble · Sentence Order'
                : currentQ.type === 'letters'
                ? 'Word Scramble · Tap Letters'
                : isDictationListen
                ? 'Listen & Type'
                : 'Listen & Choose'}
            </div>

            <p className="text-xs font-extrabold text-slate-800">
              {currentQ.type === 'fill'
                ? formatFillPrompt(currentQ.prompt, currentQ.answer)
                : currentQ.prompt}
            </p>

            {/* MCQ */}
            {currentQ.type === 'choice' && (
              <div className="grid grid-cols-2 gap-1.5">
                {currentQ.options.map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    disabled={Boolean(qFeedback)}
                    onClick={() => {
                      sound.playPop();
                      setSelectedChoice(opt);
                    }}
                    className={`rounded-xl px-2.5 py-2 text-xs font-bold border-2 text-left transition ${
                      qFeedback && opt === currentQ.answer
                        ? 'bg-mint-100 border-mint-500 text-mint-800'
                        : selectedChoice === opt
                        ? 'bg-blush-100 border-blush-400 text-blush-700'
                        : 'bg-cream-50 border-cream-200 text-slate-700'
                    }`}
                  >
                    <span className="mr-1 text-[10px] opacity-60">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    {opt}
                  </button>
                ))}
              </div>
            )}

            {/* Fill in the Blank */}
            {currentQ.type === 'fill' && (
              <div className="space-y-1.5">
                <FillHintBadge answer={currentQ.answer} compact />
                <input
                  type="text"
                  disabled={Boolean(qFeedback)}
                  value={fillValue}
                  onChange={(e) => setFillValue(e.target.value)}
                  placeholder={
                    buildFillHint(currentQ.answer, {
                      hasWordBank: Boolean(currentQ.wordBank?.length),
                    }).placeholder
                  }
                  className="w-full rounded-xl border-2 border-mint-200 bg-mint-50/40 px-3 py-1.5 text-xs font-bold text-slate-800 focus:border-mint-400 focus:outline-none"
                />
                {currentQ.wordBank && (
                  <div className="flex flex-wrap gap-1.5">
                    {currentQ.wordBank.map((w) => (
                      <button
                        key={w}
                        type="button"
                        disabled={Boolean(qFeedback)}
                        onClick={() => {
                          sound.playPop();
                          setFillValue(w);
                        }}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold border transition ${
                          fillValue.trim().toLowerCase() === w.toLowerCase()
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

            {/* Scramble / Sentence Order */}
            {currentQ.type === 'arrange' && (
              <div className="space-y-1.5">
                <div className="min-h-[38px] rounded-xl border-2 border-dashed border-mint-300 bg-mint-50/50 p-1.5 flex flex-wrap gap-1">
                  {arrangedWords.length === 0 ? (
                    <span className="text-[10px] text-slate-400 font-bold">
                      Tap words in order...
                    </span>
                  ) : (
                    arrangedWords.map((w, idx) => (
                      <button
                        key={w.id}
                        type="button"
                        disabled={Boolean(qFeedback)}
                        onClick={() => {
                          const next = [...arrangedWords];
                          const [rem] = next.splice(idx, 1);
                          setArrangedWords(next);
                          setArrangeBank([...arrangeBank, rem.text]);
                        }}
                        className="rounded-lg bg-mint-500 text-white px-2 py-1 text-[11px] font-bold"
                      >
                        {w.text}
                      </button>
                    ))
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {arrangeBank.map((w, idx) => (
                    <button
                      key={`${w}-${idx}`}
                      type="button"
                      disabled={Boolean(qFeedback)}
                      onClick={() => {
                        sound.playPop();
                        const next = [...arrangeBank];
                        next.splice(idx, 1);
                        setArrangeBank(next);
                        setArrangedWords([
                          ...arrangedWords,
                          { id: `${w}-${Date.now()}-${idx}`, text: w },
                        ]);
                      }}
                      className="rounded-lg bg-cream-100 border border-cream-300 px-2 py-1 text-[11px] font-bold text-slate-700"
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Word Scramble / Letter Tiles */}
            {currentQ.type === 'letters' && (
              <div className="space-y-1.5">
                <div className="min-h-[38px] rounded-xl border-2 border-dashed border-mint-300 bg-mint-50/50 p-1.5 flex flex-wrap gap-1 justify-center">
                  {pickedLetters.length === 0 ? (
                    <span className="text-[10px] text-slate-400 font-bold">
                      Tap letters to spell the word...
                    </span>
                  ) : (
                    pickedLetters.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        disabled={Boolean(qFeedback)}
                        onClick={() => {
                          const next = [...pickedLetters];
                          const [rem] = next.splice(idx, 1);
                          setPickedLetters(next);
                          setLetterBank([...letterBank, rem.char]);
                        }}
                        className="w-7 h-7 rounded-lg bg-mint-500 text-white text-xs font-extrabold uppercase shadow-sm"
                      >
                        {item.char}
                      </button>
                    ))
                  )}
                </div>
                <div className="flex flex-wrap gap-1 justify-center">
                  {letterBank.map((ch, idx) => (
                    <button
                      key={`${ch}-${idx}`}
                      type="button"
                      disabled={Boolean(qFeedback)}
                      onClick={() => {
                        sound.playPop();
                        const next = [...letterBank];
                        next.splice(idx, 1);
                        setLetterBank(next);
                        setPickedLetters([
                          ...pickedLetters,
                          { id: `${ch}-${Date.now()}-${idx}`, char: ch },
                        ]);
                      }}
                      className="w-7 h-7 rounded-lg bg-cream-100 border border-cream-300 text-xs font-extrabold uppercase text-slate-700"
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Listen & Choose / Dictation */}
            {currentQ.type === 'listen' && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => speakAudio(currentQ.audioText, false)}
                    className="flex-1 rounded-xl py-2 px-3 bg-gradient-to-r from-mint-400 to-mint-500 text-white font-display text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Listen</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => speakAudio(currentQ.audioText, true)}
                    className="rounded-xl py-2 px-2.5 bg-amber-100 text-amber-800 border border-amber-300 text-[11px] font-extrabold active:scale-95 inline-flex items-center gap-1"
                  >
                    <Gauge className="w-3.5 h-3.5" />
                    <span>0.75x Slow</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCaption((v) => !v)}
                    title="Show audio caption"
                    className="rounded-xl py-2 px-2 bg-cream-100 text-slate-600 border border-cream-300 text-[10px] font-bold flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                </div>

                {showCaption && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] font-semibold italic text-amber-900 flex items-center gap-1.5">
                    <Volume2 className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span>“{currentQ.audioText}”</span>
                  </div>
                )}

                {isDictationListen ? (
                  <input
                    type="text"
                    disabled={Boolean(qFeedback)}
                    value={fillValue}
                    onChange={(e) => setFillValue(e.target.value)}
                    placeholder="Type the word or sentence you hear..."
                    className="w-full rounded-xl border-2 border-mint-200 bg-mint-50/40 px-3 py-1.5 text-xs font-bold text-slate-800 focus:border-mint-400 focus:outline-none"
                  />
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    {(currentQ.options || []).map((opt, idx) => (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(qFeedback)}
                        onClick={() => {
                          sound.playPop();
                          setSelectedChoice(opt);
                        }}
                        className={`rounded-xl px-2.5 py-2 text-xs font-bold border-2 text-left transition ${
                          qFeedback && opt === currentQ.answer
                            ? 'bg-mint-100 border-mint-500 text-mint-800'
                            : selectedChoice === opt
                            ? 'bg-blush-100 border-blush-400 text-blush-700'
                            : 'bg-cream-50 border-cream-200 text-slate-700'
                        }`}
                      >
                        <span className="mr-1 text-[10px] opacity-60">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {qFeedback && (
            <div
              className={`rounded-2xl p-2 border-2 text-[11px] font-bold flex items-start gap-1.5 ${
                qFeedback.correct
                  ? 'bg-mint-100 border-mint-400 text-mint-800'
                  : 'bg-amber-50 border-amber-300 text-amber-900'
              }`}
            >
              {qFeedback.correct ? (
                <CheckCircle2 className="w-4 h-4 text-mint-600 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
              )}
              <span>{qFeedback.explanationVi}</span>
            </div>
          )}
        </div>

        <div className="pt-2">
          {!qFeedback ? (
            <button
              type="button"
              disabled={!canSubmitCurrent()}
              onClick={handleSubmitQuestion}
              className={`w-full rounded-2xl py-2.5 font-display text-xs font-bold border-b-4 transition ${
                canSubmitCurrent()
                  ? 'bg-mint-500 text-white border-mint-600'
                  : 'bg-slate-200 text-slate-400 border-slate-300'
              }`}
            >
              Submit Answer
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNextQuestion}
              className="w-full rounded-2xl py-2.5 font-display text-xs font-bold bg-blush-400 text-white border-b-4 border-blush-500 flex items-center justify-center gap-1"
            >
              <span>{qIdx + 1 < questions.length ? 'Next Question' : 'See Unlock Result'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // Challenge Complete Screen
  if (activeTarget && challengeDone) {
    const pct = Math.round((score / questions.length) * 100);
    const passed = score >= activeTarget.rule.passNeeded;
    return (
      <div className="h-full w-full flex flex-col justify-between bg-gradient-to-b from-mint-50 to-blush-50 p-4">
        <div className="rounded-3xl bg-white p-4 border-2 border-mint-200 shadow-pixar-sm text-center space-y-2.5 my-auto">
          <div className="flex items-center justify-center gap-3">
            {passed && (
              <div className="w-16 h-[72px] rounded-2xl bg-cream-50 border-2 border-mint-200 p-1 shadow-xs flex items-center justify-center overflow-hidden">
                <img
                  src={MS_KHANH_NPC.avatar}
                  alt={`${MS_KHANH_NPC.name} - ${MS_KHANH_NPC.role}`}
                  draggable={false}
                  className="w-full h-full object-contain"
                />
              </div>
            )}
            <img
              src={resolvePokeSprite(passed ? 'cheer' : 'dizzy')}
              onError={handlePokeImgError}
              alt={passed ? 'Poke cheering new unlock' : 'Poke encouraging retry'}
              className="w-16 h-16 object-contain drop-shadow-sm"
            />
          </div>
          <h3 className="font-display text-base font-bold text-slate-800">
            {passed
              ? `Unlocked: ${activeTarget.item.name}!`
              : `Score ${pct}% (${score}/${questions.length}) — Need ${activeTarget.rule.passNeeded}/${questions.length}`}
          </h3>
          <p className="text-xs font-semibold text-slate-600">
            {passed
              ? `Ms. Khanh just delivered fresh ${activeTarget.item.name} from the farm straight to your counter!`
              : 'Review your grammar in Poke’s Mistake Notebook and try again!'}
          </p>
          <div className="text-[11px] font-extrabold text-blush-600">
            Morning unlock attempts remaining: {attemptsLeft}/2
          </div>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              setActiveTarget(null);
              setChallengeDone(false);
            }}
            className="w-full rounded-2xl py-2.5 font-display text-xs font-bold bg-white text-slate-700 border-2 border-mint-300"
          >
            Back to Recipe Lab ({attemptsLeft} left)
          </button>
          <button
            type="button"
            onClick={onFinishMorning}
            className="w-full rounded-2xl py-3 font-display text-sm font-bold bg-gradient-to-r from-mint-400 to-mint-500 text-white border-b-4 border-mint-600 flex items-center justify-center gap-1.5"
          >
            <span>Open Café &amp; Serve Customers!</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // Default Menu Lab Selection Screen
  const list = filterTab === 'teas' ? lockedTeas : lockedToppings;

  return (
    <div className="h-full w-full flex flex-col justify-between bg-gradient-to-b from-cream-50 to-mint-50/60 px-3 py-2 overflow-hidden">
      <div className="space-y-1.5">
        <div
          data-testid="ms-khanh-unlock-banner"
          className="rounded-2xl bg-white px-2.5 py-2 border-2 border-blush-200 shadow-sm flex items-center gap-2.5"
        >
          <div className="w-14 h-16 rounded-2xl bg-cream-50 border border-mint-200 p-0.5 shrink-0 flex items-center justify-center overflow-hidden">
            <img
              src={MS_KHANH_NPC.avatar}
              alt={`${MS_KHANH_NPC.name} - ${MS_KHANH_NPC.role}`}
              draggable={false}
              className="w-full h-full object-contain mix-blend-multiply"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-1 flex-wrap">
              <h3 className="font-display text-xs font-bold text-slate-800 flex items-center gap-1 min-w-0">
                <Award className="w-3.5 h-3.5 text-blush-500 shrink-0" />
                <span className="truncate">Recipes &amp; Toppings · G{studyGrade} U{studyUnits.join(',')}</span>
              </h3>
              <span className="rounded-full bg-blush-100 text-blush-600 px-1.5 py-0.5 text-[9px] font-extrabold shrink-0">
                {attemptsLeft}/2 tries
              </span>
            </div>
            <p className="text-[10px] font-semibold text-slate-600 italic leading-tight">
              “Welcome back! Fresh ingredients from Ms. Khanh&apos;s farm are ready for your shop today.”
            </p>
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <span className="inline-flex items-center gap-0.5 rounded-full bg-mint-100 text-mint-700 border border-mint-300 px-1.5 py-0.2 text-[8.5px] font-extrabold">
                <Leaf className="w-2.5 h-2.5 shrink-0" />
                <span>Ms. Khanh · {MS_KHANH_NPC.role}</span>
              </span>
              <span className="rounded-full bg-cream-100 text-slate-600 px-1.5 py-0.2 text-[8.5px] font-bold">
                {qualifiedSets} Qualified Sets
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setFilterTab('teas')}
            className={`rounded-xl py-1.5 text-xs font-extrabold border-2 ${
              filterTab === 'teas'
                ? 'bg-mint-500 text-white border-mint-600'
                : 'bg-white text-slate-600 border-cream-300'
            }`}
          >
            Locked Teas ({lockedTeas.length}/{TEA_FLAVORS.length - 1})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('toppings')}
            className={`rounded-xl py-1.5 text-xs font-extrabold border-2 ${
              filterTab === 'toppings'
                ? 'bg-blush-400 text-white border-blush-500'
                : 'bg-white text-slate-600 border-cream-300'
            }`}
          >
            Locked Toppings ({lockedToppings.length}/{TOPPINGS.length - 1})
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto thin-scroll my-1.5 space-y-1.5 pr-0.5">
        {list.length === 0 ? (
          <div className="rounded-2xl bg-white p-4 text-center text-xs font-bold text-mint-700 border border-mint-200 flex items-center justify-center gap-1.5">
            <Award className="w-4 h-4 text-amber-500" />
            <span>All {filterTab} unlocked! You are a true Boba Master!</span>
          </div>
        ) : (
          list.map((item) => {
            const unlockStatus =
              filterTab === 'teas'
                ? evaluateTeaUnlockStatus(item, {
                    ...(progress || {}),
                    unlockedTeas,
                  })
                : evaluateToppingUnlockStatus(item, {
                    ...(progress || {}),
                    unlockedToppings,
                  });
            const canChallenge = attemptsLeft > 0 && unlockStatus.isEligible;

            return (
              <div
                key={item.id}
                data-testid={`menu-unlock-item-${item.id}`}
                className={`rounded-2xl px-3 py-2 border shadow-sm flex items-center justify-between gap-2 ${
                  unlockStatus.isEligible
                    ? 'bg-white border-blush-300'
                    : 'bg-slate-50/90 border-cream-300'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {filterTab === 'teas' ? (
                    <span
                      className="w-5 h-5 rounded-full border border-white shadow shrink-0"
                      style={{ backgroundColor: item.liquidColor }}
                    />
                  ) : item.trayImage ? (
                    <img
                      src={item.trayImage}
                      alt={item.name}
                      className="w-7 h-7 object-contain shrink-0"
                    />
                  ) : (
                    <span
                      className="w-5 h-5 rounded-full border border-white shadow shrink-0"
                      style={{ backgroundColor: item.color || '#F472B6' }}
                    />
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-extrabold text-slate-800 truncate">{item.name}</div>
                    <div className="flex flex-wrap items-center gap-1 text-[8.5px] font-extrabold">
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-[1px] border ${
                          unlockStatus.dayMet
                            ? 'bg-mint-50 text-mint-700 border-mint-300'
                            : 'bg-amber-50 text-amber-800 border-amber-300'
                        }`}
                      >
                        <Calendar className="w-2.5 h-2.5 shrink-0" />
                        <span>Day {unlockStatus.dayRequired}+</span>
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-[1px] border ${
                          unlockStatus.coinsMet
                            ? 'bg-mint-50 text-mint-700 border-mint-300'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        <Coins className="w-2.5 h-2.5 shrink-0" />
                        <span>{formatCoins(unlockStatus.coinsRequired, true)}</span>
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-[1px] border bg-blush-50 text-blush-700 border-blush-200">
                        <BookOpen className="w-2.5 h-2.5 shrink-0" />
                        <span>3/3 Quiz</span>
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canChallenge}
                  onClick={() => handleStartChallenge(filterTab === 'teas' ? 'tea' : 'topping', item)}
                  className={`rounded-xl px-2.5 py-1.5 text-[10px] font-extrabold flex items-center gap-1 shrink-0 transition ${
                    canChallenge
                      ? 'bg-gradient-to-r from-blush-400 to-blush-500 text-white border-b-2 border-rose-600 active:scale-95 shadow-xs'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {canChallenge ? <Sparkles className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                  <span>
                    {!unlockStatus.dayMet
                      ? `Day ${unlockStatus.dayRequired}+`
                      : !unlockStatus.coinsMet
                      ? formatCoins(unlockStatus.coinsRequired, true)
                      : 'Research & Unlock'}
                  </span>
                </button>
              </div>
            );
          })
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          sound.playPop();
          onFinishMorning();
        }}
        className="w-full rounded-2xl py-2.5 font-display text-sm font-bold bg-gradient-to-r from-mint-400 to-mint-500 text-white border-b-4 border-mint-600 shadow-pixar-sm active:translate-y-0.5 flex items-center justify-center gap-1.5"
      >
        <Sparkles className="w-4 h-4" />
        <span>Open Café &amp; Serve Customers!</span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}
