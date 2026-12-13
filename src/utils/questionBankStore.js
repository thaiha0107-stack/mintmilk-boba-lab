/**
 * Runtime Question Bank Store
 * - Auto-loads all CSV files discovered in public/questions/ (via virtual:question-files + manifest.json)
 * - Persists Teacher quick-pasted CSV questions in localStorage (`mintmilk_teacher_bank_v1`)
 * - Merges & deduplicates across CSV files, Teacher paste, and built-in fallback banks
 */
import discoveredCsvFiles from 'virtual:question-files';
import { buildDedupSignature, parseCsvToQuestions } from './csvParser';
import {
  attachQuestionUniqueKey,
  buildQuestionUniqueKey,
  deduplicateQuestionPool,
} from './questionRegistry';

const TEACHER_BANK_KEY = 'mintmilk_teacher_bank_v1';

let csvQuestionsCache = [];
let loadedManifestFiles = []; // [{ fileName, count, ok }]
let hasLoadedManifest = false;

export function getCsvManifestStatus() {
  return {
    loaded: hasLoadedManifest,
    files: loadedManifestFiles,
    totalCsvQuestions: csvQuestionsCache.length,
  };
}

export function getCsvQuestionsCache() {
  return csvQuestionsCache;
}

export function loadTeacherQuestions() {
  try {
    const raw = localStorage.getItem(TEACHER_BANK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTeacherQuestions(list) {
  try {
    localStorage.setItem(TEACHER_BANK_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearTeacherQuestions() {
  try {
    localStorage.removeItem(TEACHER_BANK_KEY);
  } catch {
    // Ignore
  }
  return [];
}

/**
 * Deduplicate list of questions by BOTH global `uniqueKey` and normalized signature
 */
export function deduplicateQuestions(questions) {
  const preDedup = deduplicateQuestionPool(questions);
  const seen = new Set();
  const result = [];
  for (const q of preDedup) {
    const sig = buildDedupSignature(q);
    if (!seen.has(sig)) {
      seen.add(sig);
      result.push(attachQuestionUniqueKey(q));
    }
  }
  return result;
}

/**
 * Append pasted CSV text into Teacher Question Bank, automatically skipping duplicates
 * against both public/questions/*.csv and existing Teacher questions.
 */
export function addTeacherCsvText(csvText) {
  const incoming = parseCsvToQuestions(csvText, 'teacher');
  const existingTeacher = loadTeacherQuestions();
  const existingKeys = new Set([
    ...csvQuestionsCache.map((q) => buildQuestionUniqueKey(q)),
    ...existingTeacher.map((q) => buildQuestionUniqueKey(q)),
  ]);
  const existingSigs = new Set([
    ...csvQuestionsCache.map(buildDedupSignature),
    ...existingTeacher.map(buildDedupSignature),
  ]);

  const added = [];
  let skippedDuplicates = 0;

  for (const q of incoming) {
    const sig = buildDedupSignature(q);
    const key = buildQuestionUniqueKey(q, 'teacher');
    if (existingSigs.has(sig) || existingKeys.has(key)) {
      skippedDuplicates++;
    } else {
      existingSigs.add(sig);
      existingKeys.add(key);
      added.push(attachQuestionUniqueKey(q, 'teacher'));
    }
  }

  const nextTeacher = [...existingTeacher, ...added];
  saveTeacherQuestions(nextTeacher);

  return {
    parsedCount: incoming.length,
    addedCount: added.length,
    skippedDuplicates,
    totalTeacherCount: nextTeacher.length,
  };
}

/**
 * Load all UTF-8 CSV files discovered via Vite (`virtual:question-files`) and `/questions/manifest.json`.
 */
export async function initCsvQuestionBank() {
  try {
    let manifestFiles = [];
    try {
      const res = await fetch('/questions/manifest.json', { cache: 'no-store' });
      if (res.ok) {
        const manifest = await res.json();
        if (Array.isArray(manifest?.files)) manifestFiles = manifest.files;
      }
    } catch {
      // Fall back to Vite-discovered CSV files list
    }

    const files = Array.from(
      new Set([
        ...(Array.isArray(discoveredCsvFiles) ? discoveredCsvFiles : []),
        ...manifestFiles,
      ])
    )
      .filter((f) => typeof f === 'string' && f.toLowerCase().endsWith('.csv'))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

    const results = await Promise.all(
      files.map(async (fileName) => {
        try {
          const csvRes = await fetch(`/questions/${encodeURIComponent(fileName)}`, {
            cache: 'no-store',
          });
          if (!csvRes.ok) return { fileName, qs: [], ok: false };
          const text = await csvRes.text();
          const qs = parseCsvToQuestions(text, `csv:${fileName}`);
          return { fileName, qs, ok: true };
        } catch {
          return { fileName, qs: [], ok: false };
        }
      })
    );

    const nextCsvQuestions = [];
    const fileStatuses = [];
    for (const r of results) {
      nextCsvQuestions.push(...r.qs);
      fileStatuses.push({ fileName: r.fileName, count: r.qs.length, ok: r.ok });
    }

    csvQuestionsCache = deduplicateQuestions(nextCsvQuestions);
    loadedManifestFiles = fileStatuses;
    hasLoadedManifest = true;
    return getCsvManifestStatus();
  } catch {
    hasLoadedManifest = true;
    return getCsvManifestStatus();
  }
}
