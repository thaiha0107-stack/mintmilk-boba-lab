import React, { useState, useMemo } from 'react';
import {
  ShoppingBag,
  Tag,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  CupSoda,
  Coffee,
  Layers,
  Droplets,
  Snowflake,
  Coins,
  Leaf,
} from 'lucide-react';
import { MS_KHANH_NPC } from '../data/customers';

const INGREDIENT_ICONS = {
  cups: CupSoda,
  tea: Coffee,
  topping: Layers,
  syrup: Droplets,
  ice: Snowflake,
};
import { INGREDIENT_META } from '../types/game';
import { ECONOMY_CONFIG, formatCoins } from '../config/pricingConfig';
import { pickMsKhanhDialogue } from '../data/unlockChallenges';
import { getTotalToppingsCount, getExpiringSoonToppingsCount } from '../utils/storage';
import { sound } from '../utils/sound';

const QUANTIFIER_OPTIONS = [
  { qty: 0, label: 'None (0)' },
  { qty: 4, label: 'a few (4)' },
  { qty: 8, label: 'several (8)' },
  { qty: 12, label: 'a dozen (12)' },
];

export default function MorningSupplyPanel({
  dayNumber,
  coins,
  inventory,
  marketPrices,
  expiredAlertQty,
  onCompleteSupply,
}) {
  const [cart, setCart] = useState({
    cups: 4,
    tea: 4,
    topping: 4,
    syrup: 4,
    ice: 4,
  });
  const [showBargain, setShowBargain] = useState(false);
  const [bargainResult, setBargainResult] = useState(null); // null | { isPolite, feedbackVi }
  const bargainChallenge = useMemo(() => pickMsKhanhDialogue(), [dayNumber]);

  const totalToppings = getTotalToppingsCount(inventory);
  const expiringSoon = getExpiringSoonToppingsCount(inventory, dayNumber);

  const stockMap = {
    cups: inventory.cups || 0,
    tea: inventory.tea || 0,
    topping: totalToppings,
    syrup: inventory.syrup || 0,
    ice: inventory.ice || 0,
  };

  const subtotal = useMemo(() => {
    return INGREDIENT_META.reduce((sum, item) => {
      return sum + (cart[item.id] || 0) * (marketPrices[item.id]?.unitPrice || 2000);
    }, 0);
  }, [cart, marketPrices]);

  const hasDiscount = bargainResult?.isPolite === true;
  const finalCost = hasDiscount
    ? Math.round(subtotal * (1 - ECONOMY_CONFIG.bargainDiscountRate))
    : subtotal;

  const handleSelectQty = (id, qty) => {
    sound.playPop();
    setCart((prev) => ({ ...prev, [id]: qty }));
  };

  const handleChooseBargain = (option) => {
    if (bargainResult) return;
    if (option.isPolite) sound.playCorrect();
    else sound.playWrong();
    setBargainResult(option);
  };

  return (
    <div className="h-full w-full max-w-full flex flex-col justify-between bg-gradient-to-b from-mint-50 to-cream-50 px-3 pt-2 pb-6 md:py-2 overflow-hidden">
      {/* Header: Ms. Khanh English Dialogue + Freshness Warnings */}
      <div className="space-y-1.5">
        <div
          data-testid="ms-khanh-supply-banner"
          className="rounded-2xl bg-white p-2 shadow-pixar-sm border-2 border-mint-200 flex items-center gap-2.5"
        >
          <div className="w-14 h-16 rounded-2xl bg-cream-50/70 border border-mint-200 p-0.5 shrink-0 flex items-center justify-center overflow-hidden">
            <img
              src={MS_KHANH_NPC.avatar}
              alt={`${MS_KHANH_NPC.name} - ${MS_KHANH_NPC.role}`}
              draggable={false}
              className="w-full h-full object-contain mix-blend-multiply"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1 flex-wrap">
              <div className="flex items-center gap-1 min-w-0">
                <span className="font-display text-xs font-bold text-mint-700 truncate">
                  {MS_KHANH_NPC.name}
                </span>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-mint-100 border border-mint-300 px-1.5 py-0.5 text-[8.5px] font-extrabold text-mint-700 leading-none shrink-0">
                  <Leaf className="w-2.5 h-2.5 shrink-0" />
                  <span>{MS_KHANH_NPC.role}</span>
                </span>
              </div>
              <span className="text-[10px] font-extrabold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-full border border-amber-200 shrink-0">
                Day {dayNumber} Invoice
              </span>
            </div>
            <p className="text-[10.5px] font-semibold text-slate-600 leading-tight mt-0.5 italic">
              “Welcome back! Fresh ingredients from Ms. Khanh&apos;s farm are ready for your shop today. Pick your quantifiers or bargain politely!”
            </p>
          </div>
        </div>

        {(expiredAlertQty > 0 || expiringSoon > 0) && (
          <div className="rounded-xl bg-amber-50 border border-amber-300 px-2.5 py-1 flex items-center gap-1.5 text-[10px] font-bold text-amber-800">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>
              {expiredAlertQty > 0
                ? `${expiredAlertQty} fresh toppings expired after 2 days! `
                : ''}
              {expiringSoon > 0
                ? `${expiringSoon} scoops expire tomorrow — restock smartly!`
                : ''}
            </span>
          </div>
        )}
      </div>

      {/* Scrollable 5-Ingredient Invoice + Bargain Box */}
      <div className="flex-1 overflow-y-auto thin-scroll my-1.5 space-y-1.5 pr-0.5">
        {INGREDIENT_META.map((item) => {
          const market = marketPrices[item.id] || { unitPrice: 2500, trend: 'flat' };
          const currentQty = stockMap[item.id];
          const chosen = cart[item.id] || 0;
          return (
            <div
              key={item.id}
              className="rounded-2xl bg-white p-2 border border-cream-300 shadow-sm"
            >
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5">
                  {(() => {
                    const ItemIcon = INGREDIENT_ICONS[item.id] || ShoppingBag;
                    return <ItemIcon className="w-4 h-4 text-mint-600 shrink-0" />;
                  })()}
                  <span className="text-xs font-extrabold text-slate-800">{item.name}</span>
                  <span
                    className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${
                      currentQty <= 2
                        ? 'bg-rose-100 text-rose-600'
                        : 'bg-mint-100 text-mint-700'
                    }`}
                  >
                    Stock: {currentQty}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-[10px] font-bold">
                  <span className="text-slate-600">{formatCoins(market.unitPrice)}/u</span>
                  {market.trend === 'down' && (
                    <span className="text-mint-600 bg-mint-50 px-1 rounded">↓Sale</span>
                  )}
                  {market.trend === 'up' && (
                    <span className="text-rose-500 bg-rose-50 px-1 rounded">↑High</span>
                  )}
                </div>
              </div>

              {/* Quantifier Picker */}
              <div className="grid grid-cols-4 gap-1">
                {QUANTIFIER_OPTIONS.map((opt) => {
                  const active = chosen === opt.qty;
                  return (
                    <button
                      key={opt.qty}
                      type="button"
                      onClick={() => handleSelectQty(item.id, opt.qty)}
                      className={`rounded-lg py-1 px-1 text-[9px] font-extrabold border transition active:scale-95 ${
                        active
                          ? 'bg-mint-500 text-white border-mint-600 shadow-sm'
                          : 'bg-cream-50 text-slate-600 border-cream-300 hover:border-mint-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Polite English Bargaining Card */}
        <div className="rounded-2xl bg-blush-50/80 border-2 border-blush-200 p-2">
          {!showBargain && !bargainResult ? (
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                setShowBargain(true);
              }}
              className="w-full flex items-center justify-between text-xs font-extrabold text-blush-600"
            >
              <span className="flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5" />
                <span>Polite English Bargain (-10% off invoice)</span>
              </span>
              <span className="rounded-full bg-blush-400 text-white px-2 py-0.5 text-[10px]">
                Try!
              </span>
            </button>
          ) : (
            <div className="space-y-1.5">
              <div className="text-[10px] font-extrabold text-blush-600">
                {bargainChallenge.prompt}
              </div>
              {!bargainResult ? (
                <div className="space-y-1">
                  {bargainChallenge.options.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleChooseBargain(opt)}
                      className="w-full text-left rounded-xl bg-white px-2.5 py-1.5 text-[10px] font-bold text-slate-700 border border-blush-200 hover:border-blush-400 active:scale-[0.99]"
                    >
                      “{opt.text}”
                    </button>
                  ))}
                </div>
              ) : (
                <div
                  className={`rounded-xl p-2 text-[10px] font-bold flex items-start gap-1.5 ${
                    bargainResult.isPolite
                      ? 'bg-mint-100 text-mint-800 border border-mint-300'
                      : 'bg-amber-100 text-amber-900 border border-amber-300'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{bargainResult.feedbackVi}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer Payment CTA */}
      <div className="pt-1 flex items-center gap-2">
        <div className="rounded-2xl bg-white px-2.5 py-1.5 border border-amber-200 text-left shrink-0">
          <div className="text-[9px] font-bold text-slate-400">Invoice Total</div>
          <div className="flex items-center gap-1">
            {hasDiscount && subtotal > 0 && (
              <span className="text-[10px] line-through text-slate-400">
                {formatCoins(subtotal, true)}
              </span>
            )}
            <span className="text-xs font-extrabold text-amber-700 inline-flex items-center gap-1">
              <span>{formatCoins(finalCost)}</span>
              <Coins className="w-3.5 h-3.5 text-amber-500" />
            </span>
          </div>
          {coins - finalCost < 0 && (
            <div className="text-[8px] font-extrabold text-rose-500">
              Low coins (Grandma loan ready)
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            sound.playCoins();
            onCompleteSupply({ cart, totalCost: finalCost });
          }}
          className="flex-1 rounded-2xl py-2.5 px-3 font-display text-xs font-bold bg-gradient-to-r from-mint-400 to-mint-500 text-white border-b-4 border-mint-600 shadow-pixar-sm active:translate-y-0.5 flex items-center justify-center gap-1.5"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>{finalCost > 0 ? 'Buy & Next: Menu Lab' : 'Skip & Open Menu Lab'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
