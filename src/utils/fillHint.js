/**
 * Auto-generates letter-count & starting-letter hints for Fill-in-the-Blank questions
 * directly from the `answer` (`correct`) column without modifying CSV source files.
 */
export function buildFillHint(answer, { hasWordBank = false } = {}) {
  const clean = String(answer || '').trim().replace(/\s+/g, ' ');
  const words = clean.split(' ').filter(Boolean);
  const letterCount = words.join('').length;
  const letterLabel = letterCount === 1 ? '1 letter' : `${letterCount} letters`;

  if (words.length === 0) {
    return {
      pattern: '___',
      letterCount: 0,
      letterLabel: '0 letters',
      inlineBlank: '___',
      placeholder: hasWordBank ? 'Type or tap a word below...' : 'Type the missing English word...',
      badgeText: '___',
      showInitialLetter: false,
    };
  }

  // 2-letter single words (e.g. "in", "on", "of", "to"): show underscore count only
  if (words.length === 1 && words[0].length <= 2) {
    const pattern = Array.from(words[0]).map(() => '_').join(' ');
    const inlineBlank = '_'.repeat(words[0].length);
    return {
      pattern,
      letterCount,
      letterLabel,
      inlineBlank,
      placeholder: hasWordBank
        ? 'Type or tap a word below...'
        : `Type the ${words[0].length}-letter word...`,
      badgeText: `${pattern} (${letterLabel})`,
      showInitialLetter: false,
    };
  }

  const wordPatterns = words.map((w) => {
    if (w.length <= 1) return '_';
    const rest = w
      .slice(1)
      .split('')
      .map((c) => (c === '-' || c === "'" ? c : '_'));
    return [w[0], ...rest].join(' ');
  });

  const pattern = wordPatterns.join('   ');
  const inlineBlank = words
    .map((w) =>
      w.length <= 2
        ? '_'.repeat(w.length)
        : `${w[0]}${'_'.repeat(Math.min(7, w.length - 1))}`
    )
    .join(' ');
  const firstChar = words[0][0];

  const placeholder =
    words.length > 1
      ? `Type words starting with "${firstChar}"...`
      : hasWordBank
      ? `Type or tap word starting with "${firstChar}"...`
      : `Type the word starting with "${firstChar}"...`;

  return {
    pattern,
    letterCount,
    letterLabel,
    inlineBlank,
    placeholder,
    badgeText: `${pattern} (${letterLabel})`,
    showInitialLetter: true,
  };
}

export function formatFillPrompt(prompt, answer) {
  const text = String(prompt || '');
  const { inlineBlank } = buildFillHint(answer);
  if (/_{2,}/.test(text)) {
    return text.replace(/_{2,}/g, inlineBlank);
  }
  return text;
}

export function isFillAnswerCorrect(userInput, correctAnswer) {
  const normalize = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const got = normalize(userInput);
  const expected = normalize(correctAnswer);
  return got.length > 0 && got === expected;
}
