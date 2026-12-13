import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  RotateCcw,
  Sparkles,
  Check,
  ArrowLeft,
  ChevronRight,
  ArrowDown,
  AlertCircle,
  CupSoda,
  Droplets,
  Snowflake,
  Layers,
  MessageSquare,
  Bike,
  ShoppingBag,
  Ban,
  Lock,
  Coffee,
  Receipt,
} from 'lucide-react';
import {
  CUP_SIZES,
  ICE_LEVELS,
  SUGAR_LEVELS,
  TEA_FLAVORS,
  TOPPINGS,
} from '../types/game';
import { CUSTOMERS } from '../data/customers';
import { ECONOMY_CONFIG } from '../config/pricingConfig';
import { getTotalToppingsCount } from '../utils/storage';
import {
  evaluateTeaUnlockStatus,
  evaluateToppingUnlockStatus,
} from '../utils/teaProgression';
import { sound } from '../utils/sound';

const BASE_STEPS = [
  { id: 1, label: 'Cup' },
  { id: 2, label: 'Tea' },
  { id: 3, label: 'Sugar' },
  { id: 4, label: 'Top' },
  { id: 5, label: 'Ice' },
  { id: 6, label: 'Seal' },
];

const PACK_STEP = { id: 7, label: 'Pack' };

const PEARL_SCATTER = [
  { left: '24%', bottom: 3, size: 7.5, rot: -10 },
  { left: '34%', bottom: 2, size: 8.5, rot: 8 },
  { left: '45%', bottom: 3, size: 7.5, rot: -5 },
  { left: '56%', bottom: 2, size: 8.5, rot: 12 },
  { left: '65%', bottom: 3, size: 7.5, rot: -8 },
  { left: '29%', bottom: 9, size: 7.5, rot: 14 },
  { left: '40%', bottom: 10, size: 7.5, rot: -14 },
  { left: '51%', bottom: 9, size: 8, rot: 6 },
  { left: '60%', bottom: 10, size: 7.5, rot: -12 },
];

const JELLY_SCATTER = [
  { left: '24%', bottom: 3, w: 9.5, h: 7, rot: -22 },
  { left: '37%', bottom: 2.5, w: 9, h: 7.5, rot: 15 },
  { left: '49%', bottom: 3, w: 9.5, h: 7, rot: -9 },
  { left: '61%', bottom: 4, w: 9, h: 7, rot: 26 },
  { left: '31%', bottom: 9.5, w: 9, h: 7, rot: 18 },
  { left: '44%', bottom: 10.5, w: 9.5, h: 7.5, rot: -17 },
  { left: '56%', bottom: 9.5, w: 8, h: 7, rot: 11 },
];

const PUDDING_SCATTER = [
  { left: '24%', bottom: 3, w: 18, h: 9.5, rot: -8 },
  { left: '49%', bottom: 3.5, w: 17, h: 9, rot: 9 },
  { left: '37%', bottom: 9.5, w: 16, h: 9, rot: -4 },
];

const BEAN_SCATTER = [
  { left: '24%', bottom: 3, rot: -24 },
  { left: '35%', bottom: 3.5, rot: 18 },
  { left: '46%', bottom: 2, rot: -10 },
  { left: '56%', bottom: 3.5, rot: 28 },
  { left: '65%', bottom: 3, rot: -18 },
  { left: '29%', bottom: 9, rot: 14 },
  { left: '41%', bottom: 10, rot: -26 },
  { left: '52%', bottom: 9, rot: 20 },
  { left: '61%', bottom: 10, rot: -12 },
];

const CUP_STAGE_DIMENSIONS = {
  S: { width: 44, height: 64 },
  M: { width: 48, height: 72 },
  L: { width: 52, height: 80 },
};

function CupBottomToppings({ selectedToppings, dropKeys }) {
  const bottomToppings = selectedToppings
    .map((id) => TOPPINGS.find((t) => t.id === id))
    .filter((t) => t && t.visualKind !== 'foam');

  if (bottomToppings.length === 0) return null;

  return (
    <div className="absolute inset-0 z-10 pointer-events-none">
      {bottomToppings.map((topMeta, layerIdx) => {
        const layerOffset = layerIdx * 5;
        const shiftLeft = layerIdx % 2 === 1 ? 3 : 0;
        const dropKey = dropKeys[topMeta.id] || topMeta.id;

        if (topMeta.visualKind === 'pudding') {
          return (
            <React.Fragment key={`${topMeta.id}-${dropKey}`}>
              {PUDDING_SCATTER.map((p, idx) => (
                <div
                  key={`${topMeta.id}-${idx}`}
                  className="absolute animate-topping-drop shadow-sm"
                  style={{
                    left: `calc(${p.left} + ${shiftLeft}%)`,
                    bottom: `${p.bottom + layerOffset}px`,
                    width: `${p.w}px`,
                    height: `${p.h}px`,
                    borderRadius: '5px 5px 8px 8px',
                    borderTop: '3px solid #B45309',
                    background: 'linear-gradient(180deg, #FDE047 0%, #FEF08A 65%, #FDE68A 100%)',
                    boxShadow: 'inset 0 2px 3px rgba(255,255,255,0.6), 0 1px 2px rgba(120,53,15,0.28)',
                    '--start-rot': `${p.rot - 14}deg`,
                    '--end-rot': `${p.rot}deg`,
                    animationDelay: `${idx * 70}ms`,
                  }}
                >
                  <span className="block w-2.5 h-1 rounded-full bg-white/65 mt-0.5 ml-1" />
                </div>
              ))}
            </React.Fragment>
          );
        }

        if (topMeta.visualKind === 'jelly') {
          return (
            <React.Fragment key={`${topMeta.id}-${dropKey}`}>
              {JELLY_SCATTER.map((j, idx) => (
                <div
                  key={`${topMeta.id}-${idx}`}
                  className="absolute animate-topping-drop"
                  style={{
                    left: `calc(${j.left} + ${shiftLeft}%)`,
                    bottom: `${j.bottom + layerOffset}px`,
                    width: `${j.w}px`,
                    height: `${j.h}px`,
                    borderRadius: '3px',
                    backgroundColor: topMeta.color,
                    opacity: 0.86,
                    border: '1px solid rgba(255,255,255,0.78)',
                    boxShadow: 'inset 1px 1px 2px rgba(255,255,255,0.7), 0 1px 2px rgba(15,23,42,0.18)',
                    '--start-rot': `${j.rot - 24}deg`,
                    '--end-rot': `${j.rot}deg`,
                    animationDelay: `${idx * 42}ms`,
                  }}
                />
              ))}
            </React.Fragment>
          );
        }

        if (topMeta.visualKind === 'bean') {
          return (
            <React.Fragment key={`${topMeta.id}-${dropKey}`}>
              {BEAN_SCATTER.map((b, idx) => (
                <div
                  key={`${topMeta.id}-${idx}`}
                  className="absolute animate-topping-drop"
                  style={{
                    left: `calc(${b.left} + ${shiftLeft}%)`,
                    bottom: `${b.bottom + layerOffset}px`,
                    width: '8.5px',
                    height: '5.5px',
                    borderRadius: '999px',
                    background: 'radial-gradient(circle at 32% 30%, #FCA5A5 0%, #991B1B 48%, #450A0A 100%)',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.28)',
                    '--start-rot': `${b.rot - 20}deg`,
                    '--end-rot': `${b.rot}deg`,
                    animationDelay: `${idx * 35}ms`,
                  }}
                />
              ))}
            </React.Fragment>
          );
        }

        const isLightPearl = topMeta.id === 'crystalboba';
        return (
          <React.Fragment key={`${topMeta.id}-${dropKey}`}>
            {PEARL_SCATTER.map((p, idx) => (
              <div
                key={`${topMeta.id}-${idx}`}
                className="absolute rounded-full animate-topping-drop"
                style={{
                  left: `calc(${p.left} + ${shiftLeft}%)`,
                  bottom: `${p.bottom + layerOffset}px`,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  background: isLightPearl
                    ? 'radial-gradient(circle at 32% 28%, #FFFFFF 0%, #E2E8F0 58%, #94A3B8 100%)'
                    : `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.85) 0%, ${topMeta.color} 38%, rgba(15,15,25,0.72) 100%)`,
                  boxShadow: isLightPearl
                    ? 'inset -1.5px -1.5px 3px rgba(100,116,139,0.4), 0 1px 2px rgba(15,23,42,0.18)'
                    : 'inset -1.5px -1.5px 2.5px rgba(0,0,0,0.38), 0 1px 2px rgba(0,0,0,0.25)',
                  '--start-rot': `${p.rot - 15}deg`,
                  '--end-rot': `${p.rot}deg`,
                  animationDelay: `${idx * 34}ms`,
                }}
              >
                <span className="absolute top-[1.5px] left-[2px] w-[2.5px] h-[2px] rounded-full bg-white/95" />
              </div>
            ))}
          </React.Fragment>
        );
      })}
    </div>
  );
}

function CupTopFoamLayer({ selectedToppings, fillPct, dropKeys }) {
  const foamToppings = selectedToppings
    .map((id) => TOPPINGS.find((t) => t.id === id))
    .filter((t) => t && t.visualKind === 'foam');

  if (foamToppings.length === 0) return null;

  return (
    <>
      {foamToppings.map((foam, idx) => {
        const isCheese = foam.id === 'cheesefoam';
        const dropKey = dropKeys[foam.id] || foam.id;
        return (
          <div
            key={`${foam.id}-${dropKey}`}
            className="absolute inset-x-0 z-20 pointer-events-none animate-foam-settle"
            style={{
              bottom: `${Math.max(10, Math.min(86, fillPct - 3 + idx * 4))}%`,
              height: '16px',
            }}
          >
            <svg viewBox="0 0 120 26" preserveAspectRatio="none" className="w-full h-full drop-shadow-sm">
              <defs>
                <linearGradient id={`foamGrad-${foam.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor={isCheese ? '#FFFDF0' : '#FFFFFF'} />
                  <stop offset="65%" stopColor={isCheese ? '#FEF3C7' : '#F8FAFC'} />
                  <stop offset="100%" stopColor={isCheese ? '#FDE68A' : '#E2E8F0'} />
                </linearGradient>
              </defs>
              <path
                d="M0,7 Q15,2 30,6 T60,5 T90,6 T120,5 L120,18 Q105,24 90,19 T60,21 T30,19 T0,21 Z"
                fill={`url(#foamGrad-${foam.id})`}
              />
              <path
                d="M8,9 Q28,6 46,9 T84,8 T112,9"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.8"
              />
            </svg>
          </div>
        );
      })}
    </>
  );
}

function BobaCupVisual({
  currentCupMeta,
  currentCupStageDims,
  currentTeaMeta,
  fillPct,
  isPouring,
  sugarAnim,
  unsweetenedKey,
  recipe,
  hasGoldenTap,
  selectedToppings,
  toppingDropKeys,
  currentIceMeta,
  iceLevel,
  iceDropKey,
  showSealedBadge = false,
  showSealedStraw = false,
  showMintStripedStraw = false,
  showUnsweetenedBadge = false,
  flyKey = null,
}) {
  return (
    <div
      key={flyKey ? `fly-${flyKey}` : 'locked-cup'}
      className={`relative ${flyKey ? 'animate-cup-fly-land' : ''}`}
      style={{
        width: `${currentCupStageDims.width}px`,
        height: `${currentCupStageDims.height}px`,
      }}
    >
      {/* Base Cup PNG */}
      <img
        src={currentCupMeta.image}
        alt={`${currentCupMeta.label} Boba Cup`}
        className="pointer-events-none absolute inset-0 w-full h-full object-contain z-0 drop-shadow-[0_5px_8px_rgba(60,90,80,0.2)]"
      />

      {/* Inner Clipped Chamber: Tea Liquid, Blend Ripples, Toppings, Foam & Ice */}
      <div
        className="absolute inset-x-0 z-10 overflow-hidden"
        style={{
          top: '14%',
          bottom: '13%',
          clipPath: 'polygon(10% 0%, 90% 0%, 79% 100%, 21% 100%)',
        }}
      >
        {/* Tea Liquid */}
        <div
          className={`absolute inset-x-0 bottom-0 ${isPouring ? '' : 'transition-all duration-150'}`}
          style={{
            height: `${fillPct}%`,
            background: `linear-gradient(180deg, ${currentTeaMeta.liquidColor} 0%, ${currentTeaMeta.liquidDark} 100%)`,
          }}
        >
          {(fillPct > 0.5 || isPouring || sugarAnim) && (
            <div className="absolute -top-2 left-0 w-[200%] h-3 overflow-visible pointer-events-none">
              <svg
                viewBox="0 0 240 20"
                preserveAspectRatio="none"
                className={`w-full h-full ${isPouring || sugarAnim ? 'animate-liquid-wave' : ''}`}
              >
                <path
                  d="M0,10 Q15,2 30,10 T60,10 T90,10 T120,10 T150,10 T180,10 T210,10 T240,10 L240,20 L0,20 Z"
                  fill={sugarAnim ? 'rgba(254, 240, 138, 0.72)' : 'rgba(255,255,255,0.52)'}
                />
              </svg>
            </div>
          )}

          {isPouring && (
            <>
              <div className="absolute left-3 bottom-2 w-1.5 h-1.5 rounded-full bg-white/75 animate-bubble-rise" />
              <div
                className="absolute left-1/2 bottom-3 w-1.5 h-1.5 rounded-full bg-white/80 animate-bubble-rise"
                style={{ animationDelay: '0.22s' }}
              />
            </>
          )}
        </div>

        {/* Syrup Blending Swirl & Ripples inside Tea (Step 3) */}
        {sugarAnim && (
          <div
            key={`swirl-${sugarAnim.key}`}
            className="absolute inset-x-1 z-20 pointer-events-none flex items-center justify-center"
            style={{
              bottom: `${Math.max(8, Math.min(70, fillPct * 0.55))}%`,
            }}
          >
            <svg
              viewBox="0 0 64 64"
              className="w-10 h-10 animate-sparkle-swirl drop-shadow-[0_0_6px_rgba(251,191,36,0.95)]"
            >
              <path
                d="M32 10 A22 22 0 1 1 12 36"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <path
                d="M32 18 A14 14 0 1 0 46 32"
                fill="none"
                stroke="#F9A8D4"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray="6 4"
              />
              <circle cx="32" cy="32" r="5" fill="#FDE047" opacity="0.9" />
            </svg>
          </div>
        )}

        {/* Unsweetened Sparkle inside Cup */}
        {unsweetenedKey && (
          <div
            key={`unsweet-sparkle-${unsweetenedKey}`}
            className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none"
          >
            <Sparkles className="w-6 h-6 text-mint-500 animate-ping" />
          </div>
        )}

        {/* Target Fill Line */}
        <div
          className={`absolute inset-x-0 border-t-2 border-dashed z-10 pointer-events-none ${
            hasGoldenTap
              ? 'border-amber-500 bg-amber-300/25'
              : 'border-blush-500 bg-blush-400/15'
          }`}
          style={{
            bottom: `${Math.max(0, recipe.targetFillPct - (hasGoldenTap ? 10 : 4))}%`,
            height: `${hasGoldenTap ? 20 : 8}%`,
          }}
        >
          <span className="absolute right-1 -top-2.5 text-[6px] font-extrabold text-blush-600 bg-white/95 px-0.5 rounded">
            {recipe.targetFillPct}%
          </span>
        </div>

        <CupBottomToppings
          selectedToppings={selectedToppings}
          dropKeys={toppingDropKeys}
        />
        <CupTopFoamLayer
          selectedToppings={selectedToppings}
          fillPct={fillPct}
          dropKeys={toppingDropKeys}
        />

        {/* Ice Cubes Layer */}
        {currentIceMeta.cubes > 0 && (
          <div
            key={iceDropKey ? `ice-drop-${iceDropKey}` : `ice-static-${iceLevel}`}
            data-testid="cup-ice-cubes"
            className="absolute inset-x-2 flex flex-wrap justify-center gap-0.5 z-10 pointer-events-none transition-all duration-300"
            style={{
              bottom: `${Math.max(20, Math.min(72, fillPct - 20))}%`,
            }}
          >
            {Array.from({ length: currentIceMeta.cubes }).map((_, i) => {
              const rot = i % 2 === 0 ? '12deg' : '-10deg';
              return (
                <div
                  key={i}
                  className={`w-2.5 h-2.5 rounded-[3px] bg-sky-100/80 border border-white/95 shadow-xs ${
                    iceDropKey ? 'animate-ice-drop' : ''
                  }`}
                  style={{
                    '--ice-rot': rot,
                    transform: `rotate(${rot})`,
                    animationDelay: iceDropKey ? `${i * 55}ms` : undefined,
                  }}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Front Glossy Logo Overlay */}
      <img
        src={currentCupMeta.image}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full object-contain z-20 mix-blend-multiply opacity-85"
      />

      {/* 0% Sugar: Unsweetened Sparkle Badge */}
      {showUnsweetenedBadge && unsweetenedKey && (
        <div
          key={`unsweet-badge-${unsweetenedKey}`}
          data-testid="unsweetened-badge"
          className="absolute bottom-[calc(100%+12px)] left-1/2 -translate-x-1/2 z-[25] pointer-events-none"
        >
          <span className="rounded-full bg-mint-500 text-white px-2 py-0.5 text-[8.5px] font-extrabold shadow-md border border-white inline-flex items-center gap-1 whitespace-nowrap animate-bounce">
            <Sparkles className="w-2.5 h-2.5" />
            <span>Unsweetened</span>
          </span>
        </div>
      )}

      {/* Mint-Striped Wrapped Takeaway Straw (Step 7) */}
      {showMintStripedStraw && (
        <div
          data-testid="mint-striped-straw"
          className="absolute -top-6 -right-3 z-30 flex flex-col items-center animate-straw-pop pointer-events-none"
        >
          <div
            className="w-2.5 h-16 rounded-full border border-mint-600/70 shadow-md"
            style={{
              backgroundImage:
                'repeating-linear-gradient(135deg, #57CFA3 0px, #57CFA3 4px, #FFFFFF 4px, #FFFFFF 8px)',
            }}
          />
        </div>
      )}

      {/* Sealed Poke Lid Film (+ Straw for Dine-in) */}
      {showSealedBadge && (
        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center animate-customer-sit pointer-events-none">
          {showSealedStraw && (
            <div className="w-1.5 h-6 bg-gradient-to-b from-mint-400 to-mint-500 rounded-t-full border border-white -mb-1.5 rotate-6 shadow-sm" />
          )}
          <div className="px-1.5 py-0.5 rounded-full bg-gradient-to-r from-blush-200 via-white to-mint-200 border border-blush-400 shadow-md flex items-center gap-0.5 whitespace-nowrap">
            <img
              src="/poke/poke-mark.png"
              alt="Poke seal film"
              className="w-3.5 h-3.5 object-contain shrink-0"
            />
            <span className="text-[7px] font-extrabold text-blush-600">SEALED!</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CraftingCounter({
  order,
  isMobileMode = false,
  progress = null,
  duoContext = null,
  initialCraftState = null,
  onStageComplete = null,
  inventory,
  unlockedTeas,
  unlockedToppings,
  hasGoldenTap,
  onServeComplete,
  onCantMakeOrder,
  onBackToCafe,
}) {
  const { recipe } = order;
  const customer = CUSTOMERS[order.customerId];
  const needsPack = Boolean(
    !duoContext && (order.isBobaGo || order.isTakeaway || order.orderType === 'takeaway')
  );
  const visibleSteps = needsPack ? [...BASE_STEPS, PACK_STEP] : BASE_STEPS;
  const allowedRange = duoContext
    ? duoContext.stage === 1
      ? [1, 2]
      : duoContext.stage === 2
      ? [3, 4]
      : [5, 6]
    : [1, needsPack ? 7 : 6];

  const availableTeas = TEA_FLAVORS.filter((t) => unlockedTeas.includes(t.id));
  const lockedTeasList = TEA_FLAVORS.filter((t) => !unlockedTeas.includes(t.id));
  const orderedTeas = [...availableTeas, ...lockedTeasList];
  const unlockedToppingsSet = new Set(unlockedToppings || []);

  const [step, setStep] = useState(1);
  const [lockedTeaHint, setLockedTeaHint] = useState(null);
  const [selectedCup, setSelectedCup] = useState(null);
  const [cupFlyKey, setCupFlyKey] = useState(null);
  const [selectedTea, setSelectedTea] = useState(null);
  const [fillPct, setFillPct] = useState(0);
  const [isPouring, setIsPouring] = useState(false);
  const [isPourRetracting, setIsPourRetracting] = useState(false);
  const [sugarLevel, setSugarLevel] = useState(null);
  const [selectedToppings, setSelectedToppings] = useState([]);
  const [toppingDropKeys, setToppingDropKeys] = useState({});
  const [iceLevel, setIceLevel] = useState(null);
  const [iceDropKey, setIceDropKey] = useState(null);
  const [iceSparkleKey, setIceSparkleKey] = useState(null);
  const [sealingState, setSealingState] = useState('idle');
  const [pendingPackPayload, setPendingPackPayload] = useState(null);
  const [hasPackedStraw, setHasPackedStraw] = useState(false);
  const [isBagPacked, setIsBagPacked] = useState(false);
  const [packHint, setPackHint] = useState(null);
  const [sugarAnim, setSugarAnim] = useState(null);
  const [unsweetenedKey, setUnsweetenedKey] = useState(null);

  const pourRafRef = useRef(null);
  const lastTimeRef = useRef(0);
  const fillRef = useRef(0);
  const sugarTimersRef = useRef([]);
  const sealTimersRef = useRef([]);
  const iceSparkleTimerRef = useRef(null);
  const retractTimerRef = useRef(null);

  const clearSugarTimers = () => {
    sugarTimersRef.current.forEach((id) => clearTimeout(id));
    sugarTimersRef.current = [];
  };

  const clearSealTimers = () => {
    sealTimersRef.current.forEach((id) => clearTimeout(id));
    sealTimersRef.current = [];
  };

  const totalToppingsStock = getTotalToppingsCount(inventory);
  const outOfCups = (inventory?.cups || 0) <= 0;
  const outOfTea = (inventory?.tea || 0) <= 0;
  const outOfSyrup = (inventory?.syrup || 0) <= 0;
  const outOfIce = (inventory?.ice || 0) <= 0;
  const outOfToppings = totalToppingsStock <= 0;

  const needsIce = recipe.iceLevel && recipe.iceLevel !== 'none';
  const missingForOrder = outOfCups
    ? 'cups'
    : outOfTea
    ? 'tea base'
    : outOfSyrup
    ? 'flavor syrup'
    : needsIce && outOfIce
    ? 'ice'
    : recipe.toppings.length > 0 && totalToppingsStock < recipe.toppings.length
    ? 'fresh toppings'
    : null;

  const sweetTolerance = hasGoldenTap ? 12 : 7;

  const stopPouring = useCallback((withRetract = false) => {
    if (pourRafRef.current) {
      cancelAnimationFrame(pourRafRef.current);
      pourRafRef.current = null;
    }
    if (retractTimerRef.current) {
      clearTimeout(retractTimerRef.current);
      retractTimerRef.current = null;
    }
    setIsPouring(false);
    sound.stopPour();
    if (withRetract) {
      setIsPourRetracting(true);
      retractTimerRef.current = setTimeout(() => {
        setIsPourRetracting(false);
      }, 180);
    } else {
      setIsPourRetracting(false);
    }
  }, []);

  useEffect(() => {
    const startStep = duoContext
      ? duoContext.stage === 1
        ? 1
        : duoContext.stage === 2
        ? 3
        : 5
      : 1;
    stopPouring(false);
    clearSugarTimers();
    clearSealTimers();
    if (iceSparkleTimerRef.current) clearTimeout(iceSparkleTimerRef.current);
    setStep(startStep);
    setSelectedCup(initialCraftState?.selectedCup ?? null);
    setCupFlyKey(null);
    setSelectedTea(initialCraftState?.selectedTea ?? null);
    const restoredFill = initialCraftState?.fillPct ?? 0;
    setFillPct(restoredFill);
    fillRef.current = restoredFill;
    setSugarLevel(initialCraftState?.sugarLevel ?? null);
    setSugarAnim(null);
    setUnsweetenedKey(null);
    setSelectedToppings(initialCraftState?.selectedToppings ?? []);
    setToppingDropKeys({});
    setIceLevel(initialCraftState?.iceLevel ?? null);
    setIceDropKey(null);
    setIceSparkleKey(null);
    setSealingState('idle');
    setPendingPackPayload(null);
    setHasPackedStraw(false);
    setIsBagPacked(false);
    setPackHint(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.orderId, duoContext?.cupIndex, duoContext?.stage]);

  useEffect(() => {
    return () => {
      if (pourRafRef.current) cancelAnimationFrame(pourRafRef.current);
      clearSugarTimers();
      clearSealTimers();
      if (iceSparkleTimerRef.current) clearTimeout(iceSparkleTimerRef.current);
      if (retractTimerRef.current) clearTimeout(retractTimerRef.current);
      sound.stopPour();
    };
  }, []);

  const currentCupMeta = CUP_SIZES.find((c) => c.id === selectedCup) || CUP_SIZES[1];
  const currentCupStageDims = CUP_STAGE_DIMENSIONS[currentCupMeta.id] || CUP_STAGE_DIMENSIONS.M;
  const currentTeaMeta =
    TEA_FLAVORS.find((t) => t.id === selectedTea) || availableTeas[0] || TEA_FLAVORS[0];
  const currentIceMeta = ICE_LEVELS.find((i) => i.id === iceLevel) || ICE_LEVELS[0];

  // Auto-pour smoothly from 0% -> 78% over 800ms when selecting a tea flavor in Step 2
  const handleSelectTeaAndPour = (flavorId) => {
    if (sealingState !== 'idle' || outOfTea || outOfSyrup) return;
    stopPouring(false);
    setSelectedTea(flavorId);
    sound.playPop();

    const targetAutoFill = Math.max(fillRef.current, 78);
    const startFill = fillRef.current >= 78 ? 0 : fillRef.current;
    if (fillRef.current >= 78) {
      fillRef.current = 0;
      setFillPct(0);
    }

    setIsPourRetracting(false);
    setIsPouring(true);
    sound.startPour();
    const durationMs = 800;
    const startTime = performance.now();

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 2);
      const nextFill = startFill + (targetAutoFill - startFill) * eased;
      fillRef.current = nextFill;
      setFillPct(nextFill);
      sound.updatePourPitch(nextFill);

      if (progress < 1) {
        pourRafRef.current = requestAnimationFrame(tick);
      } else {
        fillRef.current = targetAutoFill;
        setFillPct(targetAutoFill);
        stopPouring(true);
      }
    };

    pourRafRef.current = requestAnimationFrame(tick);
  };

  // Optional hold-to-pour boost above 78% (for 80%/85% recipes)
  const startTopOffPour = () => {
    if (sealingState !== 'idle' || !selectedTea || fillRef.current >= 100 || outOfTea || outOfSyrup) {
      return;
    }
    stopPouring(false);
    setIsPourRetracting(false);
    setIsPouring(true);
    sound.startPour();
    lastTimeRef.current = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTimeRef.current) / 1000);
      lastTimeRef.current = now;
      const next = Math.min(100, fillRef.current + dt * 28);
      fillRef.current = next;
      setFillPct(next);
      sound.updatePourPitch(next);

      if (next < 100) {
        pourRafRef.current = requestAnimationFrame(tick);
      } else {
        stopPouring(true);
      }
    };

    pourRafRef.current = requestAnimationFrame(tick);
  };

  const handleToggleTopping = (toppingId) => {
    if (sealingState !== 'idle' || !unlockedToppingsSet.has(toppingId)) return;
    const isAlready = selectedToppings.includes(toppingId);
    if (!isAlready && selectedToppings.length >= totalToppingsStock) return;
    sound.playPop();
    if (!isAlready) {
      setToppingDropKeys((prev) => ({ ...prev, [toppingId]: Date.now() }));
    }
    setSelectedToppings((prev) =>
      isAlready ? prev.filter((id) => id !== toppingId) : [...prev, toppingId]
    );
  };

  const handleSelectCupFromRack = (cupId) => {
    if (outOfCups || step !== 1 || sealingState !== 'idle') return;
    sound.playPop();
    setSelectedCup(cupId);
    setCupFlyKey(Date.now());
  };

  const handleSelectIce = (lvlId) => {
    if (sealingState !== 'idle') return;
    if (lvlId !== 'none' && outOfIce) return;
    sound.playIce();
    setIceLevel(lvlId);
    if (iceSparkleTimerRef.current) clearTimeout(iceSparkleTimerRef.current);
    if (lvlId !== 'none') {
      const key = Date.now();
      setIceDropKey(key);
      setIceSparkleKey(key);
      iceSparkleTimerRef.current = setTimeout(() => setIceSparkleKey(null), 950);
    } else {
      setIceDropKey(null);
      setIceSparkleKey(null);
    }
  };

  const handleSelectSugar = (lvlId) => {
    if (sealingState !== 'idle') return;
    clearSugarTimers();
    setSugarLevel(lvlId);
    sound.playPop();

    if (lvlId === '0%') {
      setSugarAnim(null);
      const key = Date.now();
      setUnsweetenedKey(key);
      const doneId = setTimeout(() => setUnsweetenedKey(null), 900);
      sugarTimersRef.current.push(doneId);
      return;
    }

    setUnsweetenedKey(null);
    const pumps = lvlId === '30%' || lvlId === '50%' ? 1 : lvlId === '70%' ? 2 : 3;
    setSugarAnim({ level: lvlId, pumps, key: Date.now() });

    for (let i = 1; i < pumps; i += 1) {
      const popId = setTimeout(() => {
        sound.playPop();
      }, i * 240);
      sugarTimersRef.current.push(popId);
    }

    const doneId = setTimeout(() => {
      setSugarAnim(null);
    }, 900);
    sugarTimersRef.current.push(doneId);
  };

  const handleResetCup = () => {
    if (isBagPacked) return;
    stopPouring();
    clearSugarTimers();
    clearSealTimers();
    setSugarAnim(null);
    setUnsweetenedKey(null);
    setPendingPackPayload(null);
    setHasPackedStraw(false);
    setIsBagPacked(false);
    setPackHint(null);
    sound.playPop();
    if (duoContext?.stage === 2) {
      setSugarLevel(null);
      setSelectedToppings([]);
      setToppingDropKeys({});
      setStep(3);
      return;
    }
    if (duoContext?.stage === 3) {
      setIceLevel(null);
      setIceDropKey(null);
      setIceSparkleKey(null);
      setSealingState('idle');
      setStep(5);
      return;
    }
    setSelectedCup(null);
    setCupFlyKey(null);
    setSelectedTea(null);
    setFillPct(0);
    fillRef.current = 0;
    setSugarLevel(null);
    setSelectedToppings([]);
    setToppingDropKeys({});
    setIceLevel(null);
    setIceDropKey(null);
    setIceSparkleKey(null);
    setSealingState('idle');
    setStep(1);
  };

  const evaluateDrink = useCallback(() => {
    if (!selectedCup || selectedTea !== recipe.teaId || fillPct < 40 || fillPct >= 97) {
      return { stars: 0, reason: 'spoiled' };
    }

    let score = 3.0;
    if (selectedCup !== recipe.cupSize) score -= 1.1;
    if ((sugarLevel || '70%') !== recipe.sugarLevel) score -= 0.6;

    const reqSet = new Set(recipe.toppings);
    const gotSet = new Set(selectedToppings);
    const sameToppings =
      reqSet.size === gotSet.size && [...reqSet].every((item) => gotSet.has(item));
    if (!sameToppings) score -= 0.8;

    if ((iceLevel || 'none') !== recipe.iceLevel) score -= 0.6;

    const fillDiff = Math.abs(fillPct - recipe.targetFillPct);
    if (fillDiff > sweetTolerance + 10) score -= 1.4;
    else if (fillDiff > sweetTolerance) score -= 0.5;

    if (score >= 2.5) return { stars: 3, reason: 'perfect' };
    if (score >= 1.6) return { stars: 2, reason: 'good' };
    if (score >= 0.8) return { stars: 1, reason: 'okay' };
    return { stars: 0, reason: 'spoiled' };
  }, [
    selectedCup,
    selectedTea,
    recipe,
    fillPct,
    sugarLevel,
    selectedToppings,
    iceLevel,
    sweetTolerance,
  ]);

  const handleSealLever = useCallback(() => {
    if (sealingState !== 'idle' || fillPct < 15) return;
    stopPouring();
    clearSealTimers();
    sound.playSeal();
    setSealingState('sealing');

    const sealDoneId = setTimeout(() => {
      setSealingState('sealed');
      const result = evaluateDrink();
      const payload = {
        ...result,
        cupSize: selectedCup,
        teaId: selectedTea || currentTeaMeta.id,
        usedIngredients: {
          cups: selectedCup ? 1 : 0,
          tea: fillPct > 0 ? 1 : 0,
          syrup: fillPct > 0 ? 1 : 0,
          ice: iceLevel && iceLevel !== 'none' ? 1 : 0,
          toppingsCount: selectedToppings.length,
        },
      };
      if (needsPack) {
        setPendingPackPayload(payload);
        const toPackId = setTimeout(() => {
          setStep(7);
        }, 550);
        sealTimersRef.current.push(toPackId);
      } else {
        const serveId = setTimeout(() => {
          onServeComplete(payload);
        }, 650);
        sealTimersRef.current.push(serveId);
      }
    }, 520);
    sealTimersRef.current.push(sealDoneId);
  }, [
    sealingState,
    fillPct,
    stopPouring,
    evaluateDrink,
    selectedCup,
    selectedTea,
    currentTeaMeta.id,
    iceLevel,
    selectedToppings.length,
    needsPack,
    onServeComplete,
  ]);

  const handleGrabMintStraw = useCallback(() => {
    if (step !== 7 || hasPackedStraw || isBagPacked) return;
    sound.playPop();
    setHasPackedStraw(true);
    setPackHint(null);
  }, [step, hasPackedStraw, isBagPacked]);

  const handlePackPaperBag = useCallback(() => {
    if (step !== 7 || !pendingPackPayload || isBagPacked) return;
    if (!hasPackedStraw) {
      sound.playPop();
      setPackHint('Tap the Straws box on the middle shelf first to add a mint-striped straw!');
      return;
    }
    sound.playCoins();
    setPackHint(null);
    setIsBagPacked(true);
    const res = pendingPackPayload;
    const bonus = ECONOMY_CONFIG.takeawayPackBonus || 5000;
    const finishId = setTimeout(() => {
      setPendingPackPayload(null);
      onServeComplete({
        ...res,
        packedTakeaway: true,
        packBonusCoins: bonus,
      });
    }, 900);
    sealTimersRef.current.push(finishId);
  }, [step, pendingPackPayload, isBagPacked, hasPackedStraw, onServeComplete]);

  const handleAdvanceStep = useCallback(() => {
    if (step === 7) {
      if (!hasPackedStraw) {
        handleGrabMintStraw();
      } else if (!isBagPacked) {
        handlePackPaperBag();
      }
      return;
    }
    if (sealingState !== 'idle') return;
    if (step === 1 && selectedCup) {
      sound.playPop();
      setStep(2);
    } else if (step === 2 && fillPct >= 15) {
      stopPouring();
      sound.playPop();
      if (duoContext?.stage === 1 && onStageComplete) {
        onStageComplete({
          selectedCup,
          selectedTea: selectedTea || currentTeaMeta.id,
          fillPct,
          sugarLevel,
          selectedToppings,
          iceLevel,
        });
      } else {
        setStep(3);
      }
    } else if (step === 3 && sugarLevel) {
      sound.playPop();
      setStep(4);
    } else if (step === 4) {
      sound.playPop();
      if (duoContext?.stage === 2 && onStageComplete) {
        onStageComplete({
          selectedCup,
          selectedTea: selectedTea || currentTeaMeta.id,
          fillPct,
          sugarLevel,
          selectedToppings,
          iceLevel,
        });
      } else {
        setStep(5);
      }
    } else if (step === 5 && iceLevel) {
      sound.playPop();
      setStep(6);
    } else if (step === 6 && sealingState === 'idle' && fillPct >= 15) {
      handleSealLever();
    }
  }, [
    step,
    hasPackedStraw,
    isBagPacked,
    handleGrabMintStraw,
    handlePackPaperBag,
    sealingState,
    selectedCup,
    fillPct,
    stopPouring,
    duoContext?.stage,
    onStageComplete,
    selectedTea,
    currentTeaMeta.id,
    sugarLevel,
    selectedToppings,
    iceLevel,
    handleSealLever,
  ]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Enter' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (target?.closest?.('[data-enter-self="true"]')) return;
      if (document.querySelector('.fixed.inset-0.z-50')) return;
      e.preventDefault();
      handleAdvanceStep();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleAdvanceStep]);

  const fillDiff = Math.abs(fillPct - recipe.targetFillPct);
  const inSweetSpot = fillPct >= 15 && fillDiff <= sweetTolerance;

  const canGoToStep = (targetId) => {
    if (targetId < allowedRange[0] || targetId > allowedRange[1]) return false;
    if (targetId === 1) return true;
    if (targetId === 2) return Boolean(selectedCup);
    if (targetId === 3) return Boolean(selectedCup) && fillPct >= 15;
    if (targetId === 4) return Boolean(selectedCup) && fillPct >= 15 && Boolean(sugarLevel);
    if (targetId === 5) return Boolean(selectedCup) && fillPct >= 15 && Boolean(sugarLevel);
    if (targetId === 6) {
      return Boolean(selectedCup) && fillPct >= 15 && Boolean(sugarLevel) && Boolean(iceLevel);
    }
    if (targetId === 7) {
      return needsPack && Boolean(pendingPackPayload);
    }
    return false;
  };

  const recipeCupMeta = CUP_SIZES.find((c) => c.id === recipe?.cupSize) || CUP_SIZES[1];
  const recipeTeaMeta =
    TEA_FLAVORS.find((t) => t.id === recipe?.teaId) || availableTeas[0] || TEA_FLAVORS[0];
  const recipeIceMeta = ICE_LEVELS.find((i) => i.id === recipe?.iceLevel) || ICE_LEVELS[0];
  const recipeToppingNames = (recipe?.toppings || []).map(
    (id) => TOPPINGS.find((t) => t.id === id)?.name || id
  );

  const spokenText = order.isBobaGo ? order.noteEn : recipe.spokenOrderEn;
  const cupInSealer = step === 6;
  const cupInPackZone = step === 7;
  const cupOnBrewer = !cupInSealer && !cupInPackZone;
  const cupMovedToSealer = !cupOnBrewer;

  const mobilePrimaryConfig = (() => {
    if (step === 1) {
      return {
        label: 'Next: Select Tea Base',
        disabled: !selectedCup,
        onClick: handleAdvanceStep,
        variant: 'mint',
      };
    }
    if (step === 2) {
      return {
        label: duoContext?.stage === 1 ? 'Complete Stage 1' : 'Next: Select Sugar',
        disabled: fillPct < 15,
        onClick: handleAdvanceStep,
        variant: 'blush',
      };
    }
    if (step === 3) {
      return {
        label: 'Next: Add Toppings',
        disabled: !sugarLevel,
        onClick: handleAdvanceStep,
        variant: 'mint',
      };
    }
    if (step === 4) {
      return {
        label: duoContext?.stage === 2 ? 'Complete Stage 2' : 'Next: Select Ice',
        disabled: false,
        onClick: handleAdvanceStep,
        variant: 'mint',
      };
    }
    if (step === 5) {
      return {
        label: 'Next: Seal Cup',
        disabled: !iceLevel,
        onClick: handleAdvanceStep,
        variant: 'mint',
      };
    }
    if (step === 6) {
      return {
        label:
          sealingState === 'idle'
            ? needsPack
              ? 'Seal Cup & Pack Takeaway'
              : 'Serve & Finish Order'
            : sealingState === 'sealing'
            ? 'Sealing Poke Film...'
            : needsPack
            ? 'Sealed! Moving to Pack...'
            : 'Served!',
        disabled: sealingState !== 'idle',
        onClick: handleSealLever,
        variant: 'blush',
      };
    }
    return {
      label: isBagPacked
        ? 'Packed! Serving Order...'
        : hasPackedStraw
        ? 'Serve & Finish Order (+5k)'
        : '1. Grab Mint Straw to Pack',
      disabled: isBagPacked,
      onClick: hasPackedStraw ? handlePackPaperBag : handleGrabMintStraw,
      variant: 'blush',
    };
  })();

  return (
    <div
      className={`h-full w-full max-w-full flex flex-col justify-between bg-gradient-to-b from-cream-50 via-mint-50/40 to-blush-50/60 select-none overflow-hidden ${
        isMobileMode ? 'px-2.5 pt-2 pb-6 gap-1.5' : 'px-2 py-1 gap-1'
      }`}
    >
      <div className="flex-1 min-h-0 w-full max-w-full flex flex-col justify-between gap-1.5 overflow-y-auto overflow-x-hidden thin-scroll pr-0.5">
      {/* Mobile Single-Focus Header with Back to Café */}
      {onBackToCafe && isMobileMode && (
        <div className="flex items-center justify-between gap-2 pb-0.5 shrink-0">
          <button
            type="button"
            data-enter-self="true"
            data-testid="mobile-brewing-back-btn"
            onClick={onBackToCafe}
            className="min-h-[44px] rounded-xl bg-white px-3 py-1.5 text-sm font-extrabold text-mint-800 border-2 border-mint-200 shadow-sm inline-flex items-center gap-1.5 active:scale-95 shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Café</span>
          </button>
          <span className="text-sm font-extrabold text-blush-600 truncate">
            Crafting · Step {step}/{needsPack ? 7 : 6}
          </span>
        </div>
      )}

      {/* TOP: Customer Recipe Summary Card (Target Order Specs) + Step Progress Pills */}
      <div className="space-y-1 shrink-0 w-full max-w-full">
        <div className="flex items-start justify-between gap-1.5 rounded-2xl bg-white px-2.5 py-1.5 shadow-sm border border-mint-200">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs md:text-[10px] font-extrabold text-blush-600 shrink-0 inline-flex items-center gap-1">
                {order.isBobaGo ? (
                  <>
                    <Bike className="w-3.5 h-3.5 md:w-3 md:h-3" />
                    <span>{order.onlineCustomerName}:</span>
                  </>
                ) : duoContext ? (
                  <>
                    <MessageSquare className="w-3.5 h-3.5 md:w-3 md:h-3" />
                    <span>
                      Cup {duoContext.cupIndex + 1}/2 · {duoContext.customerName}
                    </span>
                  </>
                ) : (
                  <>
                    <MessageSquare className="w-3.5 h-3.5 md:w-3 md:h-3" />
                    <span>{customer?.name || order.customerName || 'Guest'}:</span>
                  </>
                )}
              </span>
              {duoContext ? (
                <span className="text-[10px] md:text-[8px] font-extrabold px-1.5 py-0.5 rounded-full bg-blush-100 text-blush-600 shrink-0">
                  Steps {allowedRange[0]}–{allowedRange[1]}
                </span>
              ) : (
                <span
                  data-testid="order-type-badge"
                  className={`text-[10px] md:text-[8px] font-extrabold px-1.5 py-0.5 rounded-full shrink-0 inline-flex items-center gap-0.5 border ${
                    order.isBobaGo
                      ? 'bg-mint-100 text-mint-800 border-mint-300'
                      : needsPack
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                      : 'bg-sky-50 text-sky-700 border-sky-200'
                  }`}
                >
                  {order.isBobaGo ? (
                    <>
                      <Bike className="w-3 h-3 md:w-2.5 md:h-2.5" />
                      <span>BobaGo</span>
                    </>
                  ) : needsPack ? (
                    <>
                      <ShoppingBag className="w-3 h-3 md:w-2.5 md:h-2.5" />
                      <span>Takeaway</span>
                    </>
                  ) : (
                    <>
                      <Coffee className="w-3 h-3 md:w-2.5 md:h-2.5" />
                      <span>Dine-in</span>
                    </>
                  )}
                </span>
              )}
            </div>

            {/* Clear Target Recipe Pills right above the machines */}
            <div
              data-testid="recipe-summary-bar"
              className={`flex flex-wrap items-center gap-1 ${
                isMobileMode ? 'text-xs' : 'text-[9.5px]'
              } font-extrabold`}
            >
              <span className="inline-flex items-center gap-1 rounded-lg bg-mint-50 border border-mint-300 px-1.5 py-0.5 text-mint-900">
                <CupSoda className="w-3 h-3 text-mint-600 shrink-0" />
                <span>{recipeCupMeta.id} ({recipeCupMeta.ml}ml)</span>
              </span>
              <span
                className="inline-flex items-center gap-1 rounded-lg border border-cream-300 px-1.5 py-0.5 text-slate-800"
                style={{ backgroundColor: recipeTeaMeta.badgeBg }}
              >
                <span
                  className="w-2 h-2 rounded-full border border-white shrink-0"
                  style={{ backgroundColor: recipeTeaMeta.liquidDark }}
                />
                <span>{isMobileMode ? recipeTeaMeta.name : recipeTeaMeta.shortName}</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-amber-900">
                <Droplets className="w-3 h-3 text-amber-600 shrink-0" />
                <span>{recipe.sugarLevel} Sugar</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-sky-900">
                <Snowflake className="w-3 h-3 text-sky-600 shrink-0" />
                <span>{recipeIceMeta.label}</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-blush-50 border border-blush-200 px-1.5 py-0.5 text-blush-800">
                <Layers className="w-3 h-3 text-blush-500 shrink-0" />
                <span>
                  {recipeToppingNames.length > 0 ? recipeToppingNames.join(', ') : 'No Toppings'}
                </span>
              </span>
            </div>

            <p className="text-[11px] md:text-[9.5px] font-semibold text-slate-500 leading-tight line-clamp-1 italic">
              “{spokenText}”
            </p>
          </div>

          <button
            type="button"
            data-enter-self="true"
            onClick={handleResetCup}
            title="Reset cup"
            aria-label="Reset cup"
            className="shrink-0 w-10 h-10 md:w-auto md:h-auto rounded-xl bg-slate-100 p-1.5 text-slate-500 hover:bg-rose-100 hover:text-rose-500 active:scale-90 transition flex items-center justify-center"
          >
            <RotateCcw className="w-4 h-4 md:w-3.5 md:h-3.5" />
          </button>
        </div>

        {missingForOrder && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-rose-50 border border-rose-200 px-2.5 py-0.5">
            <span className="text-[9.5px] font-bold text-rose-700 flex items-center gap-1">
              <AlertCircle className="w-3 h-3 shrink-0" />
              Out of {missingForOrder}!
            </span>
            <button
              type="button"
              data-enter-self="true"
              onClick={() => onCantMakeOrder(missingForOrder)}
              className="rounded-lg bg-rose-500 text-white px-2 py-0.5 text-[9.5px] font-extrabold active:scale-95"
            >
              Can&apos;t make this order
            </button>
          </div>
        )}

        <div className={needsPack ? 'grid grid-cols-7 gap-0.5' : 'grid grid-cols-6 gap-1'}>
          {visibleSteps.map((s) => {
            const unlocked = canGoToStep(s.id);
            const active = step === s.id;
            const completed =
              s.id < allowedRange[0] ||
              (s.id === 1 && Boolean(selectedCup) && step > 1) ||
              (s.id === 2 && fillPct >= 15 && step > 2) ||
              (s.id === 3 && Boolean(sugarLevel) && step > 3) ||
              (s.id === 4 && step > 4) ||
              (s.id === 5 && Boolean(iceLevel) && step > 5) ||
              (s.id === 6 && sealingState === 'sealed') ||
              (s.id === 7 && isBagPacked);
            return (
              <button
                key={s.id}
                type="button"
                data-enter-self="true"
                disabled={!unlocked || (sealingState !== 'idle' && s.id !== 7)}
                onClick={() => setStep(s.id)}
                className={`rounded-xl py-1.5 md:py-0.5 ${
                  needsPack ? 'text-[9px] md:text-[8px]' : 'text-[10px] md:text-[8.5px]'
                } font-extrabold transition-all flex items-center justify-center gap-0.5 border ${
                  active
                    ? 'bg-mint-500 text-white border-mint-600 shadow-sm'
                    : completed
                    ? 'bg-mint-100 text-mint-700 border-mint-300'
                    : !unlocked
                    ? 'bg-slate-100 text-slate-400 border-slate-200'
                    : 'bg-white text-slate-600 border-cream-300'
                }`}
              >
                <span>{s.id}.{s.label}</span>
                {completed && !active && <Check className="w-2.5 h-2.5" />}
              </button>
            );
          })}
        </div>
      </div>

        {/* TIER 1 — COUNTER STAGE: Fixed 3 Columns (25% | 50% | 25%), 250px Mobile / 260px Desktop */}
      <div className="relative w-full h-[250px] md:h-[260px] shrink-0 rounded-2xl bg-gradient-to-b from-mint-50/85 via-cream-50/95 to-oak-100/60 border-2 border-mint-200 shadow-inner overflow-hidden flex">
        {/* Warm Oak Countertop Surface along bottom */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-b from-oak-100/80 to-oak-200/90 border-t-2 border-white/85 z-0" />

        {/* Compact Stock Counter + Golden Tap Badge tucked in clear upper-right above Sealer */}
        <div className="absolute right-2 top-1.5 flex items-center gap-1 pointer-events-none z-30">
          <div className="flex items-center gap-1 text-[7px] font-extrabold text-slate-600 bg-white/95 px-1.5 py-0.5 rounded-full border border-mint-100 shadow-sm">
            <span className="inline-flex items-center gap-0.5">
              <CupSoda className="w-2.5 h-2.5 text-mint-600" />
              {inventory?.cups || 0}
            </span>
            <span className="inline-flex items-center gap-0.5">
              <Droplets className="w-2.5 h-2.5 text-amber-600" />
              {inventory?.tea || 0}/{inventory?.syrup || 0}
            </span>
            <span className="inline-flex items-center gap-0.5">
              <Layers className="w-2.5 h-2.5 text-blush-500" />
              {totalToppingsStock}
            </span>
            <span className="inline-flex items-center gap-0.5">
              <Snowflake className="w-2.5 h-2.5 text-sky-500" />
              {inventory?.ice || 0}
            </span>
          </div>
          {hasGoldenTap && (
            <div className="rounded-full bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[7px] font-extrabold text-amber-700 inline-flex items-center gap-0.5">
              <Sparkles className="w-2.5 h-2.5 text-amber-600" />
              <span>Golden</span>
            </div>
          )}
        </div>

        {/* COLUMN 1 (LEFT 25%): Cup Dispenser Rack + Top Shelf S/M/L Hitboxes + Step 7 Middle Shelf Packing Hitboxes */}
        <div className="relative w-[25%] h-full shrink-0 z-[6]">
          <div
            style={{ bottom: '6px' }}
            className={`absolute left-1/2 -translate-x-1/2 rounded-xl transition-all ${
              (step === 1 && !outOfCups) || (step === 7 && !isBagPacked)
                ? 'ring-2 ring-mint-400/90 shadow-[0_0_12px_rgba(87,207,163,0.45)]'
                : ''
            }`}
          >
            <div className="relative h-[212px] md:h-[222px] aspect-[661/1384]">
              <img
                src="/equipment/cup-dispenser-rack.png"
                alt="MintMilk Cup Dispenser Rack"
                draggable={false}
                className={`w-full h-full object-contain drop-shadow-sm pointer-events-none ${
                  outOfCups ? 'opacity-45' : ''
                }`}
              />
              {/* Top Shelf: S / M / L Cup Stack Hitboxes (Step 1) */}
              {[
                { id: 'S', ml: 350, left: '10%', width: '25%' },
                { id: 'M', ml: 500, left: '36%', width: '25%' },
                { id: 'L', ml: 700, left: '62%', width: '26%' },
              ].map((slot) => {
                const active = selectedCup === slot.id;
                const canPickCup = !outOfCups && step === 1 && sealingState === 'idle';
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={!canPickCup}
                    onClick={() => handleSelectCupFromRack(slot.id)}
                    aria-label={`Select ${slot.id} ${slot.ml}ml cup stack`}
                    title={canPickCup ? `Select ${slot.id} (${slot.ml}ml)` : `${slot.id} (${slot.ml}ml)`}
                    style={{
                      left: slot.left,
                      top: '14%',
                      width: slot.width,
                      height: '30%',
                    }}
                    className={`absolute rounded-lg focus:outline-none transition-all ${
                      outOfCups
                        ? 'cursor-not-allowed'
                        : active
                        ? 'ring-2 ring-mint-500 bg-mint-200/30 shadow-[0_0_10px_rgba(87,207,163,0.75)]'
                        : canPickCup
                        ? 'hover:ring-2 hover:ring-blush-400 hover:bg-blush-100/25 active:scale-95 cursor-pointer'
                        : 'cursor-default'
                    }`}
                  />
                );
              })}

              {/* Middle Shelf Highlight Frame (Step 7: Straws Box + MintMilk Paper Bags) */}
              {step === 7 && !isBagPacked && (
                <div
                  data-testid="rack-middle-shelf-highlight"
                  style={{ left: '7%', top: '43.5%', width: '86%', height: '26%' }}
                  className="absolute rounded-lg ring-2 ring-amber-400 bg-amber-100/15 shadow-[0_0_14px_rgba(251,191,36,0.55)] pointer-events-none z-10"
                />
              )}

              {/* Middle Shelf Left Hitbox: Mint-Striped Straws Box (Step 7a) */}
              <button
                type="button"
                data-testid="rack-straws-hitbox"
                disabled={step !== 7 || hasPackedStraw || isBagPacked}
                onClick={handleGrabMintStraw}
                aria-label="Grab mint-striped straw from Straws box"
                style={{ left: '10%', top: '45%', width: '35%', height: '23.5%' }}
                className={`absolute rounded-lg focus:outline-none transition-all z-20 ${
                  step === 7 && !hasPackedStraw && !isBagPacked
                    ? 'ring-2 ring-mint-500 bg-mint-200/35 shadow-[0_0_10px_rgba(87,207,163,0.8)] hover:bg-mint-200/50 active:scale-95 cursor-pointer'
                    : step === 7 && hasPackedStraw
                    ? 'ring-1 ring-mint-400 bg-mint-100/25 cursor-default'
                    : 'cursor-default'
                }`}
              >
                {step === 7 && !hasPackedStraw && !isBagPacked && (
                  <span className="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-mint-500 text-white px-1 py-0.2 text-[5.8px] font-extrabold shadow animate-bounce whitespace-nowrap">
                    1. Straw
                  </span>
                )}
                {step === 7 && hasPackedStraw && (
                  <span className="pointer-events-none absolute top-0.5 right-0.5 w-3 h-3 rounded-full bg-mint-500 text-white flex items-center justify-center shadow">
                    <Check className="w-2 h-2 stroke-[3]" />
                  </span>
                )}
              </button>

              {/* Middle Shelf Right Hitbox: MintMilk Paper Bags (Step 7b) */}
              <button
                type="button"
                data-testid="rack-bag-hitbox"
                disabled={step !== 7 || isBagPacked}
                onClick={handlePackPaperBag}
                aria-label="Pack cup into MintMilk paper bag with order receipt"
                style={{ left: '46%', top: '44%', width: '45%', height: '24.5%' }}
                className={`absolute rounded-lg focus:outline-none transition-all z-20 ${
                  step === 7 && hasPackedStraw && !isBagPacked
                    ? 'ring-2 ring-blush-500 bg-blush-200/35 shadow-[0_0_12px_rgba(244,114,182,0.85)] hover:bg-blush-200/50 active:scale-95 cursor-pointer'
                    : step === 7 && !isBagPacked
                    ? 'hover:ring-1 hover:ring-amber-400 cursor-pointer'
                    : 'cursor-default'
                }`}
              >
                {step === 7 && hasPackedStraw && !isBagPacked && (
                  <span className="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-blush-500 text-white px-1 py-0.2 text-[5.8px] font-extrabold shadow animate-bounce whitespace-nowrap">
                    2. Bag
                  </span>
                )}
                {step === 7 && isBagPacked && (
                  <span className="pointer-events-none absolute top-0.5 right-0.5 w-3 h-3 rounded-full bg-mint-500 text-white flex items-center justify-center shadow">
                    <Check className="w-2 h-2 stroke-[3]" />
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* COLUMN 2 (CENTER 50%): Oversized Tea Brewer (h:215px/235px, z-2) with Inner Drip-Tray Pad (z-4) + Ice Bucket (right:1%, z-5) */}
        <div className="relative w-[50%] h-full shrink-0">
          {/* Duo Order Mini Ready Tray tucked cleanly at top-left of Center Column */}
          {duoContext?.readyCup && (() => {
            const rCup = duoContext.readyCup;
            const rCupMeta = CUP_SIZES.find((c) => c.id === rCup.cupSize) || CUP_SIZES[1];
            const rTeaMeta = TEA_FLAVORS.find((t) => t.id === rCup.teaId) || TEA_FLAVORS[0];
            return (
              <div className="absolute left-1 top-1.5 z-[12] rounded-xl bg-white/95 border border-mint-300 px-1 py-0.5 shadow-sm flex flex-col items-center pointer-events-none">
                <span className="text-[6px] font-extrabold text-mint-700 inline-flex items-center gap-0.5 whitespace-nowrap">
                  <Check className="w-2 h-2 text-mint-600" />
                  <span>Ready Tray</span>
                </span>
                <div className="relative w-5 h-7 flex items-center justify-center">
                  <div
                    className="w-3.5 h-4.5 rounded-b-sm opacity-90"
                    style={{ backgroundColor: rTeaMeta.liquidColor }}
                  />
                  <img
                    src={rCupMeta.image}
                    alt="Cup 1 Ready"
                    className="absolute inset-0 w-full h-full object-contain mix-blend-multiply"
                  />
                </div>
              </div>
            );
          })()}

          {/* Compact Fill % + Sugar Readout tucked cleanly in open space left of Brewer (left: 2%, bottom: 34%) */}
          {selectedCup && !cupMovedToSealer && (
            <div
              style={{ left: '2%', bottom: '34%', zIndex: 12 }}
              className="absolute flex flex-col items-start whitespace-nowrap pointer-events-none bg-white/95 px-1.5 py-0.5 rounded-lg border border-mint-200 shadow-sm"
            >
              {!sugarAnim && sugarLevel && (
                <span className="text-[6.5px] font-extrabold text-amber-700 leading-none mb-0.5">
                  {sugarLevel === '0%' ? 'Unsweetened' : `${sugarLevel} Sugar`}
                </span>
              )}
              <span
                className={`text-[10.5px] font-extrabold font-display leading-none ${
                  fillPct >= 97
                    ? 'text-rose-500'
                    : inSweetSpot
                    ? 'text-mint-600'
                    : 'text-slate-700'
                }`}
              >
                {Math.round(fillPct)}%
              </span>
              <span className="text-[6.5px] font-bold text-slate-400 leading-none mt-0.5">
                {fillPct >= 97
                  ? 'Overflow!'
                  : inSweetSpot
                  ? 'Perfect!'
                  : `Goal ${recipe.targetFillPct}%`}
              </span>
            </div>
          )}

          {/* Tea Brewer Machine (215px mobile / 235px desktop, z-2; -translate-x-[54%] centers drip tray & spout at left:50%; mix-blend-multiply on outer stacking context) */}
          <div
            style={{ left: '50%', transform: 'translateX(-54%)', bottom: '6px', zIndex: 2 }}
            className="absolute pointer-events-none mix-blend-multiply"
          >
            <img
              src="/equipment/tea-brewer.png"
              alt="Tea Brewer Machine"
              className={`w-auto h-[225px] md:h-[235px] object-contain block transition-all duration-300 ${
                isPouring ? 'animate-machine-vibrate' : ''
              }`}
            />
          </div>

          {/* Circular Cup Pad seated INSIDE Tea Brewer's stainless drip tray (66x16, left:50%, z-4) */}
          <div
            style={{
              left: '50%',
              transform: 'translateX(-50%)',
              width: '66px',
              height: '16px',
              zIndex: 4,
            }}
            className={`absolute bottom-[39px] md:bottom-[41px] rounded-full border-[1.5px] border-dashed flex items-center justify-center transition-all pointer-events-none ${
              selectedCup && !cupMovedToSealer
                ? 'bg-gradient-to-r from-mint-100/90 via-amber-50/90 to-mint-100/90 border-mint-500 shadow-[0_0_8px_rgba(87,207,163,0.55)]'
                : 'bg-white/75 border-amber-400/90 shadow-inner'
            }`}
          >
            {!selectedCup && (
              <span className="text-[6px] font-extrabold text-mint-800 whitespace-nowrap leading-none">
                Place Cup
              </span>
            )}
          </div>

          {/* Ice Bucket Station (height: 78px on Desktop, right: 1%, bottom: 8px, z-5 clear of brewer body) */}
          <button
            type="button"
            disabled={step !== 5 || outOfIce || sealingState !== 'idle'}
            onClick={() => handleSelectIce('normal')}
            aria-label="Ice Bucket (Tap for Normal Ice)"
            style={{ right: '1%', bottom: '8px', zIndex: 5 }}
            className={`group absolute rounded-2xl p-0.5 transition-all focus:outline-none ${
              step === 5 && !outOfIce
                ? 'ring-2 ring-sky-400 bg-sky-50/85 shadow-[0_0_14px_rgba(56,189,248,0.7)] hover:scale-105 active:scale-95 cursor-pointer'
                : 'opacity-95 cursor-default'
            }`}
          >
            {step === 5 && !iceLevel && !outOfIce ? (
              <span className="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 z-20 rounded-full bg-sky-500 text-white px-1.5 py-0.2 text-[6px] font-extrabold shadow animate-bounce whitespace-nowrap">
                Tap Ice
              </span>
            ) : (
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-5 right-2 z-20 rounded-md bg-slate-800/90 text-white px-1.5 py-0.5 text-[7px] font-bold shadow whitespace-nowrap">
                {step === 5 ? 'Normal Ice' : 'Ice Bucket'}
              </span>
            )}
            {iceSparkleKey && (
              <div
                key={`bucket-sparkle-${iceSparkleKey}`}
                data-testid="ice-bucket-sparkle"
                className="absolute -top-2.5 inset-x-0 z-20 flex items-center justify-center gap-2 pointer-events-none"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-400 animate-ping" />
                <Sparkles className="w-3 h-3 text-cyan-300 animate-bounce" />
              </div>
            )}
            <img
              src="/equipment/ice-bucket.png"
              alt="Ice Bucket"
              draggable={false}
              className="h-[68px] md:h-[78px] w-auto aspect-[1167/1156] object-contain drop-shadow-sm pointer-events-none block"
            />
          </button>
        </div>

        {/* COLUMN 3 (RIGHT 25%): Sealer Machine (height:138px/145px, bottom:10px, right:6%, z-12) */}
        <div className="relative w-[25%] h-full shrink-0">
          <button
            type="button"
            disabled={step !== 6 || sealingState !== 'idle' || fillPct < 15}
            onClick={handleSealLever}
            aria-label="Cup Sealer Machine"
            style={{ bottom: '10px', right: '6%', zIndex: 12 }}
            className={`absolute flex flex-col items-center justify-end rounded-2xl p-0.5 transition-all duration-300 focus:outline-none ${
              sealingState === 'sealing'
                ? 'animate-machine-vibrate ring-2 ring-blush-400 bg-blush-100/75 shadow-[0_0_18px_rgba(244,114,182,0.85)]'
                : sealingState === 'sealed' && step === 6
                ? 'ring-2 ring-mint-400 bg-mint-100/70 shadow-[0_0_16px_rgba(87,207,163,0.75)]'
                : step === 6 && selectedCup
                ? 'ring-2 ring-blush-400 bg-blush-50/80 shadow-[0_0_12px_rgba(244,114,182,0.55)] cursor-pointer active:scale-95'
                : 'opacity-95 cursor-default'
            }`}
          >
            {step === 6 && sealingState === 'idle' && (
              <span className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 z-30 rounded-full bg-blush-500 text-white px-1.5 py-0.2 text-[6.5px] font-extrabold shadow animate-bounce whitespace-nowrap">
                Tap to Seal
              </span>
            )}
            <div
              data-testid="sealer-image-frame"
              className="relative h-[138px] md:h-[145px] aspect-[494/771]"
            >
              <img
                src="/equipment/sealer-machine.png"
                alt="Cup Sealer Machine"
                draggable={false}
                className="w-full h-full object-contain block drop-shadow-sm pointer-events-none"
              />

              {/* Step 6 Cup Anchor: Seated squarely on stainless tray (left: 33%, bottom: 24% relative to sealer-machine.png) */}
              {selectedCup && cupInSealer && (
                <div
                  data-testid="sealer-cup-anchor"
                  style={{
                    left: '33%',
                    bottom: '24%',
                    transform: 'translateX(-50%)',
                    zIndex: 15,
                  }}
                  className="absolute pointer-events-none flex flex-col items-center"
                >
                  <div className="animate-cup-to-sealer">
                    <div
                      style={{
                        transform: `scale(${
                          currentCupMeta.id === 'L'
                            ? 0.56
                            : currentCupMeta.id === 'S'
                            ? 0.64
                            : 0.6
                        })`,
                        transformOrigin: 'bottom center',
                      }}
                    >
                      <BobaCupVisual
                        currentCupMeta={currentCupMeta}
                        currentCupStageDims={currentCupStageDims}
                        currentTeaMeta={currentTeaMeta}
                        fillPct={fillPct}
                        isPouring={isPouring}
                        sugarAnim={sugarAnim}
                        unsweetenedKey={unsweetenedKey}
                        recipe={recipe}
                        hasGoldenTap={hasGoldenTap}
                        selectedToppings={selectedToppings}
                        toppingDropKeys={toppingDropKeys}
                        currentIceMeta={currentIceMeta}
                        iceLevel={iceLevel}
                        iceDropKey={iceDropKey}
                        showSealedBadge={sealingState === 'sealed'}
                        showSealedStraw={sealingState === 'sealed' && !needsPack}
                        showMintStripedStraw={false}
                        showUnsweetenedBadge={false}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </button>
        </div>

        {/* AXIS-ALIGNED SVG POUR STREAMS (z-10): Straight from Brewer Spout down into Cup Mouth inside Cavity */}
        {(isPouring || isPourRetracting) && !cupMovedToSealer && selectedCup && (
          <div
            data-testid="tea-pour-stream"
            style={{ left: '50%', top: '57%', height: '22%', zIndex: 10 }}
            className={`absolute -translate-x-1/2 w-8 pointer-events-none flex flex-col items-center ${
              isPourRetracting ? 'animate-stream-retract' : ''
            }`}
          >
            <svg viewBox="0 0 32 60" preserveAspectRatio="none" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="teaStreamGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor={currentTeaMeta.streamColor} />
                  <stop offset="55%" stopColor={currentTeaMeta.liquidColor} />
                  <stop offset="100%" stopColor={currentTeaMeta.liquidDark} />
                </linearGradient>
              </defs>
              <path
                d="M13 0 L19 0 L18.2 54 L13.8 54 Z"
                fill="url(#teaStreamGrad)"
                opacity="0.95"
              />
              <line
                x1="16"
                y1="2"
                x2="16"
                y2="54"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeDasharray="6 8"
                strokeLinecap="round"
                opacity="0.75"
                className="animate-svg-dash-pour"
              />
              <ellipse
                cx="16"
                cy="53"
                rx="8"
                ry="2.5"
                fill={currentTeaMeta.liquidColor}
                stroke="#FFFFFF"
                strokeWidth="1"
                opacity="0.9"
                className="animate-splash-crown"
              />
              <circle cx="9.5" cy="48" r="1.8" fill="#FFFFFF" opacity="0.85" className="animate-splash-left" />
              <circle cx="22.5" cy="48" r="1.8" fill="#FFFFFF" opacity="0.85" className="animate-splash-right" />
            </svg>
          </div>
        )}

        {/* AXIS-ALIGNED SVG SYRUP STREAM (Step 3: Golden-Honey & Pastel-Pink Syrup Pour, z-10) */}
        {sugarAnim && !cupMovedToSealer && selectedCup && (
          <div
            key={sugarAnim.key}
            data-testid="syrup-pour-stream"
            style={{ left: '50%', top: '42%', height: '36%', zIndex: 10 }}
            className="absolute -translate-x-1/2 w-24 pointer-events-none flex flex-col items-center"
          >
            <div className="flex items-center gap-1 -mb-1 z-20">
              <svg viewBox="0 0 40 36" className="w-6 h-5 drop-shadow-md">
                <defs>
                  <linearGradient id="syrupSpoutGold" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FEF08A" />
                    <stop offset="55%" stopColor="#FBBF24" />
                    <stop offset="100%" stopColor="#F9A8D4" />
                  </linearGradient>
                </defs>
                <rect x="8" y="2" width="24" height="19" rx="6" fill="url(#syrupSpoutGold)" stroke="#FFFFFF" strokeWidth="1.5" />
                <path d="M15 21 L25 21 L22 33 L18 33 Z" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1" />
              </svg>
              <span className="rounded-full bg-gradient-to-r from-amber-500 to-blush-500 text-white px-1.5 py-0.5 text-[7.5px] font-extrabold shadow-md border border-white whitespace-nowrap animate-bounce">
                +{sugarAnim.level} Syrup
              </span>
            </div>
            <svg viewBox="0 0 28 60" preserveAspectRatio="none" className="w-6 flex-1 overflow-visible">
              <defs>
                <linearGradient id="syrupHoneyStream" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#FEF08A" />
                  <stop offset="50%" stopColor="#FBBF24" />
                  <stop offset="100%" stopColor="#F9A8D4" />
                </linearGradient>
              </defs>
              <path d="M11.5 0 L16.5 0 L15.5 58 L12.5 58 Z" fill="url(#syrupHoneyStream)" opacity="0.95" />
              <line
                x1="14"
                y1="2"
                x2="14"
                y2="56"
                stroke="#FFFBEB"
                strokeWidth="1.8"
                strokeDasharray="6 8"
                strokeLinecap="round"
                className="animate-svg-dash-pour"
              />
            </svg>
          </div>
        )}

        {/* LOCKED CUP ANCHOR (Steps 1–5): Inside Tea Brewer Cavity (left: 50%, z-6) */}
        {selectedCup && cupOnBrewer && (
          <div
            data-testid="brewer-cup-anchor"
            style={{
              left: '50%',
              zIndex: 6,
            }}
            className="absolute -translate-x-1/2 bottom-[42px] md:bottom-[44px] flex flex-col items-center pointer-events-none"
          >
            <BobaCupVisual
              currentCupMeta={currentCupMeta}
              currentCupStageDims={currentCupStageDims}
              currentTeaMeta={currentTeaMeta}
              fillPct={fillPct}
              isPouring={isPouring}
              sugarAnim={sugarAnim}
              unsweetenedKey={unsweetenedKey}
              recipe={recipe}
              hasGoldenTap={hasGoldenTap}
              selectedToppings={selectedToppings}
              toppingDropKeys={toppingDropKeys}
              currentIceMeta={currentIceMeta}
              iceLevel={iceLevel}
              iceDropKey={iceDropKey}
              showSealedBadge={false}
              showSealedStraw={false}
              showMintStripedStraw={false}
              showUnsweetenedBadge={true}
              flyKey={step === 1 ? cupFlyKey : null}
            />
          </div>
        )}

        {/* STEP 7 PACKING STATION (Takeaway & BobaGo Delivery): Sealed Cup + Mint-Striped Straw -> MintMilk Paper Bag + Order Receipt */}
        {selectedCup && cupInPackZone && (
          <div
            data-testid="pack-station-stage"
            style={{ left: '50%', bottom: '16px', zIndex: 18 }}
            className="absolute -translate-x-1/2 flex flex-col items-center pointer-events-none"
          >
            {!isBagPacked ? (
              <div className="flex flex-col items-center">
                {hasPackedStraw && (
                  <span
                    data-testid="straw-added-pill"
                    className="mb-2.5 rounded-full bg-mint-500 text-white px-2 py-0.5 text-[7.5px] font-extrabold shadow border border-white inline-flex items-center gap-0.5 whitespace-nowrap"
                  >
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                    <span>Mint Straw Ready</span>
                  </span>
                )}
                <div className="rounded-2xl bg-white/85 border border-mint-300 px-3 pt-4 pb-1.5 shadow-md backdrop-blur-[1px]">
                  <BobaCupVisual
                    currentCupMeta={currentCupMeta}
                    currentCupStageDims={currentCupStageDims}
                    currentTeaMeta={currentTeaMeta}
                    fillPct={fillPct}
                    isPouring={false}
                    sugarAnim={null}
                    unsweetenedKey={null}
                    recipe={recipe}
                    hasGoldenTap={hasGoldenTap}
                    selectedToppings={selectedToppings}
                    toppingDropKeys={toppingDropKeys}
                    currentIceMeta={currentIceMeta}
                    iceLevel={iceLevel}
                    iceDropKey={null}
                    showSealedBadge={true}
                    showSealedStraw={false}
                    showMintStripedStraw={hasPackedStraw}
                    showUnsweetenedBadge={false}
                  />
                </div>
              </div>
            ) : (
              <div
                data-testid="packed-mintmilk-bag"
                className="relative flex flex-col items-center animate-bag-pack"
              >
                {/* Floating +5,000 Mint Coins Bonus Pill */}
                <span className="mb-1 rounded-full bg-gradient-to-r from-amber-400 to-mint-500 text-white px-2.5 py-0.5 text-[8.5px] font-extrabold shadow-md border border-white inline-flex items-center gap-1 whitespace-nowrap animate-bounce">
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>+5,000 Mint Coins Bonus!</span>
                </span>

                {/* MintMilk Paper Bag + Mint-Striped Straw + Order Receipt */}
                <div className="relative w-[96px] h-[94px] flex flex-col items-center justify-end">
                  {/* Bag Rope Handles */}
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-10 h-6 rounded-t-full border-[2.5px] border-amber-300 border-b-0 z-0" />
                  {/* Mint-Striped Straw Peeking Out of Bag */}
                  <div
                    className="absolute top-0 right-5 w-2.5 h-11 rounded-full border border-mint-600/80 rotate-[14deg] shadow-sm z-[5]"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(135deg, #57CFA3 0px, #57CFA3 4px, #FFFFFF 4px, #FFFFFF 8px)',
                    }}
                  />
                  {/* Paper Bag Body */}
                  <div className="relative z-10 w-[86px] h-[72px] rounded-b-xl rounded-t-sm bg-gradient-to-b from-cream-50 via-amber-50/90 to-cream-100 border-2 border-amber-200 shadow-lg overflow-hidden flex flex-col items-center justify-between pt-2">
                    <div className="flex flex-col items-center">
                      <img
                        src="/poke/poke-mark.png"
                        alt="MintMilk Bag Mark"
                        className="w-6 h-6 object-contain"
                      />
                      <span className="font-display text-[9px] font-bold text-mint-700 leading-none">
                        MintMilk
                      </span>
                    </div>
                    <div className="w-full h-3.5 bg-gradient-to-r from-mint-400 via-mint-500 to-mint-400 flex items-center justify-center">
                      <span className="text-[6px] font-extrabold tracking-wider text-white uppercase">
                        {order.isBobaGo ? 'BobaGo Express' : 'Takeaway'}
                      </span>
                    </div>
                  </div>

                  {/* Pinned White Thermal Order Receipt */}
                  <div
                    data-testid="packed-order-receipt"
                    className="absolute -right-7 bottom-2 z-20 w-[56px] rounded-md bg-white border border-slate-300 shadow-md p-1 text-left rotate-[4deg]"
                  >
                    <div className="flex items-center justify-between border-b border-dashed border-slate-300 pb-0.5 mb-0.5">
                      <Receipt className="w-2.5 h-2.5 text-mint-600 shrink-0" />
                      <span className="text-[5.5px] font-extrabold text-slate-700 uppercase">
                        Receipt
                      </span>
                    </div>
                    <div className="text-[5.5px] font-bold text-slate-600 leading-tight truncate">
                      {selectedCup} · {currentTeaMeta.shortName}
                    </div>
                    <div className="text-[5px] font-bold text-slate-500 leading-tight truncate">
                      {sugarLevel || '70%'} · {currentIceMeta.short}
                    </div>
                    <div className="mt-0.5 pt-0.5 border-t border-dashed border-slate-200 text-[5.5px] font-extrabold text-emerald-600">
                      +5,000 Pack
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Step 7 Pack Hint Toast */}
      {packHint && step === 7 && !isBagPacked && (
        <div className="shrink-0 rounded-xl bg-mint-50 border border-mint-300 px-2.5 py-0.5 flex items-center justify-between gap-2 text-[9.5px] font-bold text-mint-900 shadow-xs">
          <span className="truncate">{packHint}</span>
          <button
            type="button"
            onClick={() => setPackHint(null)}
            className="text-mint-700 font-extrabold px-1 shrink-0"
          >
            OK
          </button>
        </div>
      )}

      {/* Locked Tea or Topping Unlock Condition Toast */}
      {lockedTeaHint && (
        <div className="shrink-0 rounded-xl bg-amber-50 border border-amber-300 px-2.5 py-1 flex items-center justify-between gap-2 text-[10px] font-bold text-amber-900 shadow-sm">
          <div className="flex items-center gap-1.5 min-w-0">
            <Lock className="w-3 h-3 text-amber-700 shrink-0" />
            <span className="truncate">
              <strong>{lockedTeaHint.name}:</strong>{' '}
              {lockedTeaHint.requirements?.length
                ? lockedTeaHint.requirements.map((r) => r.label).join(' · ')
                : lockedTeaHint.shortHint}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setLockedTeaHint(null)}
            className="text-amber-700 font-extrabold px-1 shrink-0"
          >
            OK
          </button>
        </div>
      )}

      {/* TIER 2 — ACTION CONTROL STRIP: Mobile h-[56px] (min-h-[42px] thumb targets) | Desktop h-[44px] */}
      <div className="h-[56px] md:h-[44px] shrink-0 rounded-2xl bg-white px-2 shadow-pixar-sm border-2 border-mint-200 flex items-center justify-between gap-1.5 overflow-hidden">
        {step === 1 && (
          <>
            {isMobileMode ? (
              <div className="flex-1 min-w-0 grid grid-cols-3 gap-1.5">
                {CUP_SIZES.map((c) => {
                  const active = selectedCup === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={outOfCups || sealingState !== 'idle'}
                      onClick={() => handleSelectCupFromRack(c.id)}
                      className={`min-h-[44px] rounded-xl px-2 py-1 text-xs font-extrabold border flex items-center justify-center gap-1 transition active:scale-95 ${
                        outOfCups
                          ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                          : active
                          ? 'bg-mint-500 text-white border-mint-600 shadow-xs'
                          : 'bg-cream-50 text-slate-700 border-cream-300'
                      }`}
                    >
                      <span>{c.id}</span>
                      <span className="text-[10px] opacity-80">{c.ml}ml</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="min-w-0">
                <div className="text-[11px] md:text-[10px] font-extrabold text-mint-800 truncate">
                  {selectedCup
                    ? `Cup ${selectedCup} (${currentCupMeta.ml}ml) staged on pad`
                    : 'Tap S / M / L cup on the left shelf rack'}
                </div>
                <div className="text-[9px] md:text-[8px] font-bold text-slate-400 truncate">
                  Cup stays locked in center circle while crafting
                </div>
              </div>
            )}
            <button
              type="button"
              disabled={!selectedCup}
              onClick={handleAdvanceStep}
              className={`shrink-0 min-h-[44px] md:min-h-0 rounded-xl px-3.5 md:px-3 py-2 md:py-1.5 font-display text-xs md:text-[11px] font-bold flex items-center gap-1 transition-all ${
                selectedCup
                  ? 'bg-mint-500 text-white border-b-2 border-mint-600 active:translate-y-0.5'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <span>Next: Tea</span>
              <ChevronRight className="w-4 h-4 md:w-3.5 md:h-3.5" />
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <div className="flex-1 min-w-0 flex items-center gap-1.5 md:gap-1 overflow-x-auto touch-pan-x snap-x thin-scroll py-0.5">
              {orderedTeas.map((flavor) => {
                const unlockStatus = evaluateTeaUnlockStatus(flavor, {
                  ...(progress || {}),
                  unlockedTeas,
                });
                const isLocked = !unlockStatus.isUnlocked;
                const active = selectedTea === flavor.id;
                const disabledByStock = outOfTea || outOfSyrup;

                if (isLocked) {
                  return (
                    <button
                      key={flavor.id}
                      type="button"
                      title={`${flavor.name} — ${unlockStatus.shortHint}`}
                      onClick={() => {
                        sound.playPop();
                        setLockedTeaHint({
                          name: flavor.name,
                          shortHint: unlockStatus.shortHint,
                          requirements: unlockStatus.requirements,
                        });
                      }}
                      className="shrink-0 snap-start min-h-[42px] md:min-h-0 rounded-xl md:rounded-lg py-1.5 md:py-1 px-2 md:px-1.5 text-[10px] md:text-[8px] font-extrabold border border-slate-200 bg-slate-100/90 text-slate-400 opacity-75 hover:opacity-95 flex items-center gap-1 transition"
                    >
                      <Lock className="w-2.5 h-2.5 shrink-0 text-slate-400" />
                      <span className="whitespace-nowrap">{flavor.shortName}</span>
                    </button>
                  );
                }

                return (
                  <button
                    key={flavor.id}
                    type="button"
                    disabled={disabledByStock}
                    onClick={() => {
                      setLockedTeaHint(null);
                      handleSelectTeaAndPour(flavor.id);
                    }}
                    className={`shrink-0 snap-start min-h-[42px] md:min-h-0 rounded-xl md:rounded-lg py-1.5 md:py-1 px-2.5 md:px-1.5 text-[11px] md:text-[8.5px] font-extrabold border flex items-center gap-1.5 md:gap-1 transition ${
                      disabledByStock
                        ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                        : active
                        ? 'border-slate-800 shadow-sm ring-1 ring-slate-500'
                        : 'border-cream-300 opacity-90 hover:opacity-100'
                    }`}
                    style={disabledByStock ? undefined : { backgroundColor: flavor.badgeBg }}
                  >
                    <span
                      className="w-2 h-2 md:w-1.5 md:h-1.5 rounded-full shrink-0 border border-white"
                      style={{ backgroundColor: flavor.liquidDark }}
                    />
                    <span className="whitespace-nowrap text-slate-800">{flavor.shortName}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-enter-self="true"
                disabled={!selectedTea || fillPct >= 100 || outOfTea || outOfSyrup}
                onPointerDown={startTopOffPour}
                onPointerUp={stopPouring}
                onPointerLeave={stopPouring}
                onPointerCancel={stopPouring}
                title="Hold to top off fill level"
                className={`min-h-[42px] md:min-h-0 rounded-xl md:rounded-lg px-2.5 md:px-1.5 py-1.5 md:py-1 text-[11px] md:text-[8.5px] font-extrabold border touch-none transition ${
                  !selectedTea || fillPct >= 100 || outOfTea || outOfSyrup
                    ? 'bg-slate-100 text-slate-300 border-slate-200 cursor-not-allowed'
                    : isPouring
                    ? 'bg-blush-500 text-white border-rose-600'
                    : 'bg-mint-50 text-mint-700 border-mint-300'
                }`}
              >
                +Pour
              </button>
              <button
                type="button"
                disabled={fillPct < 15}
                onClick={handleAdvanceStep}
                className={`min-h-[42px] md:min-h-0 rounded-xl px-2.5 md:px-2 py-1.5 md:py-1 font-display text-xs md:text-[10px] font-bold flex items-center gap-0.5 transition-all ${
                  fillPct >= 15
                    ? 'bg-blush-400 text-white border-b-2 border-blush-500 active:translate-y-0.5'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <span>{duoContext?.stage === 1 ? 'Done Q2' : 'Syrup'}</span>
                <ChevronRight className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className="flex-1 grid grid-cols-5 gap-1">
              {SUGAR_LEVELS.map((lvl) => {
                const active = sugarLevel === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => handleSelectSugar(lvl.id)}
                    className={`min-h-[42px] md:min-h-0 rounded-xl md:rounded-lg py-1 px-0.5 border text-center transition active:scale-95 flex items-center justify-center ${
                      active
                        ? 'bg-amber-100 border-amber-500 text-amber-900 shadow-xs'
                        : 'bg-cream-50 border-cream-200 text-slate-700'
                    }`}
                  >
                    <span className="font-display text-xs md:text-[9.5px] font-bold leading-none">
                      {lvl.short}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={!sugarLevel}
              onClick={handleAdvanceStep}
              className={`shrink-0 min-h-[42px] md:min-h-0 rounded-xl px-3 md:px-2.5 py-1.5 font-display text-xs md:text-[10.5px] font-bold flex items-center gap-0.5 transition-all ${
                sugarLevel
                  ? 'bg-mint-500 text-white border-b-2 border-mint-600 active:translate-y-0.5'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <span>Topping</span>
              <ChevronRight className="w-4 h-4 md:w-3.5 md:h-3.5" />
            </button>
          </>
        )}

        {step === 4 && (
          <>
            <div className="min-w-0">
              <div className="text-[11px] md:text-[10px] font-extrabold text-blush-600 truncate">
                Tap Topping Trays Below ({selectedToppings.length} selected)
              </div>
              <div className="text-[9px] md:text-[8px] font-bold text-slate-400 truncate">
                {selectedToppings.length > 0
                  ? selectedToppings
                      .map((id) => TOPPINGS.find((t) => t.id === id)?.name || id)
                      .join(', ')
                  : 'Optional · Click tray again to remove'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleAdvanceStep}
              className="shrink-0 min-h-[42px] md:min-h-0 rounded-xl px-3.5 md:px-3 py-1.5 font-display text-xs md:text-[10.5px] font-bold bg-mint-500 text-white border-b-2 border-mint-600 active:translate-y-0.5 flex items-center gap-0.5"
            >
              <span>{duoContext?.stage === 2 ? 'Done Q3' : 'Next: Ice'}</span>
              <ChevronRight className="w-4 h-4 md:w-3.5 md:h-3.5" />
            </button>
          </>
        )}

        {step === 5 && (
          <>
            <div className="flex-1 min-w-0 flex md:grid md:grid-cols-4 items-center gap-1 overflow-x-auto touch-pan-x snap-x thin-scroll py-0.5">
              {ICE_LEVELS.map((lvl) => {
                const active = iceLevel === lvl.id;
                const disabled = lvl.id !== 'none' && outOfIce;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleSelectIce(lvl.id)}
                    className={`shrink-0 snap-start min-h-[42px] md:min-h-0 rounded-xl md:rounded-lg py-1 px-2 md:px-0.5 border text-center transition flex items-center justify-center gap-1 md:gap-0.5 ${
                      disabled
                        ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                        : active
                        ? 'bg-sky-100 border-sky-500 text-sky-900 shadow-xs active:scale-95'
                        : 'bg-cream-50 border-cream-200 text-slate-700 active:scale-95'
                    }`}
                  >
                    {lvl.id === 'none' ? (
                      <Ban className="w-3.5 h-3.5 md:w-2.5 md:h-2.5 text-slate-400 shrink-0" />
                    ) : (
                      <Snowflake className="w-3.5 h-3.5 md:w-2.5 md:h-2.5 text-sky-500 shrink-0" />
                    )}
                    <span className="text-[10.5px] md:text-[8px] font-extrabold whitespace-nowrap">
                      {lvl.label}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={!iceLevel}
              onClick={handleAdvanceStep}
              className={`shrink-0 min-h-[42px] md:min-h-0 rounded-xl px-3 md:px-2.5 py-1.5 font-display text-xs md:text-[10.5px] font-bold flex items-center gap-0.5 transition-all ${
                iceLevel
                  ? 'bg-blush-400 text-white border-b-2 border-blush-500 active:translate-y-0.5'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <span>Seal</span>
              <ChevronRight className="w-4 h-4 md:w-3.5 md:h-3.5" />
            </button>
          </>
        )}

        {step === 6 && (
          <button
            type="button"
            disabled={sealingState !== 'idle'}
            onClick={handleSealLever}
            className={`w-full min-h-[42px] md:min-h-0 rounded-xl py-2 md:py-1.5 font-display text-xs font-bold border-b-2 shadow-sm transition-all flex items-center justify-center gap-1.5 ${
              sealingState === 'idle'
                ? 'bg-gradient-to-r from-blush-400 via-pink-400 to-blush-500 text-white border-rose-600 active:translate-y-0.5'
                : 'bg-mint-400 text-white border-mint-600'
            }`}
          >
            <ArrowDown className={`w-4 h-4 md:w-3.5 md:h-3.5 ${sealingState === 'idle' ? 'animate-bounce' : ''}`} />
            <span>
              {sealingState === 'idle'
                ? needsPack
                  ? 'Seal Cup & Pack Takeaway'
                  : 'Seal Cup & Serve'
                : sealingState === 'sealing'
                ? 'Sealing Poke Film...'
                : needsPack
                ? 'Sealed! Moving to Pack...'
                : 'Served!'}
            </span>
            <Sparkles className="w-4 h-4 md:w-3.5 md:h-3.5" />
          </button>
        )}

        {step === 7 && (
          <>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] md:text-[9.5px] font-extrabold text-mint-800 truncate flex items-center gap-1">
                {order.isBobaGo ? (
                  <Bike className="w-3.5 h-3.5 text-mint-600 shrink-0" />
                ) : (
                  <ShoppingBag className="w-3.5 h-3.5 text-mint-600 shrink-0" />
                )}
                <span className="truncate">
                  {isBagPacked
                    ? 'Packed in MintMilk Bag with Receipt!'
                    : hasPackedStraw
                    ? 'Tap MintMilk Paper Bag on middle shelf'
                    : 'Tap Straws box on middle shelf'}
                </span>
              </div>
              <div className="text-[9px] md:text-[8px] font-bold text-slate-400 truncate">
                {isBagPacked
                  ? '+5,000 Mint Coins takeaway pack bonus earned'
                  : hasPackedStraw
                  ? 'Bag cup + mint straw + order receipt (+5,000 bonus)'
                  : '1. Grab mint-striped straw · 2. Pack paper bag (+5k)'}
              </div>
            </div>
            <button
              type="button"
              data-testid="step7-pack-action-btn"
              disabled={isBagPacked}
              onClick={hasPackedStraw ? handlePackPaperBag : handleGrabMintStraw}
              className={`shrink-0 min-h-[42px] md:min-h-0 rounded-xl px-3 md:px-2.5 py-1.5 font-display text-xs md:text-[10px] font-bold border-b-2 shadow-sm flex items-center gap-1 transition-all ${
                isBagPacked
                  ? 'bg-emerald-500 text-white border-emerald-600'
                  : hasPackedStraw
                  ? 'bg-gradient-to-r from-blush-400 to-mint-500 text-white border-mint-600 active:translate-y-0.5'
                  : 'bg-mint-500 text-white border-mint-600 active:translate-y-0.5'
              }`}
            >
              {isBagPacked ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Packed +5k</span>
                </>
              ) : hasPackedStraw ? (
                <>
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>2. Pack Bag (+5k)</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>1. Grab Straw</span>
                </>
              )}
            </button>
          </>
        )}
      </div>

      {/* TIER 3 — TOPPING TRAYS: Big Thumb-Friendly 5x3 Mobile (h-58px) | Symmetrical 8x2 Desktop (h-44px) */}
      <div
        className={`rounded-2xl bg-gradient-to-b from-mint-50 via-cream-100 to-oak-200/45 p-1.5 md:p-1 border-2 shadow-inner shrink-0 transition-all ${
          step === 4
            ? 'border-blush-400 ring-2 ring-blush-200/80'
            : 'border-cream-300'
        }`}
      >
        <div className="grid grid-cols-5 md:grid-cols-8 gap-1.5 md:gap-1">
          {TOPPINGS.map((top) => {
            const topStatus = evaluateToppingUnlockStatus(top, {
              ...(progress || {}),
              unlockedToppings,
            });
            const isUnlocked = topStatus.isUnlocked;
            const active = selectedToppings.includes(top.id);
            const canTap =
              isUnlocked &&
              step === 4 &&
              sealingState === 'idle' &&
              !outOfToppings &&
              (active || selectedToppings.length < totalToppingsStock);

            return (
              <button
                key={top.id}
                type="button"
                aria-label={isUnlocked ? top.name : `${top.name} (${topStatus.badgeText})`}
                aria-pressed={active}
                title={isUnlocked ? top.name : `${top.name} · ${topStatus.shortHint}`}
                disabled={isUnlocked ? !canTap : false}
                onClick={() => {
                  if (!isUnlocked) {
                    sound.playPop();
                    setLockedTeaHint({
                      name: top.name,
                      shortHint: topStatus.shortHint,
                      requirements: topStatus.requirements,
                    });
                    return;
                  }
                  setLockedTeaHint(null);
                  handleToggleTopping(top.id);
                }}
                className={`relative h-[58px] md:h-[44px] rounded-xl p-1 md:p-0.5 border transition-all flex flex-col items-center justify-between overflow-hidden ${
                  !isUnlocked
                    ? 'bg-slate-100/90 border-slate-200/90 opacity-60 hover:opacity-80 cursor-pointer'
                    : active
                    ? 'bg-gradient-to-b from-blush-50 to-mint-50 border-blush-400 ring-1.5 ring-mint-400 shadow-sm -translate-y-0.5'
                    : canTap
                    ? 'bg-white/95 border-cream-200 shadow-xs hover:border-mint-300 active:scale-95 cursor-pointer'
                    : 'bg-white/85 border-cream-200/80 cursor-default'
                }`}
              >
                {active && (
                  <span className="absolute top-0 right-0 z-20 w-3.5 h-3.5 rounded-bl-lg bg-gradient-to-r from-mint-500 to-blush-500 text-white flex items-center justify-center shadow-xs">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}

                <img
                  src={top.trayImage}
                  alt={top.name}
                  className={`w-full h-[34px] md:h-[28px] object-contain pointer-events-none ${
                    !isUnlocked ? 'grayscale-[40%] opacity-55' : ''
                  }`}
                />

                {isUnlocked ? (
                  <span className="w-full text-center text-[7.5px] md:text-[6.5px] font-extrabold text-slate-700 leading-none truncate px-0.5">
                    {top.name}
                  </span>
                ) : (
                  <span className="w-full bg-slate-800/80 text-white text-[5.8px] md:text-[5.5px] font-extrabold py-0.5 px-0.5 rounded-b-lg inline-flex items-center justify-center gap-0.5 leading-none whitespace-nowrap">
                    <Lock className="w-2 h-2 shrink-0" />
                    <span className="truncate">{topStatus.badgeText}</span>
                  </span>
                )}
              </button>
            );
          })}

          {/* Desktop 16th slot filler for symmetrical 8x2 grid */}
          <div className="hidden md:flex h-[44px] rounded-xl p-0.5 border border-dashed border-mint-300 bg-white/75 flex-col items-center justify-center text-center pointer-events-none">
            <Layers className="w-3 h-3 text-mint-600" />
            <span className="text-[6px] font-extrabold text-mint-800 leading-tight mt-0.5 whitespace-nowrap">
              {totalToppingsStock} Left
            </span>
          </div>
        </div>
      </div>
      </div>

      {/* MOBILE PINNED BOTTOM SERVE / NEXT CTA (min-height 48px + pb-6 on parent shell) */}
      {isMobileMode && (
        <div className="shrink-0 pt-1 w-full max-w-full">
          <button
            type="button"
            data-testid="mobile-counter-primary-btn"
            disabled={mobilePrimaryConfig.disabled}
            onClick={mobilePrimaryConfig.onClick}
            className={`w-full min-h-[48px] rounded-2xl px-4 py-3 font-display text-base font-extrabold border-b-4 shadow-pixar-sm flex items-center justify-center gap-2 transition-all ${
              mobilePrimaryConfig.disabled
                ? 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
                : mobilePrimaryConfig.variant === 'blush'
                ? 'bg-gradient-to-r from-blush-400 via-pink-400 to-blush-500 text-white border-rose-600 active:translate-y-0.5'
                : 'bg-gradient-to-r from-mint-400 to-mint-500 text-white border-mint-600 active:translate-y-0.5'
            }`}
          >
            {step >= 6 ? <Sparkles className="w-5 h-5 shrink-0" /> : null}
            <span>{mobilePrimaryConfig.label}</span>
            {step < 6 ? <ChevronRight className="w-5 h-5 shrink-0" /> : null}
          </button>
        </div>
      )}
    </div>
  );
}
