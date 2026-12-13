import React, { useState } from 'react';
import { Sparkles, CheckCircle2, AlertTriangle, ArrowRight } from 'lucide-react';
import CustomerAvatar from './CustomerAvatar';
import { formatCoins } from '../config/pricingConfig';
import { sound } from '../utils/sound';
import { resolvePokeSprite, handlePokeImgError } from '../utils/pokeSprites';

export default function RandomEventModal({ event, onResolveEvent }) {
  const [chosenOpt, setChosenOpt] = useState(null);

  if (!event) return null;

  const isSurpriseAlert =
    event.id === 'hygiene_inspector' || event.id === 'fake_stomachache';
  const pokeMood = chosenOpt
    ? chosenOpt.isBest
      ? 'cheer'
      : 'dizzy'
    : isSurpriseAlert
    ? 'shock'
    : 'laugh';

  const handlePick = (opt) => {
    if (chosenOpt) return;
    if (opt.isBest) sound.playCoins();
    else sound.playWrong();
    setChosenOpt(opt);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3">
      <div className="w-full max-w-[360px] max-h-[84dvh] overflow-y-auto thin-scroll rounded-3xl bg-cream-50 border-4 border-amber-300 shadow-2xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-800">
            <Sparkles className="w-3 h-3" />
            <span>TEA SHOP MOMENT</span>
          </span>
          <div className="flex items-center gap-1.5">
            <img
              src={resolvePokeSprite(pokeMood)}
              onError={handlePokeImgError}
              alt={`Poke (${pokeMood})`}
              className="w-8 h-8 object-contain drop-shadow-sm"
            />
            <span className="text-[10px] font-extrabold text-blush-600 bg-blush-50 px-2 py-0.5 rounded-full border border-blush-200">
              {event.badge}
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-2.5 border border-mint-200 flex items-center gap-2.5 shadow-sm">
          <CustomerAvatar
            customerId={event.avatarId}
            mood={chosenOpt ? (chosenOpt.isBest ? 'happy' : 'meh') : 'neutral'}
            size={52}
            className="shrink-0"
          />
          <div className="min-w-0">
            <div className="font-display text-xs font-bold text-slate-800">{event.title}</div>
            <p className="text-[11px] font-semibold text-slate-700 italic leading-snug mt-0.5">
              “{event.dialogue}”
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wide">
            Choose your English response:
          </div>
          {event.options.map((opt, idx) => {
            const picked = chosenOpt === opt;
            return (
              <button
                key={idx}
                type="button"
                disabled={Boolean(chosenOpt)}
                onClick={() => handlePick(opt)}
                className={`w-full text-left rounded-2xl p-2.5 text-[11px] font-bold border-2 transition ${
                  picked
                    ? opt.isBest
                      ? 'bg-mint-100 border-mint-500 text-mint-900'
                      : 'bg-rose-50 border-rose-400 text-rose-800'
                    : chosenOpt && opt.isBest
                    ? 'bg-mint-50 border-mint-300 text-mint-800'
                    : 'bg-white border-cream-300 text-slate-700 hover:border-mint-300 active:scale-[0.99]'
                }`}
              >
                “{opt.text}”
              </button>
            );
          })}
        </div>

        {chosenOpt && (
          <div className="space-y-2.5">
            <div
              className={`rounded-2xl p-2.5 border-2 text-[11px] font-bold space-y-1 ${
                chosenOpt.isBest
                  ? 'bg-mint-100 border-mint-400 text-mint-900'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 font-extrabold">
                  {chosenOpt.isBest ? (
                    <CheckCircle2 className="w-4 h-4 text-mint-600" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                  )}
                  <span>{chosenOpt.isBest ? 'Smart & Polite!' : 'Saved to Mistake Notebook'}</span>
                </span>
                <span className="text-[10px] font-extrabold">
                  {chosenOpt.coinsDelta >= 0 ? '+' : ''}
                  {formatCoins(chosenOpt.coinsDelta, true)} Mint Coins · {chosenOpt.repDelta >= 0 ? '+' : ''}
                  {chosenOpt.repDelta} Rep
                </span>
              </div>
              <p className="font-semibold leading-snug">{chosenOpt.feedbackVi}</p>
            </div>

            <button
              type="button"
              onClick={() => onResolveEvent(event, chosenOpt)}
              className="w-full rounded-2xl py-2.5 font-display text-sm font-bold bg-gradient-to-r from-mint-400 to-mint-500 text-white border-b-4 border-mint-600 flex items-center justify-center gap-1.5"
            >
              <span>Continue Café Shift</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
