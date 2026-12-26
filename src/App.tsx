import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { PlanKind, ViewId } from './types/grade';
import { useAppState } from './hooks/useAppState';
import { useTheme } from './hooks/useTheme';
import {
  analyzeTargetCgpa,
  calculateCgpa,
  getMaxGradePoint,
  getMinGradePoint,
  roundTo,
} from './utils/calculations';
import { generateGradePlans } from './utils/planner';
import { exportGradeReportPdf } from './utils/pdfExport';
import { buildShareSummary, shareSummary } from './utils/share';
import { Header } from './components/layout/Header';
import { DesktopSidebar, MobileBottomNav } from './components/layout/Navigation';
import { Footer } from './components/layout/Footer';
import { ToastContainer, type ToastItem, type ToastTone } from './components/ui/Toast';
import { DashboardView } from './components/views/DashboardView';
import { CalculatorView } from './components/views/CalculatorView';
import { TrackerView } from './components/views/TrackerView';
import { OcrScannerView } from './components/views/OcrScannerView';
import { TargetView } from './components/views/TargetView';
import { PlannerView } from './components/views/PlannerView';
import { SettingsView } from './components/views/SettingsView';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const {
    state,
    setActiveSemester,
    addSubject,
    updateSubject,
    removeSubject,
    importOcrRows,
    setSemesterSummary,
    clearSemester,
    updateTarget,
    updatePlanner,
    updateProfile,
    updateGradeScale,
    resetGradeScale,
    replaceAppState,
    resetAllData,
  } = useAppState();

  const { theme, toggleTheme } = useTheme();
  const [activeView, setActiveView] = useState<ViewId>('dashboard');
  const [selectedPlanKind, setSelectedPlanKind] = useState<PlanKind>('Balanced');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const notify = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const result = await installPrompt.userChoice;
    if (result.outcome === 'accepted') {
      notify('GradeGuru installed! You can launch it offline anytime.', 'success');
    }
    setInstallPrompt(null);
  };

  const maxGP = getMaxGradePoint(state.gradeScale);
  const minGP = getMinGradePoint(state.gradeScale);
  const overall = useMemo(
    () => calculateCgpa(state.semesters, state.gradeScale),
    [state.semesters, state.gradeScale]
  );

  const currentTargetAnalysis = useMemo(() => {
    const completedForTarget = calculateCgpa(
      state.semesters,
      state.gradeScale,
      state.target.upcomingSemester
    );
    return analyzeTargetCgpa({
      completedCredits: completedForTarget.totalCredits,
      completedWeightedPoints: completedForTarget.weightedPoints,
      upcomingCredits: state.target.upcomingCredits,
      targetCgpa: state.target.targetCgpa,
      maxGradePoint: maxGP,
      minGradePoint: minGP,
    });
  }, [state.semesters, state.gradeScale, state.target, maxGP, minGP]);

  const currentActivePlan = useMemo(() => {
    const sem = state.semesters.find((s) => s.number === state.planner.semesterNumber);
    if (!sem || sem.subjects.length === 0) return null;
    const completedForPlan = calculateCgpa(state.semesters, state.gradeScale, sem.number);
    const goal = state.planner.useCustomTarget
      ? state.planner.customTargetSgpa
      : Math.min(maxGP, Math.max(minGP, roundTo(currentTargetAnalysis.requiredSgpa, 2)));
    const plans = generateGradePlans({
      subjects: sem.subjects,
      scale: state.gradeScale,
      targetSgpa: goal,
      weeklyHours: state.planner.weeklyHours,
      completedCredits: completedForPlan.totalCredits,
      completedWeightedPoints: completedForPlan.weightedPoints,
    });
    return plans.find((p) => p.kind === selectedPlanKind) ?? plans[0] ?? null;
  }, [state, maxGP, minGP, currentTargetAnalysis.requiredSgpa, selectedPlanKind]);

  const handleExportPdf = () => {
    try {
      exportGradeReportPdf({
        state,
        activePlan: currentActivePlan,
        targetAnalysis: currentTargetAnalysis,
      });
      notify('PDF report downloaded!', 'success');
    } catch {
      notify('Could not generate PDF report. Please try again.', 'error');
    }
  };

  const handleShare = async () => {
    const summary = buildShareSummary(state, currentActivePlan);
    const res = await shareSummary(summary);
    if (res.method === 'failed') {
      notify(res.message, 'error');
    } else if (res.message !== 'Share cancelled.') {
      notify(res.message, 'success');
    }
  };

  const handleOpenPlannerFromTarget = (targetSgpa: number) => {
    updatePlanner({
      semesterNumber: state.target.upcomingSemester,
      useCustomTarget: true,
      customTargetSgpa: targetSgpa,
    });
    setActiveView('planner');
  };

  return (
    <div className="relative min-h-screen flex flex-col">
      {/* Animated colorful aurora backdrop */}
      <div className="aurora-bg" aria-hidden="true">
        <div
          className="aurora-orb h-96 w-96 -top-24 left-10 bg-indigo-500/45"
          style={{ animationDelay: '0s' }}
        />
        <div
          className="aurora-orb h-80 w-80 top-1/3 -right-20 bg-pink-500/40"
          style={{ animationDelay: '-6s' }}
        />
        <div
          className="aurora-orb h-96 w-96 bottom-0 left-1/3 bg-cyan-400/40"
          style={{ animationDelay: '-11s' }}
        />
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <div className="relative z-10 flex flex-1 w-full max-w-[1440px] mx-auto">
        <DesktopSidebar
          activeView={activeView}
          onSelect={setActiveView}
          cgpa={overall.cgpa}
          maxGradePoint={maxGP}
          completedCredits={roundTo(overall.totalCredits, 1)}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          <Header
            activeView={activeView}
            theme={theme}
            onToggleTheme={toggleTheme}
            onShare={handleShare}
            onExportPdf={handleExportPdf}
            canInstallPwa={Boolean(installPrompt)}
            onInstallPwa={handleInstallPwa}
            cgpa={overall.cgpa}
            maxGradePoint={maxGP}
          />

          <main className="flex-1 px-4 pt-5 lg:px-8 lg:pt-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                {activeView === 'dashboard' && (
                  <DashboardView
                    state={state}
                    onNavigate={setActiveView}
                    onSelectSemester={setActiveSemester}
                  />
                )}

                {activeView === 'calculator' && (
                  <CalculatorView
                    state={state}
                    onSelectSemester={setActiveSemester}
                    onAddSubject={addSubject}
                    onUpdateSubject={updateSubject}
                    onRemoveSubject={removeSubject}
                    onClearSemester={clearSemester}
                    onNotify={notify}
                  />
                )}

                {activeView === 'tracker' && (
                  <TrackerView
                    state={state}
                    onSelectSemester={setActiveSemester}
                    onNavigate={setActiveView}
                    onSetSemesterSummary={setSemesterSummary}
                    onClearSemester={clearSemester}
                    onNotify={notify}
                  />
                )}

                {activeView === 'ocr' && (
                  <OcrScannerView
                    state={state}
                    onImportRows={importOcrRows}
                    onNavigate={setActiveView}
                    onNotify={notify}
                  />
                )}

                {activeView === 'target' && (
                  <TargetView
                    state={state}
                    onUpdateTarget={updateTarget}
                    onOpenPlanner={handleOpenPlannerFromTarget}
                    onNavigate={setActiveView}
                  />
                )}

                {activeView === 'planner' && (
                  <PlannerView
                    state={state}
                    selectedPlanKind={selectedPlanKind}
                    onSelectPlanKind={setSelectedPlanKind}
                    onUpdatePlanner={updatePlanner}
                    onUpdateSubject={updateSubject}
                    onSelectSemester={setActiveSemester}
                    onNavigate={setActiveView}
                  />
                )}

                {activeView === 'settings' && (
                  <SettingsView
                    state={state}
                    onUpdateProfile={updateProfile}
                    onUpdateGradeScale={updateGradeScale}
                    onResetGradeScale={resetGradeScale}
                    onRestoreState={replaceAppState}
                    onResetAllData={resetAllData}
                    onNotify={notify}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>

          <Footer />
        </div>
      </div>

      <MobileBottomNav activeView={activeView} onSelect={setActiveView} />
    </div>
  );
}

export default App;
