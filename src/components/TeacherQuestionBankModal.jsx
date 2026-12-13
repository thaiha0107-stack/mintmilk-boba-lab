import React, { useState } from 'react';
import { X, FileSpreadsheet, PlusCircle, Trash2, CheckCircle2, Upload } from 'lucide-react';
import {
  addTeacherCsvText,
  clearTeacherQuestions,
  getCsvManifestStatus,
  loadTeacherQuestions,
} from '../utils/questionBankStore';
import { sound } from '../utils/sound';

const SAMPLE_CSV = `grade,unit,type,mode,question,correct,wrong1,wrong2,wrong3,note
10,1,V,mcq,"Sharing housework helps build strong family __.",bonds,traffic,noise,pollution,"family bonds: sự gắn kết gia đình."`;

export default function TeacherQuestionBankModal({ onBankUpdated, onClose }) {
  const [csvInput, setCsvInput] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [teacherCount, setTeacherCount] = useState(() => loadTeacherQuestions().length);

  const manifestStatus = getCsvManifestStatus();

  const handleImportPaste = () => {
    if (!csvInput.trim()) return;
    const res = addTeacherCsvText(csvInput);
    if (res.addedCount > 0) sound.playCorrect();
    else sound.playPop();

    setTeacherCount(res.totalTeacherCount);
    setFeedback(res);
    setCsvInput('');
    onBankUpdated?.();
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = addTeacherCsvText(text);
      if (res.addedCount > 0) sound.playCorrect();
      setTeacherCount(res.totalTeacherCount);
      setFeedback(res);
      onBankUpdated?.();
    } catch {
      sound.playWrong();
    }
    e.target.value = '';
  };

  const handleClearCustom = () => {
    sound.playPop();
    clearTeacherQuestions();
    setTeacherCount(0);
    setFeedback({ cleared: true });
    onBankUpdated?.();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3">
      <div className="w-full max-w-[360px] max-h-[86dvh] flex flex-col rounded-3xl bg-cream-50 border-4 border-mint-300 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-white border-b border-mint-100 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-mint-100 text-mint-700 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold text-slate-800 truncate">
                Teacher: Question Bank
              </h2>
              <p className="text-[10px] font-bold text-mint-700">
                CSV: {manifestStatus.totalCsvQuestions} Qs · Custom: {teacherCount} Qs
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Teacher Question Bank"
            className="rounded-full bg-cream-50 p-1.5 text-slate-500 border border-slate-200 active:scale-90"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto thin-scroll p-3 space-y-2.5">
          {/* Auto-loaded CSV Manifest Status */}
          <div className="rounded-2xl bg-white p-2.5 border border-mint-200 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold text-slate-700">
                Auto-loaded from public/questions/manifest.json
              </span>
            </div>
            {manifestStatus.files.length === 0 ? (
              <div className="text-[10px] font-semibold text-slate-400">
                No CSV files listed in manifest.json.
              </div>
            ) : (
              <div className="space-y-1">
                {manifestStatus.files.map((f) => (
                  <div
                    key={f.fileName}
                    className="flex items-center justify-between rounded-xl bg-mint-50/70 px-2.5 py-1 text-[10px] font-bold border border-mint-200"
                  >
                    <span className="truncate text-slate-700">{f.fileName}</span>
                    <span className={f.ok ? 'text-mint-700 shrink-0' : 'text-rose-500 shrink-0'}>
                      {f.ok ? `${f.count} Qs` : 'Failed'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Paste or Upload CSV */}
          <div className="rounded-2xl bg-white p-2.5 border border-blush-200 space-y-2">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-extrabold text-slate-700">
                Quick Add CSV Rows (Auto-Deduplicated)
              </span>
              <button
                type="button"
                onClick={() => setCsvInput(SAMPLE_CSV)}
                className="text-[10px] font-extrabold text-blush-600 underline"
              >
                Sample
              </button>
            </div>

            <textarea
              rows={4}
              value={csvInput}
              onChange={(e) => setCsvInput(e.target.value)}
              placeholder="grade,unit,type,mode,question,correct,wrong1,wrong2,wrong3,note"
              className="w-full rounded-xl border-2 border-mint-200 bg-mint-50/30 p-2 text-[10px] font-mono text-slate-800 focus:border-mint-400 focus:outline-none"
            />

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!csvInput.trim()}
                onClick={handleImportPaste}
                className={`flex-1 rounded-xl py-2 font-display text-xs font-bold flex items-center justify-center gap-1 ${
                  csvInput.trim()
                    ? 'bg-mint-500 text-white border-b-2 border-mint-600 active:scale-95'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Add &amp; Merge CSV</span>
              </button>

              <label className="rounded-xl py-2 px-2.5 bg-blush-100 text-blush-700 border border-blush-300 text-[10px] font-extrabold flex items-center gap-1 cursor-pointer active:scale-95">
                <Upload className="w-3.5 h-3.5" />
                <span>.CSV</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {feedback && (
              <div className="rounded-xl bg-mint-100 border border-mint-300 px-2.5 py-1.5 text-[10px] font-bold text-mint-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-mint-600 shrink-0" />
                {feedback.cleared ? (
                  <span>Cleared custom pasted questions (CSV files kept).</span>
                ) : (
                  <span>
                    Added <strong>{feedback.addedCount}</strong> new Qs · Skipped{' '}
                    <strong>{feedback.skippedDuplicates}</strong> duplicates!
                  </span>
                )}
              </div>
            )}

            {teacherCount > 0 && (
              <button
                type="button"
                onClick={handleClearCustom}
                className="w-full rounded-xl py-1 text-[10px] font-bold text-rose-500 hover:bg-rose-50 flex items-center justify-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear Custom Pasted Questions ({teacherCount})</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
