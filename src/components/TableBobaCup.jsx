import React, { useId } from 'react';
import { TEA_FLAVORS } from '../types/game';

// Rich 2.5D liquid color palettes mapped by teaId (top meniscus, mid body, deep base)
const TEA_PALETTES = {
  caramel: { top: '#E8B888', mid: '#C98A55', deep: '#93582B', rimAccent: '#F9A8D4' },
  brownsugar: { top: '#EBC096', mid: '#CC8E5E', deep: '#824820', rimAccent: '#F9A8D4' },
  hojicha: { top: '#DEC4AA', mid: '#BE9B7B', deep: '#826043', rimAccent: '#7BE0C3' },
  jasmine: { top: '#E2F8C8', mid: '#BEE894', deep: '#7FB852', rimAccent: '#7BE0C3' },
  matcha: { top: '#BDF4BF', mid: '#86DF8C', deep: '#4FA958', rimAccent: '#F9A8D4' },
  mint: { top: '#AEF6E1', mid: '#72DEC0', deep: '#3CA98B', rimAccent: '#F9A8D4' },
  taro: { top: '#E2D4FE', mid: '#C4AEFA', deep: '#8F70DE', rimAccent: '#7BE0C3' },
  pink: { top: '#FDD0E8', mid: '#F89CC9', deep: '#DC5E99', rimAccent: '#7BE0C3' },
  rosetea: { top: '#FEC6CF', mid: '#FA8FA2', deep: '#DA4C6A', rimAccent: '#7BE0C3' },
  strawmatcha: { top: '#FCC8DC', mid: '#F29AB8', deep: '#64AF69', rimAccent: '#7BE0C3' },
  oolongpeach: { top: '#FED49E', mid: '#FBAB60', deep: '#DF7530', rimAccent: '#7BE0C3' },
  mango: { top: '#FEE89A', mid: '#F9C94E', deep: '#E09B20', rimAccent: '#F9A8D4' },
  butterflypea: { top: '#BFDBFD', mid: '#87B8FA', deep: '#4D7DE0', rimAccent: '#F9A8D4' },
};

function resolveTeaPalette(teaId) {
  if (teaId && TEA_PALETTES[teaId]) return TEA_PALETTES[teaId];
  const fallback = TEA_FLAVORS.find((t) => t.id === teaId);
  if (fallback) {
    return {
      top: '#FFFDF9',
      mid: fallback.liquidColor || '#C98A55',
      deep: fallback.liquidDark || '#93582B',
      rimAccent: '#7BE0C3',
    };
  }
  return TEA_PALETTES.caramel;
}

function resolvePearlPalette(toppings = [], pearlVariant = null) {
  const explicitWhite =
    pearlVariant === 'white' ||
    (Array.isArray(toppings) &&
      (toppings.includes('crystalboba') || toppings.includes('coconutjelly')) &&
      !toppings.includes('pearls'));

  if (explicitWhite) {
    return {
      fill: '#F8FAFC',
      core: '#E2E8F0',
      stroke: 'rgba(100, 116, 139, 0.45)',
      shine: '#FFFFFF',
      kind: 'white',
    };
  }

  return {
    fill: '#2B1712',
    core: '#4E2C22',
    stroke: 'rgba(20, 10, 8, 0.55)',
    shine: 'rgba(255, 245, 235, 0.55)',
    kind: 'black',
  };
}

// Staggered two-layer tapioca pearls nestled along the curved base of the cup
const PEARL_LAYOUT = [
  // Back row
  { cx: 13.8, cy: 46.2, r: 2.35 },
  { cx: 18.0, cy: 46.0, r: 2.4 },
  { cx: 22.2, cy: 46.2, r: 2.35 },
  // Front row nestled along bottom curve
  { cx: 12.6, cy: 49.0, r: 2.45 },
  { cx: 16.2, cy: 49.5, r: 2.55 },
  { cx: 19.9, cy: 49.5, r: 2.55 },
  { cx: 23.4, cy: 49.0, r: 2.45 },
];

/**
 * Miniature 2.5D Pastel Mint-Pink Boba Cup (`~18x28px` on Desktop, auto-scaled on Mobile).
 * Includes:
 * 1. Mint-striped wide boba straw angled through the lid
 * 2. Pastel cream dome & sealer rim with mint/pink accent
 * 3. Tapered semi-transparent cup body (`rgba(255,255,255,0.85)`) + vertical glass highlight
 * 4. Dynamic tea liquid color matching the ordered drink
 * 5. Layered tapioca pearls (black or white/crystal) + soft tabletop contact shadow
 */
export default function TableBobaCup({
  teaId = 'caramel',
  toppings = [],
  pearlVariant = null,
  scale = 1,
  className = '',
  testId = 'table-boba-cup',
}) {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const palette = resolveTeaPalette(teaId);
  const pearls = resolvePearlPalette(toppings, pearlVariant);

  const widthPx = Number((18 * scale).toFixed(1));
  const heightPx = Number((28 * scale).toFixed(1));

  const liquidGradId = `boba-liq-${uid}`;
  const domeGradId = `boba-dome-${uid}`;
  const cupClipId = `boba-cup-clip-${uid}`;
  const strawClipId = `boba-straw-clip-${uid}`;

  // Tapered 2.5D cup wall path (top y=18.5 width=24 -> bottom y=49.5 width=17.6 with rounded base)
  const cupBodyPath =
    'M 6.2 18.5 L 29.8 18.5 L 26.8 48.2 C 26.5 50.8 22.8 52.2 18.0 52.2 C 13.2 52.2 9.5 50.8 9.2 48.2 Z';

  // Slightly inset liquid path inside the cup wall
  const liquidBodyPath =
    'M 7.3 22.0 L 28.7 22.0 L 26.0 48.0 C 25.7 50.2 22.3 51.4 18.0 51.4 C 13.7 51.4 10.3 50.2 10.0 48.0 Z';

  return (
    <svg
      data-testid={testId}
      data-tea-id={teaId}
      data-pearl-kind={pearls.kind}
      width={widthPx}
      height={heightPx}
      viewBox="0 0 36 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`block select-none overflow-visible pointer-events-none ${className}`}
    >
      <defs>
        <linearGradient id={liquidGradId} x1="18" y1="21" x2="18" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.top} />
          <stop offset="38%" stopColor={palette.mid} />
          <stop offset="100%" stopColor={palette.deep} />
        </linearGradient>

        <linearGradient id={domeGradId} x1="8" y1="11" x2="28" y2="19" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="65%" stopColor="#FFF7F2" />
          <stop offset="100%" stopColor="#F5E6DF" />
        </linearGradient>

        <clipPath id={cupClipId}>
          <path d={cupBodyPath} />
        </clipPath>

        <clipPath id={strawClipId}>
          <rect x="-2.6" y="-15" width="5.2" height="21" rx="1.6" />
        </clipPath>
      </defs>

      {/* 1. Soft Tabletop Contact Shadow */}
      <ellipse cx="18" cy="52.6" rx="10.8" ry="2.6" fill="rgba(68, 40, 22, 0.28)" />
      <ellipse cx="18" cy="52.3" rx="8.2" ry="1.6" fill="rgba(52, 28, 14, 0.22)" />

      {/* 2. Tapered Cup Frosted Backing + Subtle Outer Contrast Contour */}
      <path
        d={cupBodyPath}
        fill="rgba(255, 255, 255, 0.42)"
        stroke="rgba(78, 52, 42, 0.28)"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />

      {/* 3. Dynamic Tea Liquid + Submerged Straw Hint + Layered Tapioca Pearls */}
      <g clipPath={`url(#${cupClipId})`}>
        <path d={liquidBodyPath} fill={`url(#${liquidGradId})`} />

        {/* Subtle submerged lower straw silhouette inside upper tea */}
        <line
          x1="19.6"
          y1="17.5"
          x2="16.4"
          y2="34.5"
          stroke="rgba(255, 255, 255, 0.26)"
          strokeWidth="3.6"
          strokeLinecap="round"
        />

        {/* Top 2.5D Liquid Meniscus / Milk Foam Ring */}
        <ellipse
          cx="18"
          cy="22.1"
          rx="10.7"
          ry="2.2"
          fill={palette.top}
          stroke="rgba(255, 255, 255, 0.55)"
          strokeWidth="0.7"
        />

        {/* Layered Tapioca Pearls at the Base */}
        {PEARL_LAYOUT.map((p, idx) => (
          <g key={idx}>
            <circle
              cx={p.cx}
              cy={p.cy}
              r={p.r}
              fill={pearls.fill}
              stroke={pearls.stroke}
              strokeWidth="0.55"
            />
            <circle cx={p.cx + 0.2} cy={p.cy + 0.25} r={p.r * 0.58} fill={pearls.core} opacity="0.65" />
            <circle cx={p.cx - 0.7} cy={p.cy - 0.75} r={0.68} fill={pearls.shine} />
          </g>
        ))}

        {/* Vertical Left Glass Highlight & Soft Right Rim Sheen */}
        <path
          d="M 9.2 20.2 L 11.7 20.2 L 13.4 48.2 L 11.2 47.6 Z"
          fill="rgba(255, 255, 255, 0.52)"
        />
        <line
          x1="26.8"
          y1="21.0"
          x2="24.5"
          y2="47.4"
          stroke="rgba(255, 255, 255, 0.25)"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      </g>

      {/* Semi-transparent Crisp White Cup Wall Rim */}
      <path
        d={cupBodyPath}
        stroke="rgba(255, 255, 255, 0.88)"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />

      {/* 4. Pastel Dome Lid (Back Curve) */}
      <path
        d="M 6.8 18.0 C 7.2 11.6 12.0 9.6 18.0 9.6 C 24.0 9.6 28.8 11.6 29.2 18.0 Z"
        fill={`url(#${domeGradId})`}
        stroke="rgba(90, 65, 58, 0.24)"
        strokeWidth="1.1"
      />
      {/* Dome Glossy Arc */}
      <path
        d="M 10.4 15.6 C 11.4 12.6 14.3 11.4 17.4 11.3"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.9"
      />

      {/* Straw Punch-Hole Grommet in Dome */}
      <ellipse
        cx="20.2"
        cy="13.4"
        rx="3.4"
        ry="1.35"
        fill="rgba(85, 130, 118, 0.28)"
        stroke="#FFFFFF"
        strokeWidth="0.7"
      />

      {/* 5. Mint Striped Wide Boba Straw (Angled Slightly) */}
      <g transform="translate(20.3 13.3) rotate(12)">
        <g clipPath={`url(#${strawClipId})`}>
          <rect x="-2.6" y="-12.5" width="5.2" height="13.5" rx="1.4" fill="#FFFFFF" />
          {/* Diagonal Mint Candy Stripes */}
          <path d="M -5 -12 L 5 -15 L 5 -12.3 L -5 -9.3 Z" fill="#52C7A6" />
          <path d="M -5 -7.2 L 5 -10.2 L 5 -7.5 L -5 -4.5 Z" fill="#7BE0C3" />
          <path d="M -5 -2.4 L 5 -5.4 L 5 -2.7 L -5 0.3 Z" fill="#52C7A6" />
          {/* Straw Left Highlight */}
          <rect x="-1.9" y="-12.5" width="1.2" height="13.5" fill="rgba(255, 255, 255, 0.55)" />
        </g>
        <rect
          x="-2.6"
          y="-12.5"
          width="5.2"
          height="13.2"
          rx="1.4"
          stroke="rgba(45, 115, 96, 0.55)"
          strokeWidth="0.85"
        />
        {/* Straw Top Opening Rim */}
        <ellipse
          cx="0"
          cy="-12.1"
          rx="2.4"
          ry="0.85"
          fill="#DDF7EC"
          stroke="rgba(45, 115, 96, 0.55)"
          strokeWidth="0.7"
        />
      </g>

      {/* Pastel Sealer Rim Collar with Mint/Pink Accent Band */}
      <rect
        x="4.8"
        y="16.9"
        width="26.4"
        height="3.3"
        rx="1.65"
        fill="#FFFDFB"
        stroke="rgba(88, 62, 54, 0.26)"
        strokeWidth="0.95"
      />
      <line
        x1="6.8"
        y1="18.55"
        x2="29.2"
        y2="18.55"
        stroke={palette.rimAccent}
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </svg>
  );
}
