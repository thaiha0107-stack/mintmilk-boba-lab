import React, { useState, useEffect } from 'react';
import { Clock, Star, Sparkles, ArrowRight, CheckCircle2, AlertCircle, AlertTriangle, Bike, Volume2, Coins, FileText, MessageSquare, ShoppingBag } from 'lucide-react';
import CustomerAvatar from './CustomerAvatar';
import { BOBAGO_SHIPPERS } from '../data/bobaGoData';
import { ECONOMY_CONFIG, calculateDrinkBaseSellPrice, formatCoins } from '../config/pricingConfig';
import { getTotalToppingsCount } from '../utils/storage';
import { buildFillHint, formatFillPrompt, isFillAnswerCorrect } from '../utils/fillHint';
import { sound } from '../utils/sound';
import { speakEnglish } from '../utils/speech';
import FillHintBadge from './FillHintBadge';
import UnitIcon from './UnitIcon';
import { useEnterShortcut } from '../utils/useEnterShortcut';

export default function BobaGoPanel({
  bobaGoOrder,
  stage, // 'brief' | 'review'
  timeLeft,
  isLate = false,
  graceLeft = 15,
  deliveryResult,
  inventory,
  onStartCraftBobaGo,
  onCantMakeBobaGo,
  onQuestionCorrect,
  onRecordMistake,
  onReplySubmit,
  onDoneBobaGo,
}) {
  const [selectedReply, setSelectedReply] = useState(null);
  const [bobaQuizChoice, setBobaQuizChoice] = useState(null);
  const [bobaFillValue, setBobaFillValue] = useState('');
  const [bobaQuizCorrect, setBobaQuizCorrect] = useState(false);
  const [bobaQuizDone, setBobaQuizDone] = useState(false);

  useEffect(() => {
    setSelectedReply(null);
    setBobaQuizChoice(null);
    setBobaFillValue('');
    setBobaQuizCorrect(false);
    setBobaQuizDone(false);
  }, [bobaGoOrder?.orderId]);

  const bq = bobaGoOrder?.question;
  const isBobaDictation = bq?.type === 'listen' && (!bq.options || bq.options.length === 0);
  const isBobaTextInput = Boolean(bq && (bq.type === 'fill' || isBobaDictation));

  const recordBobaGoResult = (isAns) => {
    if (!bq) return;
    setBobaQuizDone(true);
    setBobaQuizCorrect(isAns);
    if (isAns) {
      sound.playCorrect();
      onQuestionCorrect?.(bq.uniqueKey || bq.id);
    } else {
      sound.playWrong();
      onRecordMistake?.({
        id: `bobago-${bq.id}`,
        source: `BobaGo (G${bq.grade || 10} U${bq.unit})`,
        type: bq.type,
        prompt: bq.prompt,
        questionData: bq,
        explanationVi: bq.explanationVi,
      });
    }
  };

  useEnterShortcut(() => {
    if (!bobaGoOrder) return;
    if (stage === 'review') {
      if (selectedReply) onDoneBobaGo?.();
      return;
    }
    if (bq && !bobaQuizDone) {
      if (isBobaTextInput && bobaFillValue.trim()) {
        recordBobaGoResult(isFillAnswerCorrect(bobaFillValue, bq.answer));
      }
      return;
    }
    sound.playPop();
    onStartCraftBobaGo?.();
  }, Boolean(bobaGoOrder));

  if (!bobaGoOrder) return null;

  const shipper = BOBAGO_SHIPPERS[bobaGoOrder.shipperId] || BOBAGO_SHIPPERS.anhbao;
  const sellPrice =
    calculateDrinkBaseSellPrice(bobaGoOrder.recipe) +
    (ECONOMY_CONFIG.bobaGoDeliveryBonus || 12000) +
    (ECONOMY_CONFIG.takeawayPackBonus || 5000);

  const totalToppings = getTotalToppingsCount(inventory);
  const needsIce =
    bobaGoOrder.recipe.iceLevel && bobaGoOrder.recipe.iceLevel !== 'none';
  const missingReasons = [];
  if ((inventory?.cups || 0) <= 0) missingReasons.push('cups');
  if ((inventory?.tea || 0) <= 0) missingReasons.push('tea base');
  if ((inventory?.syrup || 0) <= 0) missingReasons.push('flavor syrup');
  if (needsIce && (inventory?.ice || 0) <= 0) missingReasons.push('ice');
  if (
    bobaGoOrder.recipe.toppings.length > 0 &&
    totalToppings < bobaGoOrder.recipe.toppings.length
  ) {
    missingReasons.push('fresh toppings');
  }

  if (stage === 'review' && deliveryResult) {
    const isLateDelivery = Boolean(deliveryResult.wasLate);
    const reviewObj = bobaGoOrder.review;
    const apologyObj = bobaGoOrder.lateApology;
    const activeReplies =
      isLateDelivery && apologyObj?.replies?.length > 0 ? apologyObj.replies : reviewObj.replies;
    const reviewText =
      isLateDelivery && apologyObj?.customerMessage
        ? apologyObj.customerMessage
        : isLateDelivery
        ? reviewObj.lateText
        : reviewObj.goodText;

    return (
      <div className="h-full w-full flex flex-col justify-between bg-gradient-to-b from-mint-50 to-cream-50 px-3.5 py-2.5 pb-6 md:pb-2.5 overflow-y-auto thin-scroll">
        <div className="space-y-2">
          <div className="rounded-2xl bg-white p-3 border-2 border-mint-200 shadow-pixar-sm space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-mint-700 flex items-center gap-1">
                <Bike className="w-4 h-4" />
                <span>BobaGo Delivered by {shipper.name}!</span>
              </span>
              <div className="flex items-center gap-0.5">
                {[1, 2, 3].map((s) => (
                  <Star
                    key={s}
                    className={`w-4 h-4 ${
                      s <= deliveryResult.stars
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-200 fill-slate-200'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              <span className="rounded-full bg-amber-100 text-amber-700 px-2 py-0.5 border border-amber-200 inline-flex items-center gap-1">
                <Coins className="w-3 h-3" />
                <span>+{formatCoins(deliveryResult.coins, true)} Mint Coins</span>
              </span>
              {deliveryResult.packBonusCoins > 0 && !isLateDelivery && (
                <span className="rounded-full bg-emerald-100 text-emerald-700 px-2 py-0.5 border border-emerald-300 inline-flex items-center gap-1">
                  <ShoppingBag className="w-3 h-3" />
                  <span>Pack +{formatCoins(deliveryResult.packBonusCoins, true)}</span>
                </span>
              )}
              {isLateDelivery ? (
                <span className="rounded-full bg-rose-100 text-rose-700 border border-rose-300 px-2 py-0.5 inline-flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>Late (-50% Coins · No Tip · Streak Reset)</span>
                </span>
              ) : deliveryResult.onTimeStreak > 0 ? (
                <span className="rounded-full bg-mint-100 text-mint-800 border border-mint-300 px-2 py-0.5 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>On-Time Streak: {deliveryResult.onTimeStreak}</span>
                </span>
              ) : null}
            </div>

            <div className="rounded-xl bg-cream-50 p-2 border border-cream-300">
              <div className="text-[10px] font-extrabold text-slate-500">
                {bobaGoOrder.onlineCustomerName} {isLateDelivery ? 'Late Delivery Message:' : 'Review:'}
              </div>
              <p className="text-sm md:text-xs font-bold italic text-slate-800 mt-0.5">“{reviewText}”</p>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-2.5 border-2 border-blush-200 space-y-2">
            <div className="text-[10.5px] font-extrabold text-blush-600 uppercase flex items-center gap-1">
              {isLateDelivery && <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />}
              <span>
                {isLateDelivery
                  ? 'Late Apology Challenge — Choose the polite English apology:'
                  : 'Reply politely to protect your Café Reputation:'}
              </span>
            </div>
            {activeReplies.map((rep, idx) => {
              const picked = selectedReply === rep;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={Boolean(selectedReply)}
                  onClick={() => {
                    if (rep.isPolite) sound.playCoins();
                    else sound.playWrong();
                    setSelectedReply(rep);
                    onReplySubmit(rep);
                  }}
                  className={`w-full min-h-[48px] md:min-h-0 text-left rounded-xl p-2.5 text-sm md:text-xs font-bold border-2 transition flex items-start gap-2 ${
                    picked
                      ? rep.isPolite
                        ? 'bg-mint-100 border-mint-500 text-mint-900'
                        : 'bg-rose-50 border-rose-400 text-rose-800'
                      : selectedReply && rep.isPolite
                      ? 'bg-mint-50 border-mint-300 text-mint-800'
                      : 'bg-cream-50 border-cream-200 text-slate-700 hover:border-mint-300'
                  }`}
                >
                  <span className="shrink-0 font-extrabold opacity-65">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  <span>“{rep.text}”</span>
                </button>
              );
            })}
          </div>

          {selectedReply && (
            <div
              className={`rounded-2xl p-2 border-2 text-[11px] font-bold ${
                selectedReply.isPolite
                  ? 'bg-mint-100 border-mint-400 text-mint-900'
                  : 'bg-amber-50 border-amber-300 text-amber-900'
              }`}
            >
              <div className="flex items-center justify-between mb-0.5">
                <span className="flex items-center gap-1 font-extrabold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {selectedReply.isPolite
                      ? `+${formatCoins(selectedReply.coinsBonus || 5000, true)} Mint Coins & Reputation Up!`
                      : 'Reputation Dropped'}
                  </span>
                </span>
                <span>{selectedReply.repDelta >= 0 ? `+${selectedReply.repDelta}` : selectedReply.repDelta} Rep</span>
              </div>
              <p className="font-semibold">{selectedReply.feedbackVi}</p>
            </div>
          )}
        </div>

        {selectedReply && (
          <button
            type="button"
            onClick={onDoneBobaGo}
            className="mt-2 w-full rounded-2xl py-2.5 font-display text-sm font-bold bg-gradient-to-r from-mint-400 to-mint-500 text-white border-b-4 border-mint-600 flex items-center justify-center gap-1.5"
          >
            <span>Back to Café Shift</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  }

  // Stage: 'brief'
  return (
    <div className="h-full w-full flex flex-col justify-between bg-gradient-to-b from-mint-50 to-blush-50 px-3.5 py-2.5 overflow-y-auto thin-scroll">
      <div className="space-y-2.5">
        <div className="rounded-2xl bg-white p-2.5 border-2 border-mint-300 shadow-pixar-sm flex items-center gap-2.5">
          <CustomerAvatar customerId={shipper.id} mood="happy" size={50} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-xs font-bold text-mint-700">{shipper.name}</span>
              {isLate ? (
                <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold bg-rose-600 text-white animate-pulse">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>Late! {graceLeft}s</span>
                </span>
              ) : (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    timeLeft <= 10
                      ? 'bg-rose-500 text-white animate-pulse'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  <span>{timeLeft}s</span>
                </span>
              )}
            </div>
            {isLate && (
              <div className="mt-1 rounded-lg bg-rose-50 border border-rose-300 px-2 py-1 text-[9.5px] font-extrabold text-rose-700 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 shrink-0" />
                <span>Late Delivery (-50% Coins, No Tip) — Deliver within {graceLeft}s before cancellation!</span>
              </div>
            )}
            <div className="text-[10px] font-bold text-blush-500">{shipper.badge}</div>
            <p className="text-[11px] font-semibold text-slate-600 italic leading-snug mt-0.5">
              “{bobaGoOrder.shipperGreeting || shipper.greeting}”
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-3 border-2 border-blush-200 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-800 inline-flex items-center gap-1">
              <Bike className="w-3.5 h-3.5 text-mint-600" />
              <span>BobaGo Order · {bobaGoOrder.onlineCustomerName}</span>
            </span>
            <span className="text-[11px] font-extrabold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 inline-flex items-center gap-1">
              <Coins className="w-3 h-3" />
              <span>{formatCoins(sellPrice, true)}</span>
            </span>
          </div>

          <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 space-y-1">
            <div className="text-[9px] font-extrabold uppercase tracking-wider text-blush-600 inline-flex items-center gap-1">
              <FileText className="w-3 h-3" />
              <span>Read &amp; Memorize Customer&apos;s Online Order:</span>
            </div>
            <p className="text-xs font-extrabold text-amber-950 leading-snug">
              “{bobaGoOrder.noteEn}”
            </p>
          </div>

          {/* Quick 1-Question Anti-Duplication English Check for BobaGo */}
          {bq && (() => {
            const isDictation = isBobaDictation;
            const isTextInput = isBobaTextInput;
            const recordResult = recordBobaGoResult;

            return (
              <div className="rounded-xl bg-mint-50/60 border border-mint-200 p-2 space-y-1.5">
                <div className="flex items-center justify-between text-[9px] font-extrabold text-mint-700">
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="w-3 h-3" />
                    <span>Online Customer Note Check</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <UnitIcon grade={bq.grade || 10} unit={bq.unit} size={18} className="rounded-md" />
                    <span>G{bq.grade || 10} · U{bq.unit}</span>
                  </span>
                </div>
                <p className="text-[11px] font-extrabold text-slate-800 leading-snug">
                  {bq.type === 'fill' ? formatFillPrompt(bq.prompt, bq.answer) : bq.prompt}
                </p>

                {bq.type === 'listen' && bq.audioText && (
                  <button
                    type="button"
                    data-enter-self="true"
                    onClick={() => speakEnglish(bq.audioText)}
                    className="w-full rounded-lg py-1 px-2 bg-mint-500 text-white text-[10px] font-bold flex items-center justify-center gap-1"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>Play Customer Audio</span>
                  </button>
                )}

                {isTextInput ? (
                  <div className="space-y-1.5">
                    {bq.type === 'fill' && <FillHintBadge answer={bq.answer} compact />}
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        disabled={bobaQuizDone}
                        value={bobaFillValue}
                        onChange={(e) => setBobaFillValue(e.target.value)}
                        placeholder={
                          isDictation
                            ? 'Type the word you heard...'
                            : buildFillHint(bq.answer, {
                                hasWordBank: Boolean(bq.wordBank?.length),
                              }).placeholder
                        }
                        className={`flex-1 min-w-0 rounded-lg border-2 px-2.5 py-1 text-[11px] font-bold focus:outline-none ${
                          bobaQuizDone
                            ? bobaQuizCorrect
                              ? 'bg-mint-100 border-mint-500 text-mint-800'
                              : 'bg-rose-50 border-rose-400 text-rose-700'
                            : 'bg-white border-mint-200 text-slate-800 focus:border-mint-400'
                        }`}
                      />
                      {!bobaQuizDone && (
                        <button
                          type="button"
                          disabled={!bobaFillValue.trim()}
                          onClick={() => recordResult(isFillAnswerCorrect(bobaFillValue, bq.answer))}
                          className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold shrink-0 ${
                            bobaFillValue.trim()
                              ? 'bg-blush-400 text-white active:scale-95'
                              : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          Check
                        </button>
                      )}
                    </div>
                    {bq.wordBank?.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {bq.wordBank.map((w) => (
                          <button
                            key={w}
                            type="button"
                            disabled={bobaQuizDone}
                            onClick={() => {
                              sound.playPop();
                              setBobaFillValue(w);
                            }}
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold border ${
                              bobaFillValue.trim().toLowerCase() === w.toLowerCase()
                                ? 'bg-mint-500 text-white border-mint-600'
                                : 'bg-white border-cream-300 text-slate-700'
                            }`}
                          >
                            {w}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1">
                    {(bq.options || []).map((opt) => {
                      const picked = bobaQuizChoice === opt;
                      const isAns = opt === bq.answer;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={bobaQuizDone}
                          onClick={() => {
                            setBobaQuizChoice(opt);
                            recordResult(isAns);
                          }}
                          className={`rounded-lg px-2 py-1 text-[10px] font-bold border text-left transition ${
                            bobaQuizDone && isAns
                              ? 'bg-mint-100 border-mint-500 text-mint-800'
                              : bobaQuizDone && picked && !isAns
                              ? 'bg-rose-100 border-rose-400 text-rose-700'
                              : 'bg-white border-cream-300 text-slate-700'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                {bobaQuizDone && (
                  <p className="text-[10px] font-semibold text-mint-800 leading-tight">
                    {!bobaQuizCorrect && isTextInput && (
                      <span className="mr-1 font-extrabold text-rose-600">
                        Answer: {bq.answer}.
                      </span>
                    )}
                    <strong>Explanation:</strong> {bq.explanationVi}
                  </p>
                )}
              </div>
            );
          })()}

          {missingReasons.length > 0 && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-2 flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-rose-700 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                Out of: {missingReasons.join(', ')}
              </span>
              <button
                type="button"
                onClick={() => onCantMakeBobaGo(missingReasons[0])}
                className="rounded-lg bg-rose-500 text-white px-2 py-1 text-[10px] font-extrabold"
              >
                Can&apos;t make this order
              </button>
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        disabled={Boolean(bobaGoOrder.question) && !bobaQuizDone}
        onClick={() => {
          sound.playPop();
          onStartCraftBobaGo();
        }}
        className={`w-full rounded-2xl py-3 font-display text-sm font-bold border-b-4 shadow-pixar-sm flex items-center justify-center gap-1.5 transition ${
          bobaGoOrder.question && !bobaQuizDone
            ? 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
            : 'bg-gradient-to-r from-mint-400 to-mint-500 text-white border-mint-600 active:translate-y-0.5'
        }`}
      >
        <Sparkles className="w-4 h-4" />
        <span>
          {bobaGoOrder.question && !bobaQuizDone
            ? 'Answer Note Check Above First'
            : 'Craft BobaGo Order Now!'}
        </span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}
