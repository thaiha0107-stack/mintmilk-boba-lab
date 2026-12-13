#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const ROOT = process.cwd();
const QUESTIONS_DIR = path.join(ROOT, 'public', 'questions');
const AUDIO_DIR = path.join(ROOT, 'public', 'audio');

const US_SPELLING_FALLBACKS = {
  recognise: 'recognize',
  organisation: 'organization',
  globalisation: 'globalization',
  urbanisation: 'urbanization',
  programme: 'program',
};

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      row.push(field);
      field = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function collectListenWords() {
  const words = new Set();
  const files = fs
    .readdirSync(QUESTIONS_DIR)
    .filter((f) => f.toLowerCase().endsWith('.csv'))
    .sort();

  for (const file of files) {
    const content = fs.readFileSync(path.join(QUESTIONS_DIR, file), 'utf8');
    const rows = parseCsvRows(content);
    if (rows.length <= 1) continue;
    const headers = rows[0].map((h) => h.trim().toLowerCase());
    const modeIdx = headers.indexOf('mode');
    const questionIdx = headers.indexOf('question');
    const correctIdx = headers.indexOf('correct');

    for (const r of rows.slice(1)) {
      const mode = (r[modeIdx] || '').trim().toLowerCase();
      if (mode !== 'listen') continue;
      const raw = (r[questionIdx] || r[correctIdx] || '').trim().toLowerCase();
      const normalized = raw.replace(/[^a-z0-9_-]/g, '');
      if (normalized) words.add(normalized);
    }
  }
  return [...words].sort();
}

async function fetchDictionaryMp3Url(queryWord) {
  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(queryWord)}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'MintMilkBobaLabRPG/1.0' },
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (!Array.isArray(data)) return null;

  const mp3Links = [];
  for (const entry of data) {
    for (const p of entry.phonetics || []) {
      const audio = (p.audio || '').trim();
      if (audio && audio.toLowerCase().includes('.mp3')) {
        mp3Links.push(audio.startsWith('//') ? `https:${audio}` : audio);
      }
    }
  }
  if (mp3Links.length === 0) return null;
  return (
    mp3Links.find((u) => u.includes('-us.mp3')) ||
    mp3Links.find((u) => u.includes('-uk.mp3')) ||
    mp3Links[0]
  );
}

async function downloadFile(url, destPath) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'MintMilkBobaLabRPG/1.0' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 512) throw new Error('Audio file too small');
  fs.writeFileSync(destPath, buf);
}

async function synthesizeWithEdgeTts(word, destPath) {
  const existingPyPath = process.env.PYTHONPATH || '';
  const extraPyPath = fs.existsSync('/tmp/pydeps') ? '/tmp/pydeps' : '';
  const pythonPath = [extraPyPath, existingPyPath].filter(Boolean).join(path.delimiter);

  await execFileAsync(
    'python3',
    [
      '-m',
      'edge_tts',
      '--voice',
      'en-US-JennyNeural',
      '--text',
      word,
      '--write-media',
      destPath,
    ],
    {
      env: pythonPath ? { ...process.env, PYTHONPATH: pythonPath } : process.env,
    }
  );
}

async function processWord(word, stats) {
  const destPath = path.join(AUDIO_DIR, `${word}.mp3`);
  if (fs.existsSync(destPath) && fs.statSync(destPath).size > 512) {
    stats.cached += 1;
    return;
  }

  const lookupCandidates = [word];
  if (US_SPELLING_FALLBACKS[word]) {
    lookupCandidates.push(US_SPELLING_FALLBACKS[word]);
  }

  for (const candidate of lookupCandidates) {
    try {
      const mp3Url = await fetchDictionaryMp3Url(candidate);
      if (mp3Url) {
        await downloadFile(mp3Url, destPath);
        stats.dictionary += 1;
        return;
      }
    } catch {
      // Try next candidate or neural TTS fallback
    }
  }

  try {
    await synthesizeWithEdgeTts(word, destPath);
    if (fs.existsSync(destPath) && fs.statSync(destPath).size > 512) {
      stats.edgeTts += 1;
      return;
    }
  } catch {
    // edge-tts may not be installed locally
  }

  stats.missing.push(word);
}

async function main() {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
  const words = collectListenWords();
  console.log(`Found ${words.length} unique listen words in public/questions/*.csv`);

  const stats = { cached: 0, dictionary: 0, edgeTts: 0, missing: [] };
  const CONCURRENCY = 5;
  for (let i = 0; i < words.length; i += CONCURRENCY) {
    const batch = words.slice(i, i + CONCURRENCY);
    await Promise.all(batch.map((w) => processWord(w, stats)));
  }

  const generatedFiles = fs
    .readdirSync(AUDIO_DIR)
    .filter((f) => f.toLowerCase().endsWith('.mp3'))
    .sort();
  fs.writeFileSync(
    path.join(AUDIO_DIR, 'manifest.json'),
    JSON.stringify({ files: generatedFiles }, null, 2) + '\n'
  );

  console.log(
    `Audio sync complete: ${stats.cached} cached, ${stats.dictionary} downloaded from Dictionary API, ${stats.edgeTts} generated via edge-tts, ${stats.missing.length} missing.`
  );
  if (stats.missing.length > 0) {
    console.log('Missing words:', stats.missing.join(', '));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
