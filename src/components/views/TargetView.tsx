import { AlertTriangle, CheckCircle2, Sparkles, Target } from 'lucide-react';
import type { AppState, TargetAnalysis, ViewId } from '../../types/grade';
import {
  analyzeTargetCgpa,
  calculateCgpa,
  getMaxGradePoint,
  getMinGradePoint,
  roundTo,
} from '../../utils/calculations';
import { validateTargetInput } from '../../utils/validation';
import { GlassCard } from '../ui/GlassCard';
import { ScoreRing } from '../ui/ScoreRing';

interface TargetViewProps {
  state: AppState;
  onUpdateTarget: (patch: Partial<AppState['target']>) => void;
  onOpenPlanner: (targetSgpa: number) => void;
  onNavigate: (view: ViewId) => void;
}

export function TargetView({
  state,
  onUpdateTarget,
  onOpenPlanner,
  onNavigate,
}: TargetViewProps) {
  const maxGP = getMaxGradePoint(state.gradeScale);
  const minGP = getMinGradePoint(state.gradeScale);

  // Exclude upcomingSemester from completed totals when user is planning that semester
  const completed = calculateCgpa(
    state.semesters,
    state.gradeScale,
    state.target.upcomingSemester
  );

  const validation = validateTargetInput(
    state.target.targetCgpa,
    state.target.upcomingCredits,
    maxGP
  );

  const analysis: TargetAnalysis = analyzeTargetCgpa({
    completedCredits: completed.totalCredits,
    completedWeightedPoints: completed.weightedPoints,
    upcomingCredits: state.target.upcomingCredits,
    targetCgpa: state.target.targetCgpa,
    maxGradePoint: maxGP,
    minGradePoint: minGP,
  });

  const statusStyles = {
    achievable: {
      bg: 'bg-indigo-500/12 border-indigo-400/35',
      title: 'Target Is Achievable',
      text: 'text-indigo-700 dark:text-indigo-200',
      ring: ['#6366f1', '#a855f7', '#ec4899'] as [string, string, string],
      icon: <Target className="h-5 w-5 text-indigo-500 dark:text-indigo-300 shrink-0" />,
    },
    achieved: {
      bg: 'bg-emerald-500/12 border-emerald-400/35',
      title: 'Target Already Secured',
      text: 'text-emerald-700 dark:text-emerald-200',
      ring: ['#10b981', '#06b6d4', '#3b82f6'] as [string, string, string],
      icon: <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />,
    },
    impossible: {
      bg: 'bg-rose-500/12 border-rose-400/40',
      title: 'Target Not Possible',
      text: 'text-rose-700 dark:text-rose-200',
      ring: ['#f43f5e', '#fb7185', '#f97316'] as [string, string, string],
      icon: <AlertTriangle className="h-5 w-5 text-rose-500 shrink-0" />,
    },
    invalid: {
      bg: 'bg-amber-500/12 border-amber-400/35',
      title: 'Check Your Inputs',
      text: 'text-amber-800 dark:text-amber-200',
      ring: ['#f59e0b', '#fbbf24', '#f97316'] as [string, string, string],
      icon: <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />,
    },
  }[analysis.status];

  const perSemCredits =
    state.target.remainingSemesters > 0
      ? roundTo(state.target.upcomingCredits / state.target.remainingSemesters, 1)
      : state.target.upcomingCredits;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls */}
        <GlassCard strong className="p-6 lg:col-span-5 space-y-5">
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Target className="h-5 w-5 text-pink-500" />
              Target CGPA Calculator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Find the exact average SGPA needed to reach your dream CGPA.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                Desired Target CGPA (0 – {maxGP})
              </label>
              <input
                type="number"
                step="0.05"
                min="0"
                max={maxGP}
                value={state.target.targetCgpa}
                onChange={(e) => onUpdateTarget({ targetCgpa: Number(e.target.value) })}
                className="w-full rounded-2xl glass-input px-4 py-3 text-lg font-extrabold"
              />
              <input
                type="range"
                min="0"
                max={maxGP}
                step="0.05"
                value={Math.min(maxGP, Math.max(0, state.target.targetCgpa || 0))}
                onChange={(e) => onUpdateTarget({ targetCgpa: Number(e.target.value) })}
                className="w-full mt-2 accent-indigo-600 cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                Which semester are you planning?
              </label>
              <select
                value={state.target.upcomingSemester}
                onChange={(e) => onUpdateTarget({ upcomingSemester: Number(e.target.value) })}
                className="w-full rounded-2xl glass-input px-3.5 py-2.5 text-sm font-semibold"
              >
                {state.semesters.map((s) => (
                  <option key={s.number} value={s.number} className="bg-white dark:bg-slate-900">
                    {s.label} (excludes {s.label} from completed credits)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  Upcoming Credits
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  max="200"
                  value={state.target.upcomingCredits}
                  onChange={(e) => onUpdateTarget({ upcomingCredits: Number(e.target.value) })}
                  className="w-full rounded-2xl glass-input px-3.5 py-2.5 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  Remaining Sems
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  max="8"
                  value={state.target.remainingSemesters}
                  onChange={(e) =>
                    onUpdateTarget({
                      remainingSemesters: Math.max(1, Math.min(8, Number(e.target.value) || 1)),
                    })
                  }
                  className="w-full rounded-2xl glass-input px-3.5 py-2.5 text-sm font-bold"
                />
              </div>
            </div>

            {!validation.valid && (
              <div className="rounded-2xl bg-rose-500/12 border border-rose-400/35 p-3 text-xs font-semibold text-rose-700 dark:text-rose-200">
                {validation.errors.join(' ')}
              </div>
            )}
          </div>
        </GlassCard>

        {/* Result Card */}
        <GlassCard className="p-6 sm:p-8 lg:col-span-7 flex flex-col justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <ScoreRing
              value={
                analysis.status === 'impossible'
                  ? maxGP
                  : analysis.status === 'invalid'
                    ? 0
                    : analysis.requiredSgpa
              }
              maxValue={maxGP}
              size={172}
              strokeWidth={14}
              label="Required SGPA"
              sublabel={`out of ${roundTo(maxGP, 1)}`}
              displayValue={
                analysis.status === 'impossible'
                  ? roundTo(analysis.requiredSgpa, 2).toFixed(2)
                  : analysis.status === 'invalid'
                    ? '—'
                    : roundTo(analysis.requiredSgpa, 2).toFixed(2)
              }
              gradient={statusStyles.ring}
            />

            <div className="flex-1 space-y-3 text-center sm:text-left">
              <div className={`rounded-2xl border p-4 ${statusStyles.bg}`}>
                <div className="flex items-center justify-center sm:justify-start gap-2 font-black text-base text-slate-900 dark:text-white">
                  {statusStyles.icon}
                  {statusStyles.title}
                </div>
                <p className={`mt-1.5 text-sm font-medium leading-relaxed ${statusStyles.text}`}>
                  {analysis.message}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-white/55 dark:bg-slate-900/45 border border-slate-200/70 dark:border-white/10 p-3">
                  <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Prior Credits
                  </div>
                  <div className="text-lg font-black text-slate-900 dark:text-white">
                    {roundTo(analysis.completedCredits, 1)}
                  </div>
                </div>
                <div className="rounded-2xl bg-white/55 dark:bg-slate-900/45 border border-slate-200/70 dark:border-white/10 p-3">
                  <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Current CGPA
                  </div>
                  <div className="text-lg font-black text-slate-900 dark:text-white">
                    {analysis.completedCredits > 0 ? analysis.currentCgpa.toFixed(2) : '—'}
                  </div>
                </div>
                <div className="rounded-2xl bg-white/55 dark:bg-slate-900/45 border border-slate-200/70 dark:border-white/10 p-3 col-span-2 sm:col-span-1">
                  <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Max Possible
                  </div>
                  <div className="text-lg font-black text-indigo-600 dark:text-indigo-300">
                    {roundTo(analysis.maxPossibleCgpa, 2).toFixed(2)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {state.target.remainingSemesters > 1
                ? `Spread over ${state.target.remainingSemesters} semesters (~${perSemCredits} credits each).`
                : `Focused on ${state.target.upcomingCredits} credits in Sem ${state.target.upcomingSemester}.`}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('tracker')}
                className="rounded-2xl glass-input hover:border-indigo-400 px-4 py-2 text-xs font-bold cursor-pointer"
              >
                Edit Past Semesters
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenPlanner(
                    Math.min(maxGP, Math.max(minGP, roundTo(analysis.requiredSgpa, 2)))
                  )
                }
                disabled={analysis.status === 'invalid'}
                className="btn-3d rounded-2xl px-5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Build Smart Plan
              </button>
            </div>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
