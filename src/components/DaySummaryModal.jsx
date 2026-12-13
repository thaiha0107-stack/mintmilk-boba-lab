import React, { useState } from 'react';
import {
  Sparkles,
  ArrowRight,
  Infinity as InfinityIcon,
  TrendingUp,
  Store,
  Check,
  Lock,
  Coins,
  Lightbulb,
  Droplets,
  Award,
  Palette,
} from 'lucide-react';

const UPGRADE_ICONS = {
  hintLamp: Lightbulb,
  goldenTap: Droplets,
  neonSign: Sparkles,
};
import CustomerAvatar from './CustomerAvatar';
import { TOTAL_SEASON_DAYS } from '../types/game';
import {
  UPGRADE_CATALOG,
  TABLE_UPGRADE_COSTS,
  evaluateShopTierUnlock,
  formatCoins,
} from '../config/pricingConfig';
import {
  CAFE_THEMES,
  DEFAULT_THEME_ID,
  evaluateThemeUnlock,
} from '../data/cafeThemes';
import { getRankInfo } from '../utils/storage';
import { resolvePokeSprite, handlePokeImgError } from '../utils/pokeSprites';

export default function DaySummaryModal({
  dayNumber,
  dayStats,
  progress,
  loanSettlement,
  onBuyUpgrade,
  onBuyTheme,
  onApplyTheme,
  onUnlockTable,
  onNextDay,
  onEnterEndless,
  onReplayDay,
}) {
  const [tab, setTab] = useState('pnl'); // 'pnl' | 'shop'
  const rankInfo = getRankInfo(progress.exp);
  const isFinalDay = dayNumber >= TOTAL_SEASON_DAYS;

  const revenue = dayStats.revenue || 0;
  const variableCost = dayStats.variableCost || 0;
  const rent = dayStats.rent || 0;
  const netProfit = revenue - variableCost - rent;
  const ownedThemes = Array.isArray(progress?.ownedThemes)
    ? Array.from(new Set([DEFAULT_THEME_ID, ...progress.ownedThemes]))
    : [DEFAULT_THEME_ID];
  const ownedThemeSet = new Set(ownedThemes);
  const activeThemeId = progress?.activeTheme || DEFAULT_THEME_ID;

  return (
    <div className="h-full w-full flex flex-col justify-between bg-gradient-to-b from-mint-50 to-blush-50 px-3 py-2.5 overflow-hidden">
      {/* Top Tabs */}
      <div className="grid grid-cols-2 gap-1.5 mb-2 shrink-0">
        <button
          type="button"
          onClick={() => setTab('pnl')}
          className={`rounded-xl py-1.5 text-xs font-extrabold border-2 flex items-center justify-center gap-1 ${
            tab === 'pnl'
              ? 'bg-mint-500 text-white border-mint-600 shadow-sm'
              : 'bg-white text-slate-600 border-cream-300'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>End-of-Day P&L</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('shop')}
          className={`rounded-xl py-1.5 text-xs font-extrabold border-2 flex items-center justify-center gap-1 ${
            tab === 'shop'
              ? 'bg-blush-400 text-white border-blush-500 shadow-sm'
              : 'bg-white text-slate-600 border-cream-300'
          }`}
        >
          <Store className="w-3.5 h-3.5" />
          <span>Shop & 2.5D Decor</span>
        </button>
      </div>

      {/* Scrollable Middle Area */}
      <div className="flex-1 overflow-y-auto thin-scroll space-y-2 pr-0.5">
        {tab === 'pnl' ? (
          <>
            {/* Financial P&L Card */}
            <div className="rounded-2xl bg-white p-3 border-2 border-mint-300 shadow-pixar-sm space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <img
                    src={resolvePokeSprite(netProfit >= 50000 ? 'love' : 'sip')}
                    onError={handlePokeImgError}
                    alt="Poke shift break"
                    className="w-10 h-10 object-contain shrink-0 drop-shadow-sm"
                  />
                  <div>
                    <div className="font-display text-sm font-bold text-slate-800">
                      Day {dayNumber} Financial Report
                    </div>
                    <div className="text-[10px] font-bold text-blush-500">
                      {netProfit >= 50000 ? 'Amazing Daily Milestone!' : 'Shift Break · Sipping Boba'}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-extrabold bg-mint-100 text-mint-700 px-2 py-0.5 rounded-full shrink-0">
                  {dayStats.served}/{dayStats.total} Served
                </span>
              </div>

              <div className="space-y-1 text-xs font-bold border-t border-b border-cream-200 py-2">
                <div className="flex justify-between text-slate-700">
                  <span>Revenue</span>
                  <span className="text-mint-600">+{formatCoins(revenue)} Mint Coins</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Variable Cost</span>
                  <span className="text-rose-500">-{formatCoins(variableCost)} Mint Coins</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Rent</span>
                  <span className="text-rose-500">-{formatCoins(rent)} Mint Coins</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm font-extrabold">
                <span className="text-slate-800">Net Profit / Loss</span>
                <span className={netProfit >= 0 ? 'text-mint-600' : 'text-rose-600'}>
                  {netProfit >= 0 ? '+' : ''}
                  {formatCoins(netProfit)} Mint Coins
                </span>
              </div>

              <div className="rounded-xl bg-cream-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 flex items-center justify-between">
                <span className="inline-flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-blush-500" />
                  <span>{rankInfo.current.name} (+{dayStats.exp} EXP)</span>
                </span>
                <span className="text-amber-700">Balance: {formatCoins(progress.coins)} Mint Coins</span>
              </div>
            </div>

            {/* Grandma Boba Loan / Auto-repayment Notice */}
            {loanSettlement?.grantedLoan > 0 && (
              <div className="rounded-2xl bg-blush-50 border-2 border-blush-300 p-2.5 flex items-center gap-2.5 shadow-sm">
                <CustomerAvatar customerId="grandmaboba" mood="happy" size={46} className="shrink-0" />
                <div className="text-[11px] leading-snug">
                  <div className="font-extrabold text-blush-700">
                    Grandma Boba · Emergency Loan +30k Mint Coins!
                  </div>
                  <p className="font-semibold text-slate-700 mt-0.5">
                    “Don&apos;t worry, dear! Here are 30,000 Mint Coins to keep your dream alive. Repay gently when you profit!”
                  </p>
                </div>
              </div>
            )}

            {loanSettlement?.repaidAmount > 0 && (
              <div className="rounded-xl bg-mint-100 border border-mint-400 px-3 py-1.5 text-[11px] font-bold text-mint-800">
                Auto-repaid {formatCoins(loanSettlement.repaidAmount)} Mint Coins of Grandma Boba&apos;s loan from today&apos;s profit! (Remaining debt: {formatCoins(progress.loanDebt)})
              </div>
            )}
          </>
        ) : (
          <>
            {/* Shop: Upgrades */}
            <div className="rounded-2xl bg-white p-2.5 border border-mint-200 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-800">Café Upgrades</span>
                <span className="text-[10px] font-extrabold text-amber-700 inline-flex items-center gap-1">
                  <span>{formatCoins(progress.coins)}</span>
                  <Coins className="w-3 h-3" />
                </span>
              </div>

              {UPGRADE_CATALOG.map((u) => {
                const owned = Boolean(progress.upgrades?.[u.id]);
                const uTierEval = evaluateShopTierUnlock(u.tier || 1, progress);
                const canBuy = !owned && uTierEval.isUnlocked && progress.coins >= u.price;
                const IconComp = UPGRADE_ICONS[u.id] || Sparkles;
                return (
                  <div
                    key={u.id}
                    className="rounded-xl bg-cream-50 p-2 border border-cream-300 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-800 flex items-center gap-1">
                        <IconComp className="w-3.5 h-3.5 text-mint-600 shrink-0" />
                        <span>{u.name}</span>
                      </div>
                      <p className="text-[10px] font-semibold text-slate-500 leading-tight">
                        {u.desc}
                      </p>
                      {!owned && !uTierEval.isUnlocked && (
                        <div className="mt-0.5 inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[8.5px] font-extrabold text-amber-800">
                          <Lock className="w-2.5 h-2.5 shrink-0" />
                          <span>{uTierEval.requirementText}</span>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={!canBuy}
                      onClick={() => onBuyUpgrade(u.id)}
                      className={`shrink-0 rounded-xl px-2.5 py-1.5 text-[10px] font-extrabold border flex items-center gap-1 ${
                        owned
                          ? 'bg-mint-100 text-mint-700 border-mint-400'
                          : canBuy
                          ? 'bg-amber-400 text-white border-amber-500 active:scale-95'
                          : 'bg-slate-200 text-slate-400 border-slate-300'
                      }`}
                    >
                      {owned ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Owned</span>
                        </>
                      ) : (
                        <>
                          {!uTierEval.isUnlocked && <Lock className="w-2.5 h-2.5" />}
                          <span>{formatCoins(u.price, true)}</span>
                          <Coins className="w-3 h-3" />
                        </>
                      )}
                    </button>
                  </div>
                );
              })}

              {/* Tier 3: Seating Expansion (Tables 3 & 4) */}
              {(() => {
                const tier3Eval = evaluateShopTierUnlock(3, progress);
                return (
                  <div className="space-y-1 pt-1">
                    {!tier3Eval.isUnlocked && (
                      <div className="text-[9px] font-extrabold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-0.5 inline-flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5 shrink-0" />
                        <span>Tier 3 Seating · {tier3Eval.requirementText}</span>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-1.5">
                      {[3, 4].map((tableNum) => {
                        const cost = TABLE_UPGRADE_COSTS[tableNum];
                        const owned = progress.unlockedTables >= tableNum;
                        const prevOwned = progress.unlockedTables >= tableNum - 1;
                        const canBuy = !owned && prevOwned && tier3Eval.isUnlocked && progress.coins >= cost;
                        return (
                          <button
                            key={tableNum}
                            type="button"
                            disabled={!canBuy}
                            onClick={() => onUnlockTable(tableNum)}
                            className={`rounded-xl py-1.5 px-2 text-[10px] font-extrabold border flex items-center justify-center gap-1 ${
                              owned
                                ? 'bg-mint-100 border-mint-400 text-mint-700'
                                : canBuy
                                ? 'bg-amber-100 border-amber-400 text-amber-800 active:scale-95'
                                : 'bg-slate-100 border-slate-200 text-slate-400'
                            }`}
                          >
                            {owned ? <Check className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                            <span>
                              {tableNum === 3 ? '4-Seat' : 'Long'} {owned ? 'Owned' : `· ${formatCoins(cost, true)}`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Shop: Panoramic Seasonal Café Themes */}
            <div className="rounded-2xl bg-white p-2.5 border border-blush-200 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-extrabold text-slate-800 inline-flex items-center gap-1">
                  <Palette className="w-3.5 h-3.5 text-blush-500" />
                  <span>Café Themes ({ownedThemeSet.size}/{CAFE_THEMES.length} Owned)</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CAFE_THEMES.map((theme) => {
                  const isOwned = ownedThemeSet.has(theme.id);
                  const isActive = activeThemeId === theme.id;
                  const unlockEval = evaluateThemeUnlock(theme, progress);
                  const canBuy = !isOwned && unlockEval.isUnlocked && progress.coins >= theme.price;
                  return (
                    <div
                      key={theme.id}
                      className={`rounded-xl overflow-hidden border flex flex-col justify-between ${
                        isActive
                          ? 'bg-mint-50/75 border-mint-400'
                          : 'bg-blush-50/35 border-blush-200'
                      }`}
                    >
                      <div className="aspect-[16/10] w-full bg-mint-100 overflow-hidden">
                        <img
                          src={theme.image}
                          alt={theme.name}
                          draggable={false}
                          className="w-full h-full object-fill"
                        />
                      </div>
                      <div className="p-2 flex items-center justify-between gap-1.5">
                        <div className="min-w-0">
                          <div className="text-[11px] font-extrabold text-slate-800 truncate">
                            {theme.name}
                          </div>
                          {!isOwned && !unlockEval.isUnlocked && (
                            <span className="inline-flex items-center gap-0.5 text-[8.5px] font-extrabold text-amber-800">
                              <Lock className="w-2.5 h-2.5" />
                              <span>{unlockEval.requirementText}</span>
                            </span>
                          )}
                        </div>
                        {isActive ? (
                          <span className="shrink-0 rounded-lg px-2 py-1 text-[9.5px] font-extrabold bg-mint-500 text-white inline-flex items-center gap-0.5">
                            <Check className="w-2.5 h-2.5" />
                            <span>Active</span>
                          </span>
                        ) : isOwned ? (
                          <button
                            type="button"
                            onClick={() => onApplyTheme?.(theme.id)}
                            className="shrink-0 rounded-lg px-2 py-1 text-[9.5px] font-extrabold bg-mint-100 text-mint-800 border border-mint-300 active:scale-95"
                          >
                            Apply
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canBuy}
                            onClick={() => onBuyTheme?.(theme.id)}
                            className={`shrink-0 rounded-lg px-2 py-1 text-[9.5px] font-extrabold border inline-flex items-center gap-0.5 ${
                              canBuy
                                ? 'bg-blush-400 text-white border-blush-500 active:scale-95'
                                : 'bg-slate-200 text-slate-400 border-slate-300'
                            }`}
                          >
                            {!unlockEval.isUnlocked && <Lock className="w-2.5 h-2.5" />}
                            <span>{formatCoins(theme.price, true)}</span>
                            <Coins className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Bottom Shift Navigation */}
      <div className="space-y-1.5 pt-2 shrink-0">
        {!isFinalDay ? (
          <button
            type="button"
            onClick={onNextDay}
            className="w-full rounded-2xl py-2.5 font-display text-sm font-bold bg-gradient-to-r from-mint-400 to-mint-500 text-white border-b-4 border-mint-600 shadow-pixar-sm active:translate-y-0.5 flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-4 h-4" />
            <span>Start Day {dayNumber + 1} (Morning Restock)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onEnterEndless}
            className="w-full rounded-2xl py-2.5 font-display text-sm font-bold bg-gradient-to-r from-blush-400 to-pink-500 text-white border-b-4 border-rose-600 shadow-pixar-sm active:translate-y-0.5 flex items-center justify-center gap-1.5"
          >
            <InfinityIcon className="w-4 h-4" />
            <span>Enter Endless Mode!</span>
          </button>
        )}

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onReplayDay}
            className="rounded-xl py-1.5 font-display text-xs font-bold bg-white text-slate-700 border-2 border-cream-300 active:scale-95"
          >
            Replay Day {dayNumber}
          </button>
          <button
            type="button"
            onClick={onEnterEndless}
            className="rounded-xl py-1.5 font-display text-xs font-bold bg-blush-100 text-blush-600 border-2 border-blush-200 active:scale-95"
          >
            ∞ Endless Mode
          </button>
        </div>
      </div>
    </div>
  );
}
