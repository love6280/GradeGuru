export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type PlanKind = 'Safe' | 'Balanced' | 'Stretch';

export type ViewId =
  | 'dashboard'
  | 'calculator'
  | 'tracker'
  | 'ocr'
  | 'target'
  | 'planner'
  | 'settings';

export interface GradeScaleEntry {
  id: string;
  label: string;
  points: number;
}

export interface Subject {
  id: string;
  name: string;
  credits: number;
  grade: string;
  difficulty: Difficulty;
  lockedGrade?: string;
}

export interface SemesterSummary {
  credits: number;
  sgpa: number;
}

export type SemesterMode = 'subjects' | 'summary';

export interface Semester {
  number: number; // 1 to 8
  label: string;
  mode: SemesterMode;
  subjects: Subject[];
  summary: SemesterSummary | null;
}

export interface TargetSettings {
  targetCgpa: number;
  upcomingSemester: number; // 1 to 8
  upcomingCredits: number;
  remainingSemesters: number;
}

export interface PlannerSettings {
  semesterNumber: number;
  weeklyHours: number;
  useCustomTarget: boolean;
  customTargetSgpa: number;
}

export interface StudentProfile {
  name: string;
  program: string;
}

export interface AppState {
  version: number;
  profile: StudentProfile;
  gradeScale: GradeScaleEntry[];
  semesters: Semester[];
  activeSemester: number;
  target: TargetSettings;
  planner: PlannerSettings;
}

export interface SemesterStats {
  number: number;
  label: string;
  credits: number;
  weightedPoints: number;
  sgpa: number | null;
  percentage: number | null;
  subjectCount: number;
  hasData: boolean;
  mode: SemesterMode;
}

export interface TrendPoint {
  semester: string;
  number: number;
  sgpa: number | null;
  cgpa: number | null;
  credits: number;
}

export interface TargetAnalysis {
  status: 'achieved' | 'achievable' | 'impossible' | 'invalid';
  requiredSgpa: number;
  maxPossibleCgpa: number;
  minPossibleCgpa: number;
  currentCgpa: number;
  completedCredits: number;
  upcomingTotalCredits: number;
  message: string;
}

export interface PlannedSubjectResult {
  subjectId: string;
  name: string;
  credits: number;
  difficulty: Difficulty;
  grade: string;
  points: number;
  locked: boolean;
  weeklyHours: number;
  effortCost: number;
}

export interface GradePlan {
  kind: PlanKind;
  title: string;
  subtitle: string;
  goalSgpa: number;
  achievedSgpa: number;
  projectedCgpa: number | null;
  totalEffort: number;
  meetsGoal: boolean;
  reachable: boolean;
  subjects: PlannedSubjectResult[];
  note: string;
}

export interface OcrReviewRow {
  id: string;
  name: string;
  credits: string;
  grade: string;
  confidence: 'high' | 'medium' | 'low';
  warning?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}
