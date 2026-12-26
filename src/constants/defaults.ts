import type { AppState, Difficulty, GradeScaleEntry, Semester } from '../types/grade';

export const APP_STORAGE_KEY = 'gradeguru-state-v2';
export const THEME_STORAGE_KEY = 'gradeguru-theme';
export const APP_VERSION = 1;

export const DEFAULT_GRADE_SCALE: GradeScaleEntry[] = [
  { id: 'g-ap', label: 'A+', points: 10 },
  { id: 'g-a', label: 'A', points: 9 },
  { id: 'g-bp', label: 'B+', points: 8 },
  { id: 'g-b', label: 'B', points: 7 },
  { id: 'g-cp', label: 'C+', points: 6 },
  { id: 'g-c', label: 'C', points: 5 },
  { id: 'g-d', label: 'D', points: 4 },
  { id: 'g-f', label: 'F', points: 0 },
];

export const DIFFICULTY_WEIGHTS: Record<Difficulty, number> = {
  Easy: 1.0,
  Medium: 1.8,
  Hard: 3.0,
};

export const DIFFICULTY_OPTIONS: Difficulty[] = ['Easy', 'Medium', 'Hard'];

export function createEmptySemesters(): Semester[] {
  return Array.from({ length: 8 }, (_, idx) => ({
    number: idx + 1,
    label: `Sem ${idx + 1}`,
    mode: 'subjects' as const,
    subjects: [],
    summary: null,
  }));
}

export function createDefaultState(): AppState {
  return {
    version: APP_VERSION,
    profile: {
      name: '',
      program: '',
    },
    gradeScale: DEFAULT_GRADE_SCALE.map((g) => ({ ...g })),
    semesters: createEmptySemesters(),
    activeSemester: 1,
    target: {
      targetCgpa: 8.5,
      upcomingSemester: 1,
      upcomingCredits: 22,
      remainingSemesters: 1,
    },
    planner: {
      semesterNumber: 1,
      weeklyHours: 20,
      useCustomTarget: false,
      customTargetSgpa: 8.5,
    },
  };
}
