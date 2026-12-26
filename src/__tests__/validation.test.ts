import { describe, expect, it } from 'vitest';
import { DEFAULT_GRADE_SCALE } from '../constants/defaults';
import {
  validateGradeScale,
  validateImageFile,
  validateSemesterSummary,
  validateSubjectInput,
  validateTargetInput,
  validateWeeklyHours,
} from '../utils/validation';

describe('validation utilities', () => {
  it('validates subject inputs strictly', () => {
    expect(
      validateSubjectInput({ name: 'Physics', credits: 4, grade: 'A' }, DEFAULT_GRADE_SCALE).valid
    ).toBe(true);

    expect(
      validateSubjectInput({ name: '   ', credits: 4, grade: 'A' }, DEFAULT_GRADE_SCALE).valid
    ).toBe(false);

    expect(
      validateSubjectInput({ name: 'Physics', credits: 0, grade: 'A' }, DEFAULT_GRADE_SCALE).valid
    ).toBe(false);

    expect(
      validateSubjectInput({ name: 'Physics', credits: 4, grade: 'Z+' }, DEFAULT_GRADE_SCALE).valid
    ).toBe(false);
  });

  it('validates semester summaries', () => {
    expect(validateSemesterSummary(22, 8.6, 10).valid).toBe(true);
    expect(validateSemesterSummary(0, 8.6, 10).valid).toBe(false);
    expect(validateSemesterSummary(22, 10.5, 10).valid).toBe(false);
    expect(validateSemesterSummary(22, -1, 10).valid).toBe(false);
  });

  it('validates target CGPA inputs', () => {
    expect(validateTargetInput(8.5, 22, 10).valid).toBe(true);
    expect(validateTargetInput(11, 22, 10).valid).toBe(false);
    expect(validateTargetInput(8.5, 0, 10).valid).toBe(false);
  });

  it('validates weekly study hours', () => {
    expect(validateWeeklyHours(20).valid).toBe(true);
    expect(validateWeeklyHours(0).valid).toBe(false);
    expect(validateWeeklyHours(150).valid).toBe(false);
  });

  it('validates editable grading scale', () => {
    expect(validateGradeScale(DEFAULT_GRADE_SCALE).valid).toBe(true);

    expect(
      validateGradeScale([
        { id: '1', label: 'A', points: 10 },
        { id: '2', label: 'a', points: 9 },
      ]).valid
    ).toBe(false);

    expect(validateGradeScale([{ id: '1', label: 'A', points: 10 }]).valid).toBe(false);

    expect(
      validateGradeScale([
        { id: '1', label: 'A', points: -2 },
        { id: '2', label: 'B', points: 5 },
      ]).valid
    ).toBe(false);
  });

  it('validates uploaded OCR image files', () => {
    expect(validateImageFile({ type: 'image/png', size: 1024 * 500 }).valid).toBe(true);
    expect(validateImageFile({ type: 'application/pdf', size: 1024 * 500 }).valid).toBe(false);
    expect(validateImageFile({ type: 'image/jpeg', size: 20 * 1024 * 1024 }).valid).toBe(false);
  });
});
