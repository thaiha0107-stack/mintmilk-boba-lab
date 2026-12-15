import React, { useState, useEffect, useMemo } from 'react';
import {
  Trophy,
  X,
  Sparkles,
  Filter,
  Medal,
  Award,
  Coins,
  Star,
  Wifi,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import { getCombinedLeaderboard, getRankInfo, normalizeGrade } from '../utils/storage';
import {
  resolveStudentLeaderboardId,
  subscribeLiveLeaderboard,
  syncStudentScoreToFirestore,
} from '../utils/firebaseLeaderboard';
import { resolveAvatarUrl } from '../utils/avatars';
import { formatCoins } from '../config/pricingConfig';
import { sound } from '../utils/sound';

const GRADES = [10, 11, 12];

export default function LeaderboardModal({ progress, onClose }) {
  const defaultGrade = normalizeGrade(progress?.grade, progress?.classCode);
  const [selectedGrade, setSelectedGrade] = useState(defaultGrade);
  const [onlyMyClass, setOnlyMyClass] = useState(false);
  const [liveEntries, setLiveEntries] = useState(null);
  const [syncStatus, setSyncStatus] = useState('connecting'); // 'connecting' | 'live' | 'offline'

  const myDocId = resolveStudentLeaderboardId(progress);
  const normalizedMyClass = String(progress?.classCode || '10A1').trim().toUpperCase();

  useEffect(() => {
    let active = true;
    setSyncStatus('connecting');

    if (progress?.hasSeenOnboarding) {
      syncStudentScoreToFirestore(progress);
    }

    const unsubscribe = subscribeLiveLeaderboard(
      (entries) => {
        if (!active) return;
        setLiveEntries(entries);
        setSyncStatus('live');
      },
      () => {
        if (!active) return;
        setSyncStatus('offline');
      },
      120
    );

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [myDocId, progress?.hasSeenOnboarding]);

  const allEntries = useMemo(() => {
    if (syncStatus === 'live' && Array.isArray(liveEntries)) {
      const normalized = liveEntries.map((entry) => ({
        ...entry,
        isCurrentPlayer:
          entry.id === myDocId ||
          entry.profileId === myDocId ||
          (Boolean(progress?.profileId) && entry.profileId === progress.profileId),
      }));

      // Ensure active student appears immediately even before first echo write arrives
      const hasMe = normalized.some((e) => e.isCurrentPlayer);
      if (!hasMe && progress?.hasSeenOnboarding && String(progress?.playerName || '').trim()) {
        normalized.push({
          id: myDocId,
          profileId: myDocId,
          playerName: String(progress.playerName).trim(),
          grade: normalizeGrade(progress.grade, progress.classCode),
          classCode: normalizedMyClass || '10A1',
          avatar: resolveAvatarUrl(progress.avatar),
          exp: Math.max(0, Number(progress.exp) || 0),
          coins: Math.max(0, Number(progress.coins) || 0),
          totalThreeStars: Math.max(0, Number(progress.totalThreeStars) || 0),
          isCurrentPlayer: true,
        });
      }

      return normalized.sort((a, b) => (b.exp - a.exp) || (b.coins - a.coins));
    }

    return getCombinedLeaderboard(progress);
  }, [syncStatus, liveEntries, myDocId, normalizedMyClass, progress]);

  const filteredEntries = useMemo(() => {
    return allEntries.filter((entry) => {
      if (entry.grade !== selectedGrade) return false;
      if (onlyMyClass && entry.classCode !== normalizedMyClass) return false;
      return true;
    });
  }, [allEntries, selectedGrade, onlyMyClass, normalizedMyClass]);

  const renderRankPosition = (idx) => {
    if (idx === 0) return <Medal className="w-4 h-4 text-amber-500 mx-auto" />;
    if (idx === 1) return <Medal className="w-4 h-4 text-slate-400 mx-auto" />;
    if (idx === 2) return <Medal className="w-4 h-4 text-amber-700 mx-auto" />;
    return <span>#{idx + 1}</span>;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-3 pb-safe overflow-x-hidden">
      <div className="w-full max-w-full sm:max-w-[380px] max-h-[88dvh] flex flex-col rounded-3xl bg-cream-50 border-4 border-blush-300 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-mint-100 via-cream-50 to-blush-100 border-b border-mint-200 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center text-amber-600 shadow-sm shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="font-display text-base font-bold text-slate-800 leading-tight">
                  Class Leaderboard
                </h2>
                {syncStatus === 'live' ? (
                  <span
                    data-testid="leaderboard-live-badge"
                    className="inline-flex items-center gap-1 rounded-full bg-mint-500 text-white px-2 py-0.5 text-[9px] font-extrabold shadow-xs"
                  >
                    <Wifi className="w-2.5 h-2.5 shrink-0" />
                    <span>LIVE</span>
                  </span>
                ) : syncStatus === 'connecting' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 px-2 py-0.5 text-[9px] font-extrabold">
                    <RefreshCw className="w-2.5 h-2.5 animate-spin shrink-0" />
                    <span>Syncing</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 text-slate-700 px-2 py-0.5 text-[9px] font-extrabold">
                    <WifiOff className="w-2.5 h-2.5 shrink-0" />
                    <span>Local</span>
                  </span>
                )}
              </div>
              <p className="text-[10px] font-bold text-mint-700 truncate">
                Barista Rankings · Grade {selectedGrade}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close leaderboard"
            className="rounded-full bg-white p-1.5 text-slate-500 border border-slate-200 active:scale-90 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Grade & Class Filter */}
        <div className="px-3 pt-2.5 pb-2 space-y-1.5 bg-white/70 border-b border-cream-200 shrink-0">
          <div className="grid grid-cols-3 gap-1.5">
            {GRADES.map((g) => {
              const active = selectedGrade === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    sound.playPop();
                    setSelectedGrade(g);
                  }}
                  className={`rounded-xl py-1.5 text-xs font-extrabold border-2 transition ${
                    active
                      ? 'bg-blush-400 text-white border-blush-500 shadow-sm'
                      : 'bg-white text-slate-600 border-cream-300'
                  }`}
                >
                  Grade {g}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>
                Showing {filteredEntries.length} baristas
                {syncStatus === 'live' ? ' (Firestore Real-time)' : ''}
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                setOnlyMyClass((v) => !v);
              }}
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold border transition flex items-center gap-1 ${
                onlyMyClass
                  ? 'bg-mint-500 text-white border-mint-600'
                  : 'bg-white text-mint-700 border-mint-300'
              }`}
            >
              <Filter className="w-2.5 h-2.5" />
              <span>Only {normalizedMyClass}</span>
            </button>
          </div>
        </div>

        {/* Scrollable Ranked Rows */}
        <div className="flex-1 overflow-y-auto thin-scroll p-3 space-y-2">
          {syncStatus === 'connecting' && filteredEntries.length === 0 ? (
            <div className="rounded-2xl bg-white p-5 border-2 border-dashed border-mint-200 text-center text-xs font-bold text-mint-700 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Connecting to class leaderboard...</span>
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="rounded-2xl bg-white p-5 border-2 border-dashed border-mint-200 text-center text-xs font-bold text-slate-500">
              No baristas in {onlyMyClass ? normalizedMyClass : `Grade ${selectedGrade}`} yet. Play and earn EXP to claim #1!
            </div>
          ) : (
            filteredEntries.map((entry, idx) => {
              const rank = getRankInfo(entry.exp).current;
              return (
                <div
                  key={`${entry.id}-${entry.classCode}-${idx}`}
                  className={`rounded-2xl p-2.5 border-2 flex items-center gap-2.5 transition ${
                    entry.isCurrentPlayer
                      ? 'bg-gradient-to-r from-mint-50 to-blush-50 border-mint-400 shadow-pixar-sm'
                      : 'bg-white border-cream-200'
                  }`}
                >
                  <div className="w-6 text-center font-display text-xs font-extrabold text-slate-600 shrink-0">
                    {renderRankPosition(idx)}
                  </div>

                  <div className="relative shrink-0">
                    <img
                      src={entry.avatar}
                      alt={entry.playerName}
                      className={`w-10 h-10 rounded-full object-cover border-2 shadow-sm ${
                        entry.isCurrentPlayer ? 'border-blush-400' : 'border-mint-200'
                      }`}
                    />
                    <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-mint-500 text-white flex items-center justify-center border border-white shadow">
                      <Award className="w-2.5 h-2.5" />
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-slate-800 truncate">
                        {entry.playerName}
                      </span>
                      {entry.isCurrentPlayer && (
                        <span className="rounded-full bg-blush-400 text-white px-1.5 py-0.2 text-[8px] font-extrabold shrink-0">
                          YOU
                        </span>
                      )}
                      <span className="rounded bg-mint-100 text-mint-700 px-1.5 py-0.5 text-[9px] font-extrabold shrink-0">
                        {entry.classCode}
                      </span>
                    </div>
                    <div className="text-[10px] font-bold text-slate-500 mt-0.5 flex items-center gap-1">
                      <span>{rank.name} · {entry.totalThreeStars || 0}</span>
                      <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400" />
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xs font-extrabold text-mint-700">
                      {entry.exp} EXP
                    </div>
                    <div className="text-[10px] font-bold text-amber-600 inline-flex items-center gap-0.5 justify-end">
                      <span>{formatCoins(entry.coins, true)}</span>
                      <Coins className="w-3 h-3" />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
