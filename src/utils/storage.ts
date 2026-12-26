import { APP_STORAGE_KEY, APP_VERSION, createDefaultState, DEFAULT_GRADE_SCALE } from '../constants/defaults';
import type { AppState, Semester } from '../types/grade';

function isValidSemesters(data: unknown): data is Semester[] {
  return Array.isArray(data) && data.length === 8 && data.every((s) => typeof s?.number === 'number');
}

export function parseImportedState(raw: string): AppState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || typeof parsed !== 'object') return null;
    const defaults = createDefaultState();

    const gradeScale =
      Array.isArray(parsed.gradeScale) && parsed.gradeScale.length >= 2
        ? parsed.gradeScale.map((g, idx) => ({
            id: typeof g.id === 'string' && g.id ? g.id : `g-${idx}`,
            label: String(g.label ?? '').trim() || `G${idx}`,
            points: Number.isFinite(Number(g.points)) ? Number(g.points) : 0,
          }))
        : DEFAULT_GRADE_SCALE.map((g) => ({ ...g }));

    if (!isValidSemesters(parsed.semesters)) {
      return null;
    }

    const semesters: Semester[] = parsed.semesters.map((s, idx) => ({
      number: idx + 1,
      label: typeof s.label === 'string' && s.label ? s.label : `Sem ${idx + 1}`,
      mode: s.mode === 'summary' ? ('summary' as const) : ('subjects' as const),
      subjects: Array.isArray(s.subjects)
        ? s.subjects.map((sub, subIdx) => ({
            id: typeof sub.id === 'string' && sub.id ? sub.id : `sub-${idx + 1}-${subIdx}`,
            name: String(sub.name ?? ''),
            credits: Number.isFinite(Number(sub.credits)) ? Number(sub.credits) : 3,
            grade: String(sub.grade ?? gradeScale[0].label),
            difficulty:
              sub.difficulty === 'Easy' || sub.difficulty === 'Medium' || sub.difficulty === 'Hard'
                ? sub.difficulty
                : ('Medium' as const),
            lockedGrade: typeof sub.lockedGrade === 'string' && sub.lockedGrade ? sub.lockedGrade : undefined,
          }))
        : [],
      summary:
        s.summary &&
        Number.isFinite(Number(s.summary.credits)) &&
        Number.isFinite(Number(s.summary.sgpa))
          ? { credits: Number(s.summary.credits), sgpa: Number(s.summary.sgpa) }
          : null,
    }));

    return {
      version: APP_VERSION,
      profile: {
        name: typeof parsed.profile?.name === 'string' ? parsed.profile.name : '',
        program: typeof parsed.profile?.program === 'string' ? parsed.profile.program : '',
      },
      gradeScale,
      semesters,
      activeSemester:
        typeof parsed.activeSemester === 'number' && parsed.activeSemester >= 1 && parsed.activeSemester <= 8
          ? parsed.activeSemester
          : defaults.activeSemester,
      target: {
        targetCgpa: Number.isFinite(Number(parsed.target?.targetCgpa))
          ? Number(parsed.target!.targetCgpa)
          : defaults.target.targetCgpa,
        upcomingSemester:
          typeof parsed.target?.upcomingSemester === 'number' &&
          parsed.target.upcomingSemester >= 1 &&
          parsed.target.upcomingSemester <= 8
            ? parsed.target.upcomingSemester
            : defaults.target.upcomingSemester,
        upcomingCredits: Number.isFinite(Number(parsed.target?.upcomingCredits))
          ? Number(parsed.target!.upcomingCredits)
          : defaults.target.upcomingCredits,
        remainingSemesters: Number.isFinite(Number(parsed.target?.remainingSemesters))
          ? Number(parsed.target!.remainingSemesters)
          : defaults.target.remainingSemesters,
      },
      planner: {
        semesterNumber:
          typeof parsed.planner?.semesterNumber === 'number' &&
          parsed.planner.semesterNumber >= 1 &&
          parsed.planner.semesterNumber <= 8
            ? parsed.planner.semesterNumber
            : defaults.planner.semesterNumber,
        weeklyHours: Number.isFinite(Number(parsed.planner?.weeklyHours))
          ? Number(parsed.planner!.weeklyHours)
          : defaults.planner.weeklyHours,
        useCustomTarget: Boolean(parsed.planner?.useCustomTarget),
        customTargetSgpa: Number.isFinite(Number(parsed.planner?.customTargetSgpa))
          ? Number(parsed.planner!.customTargetSgpa)
          : defaults.planner.customTargetSgpa,
      },
    };
  } catch {
    return null;
  }
}

export function loadAppState(): AppState {
  try {
    // Remove legacy preview storage key if present
    localStorage.removeItem('gradeguru-state-v1');
    const raw = localStorage.getItem(APP_STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = parseImportedState(raw);
    return parsed ?? createDefaultState();
  } catch {
    return createDefaultState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function exportAppBackup(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `GradeGuru_Backup_${dateStamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function clearAppState(): void {
  try {
    localStorage.removeItem(APP_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
