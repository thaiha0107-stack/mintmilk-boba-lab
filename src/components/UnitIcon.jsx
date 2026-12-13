import React, { useState, useEffect } from 'react';
import { BookOpen } from 'lucide-react';

export function getPrimaryUnitIconUrl(grade, unit) {
  const g = Number(grade) || 10;
  const u = String(Number(unit) || 1).padStart(2, '0');
  return `/units/g${g}_${u}.png`;
}

export function getAltUnitIconUrl(grade, unit) {
  const g = Number(grade) || 10;
  const u = Number(unit) || 1;
  return `/units/g${g}-u${u}.png`;
}

export default function UnitIcon({ grade = 10, unit = 1, size = 32, className = '' }) {
  // attempt: 0 -> g10_01.png, 1 -> g10-u1.png, 2 -> fallback Lucide BookOpen vector
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setAttempt(0);
  }, [grade, unit]);

  const src =
    attempt === 0
      ? getPrimaryUnitIconUrl(grade, unit)
      : getAltUnitIconUrl(grade, unit);

  const iconPx = Math.max(12, Math.round(size * 0.55));

  return (
    <div
      style={{ width: size, height: size }}
      className={`shrink-0 rounded-xl bg-gradient-to-br from-mint-50 via-cream-50 to-blush-50 border border-mint-200/80 shadow-sm flex items-center justify-center overflow-hidden ${className}`}
    >
      {attempt < 2 ? (
        <img
          src={src}
          alt={`Grade ${grade} Unit ${unit}`}
          loading="lazy"
          onError={() => setAttempt((prev) => prev + 1)}
          className="w-full h-full object-contain p-0.5 block"
        />
      ) : (
        <BookOpen
          style={{ width: iconPx, height: iconPx }}
          className="text-mint-600"
        />
      )}
    </div>
  );
}
