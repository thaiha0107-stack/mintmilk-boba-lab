import examFiles from 'virtual:exam-files';
import { getUnitsForGrade } from '../data/curriculum';
import {
  attachQuestionUniqueKey,
  deduplicateQuestionPool,
} from './questionRegistry';

const examQuestionCache = new Map();

/**
 * RFC-4180 compliant CSV parser:
 * - Strips UTF-8 BOM (\uFEFF) if present
 * - Preserves commas and newlines inside double-quoted fields
 * - Handles escaped double quotes ("")
 * - Handles \r\n, \n, and \r line endings
 */
export function parseCsvRows(rawText) {
  if (!rawText || typeof rawText !== 'string') return [];
  const text = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;

  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(field);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }

  return rows;
}

function findColumnIndex(headers, aliases) {
  for (const alias of aliases) {
    const idx = headers.indexOf(alias);
    if (idx !== -1) return idx;
  }
  return -1;
}

function resolveCorrectAnswer(rawAnswer, options) {
  const cleaned = String(rawAnswer || '').trim();
  if (!cleaned) {
    return { answerText: options[0] || '', answerLetter: 'A' };
  }

  // Match letter A/B/C/D (optionally wrapped as "A.", "(A)", "Option A")
  const letterMatch = /^(?:option\s*)?\(?([A-D])\)?\.?$/i.exec(cleaned);
  if (letterMatch) {
    const letter = letterMatch[1].toUpperCase();
    const idx = letter.charCodeAt(0) - 65;
    if (options[idx] !== undefined) {
      return { answerText: options[idx], answerLetter: letter };
    }
  }

  // Fallback: match exact option text (case-insensitive)
  const exactIdx = options.findIndex(
    (opt) => opt.trim().toLowerCase() === cleaned.toLowerCase()
  );
  if (exactIdx !== -1) {
    return {
      answerText: options[exactIdx],
      answerLetter: String.fromCharCode(65 + exactIdx),
    };
  }

  return { answerText: cleaned, answerLetter: '' };
}

/**
 * Parse a raw CSV exam string into normalized question objects for PracticeCornerPanel.
 */
export function parseExamCsvToQuestions(rawText, meta = {}) {
  const rows = parseCsvRows(rawText);
  if (rows.length <= 1) return [];

  const headers = rows[0].map((h) => h.trim().toLowerCase());

  const idxTestId = findColumnIndex(headers, ['test_id', 'testid', 'exam_id']);
  const idxTopic = findColumnIndex(headers, ['topic', 'theme', 'unit_topic']);
  const idxQNum = findColumnIndex(headers, ['question_number', 'q_num', 'number', 'no', 'q']);
  const idxInstruction = findColumnIndex(headers, ['section_instruction', 'instruction', 'directions']);
  const idxPassage = findColumnIndex(headers, ['passage', 'context', 'reading_passage', 'text']);
  const idxQuestion = findColumnIndex(headers, ['question_text', 'question', 'prompt']);
  const idxOptA = findColumnIndex(headers, ['option_a', 'a', 'opt_a']);
  const idxOptB = findColumnIndex(headers, ['option_b', 'b', 'opt_b']);
  const idxOptC = findColumnIndex(headers, ['option_c', 'c', 'opt_c']);
  const idxOptD = findColumnIndex(headers, ['option_d', 'd', 'opt_d']);
  const idxAnswer = findColumnIndex(headers, ['correct_answer', 'answer', 'correct', 'key']);
  const idxExplanation = findColumnIndex(headers, ['explanation', 'explanation_vi', 'explain', 'note']);
  const idxCefr = findColumnIndex(headers, ['level_cefr', 'cefr', 'level']);
  const idxKnowledge = findColumnIndex(headers, ['knowledge_point', 'grammar_point', 'skill']);

  const readCell = (r, idx) => (idx >= 0 && r[idx] !== undefined ? String(r[idx]).trim() : '');

  const questions = [];
  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const optA = readCell(r, idxOptA);
    const optB = readCell(r, idxOptB);
    const optC = readCell(r, idxOptC);
    const optD = readCell(r, idxOptD);
    const options = [optA, optB, optC, optD].filter((o) => o !== '');

    if (options.length < 2) continue;

    const qNumRaw = readCell(r, idxQNum);
    const questionNumber = Number(qNumRaw) || questions.length + 1;
    const sectionInstruction = readCell(r, idxInstruction);
    const passage = readCell(r, idxPassage);
    const questionText = readCell(r, idxQuestion);
    const topic = readCell(r, idxTopic) || meta.topic || '';
    const testId = readCell(r, idxTestId) || meta.id || `exam_${i}`;
    const rawAnswer = readCell(r, idxAnswer);
    const { answerText, answerLetter } = resolveCorrectAnswer(rawAnswer, options);
    const explanation = readCell(r, idxExplanation);
    const levelCefr = readCell(r, idxCefr);
    const knowledgePoint = readCell(r, idxKnowledge);

    const prompt = questionText || `Choose the best option for blank (${questionNumber}).`;
    const sourceFile = meta.fileName || meta.id || testId;

    questions.push(
      attachQuestionUniqueKey(
        {
          id: `${testId}-q${questionNumber}`,
          grade: meta.grade || 10,
          unit: meta.unit || 1,
          testId: meta.id || testId,
          sourceFile,
          sourceOrigin: sourceFile,
          testNumber: meta.testNumber || 1,
          questionNumber,
          type: 'choice',
          topic,
          sectionInstruction,
          passage,
          prompt,
          hasExplicitQuestionText: Boolean(questionText),
          options,
          answer: answerText,
          answerLetter,
          levelCefr,
          knowledgePoint,
          explanationVi: explanation,
        },
        sourceFile
      )
    );
  }

  return deduplicateQuestionPool(questions, meta.fileName || meta.id || 'exam');
}

/**
 * Group all discovered CSV exams dynamically by Grade -> Unit -> Tests.
 * Grades with no CSV files are automatically omitted.
 */
export function getExamCatalog() {
  const list = Array.isArray(examFiles) ? examFiles : [];
  const gradeMap = new Map();

  for (const entry of list) {
    const grade = Number(entry.grade);
    const unit = Number(entry.unit) || 1;
    const testNumber = Number(entry.testNumber) || 1;
    if (!grade) continue;

    if (!gradeMap.has(grade)) {
      gradeMap.set(grade, new Map());
    }
    const unitMap = gradeMap.get(grade);
    if (!unitMap.has(unit)) {
      unitMap.set(unit, []);
    }
    unitMap.get(unit).push({
      id: entry.id,
      fileName: entry.fileName,
      url: entry.url,
      grade,
      unit,
      testNumber,
      label: `Test ${testNumber}`,
      topic: entry.topic || '',
      questionCount: Number(entry.questionCount) || 0,
    });
  }

  const grades = [...gradeMap.keys()].sort((a, b) => a - b);
  const byGrade = {};

  for (const grade of grades) {
    const curriculumUnits = getUnitsForGrade(grade) || [];
    const titleByUnit = new Map(curriculumUnits.map((u) => [u.unit, u.title]));

    const unitMap = gradeMap.get(grade);
    const units = [...unitMap.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([unitNum, tests]) => {
        const sortedTests = [...tests].sort((a, b) => {
          if (a.testNumber !== b.testNumber) return a.testNumber - b.testNumber;
          return a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: 'base' });
        });
        return {
          unit: unitNum,
          title: titleByUnit.get(unitNum) || `Unit ${unitNum}`,
          tests: sortedTests,
        };
      });

    const totalTests = units.reduce((sum, u) => sum + u.tests.length, 0);
    byGrade[grade] = {
      grade,
      totalTests,
      units,
    };
  }

  return {
    grades,
    byGrade,
    totalTests: list.length,
  };
}

/**
 * Fetch and parse the full CSV for a chosen exam (cached in memory).
 */
export async function loadExamQuestions(examMeta) {
  if (!examMeta?.url) return [];
  if (examQuestionCache.has(examMeta.url)) {
    return examQuestionCache.get(examMeta.url);
  }

  const res = await fetch(examMeta.url, { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`Failed to load exam CSV (${res.status}): ${examMeta.url}`);
  }
  const rawText = await res.text();
  const parsed = parseExamCsvToQuestions(rawText, examMeta);
  examQuestionCache.set(examMeta.url, parsed);
  return parsed;
}
