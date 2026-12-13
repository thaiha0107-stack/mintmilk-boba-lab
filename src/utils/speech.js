// Two-layer English pronunciation engine:
// 1) Native dictionary/neural MP3 files in /public/audio/<word>.mp3 via HTMLAudioElement
// 2) Cleanly filtered window.speechSynthesis fallback waiting for onvoiceschanged

import audioFileList from 'virtual:audio-files';

const VOICE_STORAGE_KEY = 'mintmilk_speech_voice_uri';

// Exact user-requested natural English voice priority order (plus Neural variants)
const PREFERRED_VOICE_PATTERNS = [
  'google us english',
  'google uk english female',
  'microsoft jenny',
  'microsoft aria',
  'samantha',
  'daniel',
  'karen',
  'ava',
  'allison',
  'moira',
  'tessa',
  'alex',
  'siri',
  'natural',
  'neural',
  'enhanced',
];

const EXCLUDED_VOICE_PATTERNS = [
  'vietnam',
  'vi-vn',
  'vi_vn',
  'linh',
  'albert',
  'bad news',
  'bahh',
  'bells',
  'boing',
  'bubbles',
  'cellos',
  'deranged',
  'eddy',
  'espeak',
  'flo',
  'fred',
  'good news',
  'grandma',
  'grandpa',
  'hysterical',
  'jester',
  'junior',
  'kathy',
  'organ',
  'ralph',
  'reed',
  'rocko',
  'sandy',
  'shelley',
  'superstar',
  'trinoids',
  'whisper',
  'wobble',
  'zarvox',
];

const AVAILABLE_AUDIO_FILES = new Set(
  (Array.isArray(audioFileList) ? audioFileList : []).map((f) => String(f).toLowerCase())
);

let activeHtmlAudio = null;
let cachedUtterance = null;
let speakTimerId = null;

function isExcludedVoice(voice) {
  if (!voice) return true;
  const lang = String(voice.lang || '').toLowerCase();
  if (!lang.startsWith('en')) return true;
  const name = String(voice.name || '').toLowerCase();
  return EXCLUDED_VOICE_PATTERNS.some((bad) => name.includes(bad));
}

function getVoicePriorityRank(voice) {
  if (isExcludedVoice(voice)) return -9999;
  const name = String(voice.name || '').toLowerCase();
  const lang = String(voice.lang || '').toLowerCase();

  let score = 0;
  for (let i = 0; i < PREFERRED_VOICE_PATTERNS.length; i += 1) {
    if (name.includes(PREFERRED_VOICE_PATTERNS[i])) {
      score += 500 - i * 20;
      break;
    }
  }
  if (!voice.localService) score += 40;
  if (lang === 'en-us' || lang === 'en_us') score += 30;
  else if (lang === 'en-gb' || lang === 'en_gb') score += 20;
  else score += 10;
  return score;
}

export function getRankedEnglishVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    const all = window.speechSynthesis.getVoices() || [];
    return all
      .filter((v) => !isExcludedVoice(v))
      .map((voice) => ({ voice, score: getVoicePriorityRank(voice) }))
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.voice);
  } catch {
    return [];
  }
}

export function getSavedVoiceURI() {
  try {
    return localStorage.getItem(VOICE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setSavedVoiceURI(uri) {
  try {
    if (!uri) localStorage.removeItem(VOICE_STORAGE_KEY);
    else localStorage.setItem(VOICE_STORAGE_KEY, uri);
  } catch {
    // Ignore storage errors
  }
}

export function pickBestEnglishVoice() {
  const ranked = getRankedEnglishVoices();
  if (ranked.length === 0) return null;

  const savedUri = getSavedVoiceURI();
  if (savedUri) {
    const matched = ranked.find((v) => v.voiceURI === savedUri);
    if (matched) return matched;
  }
  return ranked[0];
}

export function warmupSpeechVoices(onVoicesReady) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return () => {};
  try {
    const synth = window.speechSynthesis;
    const notify = () => {
      synth.getVoices();
      onVoicesReady?.();
    };
    notify();

    const prevHandler = synth.onvoiceschanged;
    synth.onvoiceschanged = () => {
      if (typeof prevHandler === 'function') prevHandler();
      notify();
    };
    synth.addEventListener?.('voiceschanged', notify);
    return () => {
      synth.removeEventListener?.('voiceschanged', notify);
    };
  } catch {
    return () => {};
  }
}

function waitForVoicesLoaded(timeoutMs = 350) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }
  const synth = window.speechSynthesis;
  const existing = synth.getVoices();
  if (existing && existing.length > 0) return Promise.resolve(existing);

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener?.('voiceschanged', finish);
      resolve(synth.getVoices() || []);
    };
    synth.addEventListener?.('voiceschanged', finish);
    setTimeout(finish, timeoutMs);
  });
}

function formatTextForNaturalSpeech(rawText) {
  const clean = String(rawText || '')
    .replace(/_{2,}/g, ' blank ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  return /[.!?]$/.test(clean) ? clean : `${clean}.`;
}

function stopCurrentAudio() {
  if (speakTimerId) {
    clearTimeout(speakTimerId);
    speakTimerId = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      // Ignore pause errors
    }
    activeHtmlAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      const synth = window.speechSynthesis;
      if (synth.speaking || synth.pending) {
        synth.cancel();
      }
    } catch {
      // Ignore cancel errors
    }
  }
}

async function speakWithWebSpeech(text, { slow = false, rate, pitch = 1.0 } = {}) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const formatted = formatTextForNaturalSpeech(text);
  if (!formatted) return;

  try {
    await waitForVoicesLoaded(350);
    const synth = window.speechSynthesis;

    const runSpeak = () => {
      const utter = new SpeechSynthesisUtterance(formatted);
      utter.lang = 'en-US';
      const bestVoice = pickBestEnglishVoice();
      if (bestVoice) {
        utter.voice = bestVoice;
      }
      const targetRate = typeof rate === 'number' ? rate : slow ? 0.75 : 0.9;
      utter.rate = Math.max(0.65, Math.min(1.15, targetRate));
      utter.pitch = pitch;
      utter.volume = 1;

      cachedUtterance = utter;
      utter.onend = () => {
        if (cachedUtterance === utter) cachedUtterance = null;
      };
      utter.onerror = () => {
        if (cachedUtterance === utter) cachedUtterance = null;
      };
      synth.speak(utter);
    };

    speakTimerId = setTimeout(runSpeak, 25);
  } catch {
    // Ignore speech synthesis errors cleanly
  }
}

export function getAudioPathForText(rawText) {
  const trimmed = String(rawText || '').trim().toLowerCase();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const normalized = trimmed.replace(/[^a-z0-9_-]/g, '');
  if (!normalized) return null;
  const filename = `${normalized}.mp3`;
  return AVAILABLE_AUDIO_FILES.has(filename) ? `/audio/${filename}` : null;
}

/**
 * Layer 1: Play curated native MP3 from /public/audio/<word>.mp3 when present.
 * Layer 2: Fall back cleanly to natural-voice window.speechSynthesis.
 */
export function speakEnglish(text, { slow = false, rate, pitch = 1.0 } = {}) {
  if (typeof window === 'undefined') return;
  stopCurrentAudio();

  const mp3Path = getAudioPathForText(text);
  if (mp3Path && typeof Audio !== 'undefined') {
    try {
      const audio = new Audio(mp3Path);
      audio.playbackRate = typeof rate === 'number' ? rate : slow ? 0.75 : 1.0;
      if ('preservesPitch' in audio) audio.preservesPitch = true;
      if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = true;

      activeHtmlAudio = audio;
      audio.onended = () => {
        if (activeHtmlAudio === audio) activeHtmlAudio = null;
      };
      audio.onerror = () => {
        if (activeHtmlAudio === audio) activeHtmlAudio = null;
        speakWithWebSpeech(text, { slow, rate, pitch });
      };

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (activeHtmlAudio === audio) activeHtmlAudio = null;
          speakWithWebSpeech(text, { slow, rate, pitch });
        });
      }
      return;
    } catch {
      // Fall back to Web Speech API
    }
  }

  speakWithWebSpeech(text, { slow, rate, pitch });
}
