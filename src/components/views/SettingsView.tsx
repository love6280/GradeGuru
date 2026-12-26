import { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  Plus,
  RotateCcw,
  Settings as SettingsIcon,
  Trash2,
  Upload,
} from 'lucide-react';
import { DEFAULT_GRADE_SCALE } from '../../constants/defaults';
import type { AppState, GradeScaleEntry } from '../../types/grade';
import { exportAppBackup, parseImportedState } from '../../utils/storage';
import { validateGradeScale } from '../../utils/validation';
import { GlassCard } from '../ui/GlassCard';

interface SettingsViewProps {
  state: AppState;
  onUpdateProfile: (patch: Partial<AppState['profile']>) => void;
  onUpdateGradeScale: (scale: GradeScaleEntry[]) => void;
  onResetGradeScale: () => void;
  onRestoreState: (nextState: AppState) => void;
  onResetAllData: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function SettingsView({
  state,
  onUpdateProfile,
  onUpdateGradeScale,
  onResetGradeScale,
  onRestoreState,
  onResetAllData,
  onNotify,
}: SettingsViewProps) {
  const [draftScale, setDraftScale] = useState<GradeScaleEntry[]>(() =>
    state.gradeScale.map((g) => ({ ...g }))
  );
  const [scaleErrors, setScaleErrors] = useState<string[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  const updateRow = (id: string, patch: Partial<GradeScaleEntry>) => {
    setDraftScale((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const addRow = () => {
    setDraftScale((prev) => [
      ...prev,
      { id: `custom-${Date.now()}`, label: '', points: 0 },
    ]);
  };

  const removeRow = (id: string) => {
    setDraftScale((prev) => prev.filter((row) => row.id !== id));
  };

  const saveScale = () => {
    const cleaned = draftScale.map((g) => ({
      ...g,
      label: g.label.trim().toUpperCase(),
      points: Number(g.points),
    }));
    const check = validateGradeScale(cleaned);
    if (!check.valid) {
      setScaleErrors(check.errors);
      return;
    }
    setScaleErrors([]);
    onUpdateGradeScale(cleaned);
    onNotify('Grading scale saved! All SGPA/CGPA calculations updated.', 'success');
  };

  const handleResetScale = () => {
    onResetGradeScale();
    setDraftScale(DEFAULT_GRADE_SCALE.map((g) => ({ ...g })));
    setScaleErrors([]);
    onNotify('Grading scale reset to defaults (A+=10 to F=0).', 'info');
  };

  const handleExportBackup = () => {
    try {
      exportAppBackup(state);
      onNotify('Backup file downloaded!', 'success');
    } catch {
      onNotify('Could not export backup file.', 'error');
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      onNotify('Backup file is too large (max 5 MB).', 'error');
      return;
    }

    try {
      const text = await file.text();
      const imported = parseImportedState(text);
      if (!imported) {
        onNotify('Invalid backup file format. Please select a valid GradeGuru JSON backup.', 'error');
        return;
      }
      onRestoreState(imported);
      setDraftScale(imported.gradeScale.map((g) => ({ ...g })));
      setScaleErrors([]);
      onNotify('Academic data restored from backup!', 'success');
    } catch {
      onNotify('Failed to read backup file.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Student Profile (used on PDF Export & Share) */}
      <GlassCard strong className="p-6">
        <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2 mb-1">
          <SettingsIcon className="h-5 w-5 text-indigo-500 dark:text-indigo-300" />
          Student Profile &amp; Preferences
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Optional details shown in your exported PDF report and shared summary. Stored only in
          localStorage.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              Student Name
            </label>
            <input
              type="text"
              value={state.profile.name}
              onChange={(e) => onUpdateProfile({ name: e.target.value })}
              placeholder="Enter your name"
              maxLength={60}
              className="w-full rounded-2xl glass-input px-4 py-2.5 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              Course / Program
            </label>
            <input
              type="text"
              value={state.profile.program}
              onChange={(e) => onUpdateProfile({ program: e.target.value })}
              placeholder="e.g. B.Tech Computer Science"
              maxLength={80}
              className="w-full rounded-2xl glass-input px-4 py-2.5 text-sm font-semibold"
            />
          </div>
        </div>
      </GlassCard>

      {/* Editable Grading Scale */}
      <GlassCard className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Custom Grading Scale
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Default: A+=10, A=9, B+=8, B=7, C+=6, C=5, D=4, F=0. Percentage always uses CGPA × 10.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleResetScale}
              className="rounded-xl glass-input hover:border-indigo-400 px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Default
            </button>
            <button
              type="button"
              onClick={addRow}
              className="rounded-xl glass-input hover:border-indigo-400 px-3 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Grade
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {draftScale.map((entry) => (
            <div
              key={entry.id}
              className="rounded-2xl bg-white/55 dark:bg-slate-900/45 border border-slate-200/70 dark:border-white/10 p-3 flex items-center gap-2"
            >
              <input
                type="text"
                value={entry.label}
                onChange={(e) => updateRow(entry.id, { label: e.target.value })}
                placeholder="Grade"
                maxLength={6}
                aria-label="Grade label"
                className="w-16 rounded-xl glass-input px-2.5 py-1.5 text-sm font-black uppercase text-center"
              />
              <span className="text-slate-400 font-bold">=</span>
              <input
                type="number"
                step="0.5"
                min="0"
                max="20"
                value={entry.points}
                onChange={(e) => updateRow(entry.id, { points: Number(e.target.value) })}
                aria-label={`Points for ${entry.label}`}
                className="flex-1 min-w-0 rounded-xl glass-input px-2.5 py-1.5 text-sm font-bold text-center"
              />
              <button
                type="button"
                onClick={() => removeRow(entry.id)}
                disabled={draftScale.length <= 2}
                className="rounded-xl p-1.5 text-rose-500 hover:bg-rose-500/12 disabled:opacity-30 cursor-pointer"
                aria-label={`Delete grade ${entry.label}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        {scaleErrors.length > 0 && (
          <div className="mt-4 rounded-2xl bg-rose-500/12 border border-rose-400/35 px-4 py-2.5 flex items-start gap-2 text-xs font-semibold text-rose-700 dark:text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{scaleErrors.join(' ')}</span>
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={saveScale}
            className="btn-3d rounded-2xl px-6 py-2.5 text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Check className="h-4 w-4" />
            Save Grading Scale
          </button>
        </div>
      </GlassCard>

      {/* Local Data Backup & Management */}
      <GlassCard className="p-6">
        <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mb-1">
          Backup &amp; Local Data Management
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          All academic records stay strictly in your browser&apos;s localStorage. Export a JSON
          backup anytime to move your data across devices safely.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="btn-3d-cyan rounded-2xl px-5 py-2.5 text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Export Backup (JSON)
          </button>

          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportBackup}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="rounded-2xl glass-input hover:border-indigo-400 px-5 py-2.5 text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Upload className="h-4 w-4 text-indigo-500 dark:text-indigo-300" />
            Restore Backup (JSON)
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="rounded-2xl border border-rose-400/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 px-5 py-2.5 text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              Clear All Local Data
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-rose-400/50 bg-rose-500/15 px-3 py-1.5">
              <span className="text-xs font-bold text-rose-700 dark:text-rose-200">
                Delete everything?
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetAllData();
                  setConfirmReset(false);
                  onNotify('All GradeGuru data cleared from localStorage.', 'info');
                }}
                className="rounded-xl bg-rose-600 text-white px-3 py-1 text-xs font-bold cursor-pointer"
              >
                Yes, Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-xl glass-input px-3 py-1 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </GlassCard>
    </div>
  );
}
