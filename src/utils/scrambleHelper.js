/**
 * Utilities for non-leaking Letter Scramble prompts and progressive Hint Lamp clues.
 */

function createSeededRng(seed) {
  let s = ((Number(seed) || 1) * 9301 + 49297) % 233280;
  if (s < 0) s += 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

/**
 * Standard Fisher–Yates in-place shuffle on a shallow copy.
 */
export function fisherYatesShuffle(arr, seed = null) {
  const copy = [...arr];
  const nextRand = seed === null || seed === undefined ? Math.random : createSeededRng(seed);
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Scramble letters of `word` with Fisher–Yates, guaranteeing the resulting sequence
 * NEVER matches the original answer order (when >= 2 distinct characters exist).
 */
export function scrambleLettersNonMatching(word, seed = null) {
  const upper = String(word || '').trim().toUpperCase();
  if (!upper) return [];
  const chars = upper.split('');
  const uniqueCount = new Set(chars).size;
  if (chars.length <= 1 || uniqueCount <= 1) return chars;

  let attempt = 0;
  let candidate = fisherYatesShuffle(chars, seed === null ? null : seed + attempt * 31);
  while (candidate.join('') === upper && attempt < 24) {
    attempt += 1;
    candidate = fisherYatesShuffle(chars, seed === null ? null : seed + attempt * 37);
  }

  if (candidate.join('') === upper) {
    for (let i = 0; i < candidate.length - 1; i += 1) {
      if (candidate[i] !== candidate[i + 1]) {
        [candidate[i], candidate[i + 1]] = [candidate[i + 1], candidate[i]];
        break;
      }
    }
  }

  return candidate;
}

/**
 * Replace any inline `g / r / a / t / i / t / u / d / e` sequence in a scramble prompt
 * with the exact shuffled letter sequence shown in the tile bank below.
 */
export function formatScramblePromptWithLetters(prompt, shuffledLetters = []) {
  const raw = String(prompt || '');
  if (!shuffledLetters || shuffledLetters.length === 0) return raw;
  const formatted = shuffledLetters.map((c) => String(c).toLowerCase()).join(' / ');
  const slashSeqRegex = /(?:^|:\s*|\-\s*)(?:[a-zA-Z]\s*\/\s*){1,}[a-zA-Z]\s*$/;
  if (slashSeqRegex.test(raw)) {
    return raw.replace(
      /(:\s*|\-\s*)?(?:[a-zA-Z]\s*\/\s*){1,}[a-zA-Z]\s*$/,
      (_, sep) => `${sep || ''}${formatted}`
    );
  }
  return raw;
}

/**
 * Ensure any `letters` (scramble) question carries non-matching Fisher–Yates tiles
 * and a prompt whose displayed letter list matches those exact scrambled tiles.
 */
export function normalizeScrambleQuestion(q) {
  if (!q || q.type !== 'letters') return q;
  const upperAns = String(q.answer || '').trim().toUpperCase();
  if (!upperAns) return q;

  const baseLetters =
    Array.isArray(q.letters) && q.letters.length === upperAns.length
      ? q.letters.map((c) => String(c).toUpperCase())
      : null;

  let seed = 0;
  const seedStr = `${q.id || ''}-${upperAns}`;
  for (let i = 0; i < seedStr.length; i += 1) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) % 100000;
  }

  const scrambled =
    baseLetters && baseLetters.join('') !== upperAns
      ? baseLetters
      : scrambleLettersNonMatching(upperAns, seed || 17);

  return {
    ...q,
    answer: upperAns,
    letters: scrambled,
    prompt: formatScramblePromptWithLetters(q.prompt, scrambled),
  };
}

/**
 * Build non-spoiler underscore mask for Listen & Type / Listen & Choose hints:
 * e.g., "gratitude" -> "_ _ _ _ _ _ _ _ _ (9 letters)"
 */
export function buildUnderscoreMask(answer) {
  const clean = String(answer || '').trim().replace(/\s+/g, ' ');
  if (!clean) return { pattern: '', letterCount: 0, label: '' };
  const words = clean.split(' ').filter(Boolean);
  const letterCount = words.join('').length;
  const pattern = words
    .map((w) => w.split('').map((c) => (c === '-' || c === "'" ? c : '_')).join(' '))
    .join('   ');
  const countText = letterCount === 1 ? '1 letter' : `${letterCount} letters`;
  return {
    pattern,
    letterCount,
    label: `${pattern} (${countText})`,
  };
}

const POS_LABELS = [
  { regex: /\((?:n|noun|danh từ)\b[^)]*\)/i, label: 'Noun (n)' },
  { regex: /\((?:v|verb|động từ)\b[^)]*\)/i, label: 'Verb (v)' },
  { regex: /\((?:adj|adjective|tính từ)\b[^)]*\)/i, label: 'Adjective (adj)' },
  { regex: /\((?:adv|adverb|trạng từ)\b[^)]*\)/i, label: 'Adverb (adv)' },
  { regex: /\((?:prep|preposition|giới từ)\b[^)]*\)/i, label: 'Preposition' },
  { regex: /\((?:conj|conjunction)\b[^)]*\)/i, label: 'Conjunction' },
  { regex: /\((?:phr|phrase|collocation|idiom)\b[^)]*\)/i, label: 'Phrase / Collocation' },
];

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Extract a non-spoiler progressive Hint Lamp clue (part of speech + masked context)
 * for Fill-in-the-Blank / Letter Scramble / Listen questions. Never exposes the answer.
 */
export function extractHintClue(question) {
  if (!question) return null;
  const answer = String(question.answer || '').trim();
  const explanation = String(question.explanationVi || '').trim();

  let partOfSpeech = null;
  for (const item of POS_LABELS) {
    if (item.regex.test(explanation)) {
      partOfSpeech = item.label;
      break;
    }
  }

  let contextNote = explanation;
  // Strip IPA phonetic transcription /.../ so spelling cannot leak via phonetics
  contextNote = contextNote.replace(/\/[^/\n]{2,32}\//g, '').replace(/\s{2,}/g, ' ').trim();

  if (answer) {
    const ansRegex = new RegExp(escapeRegex(answer), 'gi');
    contextNote = contextNote.replace(ansRegex, '_____');
  }

  // If formatted like "_____ (n): meaning.", extract the clean meaning after ":"
  const afterColon = contextNote.match(/^_+\s*(?:\([^)]+\))?\s*:\s*(.+)$/);
  if (afterColon && afterColon[1]) {
    contextNote = afterColon[1].trim();
  }

  return {
    firstLetter: answer ? answer.slice(0, 1).toUpperCase() : '',
    partOfSpeech,
    contextNote,
  };
}
