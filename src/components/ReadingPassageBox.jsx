import React, { useState, useEffect } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';

function renderInlineBold(text) {
  if (!text) return null;
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-extrabold text-mint-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/**
 * Extract explicit `passage` or detect long multi-paragraph reading stems in `prompt`.
 */
export function splitReadingPassageAndQuestion(question) {
  if (!question) return { passage: '', questionText: '' };
  if (question.passage && String(question.passage).trim()) {
    return {
      passage: String(question.passage).trim(),
      questionText: String(question.prompt || '').trim(),
    };
  }
  const rawPrompt = String(question.prompt || '').trim();
  if (rawPrompt.length >= 260 && rawPrompt.includes('\n')) {
    const lines = rawPrompt.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    if (lines.length >= 2) {
      const questionText = lines[lines.length - 1];
      const passage = lines.slice(0, -1).join('\n\n');
      if (passage.length >= 160) {
        return { passage, questionText };
      }
    }
  }
  return { passage: '', questionText: rawPrompt };
}

/**
 * Collapsible Reading Passage box constrained to 35vh on Mobile so the question & A/B/C/D options remain visible.
 */
export default function ReadingPassageBox({ passage, isMobileMode = false }) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setCollapsed(false);
  }, [passage]);

  if (!passage) return null;

  return (
    <div className="w-full max-w-full rounded-xl bg-cream-50/95 border border-cream-300 p-2.5 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-mint-700 min-w-0">
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Reading Passage</span>
        </div>
        <button
          type="button"
          data-enter-self="true"
          data-testid="toggle-reading-passage-btn"
          onClick={() => setCollapsed((v) => !v)}
          className={`shrink-0 rounded-lg border border-mint-300 bg-white px-2.5 text-xs font-extrabold text-mint-800 inline-flex items-center gap-1 active:scale-95 transition ${
            isMobileMode ? 'min-h-[38px] py-1.5' : 'py-1'
          }`}
        >
          {collapsed ? (
            <>
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
              <span>Expand Reading</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
              <span>Collapse Reading</span>
            </>
          )}
        </button>
      </div>

      {!collapsed && (
        <div
          data-testid="reading-passage-scroll"
          className={`overflow-y-auto overscroll-contain thin-scroll pr-1 font-medium text-slate-700 leading-relaxed whitespace-pre-line break-words ${
            isMobileMode ? 'max-h-[35vh] text-base' : 'max-h-[35vh] md:max-h-[210px] text-sm md:text-xs'
          }`}
        >
          {renderInlineBold(passage)}
        </div>
      )}
    </div>
  );
}
