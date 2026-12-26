import { describe, expect, it } from 'vitest';
import { createEmptySemesters, DEFAULT_GRADE_SCALE } from '../constants/defaults';
import type { GradeScaleEntry, Subject } from '../types/grade';
import {
  analyzeTargetCgpa,
  buildTrendData,
  calculateCgpa,
  calculatePercentage,
  calculateSgpa,
  getAcademicStanding,
  getSemesterStats,
  roundTo,
} from '../utils/calculations';

function makeSubject(id: string, credits: number, grade: string): Subject {
  return {
    id,
    name: `Subject ${id}`,
    credits,
    grade,
    difficulty: 'Medium',
  };
}

describe('calculateSgpa', () => {
  it('calculates weighted SGPA accurately on the default scale', () => {
    const subjects = [
      makeSubject('1', 4, 'A+'), // 40
      makeSubject('2', 4, 'A'), // 36
      makeSubject('3', 3, 'B+'), // 24
      makeSubject('4', 3, 'B'), // 21
    ];
    const res = calculateSgpa(subjects, DEFAULT_GRADE_SCALE);
    expect(res.totalCredits).toBe(14);
    expect(res.weightedPoints).toBe(121);
    expect(roundTo(res.sgpa!, 4)).toBe(roundTo(121 / 14, 4));
  });

  it('returns null when there are no subjects', () => {
    const res = calculateSgpa([], DEFAULT_GRADE_SCALE);
    expect(res.sgpa).toBeNull();
    expect(res.totalCredits).toBe(0);
  });

  it('handles F grades (0 points) properly in denominator', () => {
    const subjects = [makeSubject('1', 4, 'A+'), makeSubject('2', 4, 'F')];
    const res = calculateSgpa(subjects, DEFAULT_GRADE_SCALE);
    expect(res.totalCredits).toBe(8);
    expect(res.sgpa).toBe(5);
  });

  it('supports custom editable grading scales', () => {
    const customScale: GradeScaleEntry[] = [
      { id: 'c1', label: 'A', points: 4 },
      { id: 'c2', label: 'B', points: 3 },
      { id: 'c3', label: 'C', points: 2 },
      { id: 'c4', label: 'F', points: 0 },
    ];
    const subjects = [makeSubject('1', 3, 'A'), makeSubject('2', 3, 'B')];
    const res = calculateSgpa(subjects, customScale);
    expect(res.sgpa).toBe(3.5);
  });
});

describe('calculateCgpa & Percentage', () => {
  it('computes CGPA across subject-based and summary semesters', () => {
    const semesters = createEmptySemesters();
    semesters[0].mode = 'summary';
    semesters[0].summary = { credits: 20, sgpa: 8.0 }; // 160 pts
    semesters[1].mode = 'subjects';
    semesters[1].subjects = [
      makeSubject('1', 4, 'A+'), // 40
      makeSubject('2', 4, 'A+'), // 40
      makeSubject('3', 2, 'A'), // 18
    ]; // 10 credits, 98 pts

    const res = calculateCgpa(semesters, DEFAULT_GRADE_SCALE);
    expect(res.completedSemesters).toBe(2);
    expect(res.totalCredits).toBe(30);
    expect(res.weightedPoints).toBe(258);
    expect(roundTo(res.cgpa!, 2)).toBe(8.6);
    expect(roundTo(res.percentage!, 1)).toBe(86.0);
  });

  it('respects excludeSemesterNumber when planning a target semester', () => {
    const semesters = createEmptySemesters();
    semesters[0].mode = 'summary';
    semesters[0].summary = { credits: 20, sgpa: 8.0 };
    semesters[1].mode = 'summary';
    semesters[1].summary = { credits: 20, sgpa: 9.0 };

    const excludingSem2 = calculateCgpa(semesters, DEFAULT_GRADE_SCALE, 2);
    expect(excludingSem2.totalCredits).toBe(20);
    expect(excludingSem2.cgpa).toBe(8.0);
  });

  it('uses Percentage = CGPA * 10', () => {
    expect(calculatePercentage(8.75)).toBe(87.5);
    expect(calculatePercentage(null)).toBeNull();
  });

  it('builds cumulative trend data correctly', () => {
    const semesters = createEmptySemesters();
    semesters[0].mode = 'summary';
    semesters[0].summary = { credits: 20, sgpa: 8.0 };
    semesters[1].mode = 'summary';
    semesters[1].summary = { credits: 20, sgpa: 9.0 };

    const trend = buildTrendData(semesters, DEFAULT_GRADE_SCALE);
    expect(trend).toHaveLength(8);
    expect(trend[0].sgpa).toBe(8.0);
    expect(trend[0].cgpa).toBe(8.0);
    expect(trend[1].sgpa).toBe(9.0);
    expect(trend[1].cgpa).toBe(8.5);
    expect(trend[2].sgpa).toBeNull();
    expect(trend[2].cgpa).toBe(8.5);
  });

  it('computes semester stats cleanly for empty semester', () => {
    const semesters = createEmptySemesters();
    const stats = getSemesterStats(semesters[5], DEFAULT_GRADE_SCALE);
    expect(stats.hasData).toBe(false);
    expect(stats.sgpa).toBeNull();
  });
});

describe('analyzeTargetCgpa', () => {
  it('calculates required SGPA when target is achievable', () => {
    const res = analyzeTargetCgpa({
      completedCredits: 60,
      completedWeightedPoints: 60 * 8.0, // 480
      upcomingCredits: 20,
      targetCgpa: 8.25, // needs 8.25 * 80 = 660 -> 180 / 20 = 9.0
      maxGradePoint: 10,
      minGradePoint: 0,
    });
    expect(res.status).toBe('achievable');
    expect(roundTo(res.requiredSgpa, 2)).toBe(9.0);
  });

  it('detects impossible target clearly and reports max possible CGPA', () => {
    const res = analyzeTargetCgpa({
      completedCredits: 60,
      completedWeightedPoints: 60 * 7.0, // 420
      upcomingCredits: 20,
      targetCgpa: 8.5, // max possible = (420 + 200)/80 = 7.75
      maxGradePoint: 10,
      minGradePoint: 0,
    });
    expect(res.status).toBe('impossible');
    expect(roundTo(res.maxPossibleCgpa, 2)).toBe(7.75);
    expect(res.message.toLowerCase()).toContain('not possible');
  });

  it('detects when target is already achieved', () => {
    const res = analyzeTargetCgpa({
      completedCredits: 60,
      completedWeightedPoints: 60 * 9.0,
      upcomingCredits: 10,
      targetCgpa: 7.0,
      maxGradePoint: 10,
      minGradePoint: 0,
    });
    expect(res.status).toBe('achieved');
  });

  it('rejects invalid inputs', () => {
    const res = analyzeTargetCgpa({
      completedCredits: 40,
      completedWeightedPoints: 320,
      upcomingCredits: 0,
      targetCgpa: 8.5,
      maxGradePoint: 10,
    });
    expect(res.status).toBe('invalid');
  });

  it('returns standing labels accurately', () => {
    expect(getAcademicStanding(9.2, 10)).toBe('Outstanding');
    expect(getAcademicStanding(8.3, 10)).toBe('First Class Distinction');
    expect(getAcademicStanding(null, 10)).toBe('Getting Started');
  });
});
