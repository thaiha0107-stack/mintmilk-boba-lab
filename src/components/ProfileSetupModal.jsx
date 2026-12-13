import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Lock,
  Check,
  RotateCcw,
  FileSpreadsheet,
  Trophy,
  KeyRound,
  Copy,
  Upload,
  Play,
  User,
  UserPlus,
  Users,
  Trash2,
  Coins,
  Award,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import { RANKS, TOTAL_SEASON_DAYS } from '../types/game';
import { TABLE_UPGRADE_COSTS, evaluateShopTierUnlock, formatCoins } from '../config/pricingConfig';
import { AVATAR_LIST, resolveAvatarUrl } from '../utils/avatars';
import {
  exportSaveCode,
  getRankInfo,
  importSaveCode,
  normalizeGrade,
} from '../utils/storage';
import { sound } from '../utils/sound';
import {
  getRankedEnglishVoices,
  getSavedVoiceURI,
  setSavedVoiceURI,
  speakEnglish,
  warmupSpeechVoices,
} from '../utils/speech';

const GRADES = [10, 11, 12];

export default function ProfileSetupModal({
  progress,
  savedProfiles = [],
  isFirstLaunch,
  hasExistingSave,
  onSaveProfile,
  onCreateNewProfile,
  onSwitchProfile,
  onDeleteProfile,
  onContinueExisting,
  onImportSaveCode,
  onSwitchMode,
  onSelectDay,
  onUnlockTable,
  onOpenLeaderboard,
  onOpenTeacherBank,
  onResetAll,
  onClose,
}) {
  const [modalTab, setModalTab] = useState('profile'); // 'profile' | 'cafe'
  const [creatingNew, setCreatingNew] = useState(Boolean(isFirstLaunch));

  const initialName =
    isFirstLaunch && (!progress.playerName || progress.playerName === 'Mint Barista')
      ? ''
      : progress.playerName || '';
  const initialGrade = normalizeGrade(progress.grade, progress.classCode);

  const [name, setName] = useState(initialName);
  const [grade, setGrade] = useState(initialGrade);
  const [classCode, setClassCode] = useState(progress.classCode || `${initialGrade}A1`);
  const [avatar, setAvatar] = useState(() => resolveAvatarUrl(progress.avatar));

  // Save Code panel state
  const [showSaveCodeBox, setShowSaveCodeBox] = useState(false);
  const [pasteCode, setPasteCode] = useState('');
  const [codeFeedback, setCodeFeedback] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Voice settings state
  const [voices, setVoices] = useState(() => getRankedEnglishVoices());
  const [selectedVoiceURI, setSelectedVoiceURI] = useState(() => getSavedVoiceURI());

  useEffect(() => {
    warmupSpeechVoices();
    const refresh = () => setVoices(getRankedEnglishVoices());
    refresh();
    window.speechSynthesis?.addEventListener?.('voiceschanged', refresh);
    return () => {
      window.speechSynthesis?.removeEventListener?.('voiceschanged', refresh);
    };
  }, []);

  const rankInfo = getRankInfo(progress.exp);
  const trimmedName = name.trim();
  const canEnterShop = trimmedName.length > 0;

  const handleSelectGrade = (nextGrade) => {
    sound.playPop();
    setGrade(nextGrade);
    setClassCode((prev) => {
      const clean = String(prev || '').trim().toUpperCase();
      if (!clean) return `${nextGrade}A1`;
      if (/^(10|11|12)(.*)$/.test(clean)) {
        return clean.replace(/^(10|11|12)/, String(nextGrade));
      }
      return clean;
    });
  };

  const handleStartNewProfileDraft = () => {
    sound.playPop();
    setCreatingNew(true);
    setName('');
    setGrade(10);
    setClassCode('10A1');
    setAvatar(AVATAR_LIST[0] || '/avatars/avatar-1.png');
  };

  const handleSelectExistingProfile = (prof) => {
    sound.playPop();
    setCreatingNew(false);
    onSwitchProfile?.(prof.profileId);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canEnterShop) return;
    const finalClass = classCode.trim().toUpperCase() || `${grade}A1`;
    const payload = {
      playerName: trimmedName,
      grade,
      classCode: finalClass,
      avatar: resolveAvatarUrl(avatar),
    };
    if (creatingNew && !isFirstLaunch) {
      onCreateNewProfile?.(payload);
    } else {
      onSaveProfile?.(payload);
    }
  };

  const handleCopySaveCode = async () => {
    const draftProgress = {
      ...progress,
      playerName: trimmedName || progress.playerName || 'Mint Barista',
      grade,
      classCode: classCode.trim().toUpperCase() || `${grade}A1`,
      avatar: resolveAvatarUrl(avatar),
    };
    const code = exportSaveCode(draftProgress);
    try {
      await navigator.clipboard.writeText(code);
      sound.playCorrect();
      setCopiedCode(true);
      setCodeFeedback({ ok: true, msg: 'Save Code copied (Name, Grade, Class & Avatar)!' });
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setPasteCode(code);
      setCodeFeedback({ ok: true, msg: 'Save Code generated below.' });
    }
  };

  const handleApplyImportCode = () => {
    if (!pasteCode.trim()) return;
    try {
      const restored = importSaveCode(pasteCode);
      sound.playCorrect();
      setCodeFeedback({ ok: true, msg: `Loaded profile ${restored.playerName} (${restored.classCode})!` });
      onImportSaveCode?.(restored);
    } catch (err) {
      sound.playWrong();
      setCodeFeedback({ ok: false, msg: err?.message || 'Invalid Save Code.' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-3">
      <div className="w-full max-w-[372px] md:max-w-[420px] max-h-[93dvh] flex flex-col rounded-[28px] bg-gradient-to-b from-white via-cream-50 to-blush-50/60 border-4 border-mint-300 shadow-2xl overflow-hidden">
        {/* Top Banner with Mascot & Preview Avatar */}
        <div className="relative px-4 pt-3 pb-2.5 bg-gradient-to-r from-mint-100 via-cream-50 to-blush-100 border-b border-mint-200 flex items-center gap-2.5 shrink-0">
          <img
            src="/poke/poke-logo.png"
            alt="Poke mascot"
            className="w-11 h-11 object-contain shrink-0 drop-shadow-sm"
          />
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[9px] font-extrabold text-blush-600 border border-blush-200 mb-0.5">
              <Sparkles className="w-2.5 h-2.5" />
              <span>{isFirstLaunch ? 'WELCOME TO MINTMILK' : 'STUDENT PROFILE'}</span>
            </div>
            <h2 className="font-display text-base font-bold text-slate-800 leading-tight truncate">
              MintMilk Boba Lab RPG
            </h2>
            <p className="text-[9.5px] font-bold text-mint-700 leading-tight">
              {isFirstLaunch
                ? '3 quick steps to open your café & pick your grade'
                : `${rankInfo.current.name} · ${progress.exp} EXP · ${formatCoins(progress.coins, true)} Mint Coins`}
            </p>
          </div>
          <img
            src={avatar}
            alt="Selected avatar"
            className="w-10 h-10 rounded-full object-cover border-2 border-blush-400 ring-2 ring-mint-300 shadow-sm shrink-0"
          />
          {!isFirstLaunch && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close student profile"
              className="rounded-full bg-white p-1.5 text-slate-500 border border-slate-200 active:scale-90 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Mode Switch Tabs when editing profile */}
        {!isFirstLaunch && (
          <div className="grid grid-cols-2 gap-1.5 px-3 pt-2 pb-1 bg-white/70 border-b border-cream-200 shrink-0">
            <button
              type="button"
              onClick={() => setModalTab('profile')}
              className={`rounded-xl py-1.5 text-xs font-extrabold border-2 flex items-center justify-center gap-1 transition ${
                modalTab === 'profile'
                  ? 'bg-mint-500 text-white border-mint-600 shadow-sm'
                  : 'bg-white text-slate-600 border-cream-300'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Student Profile</span>
            </button>
            <button
              type="button"
              onClick={() => setModalTab('cafe')}
              className={`rounded-xl py-1.5 text-xs font-extrabold border-2 flex items-center justify-center gap-1 transition ${
                modalTab === 'cafe'
                  ? 'bg-blush-400 text-white border-blush-500 shadow-sm'
                  : 'bg-white text-slate-600 border-cream-300'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Shop &amp; Settings</span>
            </button>
          </div>
        )}

        {/* TAB 1 (or First Launch Onboarding): 3-Step Profile Form + Saved Profiles Switcher */}
        {(isFirstLaunch || modalTab === 'profile') && (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto thin-scroll p-3 space-y-2.5">
            {/* Saved Profiles Switcher (multi-student support on the same browser) */}
            {savedProfiles.length > 0 && (
              <div className="rounded-2xl bg-white p-2 border border-mint-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold text-mint-800 flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    <span>Saved Profiles ({savedProfiles.length})</span>
                  </span>
                  {!creatingNew && (
                    <button
                      type="button"
                      onClick={handleStartNewProfileDraft}
                      className="inline-flex items-center gap-1 rounded-full bg-blush-50 text-blush-600 border border-blush-200 px-2 py-0.5 text-[9px] font-extrabold active:scale-95"
                    >
                      <UserPlus className="w-2.5 h-2.5" />
                      <span>New Profile</span>
                    </button>
                  )}
                </div>

                <div className="flex gap-1.5 overflow-x-auto thin-scroll pb-0.5">
                  {savedProfiles.map((prof) => {
                    const isActive = !creatingNew && prof.profileId === progress.profileId;
                    return (
                      <div
                        key={prof.profileId}
                        className={`shrink-0 rounded-xl border-2 p-1 pr-2 flex items-center gap-1.5 transition ${
                          isActive
                            ? 'bg-mint-50 border-mint-500 shadow-sm'
                            : 'bg-cream-50 border-cream-200 hover:border-blush-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectExistingProfile(prof)}
                          className="flex items-center gap-1.5 text-left"
                        >
                          <img
                            src={prof.avatar}
                            alt={prof.playerName}
                            className="w-7 h-7 rounded-full object-cover border border-white shadow-sm shrink-0"
                          />
                          <div className="leading-tight">
                            <div className="text-[10px] font-extrabold text-slate-800 max-w-[74px] truncate">
                              {prof.playerName}
                            </div>
                            <div className="text-[8px] font-bold text-mint-700">
                              G{prof.grade} · {prof.classCode}
                            </div>
                          </div>
                        </button>
                        {!isActive && savedProfiles.length > 1 && onDeleteProfile && (
                          <button
                            type="button"
                            aria-label={`Delete profile ${prof.playerName}`}
                            onClick={() => {
                              sound.playPop();
                              onDeleteProfile(prof.profileId);
                            }}
                            className="p-0.5 text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 1: Student Name */}
            <div className="rounded-2xl bg-white p-2.5 border-2 border-mint-200 shadow-sm space-y-1">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="onboarding-name-input"
                  className="text-[11px] font-extrabold text-mint-800 flex items-center gap-1.5"
                >
                  <span className="w-4 h-4 rounded-full bg-mint-500 text-white text-[9px] flex items-center justify-center font-bold">
                    1
                  </span>
                  <span>{creatingNew ? 'New Profile · Enter your name' : 'Enter your name'}</span>
                  <span className="text-rose-500">*</span>
                </label>
                {!canEnterShop && (
                  <span className="text-[9px] font-bold text-blush-500">Required</span>
                )}
              </div>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-mint-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="onboarding-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={18}
                  placeholder="Enter your name (e.g. Minh Anh, Alex)..."
                  autoFocus={isFirstLaunch}
                  className="w-full rounded-xl border-2 border-mint-200 bg-mint-50/40 pl-8 pr-3 py-1.5 text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:border-mint-400 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Step 2: Select Grade (Grade 10 / 11 / 12) & Class Code */}
            <div className="rounded-2xl bg-white p-2.5 border-2 border-blush-200 shadow-sm space-y-1.5">
              <div className="text-[11px] font-extrabold text-blush-700 flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-blush-400 text-white text-[9px] flex items-center justify-center font-bold">
                  2
                </span>
                <span>Select Grade &amp; Class</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="grid grid-cols-3 gap-1 flex-1">
                  {GRADES.map((g) => {
                    const active = grade === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => handleSelectGrade(g)}
                        className={`rounded-xl py-1.5 text-[11px] font-extrabold border-b-[3px] transition-all active:translate-y-0.5 ${
                          active
                            ? 'bg-gradient-to-b from-blush-300 to-blush-400 text-white border-blush-500 shadow-sm'
                            : 'bg-cream-100 text-slate-700 border-cream-300 hover:bg-blush-50'
                        }`}
                      >
                        Grade {g}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  aria-label="Class code"
                  value={classCode}
                  onChange={(e) => setClassCode(e.target.value)}
                  maxLength={10}
                  placeholder={`${grade}A1`}
                  className="w-[70px] shrink-0 rounded-xl border-2 border-mint-200 bg-mint-50/40 px-2 py-1.5 text-center text-xs font-extrabold text-slate-800 uppercase focus:border-mint-400 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Step 3: Free 100% Unlocked Avatar PNG Grid */}
            <div className="rounded-2xl bg-white p-2.5 border-2 border-mint-200 shadow-sm space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-mint-800 flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-mint-500 text-white text-[9px] flex items-center justify-center font-bold">
                    3
                  </span>
                  <span>Choose Your Avatar</span>
                </span>
                <span className="rounded-full bg-mint-100 text-mint-700 border border-mint-300 px-2 py-0.5 text-[9px] font-extrabold">
                  {AVATAR_LIST.length} free avatars
                </span>
              </div>

              <div className="max-h-[148px] overflow-y-auto thin-scroll rounded-xl bg-gradient-to-b from-mint-50/50 to-blush-50/40 p-2 border border-mint-100">
                <div className="grid grid-cols-5 gap-2 place-items-center">
                  {AVATAR_LIST.map((src, idx) => {
                    const selected = avatar === src;
                    return (
                      <button
                        key={src}
                        type="button"
                        aria-label={`Choose avatar ${idx + 1}`}
                        aria-pressed={selected}
                        onClick={() => {
                          sound.playPop();
                          setAvatar(src);
                        }}
                        className={`relative rounded-full p-0.5 transition-all focus:outline-none ${
                          selected
                            ? 'ring-2 ring-mint-400 border-2 border-blush-400 bg-white shadow-md scale-105'
                            : 'border border-white/90 hover:scale-105 opacity-90 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={src}
                          alt={`Avatar ${idx + 1}`}
                          loading="lazy"
                          className="w-11 h-11 rounded-full object-cover block"
                        />
                        {selected && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-gradient-to-r from-mint-500 to-blush-400 text-white border border-white shadow flex items-center justify-center">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Submit / Continue / Save Code */}
            <div className="space-y-1.5 pt-0.5">
              <div className={`grid gap-2 ${hasExistingSave && isFirstLaunch ? 'grid-cols-2' : 'grid-cols-1'}`}>
                <button
                  type="submit"
                  disabled={!canEnterShop}
                  className={`rounded-2xl py-2.5 px-3 font-display text-sm font-bold border-b-4 shadow-pixar-sm transition-all flex items-center justify-center gap-1.5 ${
                    canEnterShop
                      ? 'bg-gradient-to-r from-mint-400 via-mint-500 to-blush-400 text-white border-mint-600 active:translate-y-0.5'
                      : 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed'
                  }`}
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    {creatingNew && !isFirstLaunch ? 'Create & Enter MintMilk Lab' : 'Enter MintMilk Lab'}
                  </span>
                </button>

                {hasExistingSave && isFirstLaunch && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playCorrect();
                      onContinueExisting?.();
                    }}
                    className="rounded-2xl py-2.5 px-3 font-display text-sm font-bold bg-gradient-to-r from-blush-400 to-pink-400 text-white border-b-4 border-blush-500 shadow-pixar-sm active:translate-y-0.5 flex items-center justify-center gap-1"
                  >
                    <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span>Continue</span>
                  </button>
                )}
              </div>

              {isFirstLaunch && (
                <>
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => {
                        sound.playPop();
                        setShowSaveCodeBox((v) => !v);
                        setCodeFeedback(null);
                      }}
                      className="inline-flex items-center gap-1 text-[10px] font-extrabold text-mint-700 hover:underline py-0.5"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>{showSaveCodeBox ? 'Hide Save Code' : 'Have a Save Code? Enter here'}</span>
                    </button>
                  </div>

                  {showSaveCodeBox && (
                    <div className="rounded-2xl bg-white p-2 border border-mint-200 space-y-1.5">
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={pasteCode}
                          onChange={(e) => setPasteCode(e.target.value)}
                          placeholder="Paste MMBL1:... code to restore"
                          className="flex-1 min-w-0 rounded-xl border border-mint-200 bg-mint-50/40 px-2.5 py-1 text-[10px] font-bold text-slate-700 focus:border-mint-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleApplyImportCode}
                          className="rounded-xl bg-mint-500 text-white px-2.5 py-1 text-[10px] font-extrabold shrink-0 active:scale-95"
                        >
                          Restore
                        </button>
                      </div>
                      {codeFeedback && (
                        <p
                          className={`text-[10px] font-bold ${
                            codeFeedback.ok ? 'text-mint-700' : 'text-rose-500'
                          }`}
                        >
                          {codeFeedback.msg}
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </form>
        )}

        {/* TAB 2 (Returning Players): Leaderboard, Save Code, Ranks, Tables, Modes, Teacher CSV Bank */}
        {!isFirstLaunch && modalTab === 'cafe' && (
          <div className="flex-1 overflow-y-auto thin-scroll p-3 space-y-2.5">
            {/* Leaderboard & Save Code */}
            <div className="rounded-2xl bg-white p-3 border border-blush-200 space-y-2">
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="w-full rounded-xl py-2 font-display text-xs font-bold bg-gradient-to-r from-amber-100 to-blush-100 text-slate-800 border-2 border-amber-300 flex items-center justify-center gap-1.5 active:scale-95"
              >
                <Trophy className="w-4 h-4 text-amber-500" />
                <span>Class Leaderboard (Grade {grade})</span>
              </button>

              <div className="pt-1 border-t border-cream-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-slate-700 flex items-center gap-1">
                    <KeyRound className="w-3.5 h-3.5 text-mint-600" />
                    <span>Save Code (Name · Grade · Class · Avatar)</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleCopySaveCode}
                    className="rounded-lg bg-mint-100 text-mint-800 border border-mint-300 px-2 py-0.5 text-[10px] font-extrabold flex items-center gap-1 active:scale-95"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                  </button>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={pasteCode}
                    onChange={(e) => setPasteCode(e.target.value)}
                    placeholder="Paste MMBL1:... code to load"
                    className="flex-1 min-w-0 rounded-xl border border-mint-200 bg-mint-50/40 px-2.5 py-1 text-[10px] font-bold text-slate-700 focus:border-mint-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleApplyImportCode}
                    className="rounded-xl bg-blush-400 text-white px-2.5 py-1 text-[10px] font-extrabold flex items-center gap-1 shrink-0 active:scale-95"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Import</span>
                  </button>
                </div>
                {codeFeedback && (
                  <p
                    className={`text-[10px] font-bold ${
                      codeFeedback.ok ? 'text-mint-700' : 'text-rose-500'
                    }`}
                  >
                    {codeFeedback.msg}
                  </p>
                )}
              </div>
            </div>

            {/* Rank Ladder */}
            <div className="rounded-2xl bg-white p-3 border border-blush-200">
              <div className="text-[11px] font-extrabold text-slate-700 mb-1.5 flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-blush-500" />
                <span>Barista Ranks</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {RANKS.map((r) => {
                  const unlocked = progress.exp >= r.minExp;
                  return (
                    <span
                      key={r.name}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 ${
                        unlocked
                          ? 'bg-mint-100 border-mint-400 text-mint-700'
                          : 'bg-slate-100 border-slate-200 text-slate-400'
                      }`}
                    >
                      <Award className="w-2.5 h-2.5" />
                      <span>{r.name}</span>
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Table Upgrades (Tier 3 Seating Expansion) */}
            <div className="rounded-2xl bg-white p-3 border border-oak-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-slate-700">
                  Serving Tables ({progress.unlockedTables}/4 tables)
                </span>
                <span className="text-[11px] font-extrabold text-amber-600 inline-flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5" />
                  <span>{formatCoins(progress.coins)}</span>
                </span>
              </div>
              {(() => {
                const tier3Eval = evaluateShopTierUnlock(3, progress);
                return (
                  <>
                    {!tier3Eval.isUnlocked && (
                      <div className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2 py-0.5 text-[9.5px] font-extrabold text-amber-800">
                        <Lock className="w-3 h-3 shrink-0" />
                        <span>{tier3Eval.requirementText}</span>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      {[3, 4].map((tableNum) => {
                        const cost = TABLE_UPGRADE_COSTS[tableNum];
                        const owned = progress.unlockedTables >= tableNum;
                        const prevOwned = progress.unlockedTables >= tableNum - 1;
                        const canBuy = !owned && prevOwned && tier3Eval.isUnlocked && progress.coins >= cost;
                        return (
                          <button
                            key={tableNum}
                            type="button"
                            disabled={!canBuy}
                            onClick={() => onUnlockTable(tableNum)}
                            className={`rounded-xl py-2 px-2 text-xs font-bold border-2 flex items-center justify-center gap-1 transition ${
                              owned
                                ? 'bg-mint-100 border-mint-400 text-mint-700'
                                : canBuy
                                ? 'bg-amber-100 border-amber-400 text-amber-800 active:scale-95'
                                : 'bg-slate-100 border-slate-200 text-slate-400'
                            }`}
                          >
                            {owned ? (
                              <>
                                <Check className="w-3.5 h-3.5 shrink-0" />
                                <span className="whitespace-nowrap">
                                  {tableNum === 3 ? '4-Seat' : 'Long'} Unlocked
                                </span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-3 h-3 shrink-0" />
                                <span className="whitespace-nowrap">
                                  {tableNum === 3 ? '4-Seat' : 'Long'} · {formatCoins(cost, true)}
                                </span>
                              </>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Mode & Day Selector */}
            <div className="rounded-2xl bg-white p-3 border border-mint-200 space-y-2">
              <div className="text-[11px] font-extrabold text-slate-700">Shop Game Mode</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onSwitchMode('season')}
                  className={`rounded-xl py-1.5 text-xs font-bold border-2 ${
                    progress.mode === 'season'
                      ? 'bg-mint-500 text-white border-mint-600'
                      : 'bg-cream-50 text-slate-600 border-cream-300'
                  }`}
                >
                  Season 1 (10 Days)
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchMode('endless')}
                  className={`rounded-xl py-1.5 text-xs font-bold border-2 ${
                    progress.mode === 'endless'
                      ? 'bg-blush-400 text-white border-blush-500'
                      : 'bg-cream-50 text-slate-600 border-cream-300'
                  }`}
                >
                  Endless Mode
                </button>
              </div>

              {progress.mode === 'season' && (
                <div className="grid grid-cols-5 gap-1 pt-1">
                  {Array.from({ length: TOTAL_SEASON_DAYS }).map((_, i) => {
                    const d = i + 1;
                    const active = progress.currentDay === d;
                    const done = progress.completedDays.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => onSelectDay(d)}
                        className={`rounded-lg py-1 text-[10px] font-extrabold border ${
                          active
                            ? 'bg-blush-400 text-white border-blush-500'
                            : done
                            ? 'bg-mint-100 text-mint-700 border-mint-300'
                            : 'bg-cream-50 text-slate-600 border-cream-300'
                        }`}
                      >
                        D{d}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Natural English Voice Selector */}
            <div className="rounded-2xl bg-white p-3 border border-mint-200 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-slate-700 flex items-center gap-1">
                  <Volume2 className="w-3.5 h-3.5 text-mint-600" />
                  <span>Natural English Voice</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    speakEnglish('Welcome to MintMilk Boba Lab! What can I get for you today?')
                  }
                  className="rounded-lg bg-mint-500 text-white px-2 py-0.5 text-[10px] font-extrabold flex items-center gap-1 active:scale-95"
                >
                  <Volume2 className="w-3 h-3" />
                  <span>Test Voice</span>
                </button>
              </div>
              <select
                aria-label="Natural English Voice"
                value={selectedVoiceURI}
                onChange={(e) => {
                  const nextUri = e.target.value;
                  setSelectedVoiceURI(nextUri);
                  setSavedVoiceURI(nextUri);
                  speakEnglish('Hello! I am ready to read your English orders clearly.');
                }}
                className="w-full rounded-xl border border-mint-200 bg-mint-50/40 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 focus:border-mint-400 focus:outline-none"
              >
                <option value="">
                  Auto Best Natural ({voices[0]?.name || 'System Natural English'})
                </option>
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={onOpenTeacherBank}
              className="w-full rounded-xl py-2 font-display text-xs font-bold bg-mint-100 text-mint-800 border-2 border-mint-300 flex items-center justify-center gap-1.5 active:scale-95"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Teacher: Question Bank (CSV)</span>
            </button>

            <button
              type="button"
              onClick={onResetAll}
              className="w-full rounded-xl py-1.5 text-[11px] font-bold text-rose-500 hover:bg-rose-50 flex items-center justify-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear All Browser Data</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
