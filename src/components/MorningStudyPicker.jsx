import React, { useState, useEffect } from 'react';
import { BookOpen, Sparkles, ArrowRight, Check, Layers, FileSpreadsheet } from 'lucide-react';
import { getUnitsForGrade } from '../data/curriculum';
import { getUnitPoolStats } from '../utils/questionPool';
import { sound } from '../utils/sound';
import UnitIcon from './UnitIcon';

const GRADES = [10, 11, 12];

export default function MorningStudyPicker({
  dayNumber,
  initialGrade = 10,
  initialUnits = [1],
  bankVersion = 0,
  onOpenTeacherBank,
  onConfirmTopic,
}) {
  const [selectedGrade, setSelectedGrade] = useState(initialGrade);
  const [selectedUnits, setSelectedUnits] = useState(
    Array.isArray(initialUnits) && initialUnits.length > 0 ? initialUnits : [1]
  );

  useEffect(() => {
    setSelectedGrade(initialGrade);
  }, [initialGrade]);

  const unitsList = getUnitsForGrade(selectedGrade);

  const handleGradeChange = (grade) => {
    sound.playPop();
    setSelectedGrade(grade);
    const nextUnits = getUnitsForGrade(grade);
    const validSet = new Set(nextUnits.map((u) => u.unit));
    setSelectedUnits((prev) => {
      const kept = prev.filter((u) => validSet.has(u));
      if (kept.length > 0) return kept;
      return [nextUnits[0]?.unit || 1];
    });
  };

  const toggleUnit = (unitNum) => {
    sound.playPop();
    setSelectedUnits((prev) => {
      if (prev.includes(unitNum)) {
        // Keep at least 1 unit selected unless toggling to another; allow single-click replace or multi-toggle
        return prev.length > 1 ? prev.filter((u) => u !== unitNum) : prev;
      }
      return [...prev, unitNum].sort((a, b) => a - b);
    });
  };

  const handleSelectAll = () => {
    sound.playPop();
    if (selectedUnits.length === unitsList.length) {
      setSelectedUnits([1]);
    } else {
      setSelectedUnits(unitsList.map((u) => u.unit));
    }
  };

  const totalSelectedQuestions = selectedUnits.reduce(
    (sum, uNum) => sum + getUnitPoolStats(selectedGrade, uNum).total,
    0
  );

  return (
    <div className="h-full w-full flex flex-col justify-between bg-gradient-to-b from-mint-50 to-cream-50 px-3 py-2 overflow-hidden">
      {/* Header */}
      <div className="space-y-1.5 shrink-0">
        <div className="rounded-2xl bg-white p-2 border-2 border-mint-200 shadow-pixar-sm flex items-center gap-2">
          <img
            src="/poke/poke-study.png"
            alt="Poke study"
            className="w-10 h-10 object-contain shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <h3 className="font-display text-xs font-bold text-mint-700 flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Today&apos;s Study Focus · Day {dayNumber}</span>
              </h3>
              <span className="text-[9px] font-extrabold bg-mint-100 text-mint-700 px-1.5 py-0.5 rounded-full">
                {totalSelectedQuestions} Qs
              </span>
            </div>
            <p className="text-[10px] font-semibold text-slate-600 leading-tight mt-0.5">
              Select a <strong>Grade (10/11/12)</strong> &amp; check one or more <strong>Units</strong> to practice today!
            </p>
          </div>
        </div>

        {/* Grade Selector + Select All */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="grid grid-cols-3 gap-1 flex-1">
            {GRADES.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => handleGradeChange(g)}
                className={`rounded-xl py-1 text-xs font-extrabold border-2 transition ${
                  selectedGrade === g
                    ? 'bg-blush-400 text-white border-blush-500 shadow-sm'
                    : 'bg-white text-slate-600 border-cream-300'
                }`}
              >
                Grade {g}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleSelectAll}
            className="rounded-xl px-2.5 py-1 text-[10px] font-extrabold bg-white text-mint-700 border-2 border-mint-300 shrink-0 active:scale-95 flex items-center gap-1"
          >
            <Layers className="w-3 h-3" />
            <span>{selectedUnits.length === unitsList.length ? 'Only U1' : 'All Units'}</span>
          </button>
        </div>
      </div>

      {/* Scrollable Unit List with Available Question Counts */}
      <div className="flex-1 overflow-y-auto thin-scroll my-1.5 space-y-1.5 pr-0.5">
        {unitsList.map((u) => {
          const active = selectedUnits.includes(u.unit);
          const stats = getUnitPoolStats(selectedGrade, u.unit);
          return (
            <button
              key={`${selectedGrade}-${u.unit}`}
              type="button"
              onClick={() => toggleUnit(u.unit)}
              className={`w-full text-left rounded-2xl px-2.5 py-2 border-2 transition flex items-center justify-between gap-2 ${
                active
                  ? 'bg-mint-100 border-mint-500 text-mint-900 shadow-sm'
                  : 'bg-white border-cream-300 text-slate-700 hover:border-mint-300'
              }`}
            >
              <UnitIcon grade={selectedGrade} unit={u.unit} size={36} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-mint-500 text-white">
                    U{u.unit}
                  </span>
                  <span className="text-xs font-extrabold truncate">{u.title}</span>
                  {u.hasCsvSource && (
                    <span className="text-[8px] font-extrabold px-1.5 py-0.5 rounded-full bg-blush-100 text-blush-700 border border-blush-200">
                      CSV
                    </span>
                  )}
                  <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-cream-100 text-slate-600 border border-cream-300">
                    {stats.total} Qs · {stats.remaining} new
                  </span>
                </div>
                <div className="text-[10px] font-semibold text-slate-500 truncate mt-0.5">
                  {u.grammarFocus}
                </div>
              </div>
              <div
                className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 ${
                  active
                    ? 'bg-mint-500 border-mint-600 text-white'
                    : 'bg-white border-slate-300'
                }`}
              >
                {active && <Check className="w-3.5 h-3.5" />}
              </div>
            </button>
          );
        })}
      </div>

      {/* Confirm CTA + Quick Teacher Bank Link */}
      <div className="space-y-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            sound.playCorrect();
            onConfirmTopic({ grade: selectedGrade, units: selectedUnits });
          }}
          className="w-full rounded-2xl py-2.5 font-display text-xs font-bold bg-gradient-to-r from-mint-400 to-mint-500 text-white border-b-4 border-mint-600 shadow-pixar-sm active:translate-y-0.5 flex items-center justify-center gap-1.5"
        >
          <Sparkles className="w-4 h-4" />
          <span>
            Study G{selectedGrade} (U{selectedUnits.join(', U')}) · Go to Market
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>
        {onOpenTeacherBank && (
          <button
            type="button"
            onClick={onOpenTeacherBank}
            className="w-full text-center text-[10px] font-extrabold text-blush-600 hover:underline py-0.5 flex items-center justify-center gap-1"
          >
            <FileSpreadsheet className="w-3 h-3" />
            <span>Teacher: Question Bank (CSV / Paste)</span>
          </button>
        )}
      </div>
    </div>
  );
}
