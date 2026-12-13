import React from 'react';
import {
  X,
  Store,
  Check,
  Lock,
  Coins,
  Sparkles,
  Leaf,
  Calendar,
  BookOpen,
  ShoppingBag,
  Eye,
  Palette,
  Image as ImageIcon,
} from 'lucide-react';
import {
  CAFE_THEMES,
  DEFAULT_THEME_ID,
  evaluateThemeUnlock,
} from '../data/cafeThemes';
import { formatCoins } from '../config/pricingConfig';
import { MS_KHANH_NPC } from '../data/customers';

function ThemeCard({
  theme,
  isOwned,
  isActive,
  isPreviewing,
  unlockEval,
  coins,
  onBuyTheme,
  onApplyTheme,
  onPreviewTheme,
}) {
  const isUnlocked = unlockEval.isUnlocked;
  const canBuy = !isOwned && isUnlocked && coins >= theme.price;

  return (
    <div
      data-testid={`shop-theme-${theme.id}`}
      className={`rounded-2xl border-2 overflow-hidden flex flex-col justify-between transition shadow-sm ${
        isActive
          ? 'bg-mint-50/85 border-mint-500 ring-2 ring-mint-200/80'
          : isOwned
          ? 'bg-white border-mint-300'
          : isUnlocked
          ? 'bg-white border-blush-200 hover:border-blush-400'
          : 'bg-slate-50/95 border-slate-200'
      }`}
    >
      {/* Large 16:10 Panoramic Preview Thumbnail */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-mint-100">
        <img
          src={theme.image}
          alt={theme.name}
          draggable={false}
          className={`w-full h-full object-fill transition-transform duration-300 ${
            !isOwned && !isUnlocked ? 'grayscale-[30%] opacity-80' : ''
          }`}
        />

        {/* Top-Left Status Badge */}
        <div className="absolute top-2 left-2 flex items-center gap-1">
          {isActive ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-mint-500/95 text-white border border-white/80 px-2.5 py-0.5 text-[9.5px] font-extrabold shadow-sm">
              <Check className="w-3 h-3 stroke-[3]" />
              <span>Active</span>
            </span>
          ) : isOwned ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 text-mint-800 border border-mint-300 px-2.5 py-0.5 text-[9.5px] font-extrabold shadow-sm">
              <Check className="w-3 h-3 text-mint-600" />
              <span>Owned</span>
            </span>
          ) : !isUnlocked ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-900/80 text-white border border-white/30 px-2.5 py-0.5 text-[9.5px] font-extrabold shadow-sm">
              <Lock className="w-2.5 h-2.5" />
              <span>Locked</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-blush-500/95 text-white border border-white/70 px-2.5 py-0.5 text-[9.5px] font-extrabold shadow-sm">
              <Sparkles className="w-2.5 h-2.5" />
              <span>{theme.badge || 'Seasonal'}</span>
            </span>
          )}
        </div>

        {/* Top-Right Live Stage Preview Button */}
        <button
          type="button"
          data-testid={`theme-preview-${theme.id}`}
          onClick={() => onPreviewTheme?.(theme.id)}
          title="Preview this theme live on the café stage"
          className={`absolute top-2 right-2 rounded-full px-2.5 py-0.5 text-[9.5px] font-extrabold border shadow-sm inline-flex items-center gap-1 transition active:scale-95 ${
            isPreviewing
              ? 'bg-blush-500 text-white border-white'
              : 'bg-white/95 text-slate-700 border-slate-200 hover:bg-blush-50 hover:text-blush-700 hover:border-blush-300'
          }`}
        >
          <Eye className="w-3 h-3 shrink-0" />
          <span>{isPreviewing ? 'Previewing' : 'Preview'}</span>
        </button>
      </div>

      {/* Card Body */}
      <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-extrabold text-slate-800 truncate">{theme.name}</h3>
            <span className="text-[10.5px] font-extrabold text-amber-700 shrink-0 inline-flex items-center gap-0.5">
              {theme.price === 0 ? (
                <span className="text-mint-700">Free</span>
              ) : (
                <>
                  <Coins className="w-3 h-3 text-amber-500" />
                  <span>{formatCoins(theme.price, true)}</span>
                </>
              )}
            </span>
          </div>

          <p className="text-[10px] font-semibold text-slate-500 leading-snug line-clamp-2">
            {theme.desc}
          </p>

          {!isOwned && !isUnlocked && (
            <div className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[9px] font-extrabold text-amber-800">
              <Lock className="w-2.5 h-2.5 shrink-0" />
              <span>{unlockEval.requirementText}</span>
            </div>
          )}
        </div>

        {/* Full 4-State Action Control: Locked -> Buy -> Apply -> Active */}
        <div className="pt-0.5">
          {isActive ? (
            <div className="w-full rounded-xl py-2 px-3 text-[11px] font-extrabold border bg-mint-500 text-white border-mint-600 inline-flex items-center justify-center gap-1.5">
              <Check className="w-3.5 h-3.5 stroke-[3]" />
              <span>Active</span>
            </div>
          ) : isOwned ? (
            <button
              type="button"
              data-testid={`theme-apply-${theme.id}`}
              onClick={() => onApplyTheme?.(theme.id)}
              className="w-full rounded-xl py-2 px-3 text-[11px] font-extrabold border bg-mint-100 hover:bg-mint-500 text-mint-800 hover:text-white border-mint-400 inline-flex items-center justify-center gap-1.5 transition active:scale-95"
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Apply</span>
            </button>
          ) : !isUnlocked ? (
            <div className="w-full rounded-xl py-2 px-3 text-[11px] font-extrabold border bg-slate-100 text-slate-500 border-slate-300 inline-flex items-center justify-center gap-1.5">
              <Lock className="w-3 h-3" />
              <span>Locked · {formatCoins(theme.price, true)}</span>
            </div>
          ) : (
            <button
              type="button"
              data-testid={`theme-buy-${theme.id}`}
              disabled={!canBuy}
              onClick={() => onBuyTheme?.(theme.id)}
              className={`w-full rounded-xl py-2 px-3 text-[11px] font-extrabold border inline-flex items-center justify-center gap-1.5 transition ${
                canBuy
                  ? 'bg-gradient-to-r from-blush-400 to-blush-500 text-white border-blush-600 shadow-xs active:scale-95'
                  : 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
              }`}
            >
              <span>Buy · {formatCoins(theme.price, true)}</span>
              <Coins className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ShopDecorModal({
  progress,
  previewThemeId = null,
  onBuyTheme,
  onApplyTheme,
  onPreviewTheme,
  onClose,
}) {
  const ownedThemes = Array.isArray(progress?.ownedThemes)
    ? Array.from(new Set([DEFAULT_THEME_ID, ...progress.ownedThemes]))
    : [DEFAULT_THEME_ID];
  const ownedSet = new Set(ownedThemes);
  const activeThemeId = progress?.activeTheme || DEFAULT_THEME_ID;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-3 pb-safe overflow-x-hidden">
      <div className="w-full max-w-full sm:max-w-[420px] md:max-w-[660px] max-h-[88dvh] flex flex-col rounded-3xl bg-cream-50 border-4 border-blush-300 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-mint-100 via-cream-50 to-blush-100 border-b border-mint-200 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-blush-100 border-2 border-blush-300 flex items-center justify-center text-blush-600 shadow-sm shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-slate-800 leading-tight truncate">
                Café Themes Shop
              </h2>
              <p className="text-[10px] font-bold text-mint-700 leading-tight">
                {ownedThemes.length}/{CAFE_THEMES.length} Themes Owned · Auto-Synced from Themes Folder
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-1 text-[10.5px] font-extrabold text-amber-800">
              <Coins className="w-3.5 h-3.5 text-amber-600" />
              <span>{formatCoins(progress.coins, true)}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Café Themes Shop"
              className="rounded-full bg-white p-1.5 text-slate-500 border border-slate-200 active:scale-90"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Café Themes Gallery */}
        <div className="flex-1 overflow-y-auto thin-scroll p-3.5 space-y-3">
          {/* Ms. Khanh Welcome Card */}
          <div
            data-testid="ms-khanh-shop-banner"
            className="rounded-2xl bg-gradient-to-r from-mint-50 via-white to-blush-50/70 p-2.5 border-2 border-mint-200 shadow-pixar-sm flex items-center gap-3"
          >
            <div className="w-16 h-[70px] rounded-2xl bg-white border-2 border-mint-200 p-1 shadow-xs shrink-0 flex items-center justify-center overflow-hidden">
              <img
                src={MS_KHANH_NPC.avatar}
                alt={`${MS_KHANH_NPC.name} - ${MS_KHANH_NPC.role}`}
                draggable={false}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center flex-wrap gap-1">
                <span className="font-display text-xs font-bold text-mint-800">
                  {MS_KHANH_NPC.name}
                </span>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-mint-100 border border-mint-300 px-1.5 py-0.5 text-[9px] font-extrabold text-mint-700 leading-none">
                  <Leaf className="w-2.5 h-2.5 shrink-0" />
                  <span>{MS_KHANH_NPC.role}</span>
                </span>
              </div>
              <p className="text-[10.5px] font-semibold text-slate-600 leading-snug italic">
                “Give your entire MintMilk Boba café a fresh panoramic look! Tap Preview on any theme to test it live on stage.”
              </p>
            </div>
          </div>

          {/* Player Progress Strip */}
          <div className="rounded-xl bg-white px-3 py-1.5 border border-mint-200 flex items-center justify-between gap-2 flex-wrap text-[10px] font-extrabold text-slate-600">
            <span className="inline-flex items-center gap-1 text-mint-700">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>Day {progress.currentDay || 1}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-blush-600">
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span>{progress.totalServed || 0} Orders</span>
            </span>
            <span className="inline-flex items-center gap-1 text-sky-700">
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>{progress.selfLearningSessionsCompleted || 0} Self-Learning</span>
            </span>
            <span className="inline-flex items-center gap-1 text-amber-700">
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{ownedThemes.length}/{CAFE_THEMES.length} Themes</span>
            </span>
          </div>

          {/* Café Themes Grid */}
          <div
            data-testid="shop-themes-grid"
            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            {CAFE_THEMES.map((theme) => (
              <ThemeCard
                key={theme.id}
                theme={theme}
                isOwned={ownedSet.has(theme.id)}
                isActive={activeThemeId === theme.id}
                isPreviewing={previewThemeId === theme.id}
                unlockEval={evaluateThemeUnlock(theme, progress)}
                coins={progress.coins}
                onBuyTheme={onBuyTheme}
                onApplyTheme={onApplyTheme}
                onPreviewTheme={onPreviewTheme}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
