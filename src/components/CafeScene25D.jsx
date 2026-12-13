import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  Volume2,
  VolumeX,
  Settings,
  BookOpen,
  Bike,
  Trophy,
  Coins,
  Award,
  AlertCircle,
  AlertTriangle,
  XCircle,
  Star,
  ShoppingBag,
  Users,
  Check,
  Eye,
  Menu,
  X,
  Maximize2,
  Minimize2,
  Palette,
  Lock,
  Sparkles,
  Heart,
  Music,
  Armchair,
  FlipHorizontal2,
  Copy,
  RotateCcw,
  RefreshCw,
  Smartphone,
  Monitor,
} from 'lucide-react';
import PokeCat from './PokeCat';
import CustomerAvatar from './CustomerAvatar';
import TableBobaCup from './TableBobaCup';
import { CUSTOMERS, CUSTOMER_PROFILES } from '../data/customers';
import {
  CAFE_THEMES,
  DEFAULT_THEME_ID,
  evaluateThemeUnlock,
  getThemeById,
} from '../data/cafeThemes';
import { formatCoins } from '../config/pricingConfig';
import { resolveAvatarUrl } from '../utils/avatars';
import { sound } from '../utils/sound';
import {
  resolveCustomerOrderImg,
  resolveCustomerSitImg,
  handleCustomerOrderImgError,
  handleCustomerSitImgError,
} from '../utils/customerSprites';
import { getRankInfo } from '../utils/storage';

// Exact 2.5D Seat & Tabletop Cup Anchors aligned to the 2 painted round tables in `public/themes/cafe-bg-*.png`:
// - Table 1: Left 2-Seat Pink Round Table (2 seats + 2 cups)
// - Table 2: Right 4-Seat Mint-Pink Round Table (4 seats + 4 cups)
// Table 3 is intentionally omitted so no guest ever floats in the open center floor.
const SEAT_CALIBRATION_STORAGE_KEY = 'mintmilk_seat_calibration_v2';

// Auto-discover Shipper Jayden sprite from `public/characters/` (matches `jayden` or `shipper`)
const discoveredCharacterFiles = import.meta.glob(
  '/public/characters/*.{png,webp,jpg,jpeg,PNG,WEBP,JPG,JPEG}',
  { eager: true, query: '?url', import: 'default' }
);

const SHIPPER_JAYDEN_IMG = (() => {
  const keys = Object.keys(discoveredCharacterFiles).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );
  const matched = keys.find((k) => /jayden|shipper/i.test(k.split('/').pop() || ''));
  return matched ? matched.replace(/^\/public\//i, '/') : '/characters/shipper-jayden.png';
})();

const DEFAULT_POKE_POS = { left: 51.5, top: 31.5, zIndex: 14 };
const DEFAULT_JAYDEN_POS = { left: 89, top: 39.5, zIndex: 8, flipX: false };

const PANORAMIC_TABLE_SEATS = {
  1: [
    { left: 9, bottom: 16, zIndex: 22, flipX: false, cupLeft: 18.5, cupBottom: 27.5, cupZIndex: 24 },
    { left: 24.5, bottom: 16.5, zIndex: 22, flipX: false, cupLeft: 24, cupBottom: 26.5, cupZIndex: 24 },
  ],
  2: [
    { left: 80, bottom: 21.5, zIndex: 18, flipX: true, cupLeft: 73.5, cupBottom: 26, cupZIndex: 25 },
    { left: 65, bottom: 23, zIndex: 18, flipX: false, cupLeft: 76, cupBottom: 26, cupZIndex: 25 },
    { left: 80, bottom: 13, zIndex: 24, flipX: false, cupLeft: 73.5, cupBottom: 30, cupZIndex: 25 },
    { left: 66.5, bottom: 14, zIndex: 24, flipX: false, cupLeft: 77.5, cupBottom: 33, cupZIndex: 25 },
  ],
};

function cloneDefaultSeats() {
  return {
    1: PANORAMIC_TABLE_SEATS[1].map((s) => ({ ...s })),
    2: PANORAMIC_TABLE_SEATS[2].map((s) => ({ ...s })),
  };
}

function loadSavedSeatCalibration() {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(SEAT_CALIBRATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    const poke =
      parsed.poke && typeof parsed.poke.left === 'number' && typeof parsed.poke.top === 'number'
        ? { ...DEFAULT_POKE_POS, ...parsed.poke }
        : { ...DEFAULT_POKE_POS };

    const jayden =
      parsed.jayden &&
      typeof parsed.jayden.left === 'number' &&
      typeof parsed.jayden.top === 'number'
        ? {
            ...DEFAULT_JAYDEN_POS,
            ...parsed.jayden,
            flipX: typeof parsed.jayden.flipX === 'boolean' ? parsed.jayden.flipX : DEFAULT_JAYDEN_POS.flipX,
          }
        : { ...DEFAULT_JAYDEN_POS };

    const seats = cloneDefaultSeats();
    for (const tNum of [1, 2]) {
      const savedArr = parsed.tables?.[tNum] || parsed.tables?.[String(tNum)];
      if (Array.isArray(savedArr)) {
        seats[tNum] = seats[tNum].map((def, idx) => {
          const s = savedArr[idx];
          if (!s || typeof s !== 'object') return def;
          return {
            ...def,
            left: typeof s.left === 'number' ? s.left : def.left,
            bottom: typeof s.bottom === 'number' ? s.bottom : def.bottom,
            zIndex: typeof s.zIndex === 'number' ? s.zIndex : def.zIndex,
            flipX: typeof s.flipX === 'boolean' ? s.flipX : def.flipX,
            cupLeft: typeof s.cupLeft === 'number' ? s.cupLeft : def.cupLeft,
            cupBottom: typeof s.cupBottom === 'number' ? s.cupBottom : def.cupBottom,
            cupZIndex: typeof s.cupZIndex === 'number' ? s.cupZIndex : def.cupZIndex,
          };
        });
      }
    }
    return { poke, jayden, seats };
  } catch {
    return null;
  }
}

// Interactive Decor Hotspots mapped over key panoramic background details.
// Clicking any zone clones & clips the background via `clip-path: inset(...)` to spring-bounce (1.12x / 450ms),
// emits 6 floating Lucide icon particles (Sparkles, Heart, Music), plays a soft chime, and pops a short English toast.
const INTERACTIVE_BG_ZONES = [
  {
    id: 'signboard',
    label: 'MintMilk Boba Signboard',
    left: 38,
    top: 12,
    width: 24,
    height: 12,
    message: 'Fresh Boba Aroma!',
    iconKind: 'sparkles',
    zIndex: 11,
  },
  {
    id: 'lamp_left',
    label: 'Left Pendant Lamp',
    left: 33,
    top: 8,
    width: 8,
    height: 18,
    message: 'Cozy Mint Vibes!',
    iconKind: 'sparkles',
    zIndex: 11,
  },
  {
    id: 'lamp_right',
    label: 'Right Pendant Lamp',
    left: 67,
    top: 8,
    width: 8,
    height: 18,
    message: 'Warm Pastel Glow!',
    iconKind: 'music',
    zIndex: 11,
  },
  {
    id: 'lucky_cat',
    label: 'Lucky Cat on Self-Learning Shelf',
    left: 18,
    top: 22,
    width: 10,
    height: 14,
    message: 'Poke says Meow!',
    iconKind: 'heart',
    zIndex: 19,
  },
  {
    id: 'left_plant',
    label: 'Left Entrance Plant & Frame',
    left: 0,
    top: 18,
    width: 9,
    height: 45,
    message: 'Fresh Mint Leaves!',
    iconKind: 'sparkles',
    zIndex: 11,
  },
  {
    id: 'right_seasonal',
    label: 'Right Side Seasonal Decor Spot',
    left: 76,
    top: 22,
    width: 22,
    height: 42,
    message: 'Seasonal Café Magic!',
    iconKind: 'heart',
    zIndex: 11,
  },
  {
    id: 'vase_left',
    label: 'Left Table Flower Vase',
    left: 17.5,
    bottom: 25,
    width: 6,
    height: 8,
    message: 'Blooming Pastel Bouquet!',
    iconKind: 'heart',
    zIndex: 25,
  },
  {
    id: 'vase_right',
    label: 'Right Table Flower Vase',
    left: 73,
    bottom: 25,
    width: 6,
    height: 8,
    message: 'Sweet Floral Scent!',
    iconKind: 'sparkles',
    zIndex: 26,
  },
];

const PARTICLE_OFFSETS = [
  { dx: -26, dy: -46, rot: -18, delay: 0, color: 'text-blush-400 fill-blush-300' },
  { dx: -12, dy: -56, rot: 12, delay: 45, color: 'text-amber-400 fill-amber-300' },
  { dx: 0, dy: -62, rot: -8, delay: 80, color: 'text-mint-500 fill-mint-300' },
  { dx: 14, dy: -54, rot: 16, delay: 35, color: 'text-pink-400 fill-pink-300' },
  { dx: 28, dy: -44, rot: 22, delay: 95, color: 'text-amber-400 fill-amber-200' },
  { dx: 6, dy: -48, rot: -14, delay: 130, color: 'text-blush-500 fill-blush-300' },
];

function getZoneRectPct(zone) {
  const top = zone.top !== undefined ? zone.top : Math.max(0, 100 - zone.bottom - zone.height);
  return {
    left: zone.left,
    top,
    width: zone.width,
    height: zone.height,
    rightInset: Math.max(0, 100 - (zone.left + zone.width)),
    bottomInset: Math.max(0, 100 - (top + zone.height)),
    centerX: zone.left + zone.width / 2,
    centerY: top + zone.height / 2,
  };
}

const PANORAMIC_TABLE_COIN_ANCHORS = {
  1: { left: '20.5%', top: '61%' },
  2: { left: '76.5%', top: '59%' },
};

export const SEAT_ANCHORS = PANORAMIC_TABLE_SEATS;

// Full-capacity sample guests for "Preview Full Café" inspection (2 + 4 = 6 seats)
const PREVIEW_SAMPLE_TEAS = [
  'caramel',
  'matcha',
  'pink',
  'taro',
  'mango',
  'mint',
];
const PREVIEW_SEAT_SLOTS = [
  { tableNum: 1, seatIndex: 0 },
  { tableNum: 1, seatIndex: 1 },
  { tableNum: 2, seatIndex: 0 },
  { tableNum: 2, seatIndex: 1 },
  { tableNum: 2, seatIndex: 2 },
  { tableNum: 2, seatIndex: 3 },
];

function buildSampleGuestsForOffset(offset = 0) {
  const total = CUSTOMER_PROFILES.length || 1;
  return PREVIEW_SEAT_SLOTS.map((slot, idx) => {
    const profileIdx = (offset + idx) % total;
    const profile = CUSTOMER_PROFILES[profileIdx];
    const teaId = PREVIEW_SAMPLE_TEAS[(offset + idx) % PREVIEW_SAMPLE_TEAS.length];
    return {
      id: `preview-${slot.tableNum}-${slot.seatIndex}-${profile.id}`,
      tableNum: slot.tableNum,
      seatIndex: slot.seatIndex,
      customerId: profile.id,
      sitImg: profile.sitImg,
      teaId,
      pearlVariant: idx % 3 === 2 ? 'white' : 'black',
      stars: 3,
      coins: 45,
    };
  });
}

function formatSampleRangeLabel(offset = 0, total = 20) {
  if (total <= 0) return '0 / 0';
  const count = Math.min(6, total);
  const start = (offset % total) + 1;
  const end = start + count - 1;
  if (end <= total) {
    return `${start}–${end} / ${total}`;
  }
  const wrappedEnd = end - total;
  return `${start}–${total}, 1–${wrappedEnd} / ${total}`;
}

const PREVIEW_FULL_GUESTS = buildSampleGuestsForOffset(0);

export default function CafeScene25D({
  progress,
  isMobileMode = false,
  isSmallScreen = false,
  forceMobilePreview = false,
  onToggleMobilePreview,
  currentOrder,
  duoCupIdx = 0,
  duoCompletedCups = [null, null],
  lastResult = null,
  studyGrade,
  studyUnits,
  phase,
  pokeMood,
  seatedGuests,
  previewFullCafe = false,
  onTogglePreviewFullCafe,
  previewThemeId = null,
  onChangePreviewTheme,
  onExitThemePreview,
  onBuyTheme,
  onApplyTheme,
  leavingGuest,
  floatingTip,
  orderIndex,
  ordersPerDay,
  bobaGoOrder,
  bobaGoTimeLeft,
  bobaGoIsLate = false,
  bobaGoGraceLeft = 15,
  bobaGoCancelNotice = null,
  onOpenPractice,
  onOpenShop,
  onOpenBobaGo,
  onOpenNotebook,
  onOpenLeaderboard,
  onToggleSound,
  onOpenSettings,
  onOpenHowToPlay,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSceneExpanded, setMobileSceneExpanded] = useState(false);
  const [bobaGoArriving, setBobaGoArriving] = useState(false);
  const [bobaGoBellCount, setBobaGoBellCount] = useState(0);
  const prevBobaGoOrderIdRef = useRef(null);

  // Interactive "Adjust Seat" calibration mode (default OFF; persisted to localStorage)
  const [adjustSeats, setAdjustSeats] = useState(false);
  const [sampleOffset, setSampleOffset] = useState(0);
  const [pokePos, setPokePos] = useState(() => loadSavedSeatCalibration()?.poke || { ...DEFAULT_POKE_POS });
  const [jaydenPos, setJaydenPos] = useState(
    () => loadSavedSeatCalibration()?.jayden || { ...DEFAULT_JAYDEN_POS }
  );
  const [seatPositions, setSeatPositions] = useState(
    () => loadSavedSeatCalibration()?.seats || cloneDefaultSeats()
  );
  const [copiedCoords, setCopiedCoords] = useState(false);
  const dragTargetRef = useRef(null);

  // Auto-save seat, Poke & Jayden coordinates + flipX to localStorage
  useEffect(() => {
    try {
      if (typeof window === 'undefined') return;
      window.localStorage.setItem(
        SEAT_CALIBRATION_STORAGE_KEY,
        JSON.stringify({ poke: pokePos, jayden: jaydenPos, tables: seatPositions })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [pokePos, jaydenPos, seatPositions]);

  // Pointer drag handler when Adjust Seat is active
  useEffect(() => {
    if (!adjustSeats) {
      dragTargetRef.current = null;
      return undefined;
    }

    const roundHalf = (val) => Math.round(val * 2) / 2;
    const clampPct = (val) => Math.max(0, Math.min(100, val));

    const handlePointerMove = (e) => {
      const target = dragTargetRef.current;
      const frame = sceneFrameRef.current;
      if (!target || !frame) return;
      const rect = frame.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const leftPct = roundHalf(clampPct(((e.clientX - rect.left) / rect.width) * 100));
      const topPct = roundHalf(clampPct(((e.clientY - rect.top) / rect.height) * 100));
      const bottomPct = roundHalf(clampPct(((rect.bottom - e.clientY) / rect.height) * 100));

      if (target.kind === 'poke') {
        setPokePos((prev) => ({ ...prev, left: leftPct, top: topPct }));
      } else if (target.kind === 'jayden') {
        setJaydenPos((prev) => ({ ...prev, left: leftPct, top: topPct }));
      } else if (target.kind === 'seat') {
        setSeatPositions((prev) => {
          const next = { ...prev, [target.tableNum]: [...prev[target.tableNum]] };
          next[target.tableNum][target.seatIndex] = {
            ...next[target.tableNum][target.seatIndex],
            left: leftPct,
            bottom: bottomPct,
          };
          return next;
        });
      } else if (target.kind === 'cup') {
        setSeatPositions((prev) => {
          const next = { ...prev, [target.tableNum]: [...prev[target.tableNum]] };
          next[target.tableNum][target.seatIndex] = {
            ...next[target.tableNum][target.seatIndex],
            cupLeft: leftPct,
            cupBottom: bottomPct,
          };
          return next;
        });
      }
    };

    const handlePointerUp = () => {
      dragTargetRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [adjustSeats]);

  const startDragCalibration = (e, target) => {
    if (!adjustSeats) return;
    e.preventDefault();
    e.stopPropagation();
    dragTargetRef.current = target;
  };

  const toggleSeatFlip = (e, tableNum, seatIndex) => {
    e.preventDefault();
    e.stopPropagation();
    sound.playPop();
    setSeatPositions((prev) => {
      const next = { ...prev, [tableNum]: [...prev[tableNum]] };
      next[tableNum][seatIndex] = {
        ...next[tableNum][seatIndex],
        flipX: !next[tableNum][seatIndex].flipX,
      };
      return next;
    });
  };

  const toggleJaydenFlip = (e) => {
    e.preventDefault();
    e.stopPropagation();
    sound.playPop();
    setJaydenPos((prev) => ({
      ...prev,
      flipX: !prev.flipX,
    }));
  };

  const handleResetCalibration = () => {
    sound.playPop();
    setPokePos({ ...DEFAULT_POKE_POS });
    setJaydenPos({ ...DEFAULT_JAYDEN_POS });
    setSeatPositions(cloneDefaultSeats());
    try {
      window.localStorage.removeItem(SEAT_CALIBRATION_STORAGE_KEY);
      window.localStorage.removeItem('mintmilk_seat_calibration_v1');
    } catch {
      // Ignore storage errors
    }
  };

  const handleCopyConfig = async () => {
    const payload = {
      poke: { left: pokePos.left, top: pokePos.top, zIndex: pokePos.zIndex },
      jayden: {
        left: jaydenPos.left,
        top: jaydenPos.top,
        zIndex: jaydenPos.zIndex,
        flipX: Boolean(jaydenPos.flipX),
      },
      tables: {
        1: seatPositions[1].map((s) => ({
          left: s.left,
          bottom: s.bottom,
          zIndex: s.zIndex,
          flipX: s.flipX,
          cupLeft: s.cupLeft,
          cupBottom: s.cupBottom,
          cupZIndex: s.cupZIndex,
        })),
        2: seatPositions[2].map((s) => ({
          left: s.left,
          bottom: s.bottom,
          zIndex: s.zIndex,
          flipX: s.flipX,
          cupLeft: s.cupLeft,
          cupBottom: s.cupBottom,
          cupZIndex: s.cupZIndex,
        })),
      },
    };
    const formatted = JSON.stringify(payload, null, 2);
    try {
      await navigator.clipboard.writeText(formatted);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = formatted;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    sound.playPop();
    setCopiedCoords(true);
    setTimeout(() => setCopiedCoords(false), 1800);
  };

  // Interactive Background Decor Effects (spring clip-path bounce + particles + toast)
  const [decorEffects, setDecorEffects] = useState([]);
  const decorEffectTimersRef = useRef([]);

  useEffect(() => {
    const timers = decorEffectTimersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, []);

  const triggerInteractiveDecor = (zone) => {
    if (adjustSeats) return;
    const isSoundOn = progress?.soundEnabled !== false;
    sound.setEnabled(isSoundOn);
    if (isSoundOn) {
      sound.playChime();
    }
    const uid = `${zone.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const rect = getZoneRectPct(zone);
    setDecorEffects((prev) => [...prev.slice(-4), { uid, zone, rect }]);
    const timer = setTimeout(() => {
      setDecorEffects((prev) => prev.filter((item) => item.uid !== uid));
    }, 980);
    decorEffectTimersRef.current.push(timer);
  };

  const isFocusPhase =
    phase === 'ORDER_QUIZ' || phase === 'CRAFTING' || phase === 'BOBAGO_CRAFT';

  // Reset manual expand whenever phase changes cleanly (e.g. entering Quiz/Crafting auto-collapses on Mobile)
  useEffect(() => {
    setMobileSceneExpanded(false);
  }, [phase, currentOrder?.orderId]);

  // Play warm "Ding-Dong!" café doorbell & pulse the BobaGo Pickup window only when a pending BobaGo order arrives
  useEffect(() => {
    const nextOrderId =
      bobaGoOrder && bobaGoOrder.status === 'pending' ? bobaGoOrder.orderId : null;
    if (!nextOrderId) {
      prevBobaGoOrderIdRef.current = null;
      setBobaGoArriving(false);
      return undefined;
    }
    if (prevBobaGoOrderIdRef.current !== nextOrderId) {
      prevBobaGoOrderIdRef.current = nextOrderId;
      setBobaGoArriving(true);
      const isSoundOn = progress?.soundEnabled !== false;
      sound.setEnabled(isSoundOn);
      if (isSoundOn) {
        const played = sound.playBobaGoBell();
        if (played) {
          setBobaGoBellCount((c) => c + 1);
        }
      }
      const timer = setTimeout(() => setBobaGoArriving(false), 1600);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [bobaGoOrder?.orderId, progress?.soundEnabled]);

  const isCompactMobile = isFocusPhase && !mobileSceneExpanded && !previewFullCafe && !previewThemeId;

  // Measure the live café frame for responsive mini boba cup scaling
  const sceneFrameRef = useRef(null);
  const [frameSize, setFrameSize] = useState(null);
  useLayoutEffect(() => {
    const el = sceneFrameRef.current;
    if (!el) return undefined;
    const update = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width > 0 && height > 0) {
        setFrameSize((prev) =>
          prev && Math.abs(prev.width - width) < 0.5 && Math.abs(prev.height - height) < 0.5
            ? prev
            : { width, height }
        );
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [previewFullCafe, previewThemeId, isCompactMobile]);

  const rankInfo = getRankInfo(progress.exp);
  const avatarUrl = resolveAvatarUrl(progress.avatar);
  const activeCustomer = currentOrder ? CUSTOMERS[currentOrder.customerId] : null;
  const ownedThemes = Array.isArray(progress.ownedThemes)
    ? Array.from(new Set([DEFAULT_THEME_ID, ...progress.ownedThemes]))
    : [DEFAULT_THEME_ID];
  const ownedThemeSet = new Set(ownedThemes);
  const activeThemeId = progress.activeTheme || DEFAULT_THEME_ID;
  const displayedThemeId = previewThemeId || activeThemeId;
  const displayedTheme = getThemeById(displayedThemeId);
  const showThemePreviewBar = Boolean(previewFullCafe || previewThemeId);
  const displayedThemeUnlock = evaluateThemeUnlock(displayedTheme, progress);
  const isDisplayedThemeOwned = ownedThemeSet.has(displayedTheme.id);
  const isDisplayedThemeActive = activeThemeId === displayedTheme.id;
  const canBuyDisplayedTheme =
    !isDisplayedThemeOwned &&
    displayedThemeUnlock.isUnlocked &&
    progress.coins >= displayedTheme.price;

  const mistakesCount = (progress.mistakes || []).length;
  const hasPendingBobaGo = Boolean(bobaGoOrder && bobaGoOrder.status === 'pending');
  const showJayden = hasPendingBobaGo || Boolean(adjustSeats);
  const isViewingBobaGo =
    phase === 'BOBAGO_BRIEF' || phase === 'BOBAGO_CRAFT' || phase === 'BOBAGO_REVIEW';
  const readyDuoCup = currentOrder?.isDuo ? duoCompletedCups?.[0] : null;
  const showFreshInStoreCup =
    phase === 'SERVE_RESULT' && lastResult && !lastResult.outOfStock && lastResult.stars > 0;

  const activeGrade = currentOrder?.grade || studyGrade || 10;
  const activeUnit = currentOrder?.unit || (studyUnits || [1])[0] || 1;
  const mobileProgressText =
    progress.mode === 'season'
      ? `D${progress.currentDay} · ${Math.min(orderIndex + 1, ordersPerDay)}/${ordersPerDay}`
      : `D${progress.currentDay} · Endless`;

  const statusPill = isViewingBobaGo
    ? 'BobaGo Delivery'
    : phase === 'MORNING_TOPIC'
    ? 'Study Focus'
    : phase === 'MORNING_SUPPLY'
    ? 'Morning Market'
    : phase === 'MENU_UNLOCK'
    ? 'New Stock'
    : progress.mode === 'season'
    ? `Order ${Math.min(orderIndex + 1, ordersPerDay)}/${ordersPerDay}`
    : 'Open Shop';

  const dayUnitPill =
    progress.mode === 'endless'
      ? `ENDLESS · G${activeGrade} · U${activeUnit}`
      : phase === 'MORNING_TOPIC' || phase === 'MORNING_SUPPLY' || phase === 'MENU_UNLOCK'
      ? `Day ${progress.currentDay} · G${studyGrade || 10} · U${(studyUnits || [1]).join(',')}`
      : `Day ${progress.currentDay} · G${activeGrade} · U${activeUnit}`;

  return (
    <section
      className="relative w-full overflow-hidden select-none border-b-4 border-oak-400/50 bg-mint-50 flex flex-col shrink-0"
    >
      {/* MOBILE HUD (Shown on real Mobile <768px OR when Force Mobile Preview is active) */}
      <header
        className={`relative z-30 items-center justify-between gap-1 min-h-[44px] px-1.5 py-0.5 bg-gradient-to-b from-slate-900/40 via-slate-900/20 to-transparent text-white shrink-0 ${
          isMobileMode ? 'flex' : 'hidden'
        }`}
      >
        {/* Left: Avatar + Short Name + Compact Grade/Unit Pill */}
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Student profile"
          className="flex items-center gap-1 rounded-full bg-white/95 pl-1 pr-1.5 py-0.5 text-slate-800 shadow-pixar-sm border border-mint-200 active:scale-95 transition-transform min-w-0"
        >
          <img
            src={avatarUrl}
            alt={progress.playerName}
            className="w-6 h-6 sm:w-7 sm:h-7 rounded-full object-cover border-2 border-blush-300 shadow-sm shrink-0"
          />
          <span className="text-[10.5px] font-extrabold font-display text-slate-800 max-w-[52px] truncate">
            {progress.playerName}
          </span>
          <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-mint-100 text-mint-800 shrink-0 whitespace-nowrap leading-none">
            G{activeGrade}·U{activeUnit}
          </span>
        </button>

        {/* Center: Compact Progress Badge */}
        <div className="rounded-full bg-blush-400/95 px-2 py-1 text-[9.5px] font-extrabold tracking-wide text-white shadow-sm border border-white/60 whitespace-nowrap shrink-0 leading-none">
          {mobileProgressText}
        </div>

        {/* Right: Mint Coins + Quick Help Button + Menu Drawer Toggle */}
        <div className="flex items-center gap-1 shrink-0">
          <div
            title="Mint Coins"
            className="flex items-center gap-0.5 rounded-full bg-amber-100/95 px-1.5 py-1 text-[10px] font-extrabold text-amber-900 shadow-pixar-sm border border-amber-300 leading-none"
          >
            <Coins className="w-3 h-3 text-amber-600 shrink-0" />
            <span>{formatCoins(progress.coins, true)}</span>
            {progress.loanDebt > 0 && (
              <span className="text-[8.5px] font-extrabold text-rose-600 ml-0.5">
                (-{formatCoins(progress.loanDebt, true)})
              </span>
            )}
          </div>
          <button
            type="button"
            data-testid="mobile-how-to-play-btn"
            onClick={() => onOpenHowToPlay?.()}
            aria-label="Hướng dẫn"
            title="Hướng dẫn"
            className="min-w-[44px] min-h-[44px] rounded-full bg-white/95 text-mint-700 shadow-pixar-sm border border-mint-300 flex items-center justify-center text-sm font-extrabold active:scale-90 transition-transform"
          >
            <span aria-hidden="true">❓</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Open Café Menu"
            aria-expanded={mobileMenuOpen}
            className="relative min-w-[44px] min-h-[44px] rounded-full bg-white/95 text-slate-700 shadow-pixar-sm border border-mint-200 flex items-center justify-center active:scale-90 transition-transform"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            {!mobileMenuOpen && mistakesCount > 0 && (
              <span className="absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 border border-white" />
            )}
          </button>
        </div>
      </header>

      {/* MOBILE MENU POPOVER DRAWER */}
      {mobileMenuOpen && isMobileMode && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[1px] flex justify-end items-start pt-12 px-2.5"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-[248px] rounded-2xl bg-white border-2 border-mint-300 shadow-2xl p-2 space-y-1.5 animate-customer-sit"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-2 py-1 border-b border-cream-200">
              <span className="text-xs font-extrabold text-mint-800">Café Menu</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close Café Menu"
                className="w-7 h-7 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenShop?.();
              }}
              className="w-full min-h-[44px] rounded-xl px-3 bg-mint-50 hover:bg-mint-100 text-mint-800 font-bold text-xs flex items-center gap-2.5 text-left active:scale-[0.98]"
            >
              <ShoppingBag className="w-4 h-4 text-mint-600 shrink-0" />
              <span>Shop &amp; Decor</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenNotebook?.();
              }}
              className="w-full min-h-[44px] rounded-xl px-3 bg-blush-50 hover:bg-blush-100 text-blush-700 font-bold text-xs flex items-center justify-between text-left active:scale-[0.98]"
            >
              <span className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4 text-blush-600 shrink-0" />
                <span>Mistake Notebook</span>
              </span>
              {mistakesCount > 0 && (
                <span className="rounded-full bg-rose-500 text-white text-[10px] font-extrabold px-1.5 py-0.5">
                  {mistakesCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenLeaderboard?.();
              }}
              className="w-full min-h-[44px] rounded-xl px-3 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs flex items-center gap-2.5 text-left active:scale-[0.98]"
            >
              <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
              <span>Achievements</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onTogglePreviewFullCafe?.();
              }}
              aria-pressed={previewFullCafe}
              className={`w-full min-h-[44px] rounded-xl px-3 font-bold text-xs flex items-center justify-between text-left active:scale-[0.98] ${
                previewFullCafe
                  ? 'bg-blush-500 text-white'
                  : 'bg-cream-50 hover:bg-cream-100 text-slate-700'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Eye className="w-4 h-4 shrink-0" />
                <span>Preview Full Café</span>
              </span>
              <span className="text-[10px] font-extrabold uppercase">
                {previewFullCafe ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSound?.()}
              className="w-full min-h-[44px] rounded-xl px-3 bg-cream-50 hover:bg-cream-100 text-slate-700 font-bold text-xs flex items-center justify-between text-left active:scale-[0.98]"
            >
              <span className="flex items-center gap-2.5">
                {progress.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-mint-600 shrink-0" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <span>Sound Effects</span>
              </span>
              <span className="text-[10px] font-extrabold uppercase">
                {progress.soundEnabled ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenHowToPlay?.();
              }}
              className="w-full min-h-[44px] rounded-xl px-3 bg-cream-50 hover:bg-mint-50 text-mint-800 border border-mint-200 font-bold text-xs flex items-center gap-2.5 text-left active:scale-[0.98]"
            >
              <span aria-hidden="true" className="text-sm leading-none shrink-0">❓</span>
              <span>Hướng dẫn</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenSettings?.();
              }}
              className="w-full min-h-[44px] rounded-xl px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-2.5 text-left active:scale-[0.98]"
            >
              <Settings className="w-4 h-4 text-slate-600 shrink-0" />
              <span>Settings</span>
            </button>
          </div>
        </div>
      )}

      {/* DESKTOP HUD (Shown when not in Mobile Mode) */}
      <header
        className={`relative z-30 items-center justify-between gap-1 px-1.5 pt-1.5 pb-1 bg-gradient-to-b from-slate-900/35 via-slate-900/15 to-transparent text-white ${
          isMobileMode ? 'hidden' : 'flex'
        }`}
      >
        {/* Left: Student Profile Pill */}
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Student profile"
          className="flex items-center gap-1 rounded-2xl bg-white/95 pl-1 pr-1.5 py-0.5 text-slate-800 shadow-pixar-sm border border-mint-200 active:scale-95 transition-transform shrink-0"
        >
          <div className="relative shrink-0">
            <img
              src={avatarUrl}
              alt={progress.playerName}
              className="w-6 h-6 rounded-full object-cover border-2 border-blush-300 shadow-sm"
            />
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-mint-500 text-white flex items-center justify-center border border-white shadow-sm">
              <Award className="w-2 h-2" />
            </span>
          </div>
          <div className="text-left leading-tight">
            <div className="flex items-center gap-0.5">
              <span className="text-[9.5px] font-extrabold font-display text-slate-800 max-w-[54px] truncate">
                {progress.playerName}
              </span>
              <span className="text-[7.5px] font-bold px-1 py-0.2 rounded bg-mint-100 text-mint-700 shrink-0">
                {progress.classCode}
              </span>
            </div>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="text-[7.5px] font-bold text-blush-500 whitespace-nowrap">
                {rankInfo.current.name}
              </span>
              <div className="w-3.5 h-1 bg-slate-200 rounded-full overflow-hidden shrink-0">
                <div
                  className="h-full bg-mint-400 transition-all duration-500"
                  style={{ width: `${rankInfo.pct}%` }}
                />
              </div>
            </div>
          </div>
        </button>

        {/* Center: Day · Grade · Unit Badge */}
        <div className="flex flex-col items-center min-w-0">
          <div className="rounded-full bg-blush-400/95 px-2 py-0.5 text-[8px] font-extrabold tracking-wide text-white shadow-sm border border-white/60 whitespace-nowrap">
            {dayUnitPill}
          </div>
          <span className="mt-0.5 rounded-full bg-white/95 px-2 py-0.5 text-[7.5px] font-extrabold text-blush-600 shadow-sm whitespace-nowrap">
            {statusPill}
          </span>
        </div>

        {/* Right: Mint Coins, How To Play, Shop & Decor, Notebook, Leaderboard, Sound & Settings */}
        <div className="flex items-center justify-end gap-0.5 flex-wrap min-w-0">
          <div className="flex flex-col items-end">
            <div
              title="Mint Coins"
              className="flex items-center gap-0.5 rounded-full bg-amber-100/95 px-1.5 py-0.5 text-[8px] font-extrabold text-amber-800 shadow-pixar-sm border border-amber-300"
            >
              <Coins className="w-2.5 h-2.5 text-amber-600 shrink-0" />
              <span>{formatCoins(progress.coins, true)}</span>
            </div>
            {progress.loanDebt > 0 && (
              <span className="text-[7px] font-extrabold bg-rose-500 text-white px-1 rounded-full -mt-1 shadow">
                -{formatCoins(progress.loanDebt, true)}
              </span>
            )}
          </div>
          <button
            type="button"
            data-testid="how-to-play-btn"
            onClick={() => onOpenHowToPlay?.()}
            aria-label="Hướng dẫn"
            title="Hướng dẫn cách chơi"
            className="rounded-full bg-cream-50/95 px-1.5 py-0.5 text-[8px] font-extrabold text-mint-800 shadow-pixar-sm border border-mint-300 inline-flex items-center gap-0.5 whitespace-nowrap active:scale-90 transition-transform"
          >
            <span aria-hidden="true">❓</span>
            <span>Hướng dẫn</span>
          </button>
          {!isSmallScreen && onToggleMobilePreview && (
            <button
              type="button"
              data-testid="toggle-mobile-preview-btn"
              onClick={onToggleMobilePreview}
              aria-label={forceMobilePreview ? 'Switch to Desktop View' : 'Switch to Mobile View'}
              title={forceMobilePreview ? 'Switch to Desktop View' : 'Preview Mobile View'}
              className="rounded-full bg-white/95 px-1.5 py-0.5 text-[8px] font-extrabold text-mint-700 shadow-pixar-sm border border-mint-300 inline-flex items-center gap-0.5 active:scale-90 transition-transform"
            >
              {forceMobilePreview ? (
                <>
                  <Monitor className="w-2.5 h-2.5 shrink-0" />
                  <span>Desktop</span>
                </>
              ) : (
                <>
                  <Smartphone className="w-2.5 h-2.5 shrink-0" />
                  <span>Mobile</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onTogglePreviewFullCafe}
            aria-label="Preview Full Café"
            aria-pressed={previewFullCafe}
            title="Preview Full Café (All 3 Tables & 12 Seats)"
            className={`rounded-full p-1 shadow-pixar-sm border active:scale-90 transition-all ${
              previewFullCafe
                ? 'bg-blush-500 text-white border-white ring-2 ring-blush-300'
                : 'bg-white/95 text-blush-500 border-blush-200'
            }`}
          >
            <Eye className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onOpenShop}
            aria-label="Shop and Decor"
            title="Shop & Decor"
            className="rounded-full bg-white/95 p-1 text-mint-600 shadow-pixar-sm border border-mint-200 active:scale-90 transition-transform"
          >
            <ShoppingBag className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onOpenNotebook}
            aria-label="Poke's Mistake Notebook"
            title="Poke's Mistake Notebook"
            className="relative rounded-full bg-white/95 p-1 text-blush-600 shadow-pixar-sm active:scale-90 transition-transform"
          >
            <BookOpen className="w-3 h-3" />
            {mistakesCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[12px] h-[12px] rounded-full bg-rose-500 text-white text-[7.5px] font-extrabold flex items-center justify-center px-0.5 border border-white shadow">
                {mistakesCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenLeaderboard}
            aria-label="Class Leaderboard"
            title="Class Leaderboard"
            className="rounded-full bg-white/95 p-1 text-amber-500 shadow-pixar-sm active:scale-90 transition-transform"
          >
            <Trophy className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={progress.soundEnabled ? 'Mute sound' : 'Unmute sound'}
            className="rounded-full bg-white/90 p-1 text-slate-700 shadow-pixar-sm active:scale-90 transition-transform"
          >
            {progress.soundEnabled ? (
              <Volume2 className="w-3 h-3" />
            ) : (
              <VolumeX className="w-3 h-3 text-slate-400" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Profile and shop settings"
            className="rounded-full bg-white/90 p-1 text-slate-700 shadow-pixar-sm active:scale-90 transition-transform"
          >
            <Settings className="w-3 h-3" />
          </button>
        </div>
      </header>

      {/* SEASONAL THEME PREVIEW BAR (Shown when Preview Full Café or live Theme Preview is active) */}
      {showThemePreviewBar && (
        <div
          data-testid="theme-preview-bar"
          className="relative z-30 shrink-0 bg-gradient-to-r from-mint-50 via-white to-blush-50 border-b border-mint-200 px-1.5 py-1 flex items-center justify-between gap-1 flex-wrap shadow-xs"
        >
          <div className="flex items-center gap-1 flex-wrap">
            {CAFE_THEMES.map((theme) => {
              const selected = displayedTheme.id === theme.id;
              const owned = ownedThemeSet.has(theme.id);
              return (
                <button
                  key={theme.id}
                  type="button"
                  data-testid={`preview-theme-${theme.id}`}
                  onClick={() => {
                    sound.playPop();
                    onChangePreviewTheme?.(theme.id);
                  }}
                  className={`rounded-full px-2 py-0.5 text-[8.5px] font-extrabold border transition inline-flex items-center gap-0.5 whitespace-nowrap active:scale-95 ${
                    selected
                      ? 'bg-blush-500 text-white border-blush-600 shadow-xs'
                      : owned
                      ? 'bg-mint-50 text-mint-800 border-mint-300 hover:border-blush-300'
                      : 'bg-white text-slate-600 border-cream-300 hover:border-blush-300'
                  }`}
                >
                  <Palette className="w-2.5 h-2.5 shrink-0" />
                  <span>{theme.name}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isDisplayedThemeOwned && !isDisplayedThemeActive && (
              <button
                type="button"
                onClick={() => onApplyTheme?.(displayedTheme.id)}
                className="rounded-full bg-mint-500 text-white px-2 py-0.5 text-[8.5px] font-extrabold border border-mint-600 inline-flex items-center gap-0.5 whitespace-nowrap active:scale-95"
              >
                <Check className="w-2.5 h-2.5 shrink-0" />
                <span>Apply</span>
              </button>
            )}
            {!isDisplayedThemeOwned &&
              (displayedThemeUnlock.isUnlocked ? (
                <button
                  type="button"
                  disabled={!canBuyDisplayedTheme}
                  onClick={() => onBuyTheme?.(displayedTheme.id)}
                  className={`rounded-full px-2 py-0.5 text-[8.5px] font-extrabold border inline-flex items-center gap-0.5 whitespace-nowrap ${
                    canBuyDisplayedTheme
                      ? 'bg-amber-400 text-white border-amber-500 active:scale-95'
                      : 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
                  }`}
                >
                  <Coins className="w-2.5 h-2.5 shrink-0" />
                  <span>Buy · {formatCoins(displayedTheme.price, true)}</span>
                </button>
              ) : (
                <span className="rounded-full bg-slate-100 text-slate-500 px-2 py-0.5 text-[8.5px] font-extrabold border border-slate-300 inline-flex items-center gap-0.5 whitespace-nowrap">
                  <Lock className="w-2.5 h-2.5 shrink-0" />
                  <span>{displayedThemeUnlock.requirementText}</span>
                </span>
              ))}
            <button
              type="button"
              onClick={() => onOpenShop?.()}
              className="rounded-full bg-white text-mint-800 px-2 py-0.5 text-[8.5px] font-extrabold border border-mint-300 inline-flex items-center gap-0.5 whitespace-nowrap active:scale-95"
            >
              <ShoppingBag className="w-2.5 h-2.5 shrink-0" />
              <span>Shop</span>
            </button>
            <button
              type="button"
              data-testid="exit-preview-btn"
              onClick={() => {
                if (previewThemeId) onExitThemePreview?.();
                if (previewFullCafe) onTogglePreviewFullCafe?.();
              }}
              title="Exit Preview"
              aria-label="Exit Preview"
              className="rounded-full bg-blush-500 text-white px-2 py-0.5 text-[8.5px] font-extrabold border border-blush-600 inline-flex items-center gap-0.5 whitespace-nowrap active:scale-95"
            >
              <X className="w-2.5 h-2.5 shrink-0" />
              <span>Exit</span>
            </button>
          </div>
        </div>
      )}

      {/* 2.5D PANORAMIC CAFÉ STAGE: Locked 16:10 Aspect Ratio + Full-Image Backdrop + Aligned Interactive Layers */}
      <div className="w-full max-w-full overflow-x-auto overflow-y-hidden thin-scroll bg-mint-50">
      <div
        ref={sceneFrameRef}
        data-testid="cafe-scene-frame"
        data-active-theme={displayedTheme.id}
        className="aspect-[16/10] w-full min-w-[360px] md:min-w-0 max-w-[1100px] mx-auto relative overflow-hidden bg-mint-50"
        onClick={() => {
          if (isCompactMobile) setMobileSceneExpanded(true);
        }}
      >
        {/* Full-Image Panoramic Theme Layers (object-fill inside locked 16:10 frame = zero cropping) */}
        {CAFE_THEMES.map((theme) => {
          const isCurrent = theme.id === displayedTheme.id;
          return (
            <img
              key={theme.id}
              src={theme.image}
              alt={`${theme.name} Café Theme`}
              draggable={false}
              aria-hidden={!isCurrent}
              className={`absolute inset-0 w-full h-full object-fill transition-opacity duration-500 pointer-events-none select-none ${
                isCurrent ? 'opacity-100 z-[1]' : 'opacity-0 z-0'
              }`}
            />
          );
        })}

        {/* Mobile Tap-to-Expand / Collapse Pill during Quiz & Crafting */}
        {isFocusPhase && !previewFullCafe && !previewThemeId && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMobileSceneExpanded((v) => !v);
            }}
            aria-label={isCompactMobile ? 'Expand Café View' : 'Collapse Café View'}
            className="md:hidden absolute right-1.5 bottom-1.5 z-30 rounded-full bg-white/95 border border-mint-300 px-2 py-1 text-[9.5px] font-extrabold text-mint-800 shadow-sm flex items-center gap-1 active:scale-95"
          >
            {isCompactMobile ? (
              <>
                <Maximize2 className="w-3 h-3 text-blush-500" />
                <span>Expand</span>
              </>
            ) : (
              <>
                <Minimize2 className="w-3 h-3 text-mint-600" />
                <span>Focus Mode</span>
              </>
            )}
          </button>
        )}

        {/* COMPACT ADJUST SEAT TOOLBAR (Desktop Only: hidden in Mobile Mode; Default OFF for clean stage) */}
        {!isMobileMode && (
        <div
          data-testid="adjust-seat-controls"
          className="hidden md:flex absolute right-1.5 bottom-1.5 z-[38] items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          {adjustSeats && (
            <>
              <button
                type="button"
                data-testid="cycle-sample-guests-btn"
                onClick={() => {
                  sound.playPop();
                  const total = Math.max(1, CUSTOMER_PROFILES.length);
                  setSampleOffset((prev) => (prev + 6) % total);
                }}
                title="Cycle through all 20 customers on the 6 chairs"
                className="rounded-full bg-blush-500 hover:bg-blush-600 text-white px-2 py-0.5 text-[8.5px] font-extrabold border border-white/80 shadow-md inline-flex items-center gap-1 whitespace-nowrap active:scale-95 transition"
              >
                <RefreshCw className="w-2.5 h-2.5 shrink-0" />
                <span>
                  Cycle Guests ({formatSampleRangeLabel(sampleOffset, CUSTOMER_PROFILES.length)})
                </span>
              </button>
              <button
                type="button"
                data-testid="copy-config-btn"
                onClick={handleCopyConfig}
                className="rounded-full bg-mint-500 text-white px-2 py-0.5 text-[8.5px] font-extrabold border border-white/80 shadow-md inline-flex items-center gap-0.5 whitespace-nowrap active:scale-95 transition"
              >
                {copiedCoords ? (
                  <>
                    <Check className="w-2.5 h-2.5 shrink-0" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-2.5 h-2.5 shrink-0" />
                    <span>Copy Config</span>
                  </>
                )}
              </button>
              <button
                type="button"
                title="Reset seat coordinates to default"
                onClick={handleResetCalibration}
                className="rounded-full bg-white/95 text-slate-600 p-1 text-[8.5px] font-extrabold border border-slate-300 shadow-md inline-flex items-center justify-center active:scale-95 transition"
              >
                <RotateCcw className="w-2.5 h-2.5 shrink-0" />
              </button>
            </>
          )}
          <button
            type="button"
            data-testid="toggle-adjust-seat"
            aria-pressed={adjustSeats}
            onClick={() => {
              sound.playPop();
              setAdjustSeats((v) => !v);
            }}
            className={`rounded-full px-2 py-0.5 text-[8.5px] font-extrabold border shadow-md inline-flex items-center gap-1 whitespace-nowrap active:scale-95 transition ${
              adjustSeats
                ? 'bg-slate-900 text-white border-blush-300 ring-2 ring-blush-300/60'
                : 'bg-white/90 text-slate-700 border-mint-300 hover:bg-mint-50 hover:text-mint-800'
            }`}
          >
            <Armchair className="w-2.5 h-2.5 shrink-0" />
            <span>Adjust Seat</span>
          </button>
        </div>
        )}

        {/* INTERACTIVE BACKGROUND DECOR HOTSPOTS (Disabled during Adjust Seat mode) */}
        {!adjustSeats &&
          INTERACTIVE_BG_ZONES.map((zone) => {
            const rect = getZoneRectPct(zone);
            return (
              <button
                key={zone.id}
                type="button"
                data-testid={`decor-hotspot-${zone.id}`}
                aria-label={zone.label}
                title={zone.label}
                onClick={(e) => {
                  e.stopPropagation();
                  triggerInteractiveDecor(zone);
                }}
                style={{
                  left: `${rect.left}%`,
                  top: `${rect.top}%`,
                  width: `${rect.width}%`,
                  height: `${rect.height}%`,
                  zIndex: zone.zIndex,
                }}
                className="absolute rounded-xl cursor-pointer focus:outline-none bg-transparent hover:bg-white/10 transition-colors"
              />
            );
          })}

        {/* CLONED CLIP-PATH SPRING BOUNCE + FLOATING PARTICLES & TOASTS FOR CLICKED DECOR */}
        {decorEffects.map(({ uid, zone, rect }) => {
          const ParticleIcon =
            zone.iconKind === 'heart'
              ? Heart
              : zone.iconKind === 'music'
              ? Music
              : Sparkles;
          return (
            <React.Fragment key={uid}>
              {/* Cloned theme backdrop clipped to exact zone for seamless 450ms spring scale (1.12x) */}
              <img
                src={displayedTheme.image}
                alt=""
                aria-hidden="true"
                draggable={false}
                style={{
                  clipPath: `inset(${rect.top}% ${rect.rightInset}% ${rect.bottomInset}% ${rect.left}% round 12px)`,
                  transformOrigin: `${rect.centerX}% ${rect.centerY}%`,
                }}
                className="absolute inset-0 w-full h-full object-fill z-[19] pointer-events-none select-none animate-decor-spring drop-shadow-[0_4px_10px_rgba(244,114,182,0.4)]"
              />

              {/* 6 Floating Lucide Icon Particles */}
              <div
                style={{ left: `${rect.centerX}%`, top: `${rect.centerY}%` }}
                className="absolute z-[34] pointer-events-none"
              >
                {PARTICLE_OFFSETS.map((p, idx) => (
                  <span
                    key={`${uid}-p-${idx}`}
                    style={{
                      '--dx': `${p.dx}px`,
                      '--dy': `${p.dy}px`,
                      '--rot': `${p.rot}deg`,
                      animationDelay: `${p.delay}ms`,
                    }}
                    className="absolute left-0 top-0 animate-decor-particle"
                  >
                    <ParticleIcon className={`w-3.5 h-3.5 drop-shadow-sm ${p.color}`} />
                  </span>
                ))}
              </div>

              {/* Short Pastel English Message Bubble */}
              <div
                style={{
                  left: `${Math.min(86, Math.max(14, rect.centerX))}%`,
                  top: `${Math.max(10, rect.top - 2)}%`,
                }}
                className="absolute z-[35] pointer-events-none animate-decor-toast rounded-full bg-white/95 border-2 border-blush-300 px-2 py-0.5 text-[9px] font-extrabold text-mint-800 shadow-md inline-flex items-center gap-1 whitespace-nowrap"
              >
                <ParticleIcon className="w-2.5 h-2.5 text-blush-500 shrink-0" />
                <span>{zone.message}</span>
              </div>
            </React.Fragment>
          );
        })}

        {/* TRANSPARENT INTERACTIVE HOTSPOT LEFT (left: 5%, top: 24%, width: 22%, height: 38%, zIndex: 18): SELF-LEARNING CORNER */}
        <button
          type="button"
          data-testid="self-learning-hotspot"
          onClick={onOpenPractice}
          title="Open Self-Learning Corner"
          aria-label="Open Self-Learning Corner"
          style={{ left: '5%', top: '24%', width: '22%', height: '38%', zIndex: 18 }}
          className="group absolute rounded-2xl cursor-pointer focus:outline-none border-2 border-transparent hover:border-mint-300/80 hover:bg-mint-100/10 hover:shadow-[0_0_16px_rgba(110,231,183,0.45)] transition-all active:scale-[0.99]"
        />

        {/* POKE BARISTA BEHIND CENTER COUNTER (left: 49.5%, top: 29.5%, height: 15%, zIndex: 14) */}
        <div
          data-testid="poke-barista-anchor"
          onPointerDown={(e) => startDragCalibration(e, { kind: 'poke' })}
          style={{
            left: `${pokePos.left}%`,
            top: `${pokePos.top}%`,
            height: '15%',
            zIndex: adjustSeats ? 35 : pokePos.zIndex,
          }}
          className={`absolute -translate-x-1/2 flex flex-col items-center justify-end overflow-visible pointer-events-auto ${
            adjustSeats
              ? 'cursor-grab active:cursor-grabbing ring-2 ring-dashed ring-blush-500 rounded-xl bg-blush-200/20 px-1'
              : ''
          }`}
        >
          <div className="h-full overflow-hidden flex items-start justify-center">
            <PokeCat
              mood={pokeMood}
              className="relative z-10 h-[132%]"
              imgClassName="h-full w-auto max-w-[44px] drop-shadow-[0_2px_4px_rgba(30,60,55,0.2)]"
              showShadow={false}
            />
          </div>
          {adjustSeats && (
            <span className="absolute top-full mt-0.5 rounded bg-slate-900/90 text-white px-1 py-0.5 text-[6px] font-extrabold whitespace-nowrap shadow">
              Poke ({pokePos.left}%, t{pokePos.top}%)
            </span>
          )}
        </div>

        {/* PICK UP HERE SHELF OVERLAY (In-Store Ready Cups & Duo Cup 1 Holding Tray) */}
        {(readyDuoCup || showFreshInStoreCup) && (
          <div
            style={{ left: '70.5%', top: '38%' }}
            className="absolute -translate-x-1/2 z-[18] flex flex-col items-center pointer-events-none"
          >
            <div className="rounded-xl bg-white/95 border border-mint-400 shadow-sm px-1 py-0.5 flex flex-col items-center">
              <div className="flex items-center gap-0.5">
                {(readyDuoCup
                  ? [readyDuoCup.teaId]
                  : lastResult?.isDuo
                  ? [lastResult.cup1TeaId || 'mint', lastResult.teaId || 'pink']
                  : [lastResult?.teaId || 'mint']
                ).map((tId, idx) => (
                  <TableBobaCup
                    key={`pickup-cup-${idx}`}
                    teaId={tId}
                    scale={0.68}
                    testId={`pickup-boba-cup-${idx}`}
                  />
                ))}
              </div>
              <span className="mt-0.5 inline-flex items-center gap-0.5 text-[6px] font-extrabold text-mint-700 whitespace-nowrap leading-none">
                <Check className="w-2 h-2 text-mint-600 shrink-0" />
                <span>
                  {readyDuoCup
                    ? 'Cup 1/2 Held'
                    : lastResult?.isDuo
                    ? '2 Cups Ready'
                    : 'Ready!'}
                </span>
              </span>
            </div>
          </div>
        )}

        {/* SHIPPER JAYDEN STANDING INSIDE BOBAGO PICKUP WINDOW (Visible ONLY when a BobaGo order is pending OR Adjust Seat === true) */}
        {showJayden && (
          <div
            data-testid="bobago-shipper-jayden"
            role={!adjustSeats && hasPendingBobaGo ? 'button' : undefined}
            tabIndex={!adjustSeats && hasPendingBobaGo ? 0 : undefined}
            aria-label={!adjustSeats && hasPendingBobaGo ? 'Tap Jayden to accept BobaGo Delivery Order' : undefined}
            title={!adjustSeats && hasPendingBobaGo ? 'Tap Jayden to open BobaGo Delivery Order' : undefined}
            onPointerDown={(e) => startDragCalibration(e, { kind: 'jayden' })}
            onClick={(e) => {
              if (adjustSeats) return;
              if (hasPendingBobaGo) {
                e.stopPropagation();
                onOpenBobaGo?.();
              }
            }}
            onKeyDown={(e) => {
              if (!adjustSeats && hasPendingBobaGo && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onOpenBobaGo?.();
              }
            }}
            style={{
              left: `${jaydenPos.left}%`,
              top: `${jaydenPos.top}%`,
              height: '22%',
              transform: 'translateX(-50%)',
              zIndex: adjustSeats ? 35 : hasPendingBobaGo ? 22 : jaydenPos.zIndex,
            }}
            className={`group absolute flex flex-col items-center justify-end overflow-visible animate-customer-enter ${
              adjustSeats
                ? 'pointer-events-auto cursor-grab active:cursor-grabbing ring-2 ring-dashed ring-mint-500 rounded-xl bg-mint-200/20 px-1'
                : hasPendingBobaGo
                ? 'pointer-events-auto cursor-pointer px-1.5 rounded-2xl focus:outline-none active:scale-95 transition-transform'
                : 'pointer-events-none'
            }`}
          >
            {!adjustSeats && hasPendingBobaGo && (
              <div className="absolute -top-5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-0.5 pointer-events-none">
                {bobaGoIsLate ? (
                  <span
                    data-testid="bobago-late-badge"
                    className="rounded-full px-2 py-0.5 text-[7.5px] font-extrabold text-white border border-white shadow-md inline-flex items-center gap-1 whitespace-nowrap leading-none bg-rose-600 animate-pulse"
                  >
                    <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                    <span>Late! {bobaGoGraceLeft}s</span>
                  </span>
                ) : (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[7.5px] font-extrabold text-white border border-white shadow-md inline-flex items-center gap-1 whitespace-nowrap leading-none ${
                      bobaGoTimeLeft <= 10
                        ? 'bg-rose-500 animate-pulse'
                        : 'bg-gradient-to-r from-mint-500 to-blush-500 animate-bounce'
                    }`}
                  >
                    <Bike className="w-2.5 h-2.5 shrink-0" />
                    <span>New Order!</span>
                  </span>
                )}
              </div>
            )}
            <div
              className={`w-full h-full flex items-end justify-center pointer-events-none ${
                bobaGoArriving && !adjustSeats ? 'animate-bobago-arrive' : 'animate-guest-sway'
              }`}
            >
              <div
                style={{
                  transform: jaydenPos.flipX ? 'scaleX(-1)' : 'scaleX(1)',
                  width: '100%',
                  height: '100%',
                }}
                className="flex items-end justify-center"
              >
                <img
                  src={SHIPPER_JAYDEN_IMG}
                  alt="Shipper Jayden"
                  draggable={false}
                  onError={(e) => {
                    if (!e.currentTarget.dataset.jaydenFallback) {
                      e.currentTarget.dataset.jaydenFallback = '1';
                      e.currentTarget.src = '/characters/shipper-jayden.png';
                    }
                  }}
                  className={`h-full w-auto max-w-none object-contain object-bottom drop-shadow-[0_3px_6px_rgba(30,60,55,0.28)] transition ${
                    !adjustSeats && hasPendingBobaGo ? 'group-hover:brightness-105 group-hover:scale-[1.03]' : ''
                  }`}
                />
              </div>
            </div>
            {adjustSeats && (
              <>
                <button
                  type="button"
                  data-testid="flip-jayden-btn"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={toggleJaydenFlip}
                  title="Flip Jayden horizontal direction"
                  className="absolute -top-5 left-1/2 -translate-x-1/2 z-[45] rounded-full bg-blush-500 hover:bg-blush-600 text-white border border-white px-2 py-0.5 text-[7.5px] font-extrabold shadow-md inline-flex items-center gap-0.5 whitespace-nowrap cursor-pointer pointer-events-auto active:scale-95 transition"
                >
                  <FlipHorizontal2 className="w-2.5 h-2.5 shrink-0" />
                  <span>Flip</span>
                </button>
                <span className="absolute top-full mt-0.5 z-[40] rounded bg-slate-900/90 text-white px-1 py-0.5 text-[6px] font-extrabold whitespace-nowrap shadow pointer-events-none">
                  Jayden (BobaGo) ({jaydenPos.left}%, t{jaydenPos.top}%{jaydenPos.flipX ? ' · Flip' : ''})
                </span>
              </>
            )}
          </div>
        )}

        {/* BOBAGO PICKUP STATUS BADGE ON WINDOW SILL (Hidden completely unless BobaGo order is pending) */}
        {hasPendingBobaGo && (
          <div
            data-testid="bobago-pickup-window"
            data-bobago-active="true"
            data-bobago-arriving={bobaGoArriving ? 'true' : 'false'}
            data-bobago-bell-count={bobaGoBellCount}
            style={{ left: '83.5%', top: '52.5%', transform: 'translateX(-50%)', zIndex: 25 }}
            className={`absolute ${adjustSeats ? 'pointer-events-none' : ''}`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenBobaGo?.();
              }}
              aria-label="Go Pick Up BobaGo Order"
              title="Go Pick Up BobaGo Order"
              className={`group rounded-full px-2.5 py-1 border-2 border-white shadow-md cursor-pointer focus:outline-none active:scale-95 transition-all inline-flex items-center gap-1 whitespace-nowrap ${
                bobaGoIsLate
                  ? 'bg-rose-600 text-white animate-pulse'
                  : bobaGoTimeLeft <= 10
                  ? 'bg-rose-500 text-white animate-pulse'
                  : 'bg-gradient-to-r from-blush-500 to-mint-500 text-white hover:brightness-105'
              }`}
            >
              {bobaGoIsLate ? (
                <>
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span className="text-[8.5px] font-extrabold leading-none">Late! · Pick Up</span>
                  <span className="rounded-full bg-white/25 px-1.5 py-[1px] text-[7.5px] font-extrabold leading-none">
                    {bobaGoGraceLeft}s
                  </span>
                </>
              ) : (
                <>
                  <Bike className="w-3 h-3 shrink-0" />
                  <span className="text-[8.5px] font-extrabold leading-none">Jayden · Pick Up</span>
                  <span className="rounded-full bg-white/25 px-1.5 py-[1px] text-[7.5px] font-extrabold leading-none">
                    {bobaGoTimeLeft}s
                  </span>
                </>
              )}
            </button>
          </div>
        )}

        {/* BobaGo Auto-Cancel Notification Toast */}
        {bobaGoCancelNotice && (
          <div
            data-testid="bobago-cancel-notice"
            className="absolute left-1/2 top-2 -translate-x-1/2 z-[42] max-w-[92%] rounded-2xl bg-rose-600/95 text-white border-2 border-white px-3 py-1.5 shadow-xl flex items-center gap-1.5 text-[10px] font-extrabold pointer-events-none"
          >
            <XCircle className="w-4 h-4 shrink-0" />
            <span>{bobaGoCancelNotice}</span>
          </div>
        )}

        {/* FOREGROUND QUEUE: Standing Customer(s) in front of Center MintMilk Counter */}
        {currentOrder?.isDuo && currentOrder.cups?.length === 2 && (phase === 'ORDER_QUIZ' || phase === 'CRAFTING') && !leavingGuest ? (
          <div
            key={currentOrder.orderId}
            style={{ left: '48.5%', top: isCompactMobile ? '36%' : '47%' }}
            className="absolute -translate-x-1/2 z-[23] flex flex-col items-center animate-customer-enter pointer-events-none"
          >
            <div className="mb-0.5 flex flex-col items-center gap-0.5">
              <div className="rounded-full bg-blush-400 px-1.5 py-0.2 text-[6.5px] sm:text-[7px] font-extrabold text-white shadow border border-white flex items-center gap-0.5 whitespace-nowrap">
                <Users className="w-2.5 h-2.5 shrink-0" />
                <span>Duo Order · 2 Cups</span>
              </div>
              <div className="rounded-full bg-white/95 px-2 py-0.2 text-[7.5px] sm:text-[8px] font-extrabold text-slate-700 shadow border border-blush-200 whitespace-nowrap">
                {currentOrder.pairLabel}
              </div>
            </div>
            <div className="flex items-end justify-center">
              {currentOrder.cups.map((cupItem, cIdx) => {
                const isServingThis = duoCupIdx === cIdx;
                return (
                  <div
                    key={`${cupItem.customerId}-${cIdx}`}
                    className={`relative flex flex-col items-center transition-all ${
                      cIdx === 1 ? '-ml-3.5 mt-0.5 z-10' : 'z-20'
                    } ${isServingThis ? 'scale-[1.03]' : 'opacity-90'}`}
                  >
                    {cupItem.orderImg || CUSTOMERS[cupItem.customerId]?.orderImg ? (
                      <img
                        key={resolveCustomerOrderImg(cupItem.orderImg, cupItem.customerId)}
                        src={resolveCustomerOrderImg(cupItem.orderImg, cupItem.customerId)}
                        onError={handleCustomerOrderImgError}
                        alt={cupItem.customerName}
                        draggable={false}
                        className={`w-auto object-contain drop-shadow-md md:h-[82px] ${
                          isCompactMobile ? 'h-[52px]' : 'h-[72px]'
                        }`}
                      />
                    ) : (
                      <CustomerAvatar
                        customerId={cupItem.customerId}
                        mood={phase === 'CRAFTING' ? 'happy' : 'neutral'}
                        size={isCompactMobile ? 46 : 58}
                      />
                    )}
                  </div>
                );
              })}
            </div>
            <div className="w-20 h-1.5 rounded-full bg-amber-950/20 -mt-1 blur-[1px]" />
          </div>
        ) : activeCustomer && (phase === 'ORDER_QUIZ' || phase === 'CRAFTING') && !leavingGuest ? (
          <div
            key={currentOrder.orderId}
            style={{ left: '48.5%', top: isCompactMobile ? '38%' : '48%' }}
            className="absolute -translate-x-1/2 z-[23] flex flex-col items-center animate-customer-enter pointer-events-none"
          >
            <div className="mb-0.5 rounded-full bg-white/95 px-2 py-0.2 text-[7.5px] sm:text-[8px] font-extrabold text-slate-700 shadow border border-blush-200 flex items-center gap-0.5 whitespace-nowrap">
              <span>{activeCustomer.name}</span>
              {activeCustomer.coinMultiplier > 1 && (
                <Star className="w-2.5 h-2.5 text-amber-500 fill-amber-400" />
              )}
            </div>
            {currentOrder.orderImg || activeCustomer.orderImg ? (
              <img
                key={resolveCustomerOrderImg(
                  currentOrder.orderImg || activeCustomer.orderImg,
                  currentOrder.customerId
                )}
                src={resolveCustomerOrderImg(
                  currentOrder.orderImg || activeCustomer.orderImg,
                  currentOrder.customerId
                )}
                onError={handleCustomerOrderImgError}
                alt={activeCustomer.name}
                draggable={false}
                className={`w-auto object-contain drop-shadow-md md:h-[84px] ${
                  isCompactMobile ? 'h-[56px]' : 'h-[76px]'
                }`}
              />
            ) : (
              <CustomerAvatar
                customerId={currentOrder.customerId}
                mood={phase === 'CRAFTING' ? 'happy' : 'neutral'}
                size={isCompactMobile ? 48 : 64}
              />
            )}
            <div className="w-12 h-1.5 rounded-full bg-amber-950/20 -mt-1 blur-[1px]" />
          </div>
        ) : null}

        {/* Morning Supplier Ms. Khanh queuing in front of Center Order Counter */}
        {phase === 'MORNING_SUPPLY' && (
          <div
            style={{ left: '48.5%', top: '49%' }}
            className="absolute -translate-x-1/2 z-[23] flex flex-col items-center animate-customer-enter pointer-events-none"
          >
            <div className="mb-0.5 rounded-full bg-mint-100 px-2 py-0.2 text-[8px] font-extrabold text-mint-700 shadow border border-mint-300 whitespace-nowrap">
              Ms. Khanh
            </div>
            <CustomerAvatar customerId="mskhanh" mood="happy" size={62} />
          </div>
        )}

        {/* Leaving Customer (Out of Stock / Spoiled Drink) */}
        {leavingGuest && (
          <div
            style={{ left: '48.5%', top: '48%' }}
            className="absolute -translate-x-1/2 z-30 flex flex-col items-center transition-all duration-700 opacity-90 pointer-events-none"
          >
            <div className="mb-0.5 rounded-full bg-rose-500 px-2 py-0.5 text-[8px] font-bold text-white shadow flex items-center gap-1 whitespace-nowrap">
              <AlertCircle className="w-2.5 h-2.5" />
              <span>
                {leavingGuest.reason === 'out_of_stock' ? 'Out of stock' : 'Drink spoiled!'}
              </span>
            </div>
            {leavingGuest.cups?.length === 2 ? (
              <div className="flex items-end">
                {leavingGuest.cups.map((lc, idx) =>
                  lc.orderImg || CUSTOMERS[lc.customerId]?.orderImg ? (
                    <img
                      key={`${lc.customerId}-${idx}`}
                      src={resolveCustomerOrderImg(lc.orderImg, lc.customerId)}
                      onError={handleCustomerOrderImgError}
                      alt={lc.customerName}
                      draggable={false}
                      className={`h-[72px] sm:h-[80px] w-auto object-contain drop-shadow-md grayscale-[20%] ${
                        idx === 1 ? '-ml-3.5' : ''
                      }`}
                    />
                  ) : (
                    <CustomerAvatar
                      key={`${lc.customerId}-${idx}`}
                      customerId={lc.customerId}
                      mood={leavingGuest.reason === 'out_of_stock' ? 'meh' : 'angry'}
                      size={58}
                    />
                  )
                )}
              </div>
            ) : leavingGuest.orderImg || CUSTOMERS[leavingGuest.customerId]?.orderImg ? (
              <img
                src={resolveCustomerOrderImg(leavingGuest.orderImg, leavingGuest.customerId)}
                onError={handleCustomerOrderImgError}
                alt="Leaving customer"
                draggable={false}
                className="h-[76px] sm:h-[84px] w-auto object-contain drop-shadow-md grayscale-[20%]"
              />
            ) : (
              <CustomerAvatar
                customerId={leavingGuest.customerId}
                mood={leavingGuest.reason === 'out_of_stock' ? 'meh' : 'angry'}
                size={64}
              />
            )}
          </div>
        )}

        {/* SEATED GUESTS & MINI BOBA CUPS ALIGNED TO PAINTED ROUND TABLES (Left 2-Seat Pink & Right 4-Seat Mint-Pink) */}
        <div className={isCompactMobile ? 'hidden md:block' : ''}>
          {[1, 2].map((tableNum) => {
            const tableSeats = seatPositions[tableNum] || [];
            // In Adjust Seat mode, render the 6 cycled sample guests across all 6 chairs to inspect all 20 customers
            const activeGuestList = adjustSeats
              ? buildSampleGuestsForOffset(sampleOffset)
              : previewFullCafe
              ? PREVIEW_FULL_GUESTS
              : seatedGuests;
            const tableGuests = activeGuestList.filter((g) => g.tableNum === tableNum);
            const totalTableCoins = tableGuests.reduce((sum, g) => sum + (g.coins || 0), 0);
            const coinAnchor = PANORAMIC_TABLE_COIN_ANCHORS[tableNum];
            const responsiveCupScale =
              frameSize && frameSize.width > 0
                ? Math.max(0.72, Math.min(1.02, frameSize.width / 520))
                : 0.9;
            const tableFitFactor = tableNum === 2 ? 0.78 : 0.86;

            return (
              <React.Fragment key={`table-group-${tableNum}`}>
                {/* Reward Coins Pill above occupied table */}
                {tableGuests.length > 0 && !previewFullCafe && !adjustSeats && coinAnchor && (
                  <div
                    style={{ left: coinAnchor.left, top: coinAnchor.top }}
                    className="absolute -translate-x-1/2 z-[26] rounded-full bg-white/95 px-1.5 py-0.2 text-[7.5px] font-extrabold text-amber-600 shadow-sm border border-blush-200 flex items-center gap-0.5 whitespace-nowrap pointer-events-none"
                  >
                    <Coins className="w-2.5 h-2.5 text-amber-500" />
                    <span>+{formatCoins(totalTableCoins, true)}</span>
                  </div>
                )}

                {/* Seated Customers anchored to painted chairs */}
                {tableGuests.map((guest) => {
                  const seatIdx = guest.seatIndex % tableSeats.length;
                  const seat = tableSeats[seatIdx] || tableSeats[0];
                  const swayDelay = `${((tableNum * 2 + guest.seatIndex) % 5) * 0.45}s`;
                  return (
                    <div
                      key={guest.id || `${tableNum}-${guest.seatIndex}`}
                      data-testid="seated-guest"
                      data-seat-key={`${tableNum}-${guest.seatIndex}`}
                      data-customer-id={guest.customerId || ''}
                      onPointerDown={(e) =>
                        startDragCalibration(e, { kind: 'seat', tableNum, seatIndex: seatIdx })
                      }
                      style={{
                        left: `${seat.left}%`,
                        bottom: `${seat.bottom}%`,
                        zIndex: adjustSeats ? (seatIdx >= 2 ? 35 : 33) : seat.zIndex,
                        height: '24%',
                        transform: 'translateX(-50%)',
                      }}
                      className={`absolute flex flex-col items-center justify-end animate-customer-sit ${
                        adjustSeats
                          ? 'pointer-events-auto cursor-grab active:cursor-grabbing ring-2 ring-dashed ring-mint-500 rounded-xl bg-mint-200/20 px-0.5'
                          : 'pointer-events-none'
                      }`}
                    >
                      {/* Dedicated flip wrapper strictly separated from CSS animations */}
                      <div
                        style={{ animationDelay: swayDelay }}
                        className="w-full h-full flex items-end justify-center animate-guest-sway pointer-events-none"
                      >
                        <div
                          style={{
                            transform: seat.flipX ? 'scaleX(-1)' : 'scaleX(1)',
                            width: '100%',
                            height: '100%',
                          }}
                          className="flex items-end justify-center"
                        >
                          {guest.sitImg || CUSTOMERS[guest.customerId]?.sitImg ? (
                            <img
                              key={resolveCustomerSitImg(guest.sitImg, guest.customerId)}
                              src={resolveCustomerSitImg(guest.sitImg, guest.customerId)}
                              onError={handleCustomerSitImgError}
                              alt={`Seated customer ${guest.customerId || ''}`}
                              draggable={false}
                              className="h-full w-auto max-w-none object-contain drop-shadow-md"
                            />
                          ) : (
                            <CustomerAvatar
                              customerId={guest.customerId}
                              mood={guest.stars >= 2 ? 'happy' : 'meh'}
                              size={44}
                            />
                          )}
                        </div>
                      </div>

                      {adjustSeats && (
                        <>
                          <button
                            type="button"
                            data-testid={`flip-seat-${tableNum}-${seatIdx + 1}`}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                            }}
                            onClick={(e) => toggleSeatFlip(e, tableNum, seatIdx)}
                            title="Flip seat horizontal direction"
                            className="absolute -top-5 left-1/2 -translate-x-1/2 z-[45] rounded-full bg-blush-500 hover:bg-blush-600 text-white border border-white px-2 py-0.5 text-[7.5px] font-extrabold shadow-md inline-flex items-center gap-0.5 whitespace-nowrap cursor-pointer pointer-events-auto active:scale-95 transition"
                          >
                            <FlipHorizontal2 className="w-2.5 h-2.5 shrink-0" />
                            <span>Flip</span>
                          </button>
                          <span className="absolute top-full mt-0.5 z-[40] rounded bg-slate-900/90 text-white px-1 py-0.5 text-[6px] font-extrabold whitespace-nowrap shadow pointer-events-none">
                            T{tableNum}-S{seatIdx + 1} ({seat.left}%, {seat.bottom}%{seat.flipX ? ' · Flip' : ''})
                          </span>
                        </>
                      )}
                    </div>
                  );
                })}

                {/* 2.5D Mini Boba Cups anchored on painted marble tabletops */}
                {tableGuests.map((guest) => {
                  const seatIdx = guest.seatIndex % tableSeats.length;
                  const seat = tableSeats[seatIdx] || tableSeats[0];
                  return (
                    <div
                      key={`cup-${guest.id || guest.seatIndex}`}
                      data-testid="table-cup-slot"
                      data-seat-key={`${tableNum}-${guest.seatIndex}`}
                      onPointerDown={(e) =>
                        startDragCalibration(e, { kind: 'cup', tableNum, seatIndex: seatIdx })
                      }
                      style={{
                        left: `${seat.cupLeft}%`,
                        bottom: `${seat.cupBottom}%`,
                        zIndex: adjustSeats ? 36 : seat.cupZIndex || 24,
                        transform: 'translateX(-50%)',
                      }}
                      className={`absolute flex flex-col items-center ${
                        adjustSeats
                          ? 'pointer-events-auto cursor-grab active:cursor-grabbing ring-2 ring-dashed ring-amber-500 rounded-lg bg-amber-200/25 p-0.5'
                          : 'pointer-events-none'
                      }`}
                    >
                      <div className="flex flex-col items-center animate-customer-sit">
                        <TableBobaCup
                          teaId={guest.teaId || 'caramel'}
                          toppings={guest.toppings}
                          pearlVariant={guest.pearlVariant}
                          scale={responsiveCupScale * tableFitFactor}
                        />
                      </div>
                      {adjustSeats && (
                        <span className="absolute top-full mt-0.5 rounded bg-amber-950/90 text-amber-100 px-1 py-0.5 text-[5.5px] font-extrabold whitespace-nowrap shadow">
                          C{tableNum}-{seatIdx + 1} ({seat.cupLeft}%, {seat.cupBottom}%)
                        </span>
                      )}
                    </div>
                  );
                })}
              </React.Fragment>
            );
          })}
        </div>

        {/* Floating Tip Reward Toast */}
        {floatingTip && (
          <div
            key={floatingTip.id}
            style={{ left: '48.5%', top: '44%' }}
            className="absolute -translate-x-1/2 z-30 rounded-full bg-amber-400 px-3 py-1 text-xs font-extrabold text-white shadow-lg border-2 border-white animate-float-coin inline-flex items-center gap-1 whitespace-nowrap pointer-events-none"
          >
            <Coins className="w-3.5 h-3.5" />
            <span>
              +{formatCoins(floatingTip.coins, true)} · +{floatingTip.exp} EXP ({floatingTip.stars}
            </span>
            <Star className="w-3 h-3 fill-white" />
            <span>)</span>
          </div>
        )}
      </div>
      </div>
    </section>
  );
}
