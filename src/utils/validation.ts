import type { GradeScaleEntry, ValidationResult } from '../types/grade';

export const MIN_CREDITS = 0.5;
export const MAX_CREDITS = 30;
export const MAX_SEMESTER_CREDITS = 60;
export const MIN_WEEKLY_HOURS = 1;
export const MAX_WEEKLY_HOURS = 120;
export const MAX_IMAGE_BYTES = 12 * 1024 * 1024; // 12 MB
export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/bmp'];

export function validateSubjectInput(
  input: { name: string; credits: number | string; grade: string },
  scale: GradeScaleEntry[]
): ValidationResult {
  const errors: string[] = [];
  const trimmedName = input.name.trim();
  const credits = Number(input.credits);
  const validLabels = new Set(scale.map((g) => g.label.trim().toUpperCase()));

  if (!trimmedName) {
    errors.push('Subject name is required.');
  } else if (trimmedName.length > 80) {
    errors.push('Subject name must be 80 characters or fewer.');
  }

  if (!Number.isFinite(credits) || credits < MIN_CREDITS || credits > MAX_CREDITS) {
    errors.push(`Credits must be between ${MIN_CREDITS} and ${MAX_CREDITS}.`);
  }

  if (!input.grade || !validLabels.has(input.grade.trim().toUpperCase())) {
    errors.push('Please select a valid grade from your grading scale.');
  }

  return { valid: errors.length === 0, errors };
}

export function validateSemesterSummary(
  creditsInput: number | string,
  sgpaInput: number | string,
  maxGradePoint: number
): ValidationResult {
  const errors: string[] = [];
  const credits = Number(creditsInput);
  const sgpa = Number(sgpaInput);

  if (!Number.isFinite(credits) || credits <= 0 || credits > MAX_SEMESTER_CREDITS) {
    errors.push(`Total credits must be between 0.5 and ${MAX_SEMESTER_CREDITS}.`);
  }

  if (!Number.isFinite(sgpa) || sgpa < 0 || sgpa > maxGradePoint) {
    errors.push(`SGPA must be between 0 and ${maxGradePoint}.`);
  }

  return { valid: errors.length === 0, errors };
}

export function validateTargetInput(
  targetCgpaInput: number | string,
  upcomingCreditsInput: number | string,
  maxGradePoint: number
): ValidationResult {
  const errors: string[] = [];
  const target = Number(targetCgpaInput);
  const credits = Number(upcomingCreditsInput);

  if (!Number.isFinite(target) || target < 0 || target > maxGradePoint) {
    errors.push(`Target CGPA must be between 0 and ${maxGradePoint}.`);
  }

  if (!Number.isFinite(credits) || credits <= 0 || credits > 200) {
    errors.push('Upcoming credits must be between 1 and 200.');
  }

  return { valid: errors.length === 0, errors };
}

export function validateWeeklyHours(hoursInput: number | string): ValidationResult {
  const errors: string[] = [];
  const hours = Number(hoursInput);
  if (!Number.isFinite(hours) || hours < MIN_WEEKLY_HOURS || hours > MAX_WEEKLY_HOURS) {
    errors.push(`Weekly study hours must be between ${MIN_WEEKLY_HOURS} and ${MAX_WEEKLY_HOURS}.`);
  }
  return { valid: errors.length === 0, errors };
}

export function validateGradeScale(scale: GradeScaleEntry[]): ValidationResult {
  const errors: string[] = [];

  if (scale.length < 2) {
    errors.push('Grading scale must contain at least 2 grades.');
  }

  const seenLabels = new Set<string>();
  let hasZeroOrLow = false;

  for (const entry of scale) {
    const label = entry.label.trim();
    if (!label) {
      errors.push('Grade labels cannot be empty.');
      continue;
    }
    if (label.length > 6) {
      errors.push(`Grade label "${label}" must be 6 characters or fewer.`);
    }
    const upper = label.toUpperCase();
    if (seenLabels.has(upper)) {
      errors.push(`Duplicate grade label "${label}".`);
    }
    seenLabels.add(upper);

    if (!Number.isFinite(entry.points) || entry.points < 0 || entry.points > 20) {
      errors.push(`Grade "${label}" points must be between 0 and 20.`);
    }
    if (entry.points === 0) {
      hasZeroOrLow = true;
    }
  }

  if (scale.length >= 2 && Math.max(...scale.map((g) => g.points)) <= 0) {
    errors.push('At least one grade must have points greater than 0.');
  }

  if (!hasZeroOrLow && scale.length > 0 && Math.min(...scale.map((g) => g.points)) > 10) {
    errors.push('Grade scale points look unusually high.');
  }

  return { valid: errors.length === 0, errors };
}

export function validateImageFile(file: { type: string; size: number; name?: string }): ValidationResult {
  const errors: string[] = [];
  if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
    errors.push('Please upload a PNG, JPG, WEBP, or BMP image screenshot.');
  }
  if (file.size <= 0) {
    errors.push('The selected file appears to be empty.');
  } else if (file.size > MAX_IMAGE_BYTES) {
    errors.push('Image file size must be 12 MB or smaller.');
  }
  return { valid: errors.length === 0, errors };
}
