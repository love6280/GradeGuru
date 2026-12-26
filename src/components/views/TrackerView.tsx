import { useState } from 'react';
import { Check, Edit3, Trash2, TrendingUp, X } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppState, SemesterSummary, ViewId } from '../../types/grade';
import {
  buildTrendData,
  calculateCgpa,
  getMaxGradePoint,
  getSemesterStats,
  roundTo,
} from '../../utils/calculations';
import { validateSemesterSummary } from '../../utils/validation';
import { GlassCard } from '../ui/GlassCard';
import { ScoreRing } from '../ui/ScoreRing';

interface TrackerViewProps {
  state: AppState;
  onSelectSemester: (semesterNumber: number) => void;
  onNavigate: (view: ViewId) => void;
  onSetSemesterSummary: (semesterNumber: number, summary: SemesterSummary | null) => void;
  onClearSemester: (semesterNumber: number) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function TrackerView({
  state,
  onSelectSemester,
  onNavigate,
  onSetSemesterSummary,
  onClearSemester,
  onNotify,
}: TrackerViewProps) {
  const maxGP = getMaxGradePoint(state.gradeScale);
  const overall = calculateCgpa(state.semesters, state.gradeScale);
  const trendData = buildTrendData(state.semesters, state.gradeScale);
  const hasTrend = trendData.some((p) => p.sgpa !== null);

  const [editingSem, setEditingSem] = useState<number | null>(null);
  const [creditsInput, setCreditsInput] = useState('20');
  const [sgpaInput, setSgpaInput] = useState('8.5');
  const [editError, setEditError] = useState('');

  const startSummaryEdit = (semNumber: number) => {
    const sem = state.semesters.find((s) => s.number === semNumber);
    const stats = sem ? getSemesterStats(sem, state.gradeScale) : null;
    setEditingSem(semNumber);
    setCreditsInput(stats?.hasData ? String(roundTo(stats.credits, 1)) : '20');
    setSgpaInput(stats?.sgpa !== null && stats?.sgpa !== undefined ? roundTo(stats.sgpa, 2).toFixed(2) : '8.00');
    setEditError('');
  };

  const saveSummary = (semNumber: number) => {
    const check = validateSemesterSummary(creditsInput, sgpaInput, maxGP);
    if (!check.valid) {
      setEditError(check.errors.join(' '));
      return;
    }
    onSetSemesterSummary(semNumber, {
      credits: Number(creditsInput),
      sgpa: Number(sgpaInput),
    });
    setEditingSem(null);
    setEditError('');
    onNotify(`Saved quick summary for Sem ${semNumber}.`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Top Overview */}
      <GlassCard strong className="p-6 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <ScoreRing
            value={overall.cgpa ?? 0}
            maxValue={maxGP}
            size={128}
            strokeWidth={11}
            label="CGPA"
            displayValue={overall.cgpa !== null ? overall.cgpa.toFixed(2) : '—'}
          />
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              8-Semester CGPA Tracker
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              {overall.completedSemesters} of 8 semesters recorded • {roundTo(overall.totalCredits, 1)}{' '}
              total credits
            </p>
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-300 mt-1.5">
              Percentage (CGPA × 10):{' '}
              {overall.percentage !== null ? `${roundTo(overall.percentage, 1).toFixed(1)}%` : '—'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-indigo-500/10 border border-indigo-400/25 p-3.5 text-xs text-slate-700 dark:text-slate-200 max-w-sm">
          <strong>Tip:</strong> For past semesters, click <strong>Quick Edit</strong> to enter just
          total credits and SGPA without typing every subject.
        </div>
      </GlassCard>

      {/* Trend Chart */}
      <GlassCard className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="h-5 w-5 text-indigo-500 dark:text-indigo-300" />
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
            SGPA &amp; Cumulative CGPA Trend (Sem 1 – 8)
          </h3>
        </div>
        {hasTrend ? (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendData} margin={{ top: 10, right: 20, left: -12, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="semester" tick={{ fill: 'var(--chart-axis)', fontSize: 12 }} />
                <YAxis domain={[0, maxGP]} tick={{ fill: 'var(--chart-axis)', fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--glass-bg-strong)',
                    border: '1px solid var(--glass-border)',
                    borderRadius: '14px',
                    color: 'var(--text-primary)',
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="sgpa"
                  name="SGPA"
                  stroke="#6366f1"
                  strokeWidth={3.5}
                  connectNulls
                  dot={{ r: 5, fill: '#6366f1', stroke: '#fff', strokeWidth: 2 }}
                  activeDot={{ r: 7 }}
                />
                <Line
                  type="monotone"
                  dataKey="cgpa"
                  name="Cumulative CGPA"
                  stroke="#ec4899"
                  strokeWidth={3}
                  strokeDasharray="6 4"
                  connectNulls
                  dot={{ r: 4, fill: '#ec4899', stroke: '#fff', strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-56 flex items-center justify-center rounded-2xl border border-dashed border-indigo-400/35 text-sm text-slate-500 dark:text-slate-400">
            Add at least one semester score below to generate your trend chart.
          </div>
        )}
      </GlassCard>

      {/* Semester Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {state.semesters.map((sem) => {
          const stats = getSemesterStats(sem, state.gradeScale);
          const isEditing = editingSem === sem.number;

          return (
            <GlassCard key={sem.number} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-slate-900 dark:text-white">
                    {sem.label}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      stats.hasData
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-500/15 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {stats.hasData ? (stats.mode === 'summary' ? 'Summary' : `${stats.subjectCount} Sub`) : 'Empty'}
                  </span>
                </div>

                {!isEditing ? (
                  <>
                    <div className="mt-4 flex items-baseline gap-2">
                      <span className="text-3xl font-black text-gradient">
                        {stats.sgpa !== null ? stats.sgpa.toFixed(2) : '—'}
                      </span>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        SGPA
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      {stats.hasData
                        ? `${roundTo(stats.credits, 1)} credits • ${roundTo(stats.percentage ?? 0, 1)}%`
                        : 'No records yet'}
                    </div>
                  </>
                ) : (
                  <div className="mt-3 space-y-2">
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        Total Credits
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        max="60"
                        value={creditsInput}
                        onChange={(e) => setCreditsInput(e.target.value)}
                        className="mt-0.5 w-full rounded-xl glass-input px-3 py-1.5 text-sm font-semibold"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        SGPA (0 – {maxGP})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max={maxGP}
                        value={sgpaInput}
                        onChange={(e) => setSgpaInput(e.target.value)}
                        className="mt-0.5 w-full rounded-xl glass-input px-3 py-1.5 text-sm font-semibold"
                      />
                    </div>
                    {editError && (
                      <p className="text-[11px] font-semibold text-rose-500">{editError}</p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {!isEditing ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSemester(sem.number);
                        onNavigate('calculator');
                      }}
                      className="flex-1 rounded-xl btn-3d py-2 text-xs cursor-pointer"
                    >
                      Subjects
                    </button>
                    <button
                      type="button"
                      onClick={() => startSummaryEdit(sem.number)}
                      className="rounded-xl glass-input hover:border-indigo-400 px-2.5 py-2 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      title="Quick edit summary"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Quick
                    </button>
                    {stats.hasData && (
                      <button
                        type="button"
                        onClick={() => {
                          onClearSemester(sem.number);
                          onNotify(`Cleared ${sem.label}.`, 'info');
                        }}
                        className="rounded-xl p-2 text-rose-500 hover:bg-rose-500/12 cursor-pointer"
                        title={`Clear ${sem.label}`}
                        aria-label={`Clear ${sem.label}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => saveSummary(sem.number)}
                      className="flex-1 rounded-xl btn-3d-cyan py-2 text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingSem(null)}
                      className="rounded-xl glass-input px-3 py-2 text-xs font-semibold cursor-pointer"
                      aria-label="Cancel"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}
