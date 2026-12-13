import React from 'react';
import { Sparkles } from 'lucide-react';
import { buildFillHint } from '../utils/fillHint';

export default function FillHintBadge({ answer, compact = false }) {
  const hint = buildFillHint(answer);
  if (!hint.letterCount) return null;

  return (
    <div
      className={`inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-xl bg-gradient-to-r from-mint-50 via-cream-50 to-blush-50 border border-mint-200 ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
      }`}
    >
      <span className="inline-flex items-center gap-1 font-extrabold text-blush-600 shrink-0">
        <Sparkles className="w-3 h-3 text-amber-500" />
        <span>Hint:</span>
      </span>
      <span className="font-mono font-extrabold text-mint-800 tracking-wide whitespace-pre-wrap break-words">
        {hint.pattern}
      </span>
      <span className="font-bold text-slate-500 shrink-0">
        ({hint.letterLabel})
      </span>
    </div>
  );
}
