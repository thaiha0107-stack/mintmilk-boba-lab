import {
  formatScramblePromptWithLetters,
  scrambleLettersNonMatching,
} from './scrambleHelper';
import {
  attachQuestionUniqueKey,
  deduplicateQuestionPool,
} from './questionRegistry';

/**
 * UTF-8 RFC-4180 CSV Parser & Question Normalizer
 * Supports:
 * - UTF-8 BOM stripping
 * - Commas and newlines inside double-quoted fields, escaped quotes ("")
 * - Format: grade,unit,type,mode,question,correct,wrong1,wrong2,wrong3,note
 * - Modes: mcq -> 'choice', fill -> 'fill', scramble -> 'letters'|'arrange', listen -> 'listen'
 */

export function parseCsvRows(csvText) {
  if (!csvText || typeof csvText !== 'string') return [];
  const clean = csvText.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        if (row.some((cell) => cell !== '')) rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        if (row.some((cell) => cell !== '')) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell !== '')) rows.push(row);
  }

  return rows;
}

function shuffleDeterministic(arr, seedStr) {
  const copy = [...arr];
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = copy.length - 1; i > 0; i--) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    const j = hash % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildDedupSignature(q) {
  const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return `${q.grade}|${q.unit}|${q.type}|${norm(q.prompt)}|${norm(q.answer)}`;
}

function hashId(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
}

/**
 * Parse CSV text (with or without header row) into normalized Game Question objects.
 */
export function parseCsvToQuestions(csvText, sourceTag = 'csv') {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) return [];

  // Check if first row is header
  const firstLower = rows[0].map((c) => c.toLowerCase());
  const hasHeader =
    firstLower.includes('grade') &&
    firstLower.includes('unit') &&
    (firstLower.includes('question') || firstLower.includes('mode'));

  const colIndex = hasHeader
    ? {
        grade: firstLower.indexOf('grade'),
        unit: firstLower.indexOf('unit'),
        type: firstLower.indexOf('type'),
        mode: firstLower.indexOf('mode'),
        question: firstLower.indexOf('question'),
        correct: firstLower.indexOf('correct'),
        wrong1: firstLower.indexOf('wrong1'),
        wrong2: firstLower.indexOf('wrong2'),
        wrong3: firstLower.indexOf('wrong3'),
        note: firstLower.indexOf('note'),
      }
    : {
        grade: 0,
        unit: 1,
        type: 2,
        mode: 3,
        question: 4,
        correct: 5,
        wrong1: 6,
        wrong2: 7,
        wrong3: 8,
        note: 9,
      };

  const dataRows = hasHeader ? rows.slice(1) : rows;
  const parsed = [];

  for (let i = 0; i < dataRows.length; i++) {
    const r = dataRows[i];
    const get = (idx) => (idx >= 0 && idx < r.length ? String(r[idx] || '').trim() : '');

    const grade = Number(get(colIndex.grade)) || 10;
    const unit = Number(get(colIndex.unit)) || 1;
    const categoryTag = get(colIndex.type); // V / G / W
    const rawMode = get(colIndex.mode).toLowerCase();
    const rawPrompt = get(colIndex.question);
    const correct = get(colIndex.correct);
    const wrongs = [get(colIndex.wrong1), get(colIndex.wrong2), get(colIndex.wrong3)].filter(
      Boolean
    );
    const note = get(colIndex.note);

    if (!rawPrompt || !correct) continue;

    const rawRowNum = i + 1;
    const sigSeed = `${grade}-${unit}-${rawMode}-${rawPrompt}-${correct}`;
    const qId = `${sourceTag}-g${grade}-u${unit}-r${rawRowNum}-${hashId(sigSeed)}`;
    const attachMeta = (obj) =>
      attachQuestionUniqueKey(
        {
          ...obj,
          questionNumber: rawRowNum,
          sourceFile: sourceTag,
        },
        sourceTag
      );

    if (rawMode === 'mcq' || rawMode === 'choice') {
      const options = shuffleDeterministic(
        Array.from(new Set([correct, ...wrongs])),
        sigSeed
      );
      parsed.push(
        attachMeta({
          id: qId,
          grade,
          unit,
          categoryTag,
          type: 'choice',
          prompt: rawPrompt,
          options,
          answer: correct,
          explanationVi: note || `Correct answer: "${correct}".`,
          sourceOrigin: sourceTag,
        })
      );
    } else if (rawMode === 'fill') {
      const wordBank =
        wrongs.length > 0
          ? shuffleDeterministic(Array.from(new Set([correct, ...wrongs])), sigSeed)
          : null;
      parsed.push(
        attachMeta({
          id: qId,
          grade,
          unit,
          categoryTag,
          type: 'fill',
          prompt: rawPrompt,
          wordBank,
          answer: correct,
          explanationVi: note || `The missing word is "${correct}".`,
          sourceOrigin: sourceTag,
        })
      );
    } else if (rawMode === 'scramble' || rawMode === 'arrange' || rawMode === 'letters') {
      const isSentence = correct.includes(' ');
      if (isSentence) {
        const words = shuffleDeterministic(correct.split(/\s+/), sigSeed);
        parsed.push(
          attachMeta({
            id: qId,
            grade,
            unit,
            categoryTag,
            type: 'arrange',
            prompt: rawPrompt,
            words,
            answer: correct,
            explanationVi: note || `Correct sentence: "${correct}".`,
            sourceOrigin: sourceTag,
          })
        );
      } else {
        // Single-word letter scramble: guarantee Fisher–Yates non-matching order and sync prompt
        const upperAns = correct.toUpperCase();
        const letters = scrambleLettersNonMatching(upperAns, sigSeed);
        const syncedPrompt = formatScramblePromptWithLetters(rawPrompt, letters);
        parsed.push(
          attachMeta({
            id: qId,
            grade,
            unit,
            categoryTag,
            type: 'letters',
            prompt: syncedPrompt,
            letters,
            answer: upperAns,
            explanationVi: note || `Correct word: "${correct}".`,
            sourceOrigin: sourceTag,
          })
        );
      }
    } else if (rawMode === 'listen') {
      const options =
        wrongs.length > 0
          ? shuffleDeterministic(Array.from(new Set([correct, ...wrongs])), sigSeed)
          : null;
      parsed.push(
        attachMeta({
          id: qId,
          grade,
          unit,
          categoryTag,
          type: 'listen',
          prompt: options
            ? rawPrompt
            : 'Listen carefully and type the English word you hear:',
          audioText: rawPrompt,
          options,
          answer: correct,
          explanationVi: note || `You heard: "${correct}".`,
          sourceOrigin: sourceTag,
        })
      );
    }
  }

  return deduplicateQuestionPool(parsed, sourceTag);
}
