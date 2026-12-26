import {
  Calculator,
  Download,
  GraduationCap,
  LayoutDashboard,
  ScanText,
  Settings,
  Share2,
  Sparkles,
  Sun,
  Moon,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { ViewId } from '../../types/grade';
import type { ThemeMode } from '../../hooks/useTheme';

interface NavItem {
  id: ViewId;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
  { id: 'calculator', label: 'SGPA Calculator', shortLabel: 'SGPA', icon: Calculator },
  { id: 'tracker', label: 'CGPA Tracker', shortLabel: 'CGPA', icon: TrendingUp },
  { id: 'ocr', label: 'Scan Marksheet', shortLabel: 'Scan', icon: ScanText },
  { id: 'target', label: 'Target CGPA', shortLabel: 'Target', icon: Target },
  { id: 'planner', label: 'Smart Planner', shortLabel: 'Planner', icon: Sparkles },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

interface HeaderProps {
  activeView: ViewId;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onShare: () => void;
  onExportPdf: () => void;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  cgpa: number | null;
  maxGradePoint: number;
}

export function Header({
  activeView,
  theme,
  onToggleTheme,
  onShare,
  onExportPdf,
  canInstallPwa,
  onInstallPwa,
  cgpa,
  maxGradePoint,
}: HeaderProps) {
  const current = NAV_ITEMS.find((item) => item.id === activeView) ?? NAV_ITEMS[0];

  return (
    <header className="sticky top-0 z-30 px-4 pt-3 lg:px-8 lg:pt-5">
      <div className="glass-card-strong rounded-3xl px-4 py-3 flex items-center justify-between gap-3">
        {/* Mobile Brand + Active View */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="lg:hidden h-10 w-10 rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/35 shrink-0">
            <GraduationCap className="h-5 w-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                <span className="lg:hidden">GradeGuru</span>
                <span className="hidden lg:inline">{current.label}</span>
              </h1>
              {cgpa !== null && (
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-indigo-500/15 dark:bg-indigo-400/20 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:text-indigo-200 border border-indigo-400/30">
                  CGPA {cgpa.toFixed(2)}/{maxGradePoint}
                </span>
              )}
            </div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate lg:hidden">
              {current.label}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-400/35 px-3 py-2 text-xs font-bold transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Install
            </button>
          )}

          <button
            type="button"
            onClick={onShare}
            className="inline-flex items-center gap-1.5 rounded-2xl glass-input hover:border-indigo-400 px-3 py-2 text-xs font-semibold cursor-pointer"
            aria-label="Share summary"
            title="Share summary"
          >
            <Share2 className="h-4 w-4 text-indigo-500 dark:text-indigo-300" />
            <span className="hidden md:inline">Share</span>
          </button>

          <button
            type="button"
            onClick={onExportPdf}
            className="inline-flex items-center gap-1.5 rounded-2xl btn-3d px-3 py-2 text-xs cursor-pointer"
            aria-label="Export PDF report"
            title="Export PDF report"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Export PDF</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-2xl glass-input hover:border-indigo-400 transition-colors cursor-pointer"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-300" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
