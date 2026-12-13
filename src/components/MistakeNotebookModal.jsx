import React, { useState, useMemo } from 'react';
import { X, BookOpen, CheckCircle2, XCircle, Sparkles, ArrowLeft, Volume2, Gauge } from 'lucide-react';
import { buildFillHint, formatFillPrompt, isFillAnswerCorrect } from '../utils/fillHint';
import { sound } from '../utils/sound';
import { speakEnglish } from '../utils/speech';
import FillHintBadge from './FillHintBadge';

const PAIR_COLORS = [
  'bg-mint-100 border-mint-500 text-mint-800',
  'bg-blush-100 border-blush-400 text-blush-700',
  'bg-amber-100 border-amber-400 text-amber-800',
];

export default function MistakeNotebookModal({
  mistakes,
  resolvedCount,
  onResolveMistake,
  onIncrementWrong,
  onClose,
}) {
  const [activeMistake, setActiveMistake] = useState(null);
  const [feedback, setFeedback] = useState(null); // null | { correct, explanationVi }

  // Quiz state for active mistake
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [fillValue, setFillValue] = useState('');
  const [arrangedWords, setArrangedWords] = useState([]);
  const [availableWords, setAvailableWords] = useState([]);
  const [pickedLetters, setPickedLetters] = useState([]);
  const [letterBank, setLetterBank] = useState([]);
  const [selectedLeftEn, setSelectedLeftEn] = useState(null);
  const [matchedPairs, setMatchedPairs] = useState([]);

  const openMistake = (m) => {
    sound.playPop();
    setActiveMistake(m);
    setFeedback(null);
    setSelectedChoice(null);
    setFillValue('');
    setArrangedWords([]);
    setAvailableWords(m.questionData?.words ? [...m.questionData.words] : []);
    setPickedLetters([]);
    setLetterBank(m.questionData?.letters ? [...m.questionData.letters] : []);
    setSelectedLeftEn(null);
    setMatchedPairs([]);
  };

  const q = activeMistake?.questionData;

  const shuffledVi = useMemo(() => {
    if (!q?.pairs) return [];
    return [...q.pairs.map((p) => p.vi)].reverse();
  }, [q]);

  const isDictationListen = q?.type === 'listen' && (!q.options || q.options.length === 0);

  const canSubmit = () => {
    if (!q || feedback?.correct) return false;
    if (q.type === 'choice' || q.type === 'event' || (q.type === 'listen' && !isDictationListen)) {
      return Boolean(selectedChoice);
    }
    if (q.type === 'fill' || q.type === 'type_word' || isDictationListen) return Boolean(fillValue.trim());
    if (q.type === 'arrange') return arrangedWords.length === q.words.length;
    if (q.type === 'letters') return pickedLetters.length === q.answer.length;
    if (q.type === 'match') return matchedPairs.length === q.pairs.length;
    return false;
  };

  const handleSubmit = () => {
    if (!activeMistake || !q) return;
    let isCorrect = false;
    if (q.type === 'choice' || q.type === 'event' || (q.type === 'listen' && !isDictationListen)) {
      isCorrect = selectedChoice === q.answer;
    } else if (q.type === 'fill' || q.type === 'type_word' || isDictationListen) {
      isCorrect = isFillAnswerCorrect(fillValue, q.answer);
    } else if (q.type === 'arrange') {
      isCorrect = arrangedWords.map((w) => w.text).join(' ').trim() === q.answer;
    } else if (q.type === 'letters') {
      isCorrect = pickedLetters.map((l) => l.ch).join('').toLowerCase() === q.answer.toLowerCase();
    } else if (q.type === 'match') {
      isCorrect = q.pairs.every((p) =>
        matchedPairs.some((m) => m.en === p.en && m.vi === p.vi)
      );
    }

    if (isCorrect) {
      sound.playCoins();
      setFeedback({ correct: true, explanationVi: activeMistake.explanationVi });
      onResolveMistake(activeMistake.id);
    } else {
      sound.playWrong();
      setFeedback({ correct: false, explanationVi: activeMistake.explanationVi });
      onIncrementWrong(activeMistake.id);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-3 pb-safe overflow-x-hidden">
      <div className="w-full max-w-full sm:max-w-[360px] max-h-[85dvh] flex flex-col rounded-3xl bg-cream-50 border-4 border-blush-300 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-white border-b border-blush-100 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src="/poke/poke-study.png"
              alt="Poke Notebook"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold text-slate-800 truncate">
                Poke&apos;s Mistake Notebook
              </h2>
              <p className="text-[10px] font-bold text-blush-600">
                {mistakes.length} to review · {resolvedCount} fixed!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notebook"
            className="rounded-full bg-cream-50 p-1.5 text-slate-500 border border-slate-200 active:scale-90 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto thin-scroll p-3 space-y-2.5">
          {!activeMistake ? (
            mistakes.length === 0 ? (
              <div className="rounded-2xl bg-white p-5 text-center border-2 border-mint-200 space-y-2">
                <div className="w-12 h-12 rounded-full mx-auto bg-mint-50 border-2 border-mint-200 flex items-center justify-center text-mint-600">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div className="font-display text-sm font-bold text-mint-700">
                  Zero Mistakes Left!
                </div>
                <p className="text-xs font-semibold text-slate-600">
                  Poke is super proud of you! Any wrong English answers will automatically appear here for review.
                </p>
              </div>
            ) : (
              mistakes.map((m) => (
                <div
                  key={m.id}
                  className="rounded-2xl bg-white p-2.5 border-2 border-blush-200 shadow-sm space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-mint-100 text-mint-700">
                      {m.source}
                    </span>
                    <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-rose-100 text-rose-600">
                      Wrong ×{m.wrongCount}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 line-clamp-2">{m.prompt}</p>
                  <p className="text-[10px] font-semibold text-slate-500 line-clamp-2">
                    <strong className="text-mint-700">Hint:</strong> {m.explanationVi}
                  </p>
                  <button
                    type="button"
                    onClick={() => openMistake(m)}
                    className="w-full rounded-xl py-1.5 font-display text-xs font-bold bg-blush-400 text-white border-b-2 border-blush-500 active:scale-[0.99] flex items-center justify-center gap-1"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Fix Mistake (+15k Mint Coins · +20 EXP)</span>
                  </button>
                </div>
              ))
            )
          ) : (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setActiveMistake(null)}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-mint-700"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Mistake List</span>
              </button>

              <div className="rounded-2xl bg-white p-3 border-2 border-mint-200 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-extrabold">
                  <span className="text-blush-600">{activeMistake.source}</span>
                  <span className="text-rose-500">Wrong ×{activeMistake.wrongCount}</span>
                </div>
                <p className="text-xs font-extrabold text-slate-800">
                  {q.type === 'fill' || q.type === 'type_word'
                    ? formatFillPrompt(activeMistake.prompt, q.answer)
                    : activeMistake.prompt}
                </p>

                {/* Choice, Listen, or Random Event options */}
                {(q.type === 'choice' || q.type === 'event' || q.type === 'listen') && (
                  <div className="space-y-1.5">
                    {q.type === 'listen' && q.audioText && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => speakEnglish(q.audioText)}
                          className="flex-1 rounded-xl py-1.5 px-3 bg-mint-500 text-white text-xs font-bold flex items-center justify-center gap-1"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>Listen</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => speakEnglish(q.audioText, { slow: true })}
                          className="rounded-xl py-1.5 px-2.5 bg-amber-100 text-amber-800 border border-amber-300 text-[11px] font-extrabold inline-flex items-center gap-1"
                        >
                          <Gauge className="w-3.5 h-3.5" />
                          <span>0.75x Slow</span>
                        </button>
                      </div>
                    )}
                    {isDictationListen ? (
                      <input
                        type="text"
                        disabled={feedback?.correct}
                        value={fillValue}
                        onChange={(e) => {
                          setFillValue(e.target.value);
                          setFeedback(null);
                        }}
                        placeholder="Type what you hear..."
                        className="w-full rounded-xl border-2 border-mint-200 bg-mint-50/40 px-3 py-2 text-xs font-bold text-slate-800 focus:border-mint-400 focus:outline-none"
                      />
                    ) : (
                      (q.options || []).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          disabled={feedback?.correct}
                          onClick={() => {
                            sound.playPop();
                            setSelectedChoice(opt);
                            setFeedback(null);
                          }}
                          className={`w-full text-left rounded-xl px-2.5 py-2 text-xs font-bold border-2 transition ${
                            selectedChoice === opt
                              ? 'bg-blush-100 border-blush-400 text-blush-700'
                              : 'bg-cream-50 border-cream-200 text-slate-700'
                          }`}
                        >
                          {opt}
                        </button>
                      ))
                    )}
                  </div>
                )}

                {/* Fill or Type Word */}
                {(q.type === 'fill' || q.type === 'type_word') && (
                  <div className="space-y-1.5">
                    <FillHintBadge answer={q.answer} compact />
                    <input
                      type="text"
                      disabled={feedback?.correct}
                      value={fillValue}
                      onChange={(e) => {
                        setFillValue(e.target.value);
                        setFeedback(null);
                      }}
                      placeholder={
                        buildFillHint(q.answer, {
                          hasWordBank: Boolean(q.wordBank?.length),
                        }).placeholder
                      }
                      className="w-full rounded-xl border-2 border-mint-200 bg-mint-50/40 px-3 py-1.5 text-xs font-bold text-slate-800"
                    />
                    {q.wordBank && (
                      <div className="flex flex-wrap gap-1">
                        {q.wordBank.map((w) => (
                          <button
                            key={w}
                            type="button"
                            disabled={feedback?.correct}
                            onClick={() => {
                              sound.playPop();
                              setFillValue(w);
                              setFeedback(null);
                            }}
                            className={`rounded-lg px-2 py-1 text-[11px] font-bold border ${
                              fillValue.toLowerCase() === w.toLowerCase()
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

                {/* Letters */}
                {q.type === 'letters' && (
                  <div className="space-y-2">
                    <div className="min-h-[36px] rounded-xl border-2 border-dashed border-mint-300 bg-mint-50/50 p-1 flex flex-wrap gap-1 justify-center">
                      {pickedLetters.map((item, idx) => (
                        <button
                          key={item.id}
                          type="button"
                          disabled={feedback?.correct}
                          onClick={() => {
                            const next = [...pickedLetters];
                            const [rem] = next.splice(idx, 1);
                            setPickedLetters(next);
                            setLetterBank([...letterBank, rem.ch]);
                          }}
                          className="w-7 h-7 rounded-lg bg-mint-500 text-white font-display text-xs font-bold"
                        >
                          {item.ch}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1 justify-center">
                      {letterBank.map((ch, idx) => (
                        <button
                          key={`${ch}-${idx}`}
                          type="button"
                          disabled={feedback?.correct}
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

                {/* Arrange */}
                {q.type === 'arrange' && (
                  <div className="space-y-1.5">
                    <div className="min-h-[36px] rounded-xl border-2 border-dashed border-mint-300 bg-mint-50/50 p-1.5 flex flex-wrap gap-1">
                      {arrangedWords.map((w, idx) => (
                        <button
                          key={w.id}
                          type="button"
                          disabled={feedback?.correct}
                          onClick={() => {
                            const next = [...arrangedWords];
                            const [rem] = next.splice(idx, 1);
                            setArrangedWords(next);
                            setAvailableWords([...availableWords, rem.text]);
                          }}
                          className="rounded-lg bg-mint-500 text-white px-2 py-1 text-[11px] font-bold"
                        >
                          {w.text}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {availableWords.map((w, idx) => (
                        <button
                          key={`${w}-${idx}`}
                          type="button"
                          disabled={feedback?.correct}
                          onClick={() => {
                            sound.playPop();
                            const next = [...availableWords];
                            next.splice(idx, 1);
                            setAvailableWords(next);
                            setArrangedWords([...arrangedWords, { id: `${w}-${Date.now()}-${idx}`, text: w }]);
                          }}
                          className="rounded-lg bg-cream-100 border border-cream-300 px-2 py-1 text-[11px] font-bold"
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Match */}
                {q.type === 'match' && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="space-y-1">
                      {q.pairs.map((p) => {
                        const pairIdx = matchedPairs.findIndex((m) => m.en === p.en);
                        return (
                          <button
                            key={p.en}
                            type="button"
                            disabled={feedback?.correct}
                            onClick={() => {
                              if (pairIdx >= 0) {
                                setMatchedPairs((prev) => prev.filter((m) => m.en !== p.en));
                              } else {
                                setSelectedLeftEn(p.en);
                              }
                            }}
                            className={`w-full rounded-xl px-2 py-1.5 text-[11px] font-bold border-2 ${
                              pairIdx >= 0
                                ? PAIR_COLORS[pairIdx % PAIR_COLORS.length]
                                : selectedLeftEn === p.en
                                ? 'bg-sky-100 border-sky-400'
                                : 'bg-cream-50 border-cream-300'
                            }`}
                          >
                            {p.en}
                          </button>
                        );
                      })}
                    </div>
                    <div className="space-y-1">
                      {shuffledVi.map((vi) => {
                        const pairIdx = matchedPairs.findIndex((m) => m.vi === vi);
                        return (
                          <button
                            key={vi}
                            type="button"
                            disabled={feedback?.correct}
                            onClick={() => {
                              if (!selectedLeftEn || pairIdx >= 0) return;
                              setMatchedPairs((prev) => [...prev, { en: selectedLeftEn, vi }]);
                              setSelectedLeftEn(null);
                            }}
                            className={`w-full rounded-xl px-2 py-1.5 text-[11px] font-bold border-2 ${
                              pairIdx >= 0
                                ? PAIR_COLORS[pairIdx % PAIR_COLORS.length]
                                : 'bg-cream-50 border-cream-300'
                            }`}
                          >
                            {vi}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {feedback && (
                <div
                  className={`rounded-2xl p-2.5 border-2 text-xs font-bold ${
                    feedback.correct
                      ? 'bg-mint-100 border-mint-400 text-mint-900'
                      : 'bg-amber-50 border-amber-300 text-amber-900'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-extrabold mb-1">
                    {feedback.correct ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-mint-600" />
                        <span>Mistake Fixed! (+15k Mint Coins · +20 EXP)</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-500" />
                        <span>Not quite right — review the hint below!</span>
                      </>
                    )}
                  </div>
                  <p className="text-[11px] font-semibold">{feedback.explanationVi}</p>
                </div>
              )}

              {!feedback?.correct ? (
                <button
                  type="button"
                  disabled={!canSubmit()}
                  onClick={handleSubmit}
                  className={`w-full rounded-2xl py-2.5 font-display text-xs font-bold border-b-4 flex items-center justify-center gap-1.5 ${
                    canSubmit()
                      ? 'bg-mint-500 text-white border-mint-600'
                      : 'bg-slate-200 text-slate-400 border-slate-300'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Check & Fix Mistake</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveMistake(null)}
                  className="w-full rounded-2xl py-2.5 font-display text-xs font-bold bg-blush-400 text-white border-b-4 border-blush-500"
                >
                  Done · Back to List
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
