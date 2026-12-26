import { GraduationCap } from 'lucide-react';
import { motion } from 'framer-motion';
import type { ViewId } from '../../types/grade';
import { ScoreRing } from '../ui/ScoreRing';
import { NAV_ITEMS } from './Header';

interface NavigationProps {
  activeView: ViewId;
  onSelect: (view: ViewId) => void;
  cgpa: number | null;
  maxGradePoint: number;
  completedCredits: number;
}

export function DesktopSidebar({
  activeView,
  onSelect,
  cgpa,
  maxGradePoint,
  completedCredits,
}: NavigationProps) {
  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:shrink-0 p-5 pr-2">
      <div className="glass-card-strong rounded-3xl p-5 flex flex-col h-[calc(100vh-2.5rem)] sticky top-5">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onSelect('dashboard')}
          className="flex items-center gap-3 text-left group cursor-pointer"
        >
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-xl shadow-indigo-500/35 group-hover:scale-105 transition-transform">
            <GraduationCap className="h-6 w-6 text-white" />
          </div>
          <div>
            <div className="text-xl font-black tracking-tight text-gradient">GradeGuru</div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              CGPA &amp; Study Planner
            </div>
          </div>
        </button>

        {/* Live CGPA mini-ring */}
        <div className="mt-5 rounded-2xl bg-gradient-to-br from-indigo-500/12 via-purple-500/10 to-pink-500/12 border border-indigo-400/20 p-3 flex items-center gap-3">
          <ScoreRing
            value={cgpa ?? 0}
            maxValue={maxGradePoint}
            size={68}
            strokeWidth={7}
            displayValue={cgpa !== null ? cgpa.toFixed(2) : '—'}
          />
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
              Overall CGPA
            </div>
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5">
              {cgpa !== null ? `${(cgpa * 10).toFixed(1)}% equivalent` : 'Add subjects to start'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {completedCredits} credits tracked
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="mt-5 flex-1 flex flex-col gap-1.5 overflow-y-auto pr-1" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-all cursor-pointer ${
                  active
                    ? 'text-white shadow-lg shadow-indigo-500/30'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-indigo-500/10 dark:hover:bg-white/10'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4 shrink-0" />
                <span className="relative z-10 truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Offline status badge */}
        <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
            Local &amp; Offline Ready
          </span>
          <span>v1.0</span>
        </div>
      </div>
    </aside>
  );
}

interface MobileNavProps {
  activeView: ViewId;
  onSelect: (view: ViewId) => void;
}

export function MobileBottomNav({ activeView, onSelect }: MobileNavProps) {
  return (
    <nav
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 px-2 pt-1 safe-pb pointer-events-none"
      aria-label="Mobile Navigation"
    >
      <div className="pointer-events-auto glass-card-strong rounded-3xl px-1.5 py-1.5 flex items-center justify-between overflow-x-auto gap-0.5 shadow-2xl">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`relative flex-1 min-w-[46px] flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 px-1 transition-all cursor-pointer ${
                active
                  ? 'text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-active-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 shadow-md"
                />
              )}
              <Icon className="relative z-10 h-4 w-4" />
              <span className="relative z-10 text-[10px] font-bold leading-none">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
