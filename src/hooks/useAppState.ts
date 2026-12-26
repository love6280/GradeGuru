import { useCallback, useEffect, useState } from 'react';
import { createDefaultState, DEFAULT_GRADE_SCALE } from '../constants/defaults';
import type {
  AppState,
  Difficulty,
  GradeScaleEntry,
  OcrReviewRow,
  PlannerSettings,
  SemesterSummary,
  StudentProfile,
  Subject,
  TargetSettings,
} from '../types/grade';
import { clearAppState, loadAppState, saveAppState } from '../utils/storage';

function makeSubjectId(): string {
  return `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function useAppState() {
  const [state, setState] = useState<AppState>(() => loadAppState());

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const setActiveSemester = useCallback((semesterNumber: number) => {
    setState((prev) => ({
      ...prev,
      activeSemester: Math.min(8, Math.max(1, semesterNumber)),
    }));
  }, []);

  const addSubject = useCallback(
    (
      semesterNumber: number,
      subject: Omit<Subject, 'id'>
    ) => {
      setState((prev) => ({
        ...prev,
        semesters: prev.semesters.map((sem) =>
          sem.number === semesterNumber
            ? {
                ...sem,
                mode: 'subjects',
                subjects: [...sem.subjects, { ...subject, id: makeSubjectId() }],
              }
            : sem
        ),
      }));
    },
    []
  );

  const updateSubject = useCallback(
    (semesterNumber: number, subjectId: string, patch: Partial<Omit<Subject, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        semesters: prev.semesters.map((sem) =>
          sem.number === semesterNumber
            ? {
                ...sem,
                subjects: sem.subjects.map((sub) =>
                  sub.id === subjectId ? { ...sub, ...patch } : sub
                ),
              }
            : sem
        ),
      }));
    },
    []
  );

  const removeSubject = useCallback((semesterNumber: number, subjectId: string) => {
    setState((prev) => ({
      ...prev,
      semesters: prev.semesters.map((sem) =>
        sem.number === semesterNumber
          ? {
              ...sem,
              subjects: sem.subjects.filter((sub) => sub.id !== subjectId),
            }
          : sem
      ),
    }));
  }, []);

  const importOcrRows = useCallback(
    (semesterNumber: number, rows: OcrReviewRow[], replaceExisting: boolean) => {
      const converted: Subject[] = rows.map((row) => ({
        id: makeSubjectId(),
        name: row.name.trim(),
        credits: Number(row.credits),
        grade: row.grade.trim(),
        difficulty: 'Medium' as Difficulty,
      }));

      setState((prev) => ({
        ...prev,
        activeSemester: semesterNumber,
        semesters: prev.semesters.map((sem) =>
          sem.number === semesterNumber
            ? {
                ...sem,
                mode: 'subjects',
                subjects: replaceExisting ? converted : [...sem.subjects, ...converted],
              }
            : sem
        ),
      }));
    },
    []
  );

  const setSemesterSummary = useCallback((semesterNumber: number, summary: SemesterSummary | null) => {
    setState((prev) => ({
      ...prev,
      semesters: prev.semesters.map((sem) =>
        sem.number === semesterNumber
          ? {
              ...sem,
              mode: summary ? 'summary' : 'subjects',
              summary,
            }
          : sem
      ),
    }));
  }, []);

  const setSemesterMode = useCallback((semesterNumber: number, mode: 'subjects' | 'summary') => {
    setState((prev) => ({
      ...prev,
      semesters: prev.semesters.map((sem) =>
        sem.number === semesterNumber ? { ...sem, mode } : sem
      ),
    }));
  }, []);

  const clearSemester = useCallback((semesterNumber: number) => {
    setState((prev) => ({
      ...prev,
      semesters: prev.semesters.map((sem) =>
        sem.number === semesterNumber
          ? { ...sem, mode: 'subjects', subjects: [], summary: null }
          : sem
      ),
    }));
  }, []);

  const updateTarget = useCallback((patch: Partial<TargetSettings>) => {
    setState((prev) => ({
      ...prev,
      target: { ...prev.target, ...patch },
    }));
  }, []);

  const updatePlanner = useCallback((patch: Partial<PlannerSettings>) => {
    setState((prev) => ({
      ...prev,
      planner: { ...prev.planner, ...patch },
    }));
  }, []);

  const updateProfile = useCallback((patch: Partial<StudentProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  }, []);

  const updateGradeScale = useCallback((newScale: GradeScaleEntry[]) => {
    setState((prev) => ({
      ...prev,
      gradeScale: newScale.map((g) => ({ ...g })),
    }));
  }, []);

  const resetGradeScale = useCallback(() => {
    setState((prev) => ({
      ...prev,
      gradeScale: DEFAULT_GRADE_SCALE.map((g) => ({ ...g })),
    }));
  }, []);

  const replaceAppState = useCallback((nextState: AppState) => {
    setState(nextState);
  }, []);

  const resetAllData = useCallback(() => {
    clearAppState();
    setState(createDefaultState());
  }, []);

  return {
    state,
    setActiveSemester,
    addSubject,
    updateSubject,
    removeSubject,
    importOcrRows,
    setSemesterSummary,
    setSemesterMode,
    clearSemester,
    updateTarget,
    updatePlanner,
    updateProfile,
    updateGradeScale,
    resetGradeScale,
    replaceAppState,
    resetAllData,
  };
}
