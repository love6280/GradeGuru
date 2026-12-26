import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Lock,
  ShieldCheck,
  Sparkles,
  Unlock,
  Zap,
} from 'lucide-react';
import { DIFFICULTY_OPTIONS } from '../../constants/defaults';
import type { AppState, Difficulty, PlanKind, Subject, ViewId } from '../../types/grade';
import {
  analyzeTargetCgpa,
  calculateCgpa,
  getMaxGradePoint,
  getMinGradePoint,
  getSortedGradeScale,
  roundTo,
} from '../../utils/calculations';
import { generateGradePlans } from '../../utils/planner';
import { validateWeeklyHours } from '../../utils/validation';
import { GlassCard } from '../ui/GlassCard';

interface PlannerViewProps {
  state: AppState;
  selectedPlanKind: PlanKind;
  onSelectPlanKind: (kind: PlanKind) => void;
  onUpdatePlanner: (patch: Partial<AppState['planner']>) => void;
  onUpdateSubject: (
    semesterNumber: number,
    subjectId: string,
    patch: Partial<Omit<Subject, 'id'>>
  ) => void;
  onSelectSemester: (semesterNumber: number) => void;
  onNavigate: (view: ViewId) => void;
}

const PLAN_STYLE: Record<
  PlanKind,
  {
    accent: string;
    badge: string;
    icon: typeof ShieldCheck;
  }
> = {
  Safe: {
    accent: 'from-emerald-500 to-cyan-500',
    badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    icon: ShieldCheck,
  },
  Balanced: {
    accent: 'from-indigo-500 via-purple-500 to-pink-500',
    badge: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-200',
    icon: Sparkles,
  },
  Stretch: {
    accent: 'from-amber-500 via-orange-500 to-rose-500',
    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    icon: Zap,
  },
};

export function PlannerView({
  state,
  selectedPlanKind,
  onSelectPlanKind,
  onUpdatePlanner,
  onUpdateSubject,
  onSelectSemester,
  onNavigate,
}: PlannerViewProps) {
  const maxGP = getMaxGradePoint(state.gradeScale);
  const minGP = getMinGradePoint(state.gradeScale);
  const sortedScale = useMemo(() => getSortedGradeScale(state.gradeScale), [state.gradeScale]);

  const semester =
    state.semesters.find((s) => s.number === state.planner.semesterNumber) ?? state.semesters[0];

  const completed = calculateCgpa(state.semesters, state.gradeScale, semester.number);
  const semCredits = semester.subjects.reduce((sum, s) => sum + s.credits, 0);

  const targetAnalysis = analyzeTargetCgpa({
    completedCredits: completed.totalCredits,
    completedWeightedPoints: completed.weightedPoints,
    upcomingCredits: semCredits > 0 ? semCredits : state.target.upcomingCredits,
    targetCgpa: state.target.targetCgpa,
    maxGradePoint: maxGP,
    minGradePoint: minGP,
  });

  const effectiveTargetSgpa = state.planner.useCustomTarget
    ? Math.min(maxGP, Math.max(minGP, state.planner.customTargetSgpa))
    : Math.min(maxGP, Math.max(minGP, roundTo(targetAnalysis.requiredSgpa, 2)));

  const hoursCheck = validateWeeklyHours(state.planner.weeklyHours);
  const [hoursError, setHoursError] = useState('');

  const plans = useMemo(
    () =>
      generateGradePlans({
        subjects: semester.subjects,
        scale: state.gradeScale,
        targetSgpa: effectiveTargetSgpa,
        weeklyHours: hoursCheck.valid ? state.planner.weeklyHours : 20,
        completedCredits: completed.totalCredits,
        completedWeightedPoints: completed.weightedPoints,
      }),
    [
      semester.subjects,
      state.gradeScale,
      effectiveTargetSgpa,
      state.planner.weeklyHours,
      hoursCheck.valid,
      completed.totalCredits,
      completed.weightedPoints,
    ]
  );

  const activePlan = plans.find((p) => p.kind === selectedPlanKind) ?? plans[0] ?? null;

  const toggleLock = (subject: Subject) => {
    if (subject.lockedGrade) {
      onUpdateSubject(semester.number, subject.id, { lockedGrade: undefined });
    } else {
      const suggested = activePlan?.subjects.find((s) => s.subjectId === subject.id)?.grade;
      onUpdateSubject(semester.number, subject.id, {
        lockedGrade: suggested || subject.grade || sortedScale[0]?.label,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <GlassCard strong className="p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="h-6 w-6 text-indigo-500 dark:text-indigo-300" />
              Smart Grade Planner
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Mark subjects Easy, Medium, or Hard, lock any grade, and let GradeGuru find the
              least-effort combination to hit your target.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full lg:w-auto">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Plan Semester
              </label>
              <select
                value={semester.number}
                onChange={(e) => onUpdatePlanner({ semesterNumber: Number(e.target.value) })}
                className="w-full rounded-xl glass-input px-3 py-2 text-sm font-bold"
              >
                {state.semesters.map((s) => (
                  <option key={s.number} value={s.number} className="bg-white dark:bg-slate-900">
                    {s.label} ({s.subjects.length} sub)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Target SGPA
              </label>
              <input
                type="number"
                step="0.05"
                min={minGP}
                max={maxGP}
                value={roundTo(effectiveTargetSgpa, 2)}
                onChange={(e) =>
                  onUpdatePlanner({
                    useCustomTarget: true,
                    customTargetSgpa: Number(e.target.value),
                  })
                }
                className="w-full rounded-xl glass-input px-3 py-2 text-sm font-bold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                Weekly Study Hours
              </label>
              <input
                type="number"
                step="1"
                min="1"
                max="120"
                value={state.planner.weeklyHours}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdatePlanner({ weeklyHours: val });
                  const check = validateWeeklyHours(val);
                  setHoursError(check.valid ? '' : check.errors.join(' '));
                }}
                className="w-full rounded-xl glass-input px-3 py-2 text-sm font-bold"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-2 font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={!state.planner.useCustomTarget}
                onChange={(e) => onUpdatePlanner({ useCustomTarget: !e.target.checked })}
                className="rounded accent-indigo-600"
              />
              Auto-sync target SGPA from Target CGPA ({state.target.targetCgpa.toFixed(2)})
            </label>
          </div>
          {hoursError && <span className="text-rose-500 font-semibold">{hoursError}</span>}
        </div>
      </GlassCard>

      {semester.subjects.length === 0 ? (
        <GlassCard className="p-10 text-center">
          <Sparkles className="h-10 w-10 text-indigo-400 mx-auto mb-3" />
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
            No subjects in {semester.label} yet
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            Add your courses for {semester.label} in the SGPA Calculator first, then return here to
            generate Safe, Balanced, and Stretch grade plans.
          </p>
          <button
            type="button"
            onClick={() => {
              onSelectSemester(semester.number);
              onNavigate('calculator');
            }}
            className="mt-5 btn-3d rounded-2xl px-6 py-2.5 text-sm cursor-pointer"
          >
            Add Subjects to {semester.label}
          </button>
        </GlassCard>
      ) : (
        <>
          {/* Three Plan Cards: Safe, Balanced, Stretch */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {plans.map((plan) => {
              const style = PLAN_STYLE[plan.kind];
              const Icon = style.icon;
              const selected = activePlan?.kind === plan.kind;

              return (
                <button
                  key={plan.kind}
                  type="button"
                  onClick={() => onSelectPlanKind(plan.kind)}
                  className={`text-left glass-card rounded-3xl p-5 transition-all cursor-pointer ${
                    selected
                      ? 'ring-2 ring-indigo-500 dark:ring-indigo-400 -translate-y-1 shadow-xl'
                      : 'hover:-translate-y-0.5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${style.badge}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {plan.kind}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      Effort {plan.totalEffort.toFixed(1)}
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between">
                    <div>
                      <div className="text-3xl font-black text-slate-900 dark:text-white">
                        {plan.achievedSgpa.toFixed(2)}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Goal {plan.goalSgpa.toFixed(2)} SGPA
                      </div>
                    </div>
                    {plan.projectedCgpa !== null && (
                      <div className="text-right">
                        <div className="text-sm font-extrabold text-indigo-600 dark:text-indigo-300">
                          {plan.projectedCgpa.toFixed(2)}
                        </div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          Proj. CGPA
                        </div>
                      </div>
                    )}
                  </div>

                  <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {plan.note}
                  </p>

                  {!plan.reachable && (
                    <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-rose-500">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Target exceeds ceiling with current locks
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Plan Breakdown + Lock Controls + Study Hours Split */}
          {activePlan && (
            <div className="grid grid-cols-1 2xl:grid-cols-12 gap-6">
              <GlassCard className="p-5 sm:p-6 2xl:col-span-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                      {activePlan.title} — Subject Breakdown
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Adjust difficulty or lock a subject&apos;s grade to re-optimize instantly.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-bold text-indigo-700 dark:text-indigo-200 self-start">
                    Achieved: {activePlan.achievedSgpa.toFixed(2)} SGPA
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] border-separate border-spacing-y-2">
                    <thead>
                      <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <th className="px-2">Subject</th>
                        <th className="px-2">Cr</th>
                        <th className="px-2">Difficulty</th>
                        <th className="px-2">Suggested</th>
                        <th className="px-2">Lock</th>
                        <th className="px-2 text-right">Study Hrs/Wk</th>
                      </tr>
                    </thead>
                    <tbody>
                      {semester.subjects.map((sub) => {
                        const row = activePlan.subjects.find((p) => p.subjectId === sub.id);
                        const isLocked = Boolean(sub.lockedGrade);

                        return (
                          <tr
                            key={sub.id}
                            className="rounded-2xl bg-white/55 dark:bg-slate-900/45"
                          >
                            <td className="px-3 py-2.5 rounded-l-2xl text-sm font-bold text-slate-900 dark:text-white">
                              {sub.name}
                            </td>
                            <td className="px-2 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300">
                              {sub.credits}
                            </td>
                            <td className="px-2 py-2.5">
                              <select
                                value={sub.difficulty}
                                onChange={(e) =>
                                  onUpdateSubject(semester.number, sub.id, {
                                    difficulty: e.target.value as Difficulty,
                                  })
                                }
                                className="rounded-xl glass-input px-2.5 py-1 text-xs font-bold"
                                aria-label={`${sub.name} difficulty`}
                              >
                                {DIFFICULTY_OPTIONS.map((d) => (
                                  <option key={d} value={d} className="bg-white dark:bg-slate-900">
                                    {d}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-2 py-2.5">
                              {isLocked ? (
                                <select
                                  value={sub.lockedGrade}
                                  onChange={(e) =>
                                    onUpdateSubject(semester.number, sub.id, {
                                      lockedGrade: e.target.value,
                                    })
                                  }
                                  className="rounded-xl glass-input border-amber-400 px-2.5 py-1 text-xs font-black text-amber-700 dark:text-amber-300"
                                  aria-label={`Locked grade for ${sub.name}`}
                                >
                                  {sortedScale.map((g) => (
                                    <option key={g.id} value={g.label} className="bg-white dark:bg-slate-900">
                                      {g.label} ({g.points})
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className="inline-flex rounded-xl bg-gradient-to-r from-indigo-500/20 to-pink-500/20 border border-indigo-400/30 px-3 py-1 text-xs font-black text-indigo-700 dark:text-indigo-200">
                                  {row?.grade ?? '—'} ({row?.points ?? 0})
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-2.5">
                              <button
                                type="button"
                                onClick={() => toggleLock(sub)}
                                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                                  isLocked
                                    ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-400/40'
                                    : 'glass-input hover:border-indigo-400 text-slate-600 dark:text-slate-300'
                                }`}
                                title={isLocked ? 'Unlock grade' : 'Lock grade'}
                              >
                                {isLocked ? (
                                  <>
                                    <Lock className="h-3.5 w-3.5" />
                                    Locked
                                  </>
                                ) : (
                                  <>
                                    <Unlock className="h-3.5 w-3.5" />
                                    Lock
                                  </>
                                )}
                              </button>
                            </td>
                            <td className="px-3 py-2.5 rounded-r-2xl text-right text-sm font-black text-slate-900 dark:text-white">
                              {(row?.weeklyHours ?? 0).toFixed(1)}h
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </GlassCard>

              {/* Weekly Study Hours Distribution */}
              <GlassCard className="p-5 sm:p-6 2xl:col-span-4 flex flex-col">
                <div className="flex items-center gap-2 mb-1">
                  <Clock className="h-5 w-5 text-cyan-500" />
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    Weekly Study Split
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Total:{' '}
                  <strong className="text-slate-800 dark:text-slate-100">
                    {activePlan.subjects.reduce((sum, s) => sum + s.weeklyHours, 0).toFixed(1)} hrs
                  </strong>{' '}
                  / week (weighted by credits, difficulty &amp; target grade)
                </p>

                <div className="space-y-3.5 flex-1">
                  {activePlan.subjects.map((sub, idx) => {
                    const maxHours = Math.max(
                      1,
                      ...activePlan.subjects.map((item) => item.weeklyHours)
                    );
                    const pct = (sub.weeklyHours / maxHours) * 100;
                    const barColors = [
                      'from-indigo-500 to-purple-500',
                      'from-cyan-500 to-blue-500',
                      'from-pink-500 to-rose-500',
                      'from-emerald-500 to-teal-500',
                      'from-amber-500 to-orange-500',
                    ];

                    return (
                      <div key={sub.subjectId}>
                        <div className="flex items-center justify-between text-xs font-bold mb-1">
                          <span className="truncate pr-2 text-slate-800 dark:text-slate-100">
                            {sub.name}
                          </span>
                          <span className="shrink-0 text-indigo-600 dark:text-indigo-300">
                            {sub.weeklyHours.toFixed(1)} hrs
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${
                              barColors[idx % barColors.length]
                            } transition-all duration-500`}
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </GlassCard>
            </div>
          )}
        </>
      )}
    </div>
  );
}
