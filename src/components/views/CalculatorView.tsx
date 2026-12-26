import { useMemo, useState } from 'react';
import { AlertCircle, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { DIFFICULTY_OPTIONS } from '../../constants/defaults';
import type { AppState, Difficulty, Subject } from '../../types/grade';
import {
  calculateCgpa,
  calculateSgpa,
  getMaxGradePoint,
  getSortedGradeScale,
  roundTo,
} from '../../utils/calculations';
import { validateSubjectInput } from '../../utils/validation';
import { GlassCard } from '../ui/GlassCard';
import { ScoreRing } from '../ui/ScoreRing';

interface CalculatorViewProps {
  state: AppState;
  onSelectSemester: (semesterNumber: number) => void;
  onAddSubject: (semesterNumber: number, subject: Omit<Subject, 'id'>) => void;
  onUpdateSubject: (
    semesterNumber: number,
    subjectId: string,
    patch: Partial<Omit<Subject, 'id'>>
  ) => void;
  onRemoveSubject: (semesterNumber: number, subjectId: string) => void;
  onClearSemester: (semesterNumber: number) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function CalculatorView({
  state,
  onSelectSemester,
  onAddSubject,
  onUpdateSubject,
  onRemoveSubject,
  onClearSemester,
  onNotify,
}: CalculatorViewProps) {
  const sortedScale = useMemo(() => getSortedGradeScale(state.gradeScale), [state.gradeScale]);
  const maxGP = getMaxGradePoint(state.gradeScale);
  const semester =
    state.semesters.find((s) => s.number === state.activeSemester) ?? state.semesters[0];

  const [name, setName] = useState('');
  const [credits, setCredits] = useState('4');
  const [grade, setGrade] = useState(sortedScale[0]?.label ?? 'A+');
  const [difficulty, setDifficulty] = useState<Difficulty>('Medium');
  const [errors, setErrors] = useState<string[]>([]);

  const { sgpa, totalCredits, weightedPoints } = calculateSgpa(semester.subjects, state.gradeScale);
  const overall = calculateCgpa(state.semesters, state.gradeScale);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateSubjectInput({ name, credits, grade }, state.gradeScale);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setErrors([]);
    onAddSubject(semester.number, {
      name: name.trim(),
      credits: Number(credits),
      grade,
      difficulty,
    });
    setName('');
    onNotify(`Added "${name.trim()}" to ${semester.label}.`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Semester Pills */}
      <GlassCard className="p-3 sm:p-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {state.semesters.map((sem) => {
            const active = sem.number === semester.number;
            return (
              <button
                key={sem.number}
                type="button"
                onClick={() => onSelectSemester(sem.number)}
                className={`shrink-0 rounded-2xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  active
                    ? 'btn-3d text-white'
                    : 'glass-input hover:border-indigo-400 text-slate-700 dark:text-slate-200'
                }`}
              >
                {sem.label}
                {sem.subjects.length > 0 && (
                  <span
                    className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${
                      active ? 'bg-white/25 text-white' : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                    }`}
                  >
                    {sem.subjects.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </GlassCard>

      {/* Live Score Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <GlassCard strong className="p-6 flex flex-col items-center justify-center text-center">
          <ScoreRing
            value={sgpa ?? 0}
            maxValue={maxGP}
            size={158}
            strokeWidth={13}
            label={`${semester.label} SGPA`}
            sublabel={sgpa !== null ? `${roundTo(sgpa * 10, 1)}% equivalent` : 'Add a subject'}
            displayValue={sgpa !== null ? sgpa.toFixed(2) : '—'}
            gradient={['#06b6d4', '#6366f1', '#ec4899']}
          />
          <div className="mt-5 grid grid-cols-3 gap-2 w-full">
            <div className="rounded-2xl bg-indigo-500/10 p-2.5">
              <div className="text-[10px] font-bold uppercase text-indigo-600 dark:text-indigo-300">
                Credits
              </div>
              <div className="text-base font-black text-slate-900 dark:text-white">
                {roundTo(totalCredits, 1)}
              </div>
            </div>
            <div className="rounded-2xl bg-purple-500/10 p-2.5">
              <div className="text-[10px] font-bold uppercase text-purple-600 dark:text-purple-300">
                Points
              </div>
              <div className="text-base font-black text-slate-900 dark:text-white">
                {roundTo(weightedPoints, 1)}
              </div>
            </div>
            <div className="rounded-2xl bg-pink-500/10 p-2.5">
              <div className="text-[10px] font-bold uppercase text-pink-600 dark:text-pink-300">
                CGPA
              </div>
              <div className="text-base font-black text-slate-900 dark:text-white">
                {overall.cgpa !== null ? overall.cgpa.toFixed(2) : '—'}
              </div>
            </div>
          </div>
          {semester.mode === 'summary' && semester.summary && (
            <div className="mt-4 w-full rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 text-left">
              This semester currently uses a quick summary ({semester.summary.sgpa.toFixed(2)} SGPA,{' '}
              {semester.summary.credits} credits). Adding a subject switches it to detailed mode.
            </div>
          )}
        </GlassCard>

        {/* Add Subject Form */}
        <GlassCard className="p-6 lg:col-span-2">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Add Subject — {semester.label}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Formula: SGPA = sum(credits × grade point) / sum(credits)
              </p>
            </div>
            {semester.subjects.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClearSemester(semester.number);
                  onNotify(`Cleared all subjects in ${semester.label}.`, 'info');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear Sem
              </button>
            )}
          </div>

          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-3" noValidate>
            <div className="sm:col-span-4">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                Subject Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Data Structures"
                maxLength={80}
                className="w-full rounded-2xl glass-input px-3.5 py-2.5 text-sm font-medium"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                Credits
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="30"
                value={credits}
                onChange={(e) => setCredits(e.target.value)}
                className="w-full rounded-2xl glass-input px-3 py-2.5 text-sm font-medium"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                Grade
              </label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full rounded-2xl glass-input px-3 py-2.5 text-sm font-semibold whitespace-nowrap"
              >
                {sortedScale.map((g) => (
                  <option key={g.id} value={g.label} className="bg-white dark:bg-slate-900">
                    {g.label} ({g.points})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                Difficulty
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Difficulty)}
                className="w-full rounded-2xl glass-input px-3 py-2.5 text-sm font-semibold"
              >
                {DIFFICULTY_OPTIONS.map((d) => (
                  <option key={d} value={d} className="bg-white dark:bg-slate-900">
                    {d}
                  </option>
                ))}
              </select>
            </div>

            {errors.length > 0 && (
              <div className="sm:col-span-12 rounded-2xl bg-rose-500/12 border border-rose-400/35 px-4 py-2.5 flex items-start gap-2 text-xs font-semibold text-rose-700 dark:text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>{errors.join(' ')}</div>
              </div>
            )}

            <div className="sm:col-span-12 flex justify-end pt-1">
              <button
                type="submit"
                className="btn-3d rounded-2xl px-6 py-2.5 text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Add Subject
              </button>
            </div>
          </form>

          {/* Scale Reference Strip */}
          <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">
              Scale:
            </span>
            {sortedScale.map((g) => (
              <span
                key={g.id}
                className="rounded-lg bg-indigo-500/10 dark:bg-white/10 px-2 py-0.5 text-[11px] font-bold text-slate-700 dark:text-slate-200"
              >
                {g.label}={g.points}
              </span>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* Subjects List */}
      <GlassCard className="p-5 sm:p-6">
        <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mb-4">
          {semester.label} Subjects ({semester.subjects.length})
        </h3>

        {semester.subjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-indigo-400/35 py-12 px-4 text-center">
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              No subjects added to {semester.label} yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Use the form above to add subjects, or scan a marksheet screenshot to auto-fill them.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {semester.subjects.map((sub) => {
              const pts =
                state.gradeScale.find(
                  (g) => g.label.trim().toUpperCase() === sub.grade.trim().toUpperCase()
                )?.points ?? 0;

              return (
                <div
                  key={sub.id}
                  className="rounded-2xl bg-white/55 dark:bg-slate-900/45 border border-slate-200/70 dark:border-white/10 p-3 sm:p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                >
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      value={sub.name}
                      onChange={(e) =>
                        onUpdateSubject(semester.number, sub.id, { name: e.target.value })
                      }
                      aria-label="Subject name"
                      className="w-full rounded-xl glass-input px-3 py-1.5 text-sm font-semibold"
                    />
                  </div>

                  <div className="grid grid-cols-3 sm:contents gap-2">
                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        max="30"
                        value={sub.credits}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (Number.isFinite(val) && val >= 0.5 && val <= 30) {
                            onUpdateSubject(semester.number, sub.id, { credits: val });
                          }
                        }}
                        aria-label="Subject credits"
                        className="w-full rounded-xl glass-input px-2.5 py-1.5 text-sm font-semibold text-center"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <select
                        value={sub.grade}
                        onChange={(e) =>
                          onUpdateSubject(semester.number, sub.id, { grade: e.target.value })
                        }
                        aria-label="Subject grade"
                        className="w-full rounded-xl glass-input px-2.5 py-1.5 text-sm font-bold"
                      >
                        {sortedScale.map((g) => (
                          <option key={g.id} value={g.label} className="bg-white dark:bg-slate-900">
                            {g.label} ({g.points})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <select
                        value={sub.difficulty}
                        onChange={(e) =>
                          onUpdateSubject(semester.number, sub.id, {
                            difficulty: e.target.value as Difficulty,
                          })
                        }
                        aria-label="Subject difficulty"
                        className="w-full rounded-xl glass-input px-2.5 py-1.5 text-xs font-bold"
                      >
                        {DIFFICULTY_OPTIONS.map((d) => (
                          <option key={d} value={d} className="bg-white dark:bg-slate-900">
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="sm:col-span-1 flex items-center justify-between sm:justify-end gap-2">
                    <span className="sm:hidden text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Weighted: {roundTo(sub.credits * pts, 1)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveSubject(semester.number, sub.id)}
                      className="rounded-xl p-2 text-rose-500 hover:bg-rose-500/12 transition-colors cursor-pointer"
                      aria-label={`Remove ${sub.name}`}
                      title="Remove subject"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
