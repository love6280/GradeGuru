import {
  ArrowRight,
  Calculator,
  ScanText,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppState, ViewId } from '../../types/grade';
import {
  buildTrendData,
  calculateCgpa,
  getAcademicStanding,
  getMaxGradePoint,
  getSemesterStats,
  roundTo,
} from '../../utils/calculations';
import { GlassCard } from '../ui/GlassCard';
import { ScoreRing } from '../ui/ScoreRing';

interface DashboardViewProps {
  state: AppState;
  onNavigate: (view: ViewId) => void;
  onSelectSemester: (semesterNumber: number) => void;
}

export function DashboardView({
  state,
  onNavigate,
  onSelectSemester,
}: DashboardViewProps) {
  const maxGP = getMaxGradePoint(state.gradeScale);
  const overall = calculateCgpa(state.semesters, state.gradeScale);
  const activeSem =
    state.semesters.find((s) => s.number === state.activeSemester) ?? state.semesters[0];
  const activeStats = getSemesterStats(activeSem, state.gradeScale);
  const trendData = buildTrendData(state.semesters, state.gradeScale).filter((p) => p.sgpa !== null);
  const hasAnyData = overall.completedSemesters > 0;

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <GlassCard strong className="p-6 sm:p-8 overflow-hidden relative">
        <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-gradient-to-br from-indigo-500/30 via-purple-500/25 to-pink-500/25 blur-3xl" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/12 dark:bg-indigo-400/20 border border-indigo-400/30 px-3 py-1 text-xs font-bold text-indigo-700 dark:text-indigo-200 mb-3">
              <Sparkles className="h-3.5 w-3.5" />
              {hasAnyData ? getAcademicStanding(overall.cgpa, maxGP) : 'Offline Academic Studio'}
            </div>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white leading-tight">
              {state.profile.name ? (
                <>
                  Welcome back, <span className="text-gradient">{state.profile.name}</span>
                </>
              ) : (
                <>
                  Master your grades with <span className="text-gradient">GradeGuru</span>
                </>
              )}
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Calculate SGPA &amp; CGPA, scan marksheet screenshots directly in your browser, plan
              minimum-effort grade targets, and split weekly study hours effortlessly.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('calculator')}
                className="btn-3d rounded-2xl px-5 py-2.5 text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <Calculator className="h-4 w-4" />
                Open Calculator
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ocr')}
                className="btn-3d-cyan rounded-2xl px-5 py-2.5 text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <ScanText className="h-4 w-4" />
                Scan Marksheet
              </button>
              {!hasAnyData && (
                <button
                  type="button"
                  onClick={() => onNavigate('target')}
                  className="rounded-2xl glass-input hover:border-indigo-400 px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Target className="h-4 w-4 text-pink-500" />
                  Set Target CGPA
                </button>
              )}
            </div>
          </div>

          {/* Animated Score Rings Cluster */}
          <div className="flex items-center justify-center sm:justify-start lg:justify-end gap-4 flex-wrap">
            <div className="flex flex-col items-center">
              <ScoreRing
                value={overall.cgpa ?? 0}
                maxValue={maxGP}
                size={146}
                strokeWidth={13}
                label="CGPA"
                sublabel={`out of ${roundTo(maxGP, 1)}`}
                displayValue={overall.cgpa !== null ? overall.cgpa.toFixed(2) : '—'}
                gradient={['#6366f1', '#a855f7', '#ec4899']}
              />
            </div>
            <div className="flex flex-col items-center gap-3">
              <ScoreRing
                value={overall.percentage ?? 0}
                maxValue={maxGP * 10}
                size={112}
                strokeWidth={10}
                label="Percent"
                displayValue={overall.percentage !== null ? `${roundTo(overall.percentage, 1)}%` : '—'}
                gradient={['#06b6d4', '#3b82f6', '#6366f1']}
              />
              <div className="rounded-2xl glass-card px-4 py-2 text-center">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Credits
                </div>
                <div className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {roundTo(overall.totalCredits, 1)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Quick KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <GlassCard interactive className="p-5" onClick={() => onNavigate('calculator')}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
              Active Semester
            </span>
            <div className="h-9 w-9 rounded-xl bg-indigo-500/15 flex items-center justify-center">
              <Calculator className="h-4 w-4 text-indigo-500 dark:text-indigo-300" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
            {activeSem.label}: {activeStats.sgpa !== null ? activeStats.sgpa.toFixed(2) : '—'}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {activeStats.hasData
              ? `${roundTo(activeStats.credits, 1)} credits • ${activeStats.mode === 'summary' ? 'Summary' : `${activeStats.subjectCount} subjects`}`
              : 'No grades entered yet'}
          </p>
        </GlassCard>

        <GlassCard interactive className="p-5" onClick={() => onNavigate('tracker')}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
              Semesters Tracked
            </span>
            <div className="h-9 w-9 rounded-xl bg-cyan-500/15 flex items-center justify-center">
              <TrendingUp className="h-4 w-4 text-cyan-500 dark:text-cyan-300" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
            {overall.completedSemesters} / 8
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            View trend chart &amp; semester cards
          </p>
        </GlassCard>

        <GlassCard interactive className="p-5" onClick={() => onNavigate('target')}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-pink-600 dark:text-pink-300">
              Target CGPA
            </span>
            <div className="h-9 w-9 rounded-xl bg-pink-500/15 flex items-center justify-center">
              <Target className="h-4 w-4 text-pink-500 dark:text-pink-300" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
            {state.target.targetCgpa.toFixed(2)}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Check required SGPA for {state.target.upcomingCredits} credits
          </p>
        </GlassCard>

        <GlassCard interactive className="p-5" onClick={() => onNavigate('planner')}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
              Study Budget
            </span>
            <div className="h-9 w-9 rounded-xl bg-amber-500/15 flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-amber-500 dark:text-amber-300" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
            {state.planner.weeklyHours} hrs/wk
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Safe, Balanced &amp; Stretch plans
          </p>
        </GlassCard>
      </div>

      {/* Trend Preview + Quick Semester Jump */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <GlassCard className="p-6 xl:col-span-2">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Performance Trend
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                SGPA per semester vs cumulative CGPA
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tracker')}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-300 inline-flex items-center gap-1 hover:underline cursor-pointer"
            >
              Full Tracker
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {trendData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dashSgpaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="dashCgpaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ec4899" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#ec4899" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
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
                  <Area
                    type="monotone"
                    dataKey="sgpa"
                    name="SGPA"
                    stroke="#6366f1"
                    strokeWidth={3}
                    fill="url(#dashSgpaGrad)"
                    dot={{ r: 4, fill: '#6366f1' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="cgpa"
                    name="CGPA"
                    stroke="#ec4899"
                    strokeWidth={2.5}
                    strokeDasharray="6 4"
                    fill="url(#dashCgpaGrad)"
                    dot={{ r: 3.5, fill: '#ec4899' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-indigo-400/35 p-6">
              <TrendingUp className="h-10 w-10 text-indigo-400 mb-3" />
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                No semester scores yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                Add your subjects in the SGPA Calculator or scan a marksheet screenshot to start
                tracking your real progress.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('calculator')}
                className="mt-4 btn-3d rounded-xl px-4 py-2 text-xs cursor-pointer"
              >
                Add First Subject
              </button>
            </div>
          )}
        </GlassCard>

        <GlassCard className="p-6">
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white mb-1">
            Sem 1 – 8 Overview
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Tap any semester to edit subjects
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {state.semesters.map((sem) => {
              const stats = getSemesterStats(sem, state.gradeScale);
              const isSelected = sem.number === state.activeSemester;
              return (
                <button
                  key={sem.number}
                  type="button"
                  onClick={() => {
                    onSelectSemester(sem.number);
                    onNavigate('calculator');
                  }}
                  className={`rounded-2xl p-3 text-left transition-all border cursor-pointer ${
                    stats.hasData
                      ? 'bg-gradient-to-br from-indigo-500/12 via-purple-500/8 to-pink-500/12 border-indigo-400/30 hover:border-indigo-400'
                      : 'glass-input border-dashed hover:border-indigo-400/60'
                  } ${isSelected ? 'ring-2 ring-indigo-500/50' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      {sem.label}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">
                      {stats.hasData ? `${roundTo(stats.credits, 1)} cr` : '—'}
                    </span>
                  </div>
                  <div className="mt-1.5 text-lg font-black text-slate-900 dark:text-white">
                    {stats.sgpa !== null ? stats.sgpa.toFixed(2) : 'Add'}
                  </div>
                </button>
              );
            })}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
