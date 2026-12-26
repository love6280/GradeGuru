import { describe, expect, it } from 'vitest';
import { DEFAULT_GRADE_SCALE } from '../constants/defaults';
import type { Subject } from '../types/grade';
import { generateGradePlans, splitWeeklyStudyHours } from '../utils/planner';

const sampleSubjects: Subject[] = [
  { id: '1', name: 'Algorithms', credits: 4, grade: 'A', difficulty: 'Hard' },
  { id: '2', name: 'Operating Systems', credits: 4, grade: 'B+', difficulty: 'Medium' },
  { id: '3', name: 'Computer Networks', credits: 3, grade: 'A+', difficulty: 'Easy' },
  { id: '4', name: 'Software Engineering', credits: 3, grade: 'A', difficulty: 'Easy' },
];

describe('generateGradePlans', () => {
  it('generates Balanced, Safe, and Stretch plans in order of increasing goal SGPA', () => {
    const plans = generateGradePlans({
      subjects: sampleSubjects,
      scale: DEFAULT_GRADE_SCALE,
      targetSgpa: 8.2,
      weeklyHours: 24,
      completedCredits: 40,
      completedWeightedPoints: 320,
    });

    expect(plans).toHaveLength(3);
    const balanced = plans.find((p) => p.kind === 'Balanced')!;
    const safe = plans.find((p) => p.kind === 'Safe')!;
    const stretch = plans.find((p) => p.kind === 'Stretch')!;

    expect(balanced.meetsGoal).toBe(true);
    expect(balanced.achievedSgpa).toBeGreaterThanOrEqual(8.2);
    expect(safe.goalSgpa).toBeGreaterThan(balanced.goalSgpa);
    expect(stretch.goalSgpa).toBeGreaterThan(safe.goalSgpa);
  });

  it('prefers higher grades on Easy subjects over Hard subjects for least effort', () => {
    const twoSubjects: Subject[] = [
      { id: 'easy', name: 'Easy Course', credits: 4, grade: 'B', difficulty: 'Easy' },
      { id: 'hard', name: 'Hard Course', credits: 4, grade: 'B', difficulty: 'Hard' },
    ];
    const plans = generateGradePlans({
      subjects: twoSubjects,
      scale: DEFAULT_GRADE_SCALE,
      targetSgpa: 8.5,
      weeklyHours: 20,
      completedCredits: 0,
      completedWeightedPoints: 0,
    });

    const balanced = plans.find((p) => p.kind === 'Balanced')!;
    const easyResult = balanced.subjects.find((s) => s.subjectId === 'easy')!;
    const hardResult = balanced.subjects.find((s) => s.subjectId === 'hard')!;
    expect(easyResult.points).toBeGreaterThanOrEqual(hardResult.points);
    expect(balanced.achievedSgpa).toBeGreaterThanOrEqual(8.5);
  });

  it('respects locked grades as fixed constraints', () => {
    const lockedSubjects: Subject[] = sampleSubjects.map((s) =>
      s.id === '1' ? { ...s, lockedGrade: 'B' } : s
    );

    const plans = generateGradePlans({
      subjects: lockedSubjects,
      scale: DEFAULT_GRADE_SCALE,
      targetSgpa: 8.0,
      weeklyHours: 24,
      completedCredits: 0,
      completedWeightedPoints: 0,
    });

    const balanced = plans.find((p) => p.kind === 'Balanced')!;
    const algo = balanced.subjects.find((s) => s.subjectId === '1')!;
    expect(algo.locked).toBe(true);
    expect(algo.grade).toBe('B');
    expect(algo.points).toBe(7);
    expect(balanced.achievedSgpa).toBeGreaterThanOrEqual(8.0);
  });

  it('marks plan as unreachable when locked grades make target impossible', () => {
    const lockedLow: Subject[] = [
      { id: '1', name: 'Math', credits: 4, grade: 'D', difficulty: 'Hard', lockedGrade: 'D' },
      { id: '2', name: 'Physics', credits: 4, grade: 'A+', difficulty: 'Easy' },
    ];
    const plans = generateGradePlans({
      subjects: lockedLow,
      scale: DEFAULT_GRADE_SCALE,
      targetSgpa: 9.0, // max possible = (4*4 + 4*10)/8 = 7.0
      weeklyHours: 16,
      completedCredits: 0,
      completedWeightedPoints: 0,
    });
    const balanced = plans.find((p) => p.kind === 'Balanced')!;
    expect(balanced.reachable).toBe(false);
    expect(balanced.meetsGoal).toBe(false);
    expect(balanced.achievedSgpa).toBe(7.0);
  });
});

describe('splitWeeklyStudyHours', () => {
  it('allocates hours summing exactly to totalWeeklyHours in 0.5h increments', () => {
    const map = splitWeeklyStudyHours(
      [
        { subjectId: 'a', credits: 4, difficulty: 'Hard', gradePoints: 9 },
        { subjectId: 'b', credits: 4, difficulty: 'Medium', gradePoints: 8 },
        { subjectId: 'c', credits: 3, difficulty: 'Easy', gradePoints: 10 },
      ],
      25,
      10
    );

    const total = Object.values(map).reduce((sum, h) => sum + h, 0);
    expect(total).toBeCloseTo(25, 5);
    expect(map.a).toBeGreaterThan(map.c);
    for (const h of Object.values(map)) {
      expect(Number.isInteger(h * 2)).toBe(true);
    }
  });
});
