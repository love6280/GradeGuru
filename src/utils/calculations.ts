import type {
  GradeScaleEntry,
  Semester,
  SemesterStats,
  Subject,
  TargetAnalysis,
  TrendPoint,
} from '../types/grade';

export function getSortedGradeScale(scale: GradeScaleEntry[]): GradeScaleEntry[] {
  return [...scale].sort((a, b) => b.points - a.points);
}

export function getMaxGradePoint(scale: GradeScaleEntry[]): number {
  if (scale.length === 0) return 10;
  return Math.max(...scale.map((g) => g.points));
}

export function getMinGradePoint(scale: GradeScaleEntry[]): number {
  if (scale.length === 0) return 0;
  return Math.min(...scale.map((g) => g.points));
}

export function getMinPassingGradePoint(scale: GradeScaleEntry[]): number {
  const positive = scale.filter((g) => g.points > 0).map((g) => g.points);
  if (positive.length === 0) return getMinGradePoint(scale);
  return Math.min(...positive);
}

export function getGradePoints(label: string, scale: GradeScaleEntry[]): number | null {
  const normalized = label.trim().toUpperCase();
  const entry = scale.find((g) => g.label.trim().toUpperCase() === normalized);
  return entry ? entry.points : null;
}

export function roundTo(value: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * SGPA = sum(credits * gradePoint) / sum(credits)
 */
export function calculateSgpa(
  subjects: Subject[],
  scale: GradeScaleEntry[]
): { sgpa: number | null; totalCredits: number; weightedPoints: number } {
  let totalCredits = 0;
  let weightedPoints = 0;

  for (const subject of subjects) {
    const credits = Number(subject.credits);
    const pts = getGradePoints(subject.grade, scale);
    if (!Number.isFinite(credits) || credits <= 0 || pts === null) {
      continue;
    }
    totalCredits += credits;
    weightedPoints += credits * pts;
  }

  if (totalCredits <= 0) {
    return { sgpa: null, totalCredits: 0, weightedPoints: 0 };
  }

  return {
    sgpa: weightedPoints / totalCredits,
    totalCredits,
    weightedPoints,
  };
}

/**
 * Percentage = CGPA * 10
 */
export function calculatePercentage(gpa: number | null): number | null {
  if (gpa === null || !Number.isFinite(gpa)) return null;
  return gpa * 10;
}

export function getSemesterStats(semester: Semester, scale: GradeScaleEntry[]): SemesterStats {
  if (semester.mode === 'summary' && semester.summary) {
    const credits = Number(semester.summary.credits);
    const sgpa = Number(semester.summary.sgpa);
    const valid = Number.isFinite(credits) && credits > 0 && Number.isFinite(sgpa) && sgpa >= 0;
    if (valid) {
      return {
        number: semester.number,
        label: semester.label,
        credits,
        weightedPoints: credits * sgpa,
        sgpa,
        percentage: calculatePercentage(sgpa),
        subjectCount: 0,
        hasData: true,
        mode: 'summary',
      };
    }
  }

  const { sgpa, totalCredits, weightedPoints } = calculateSgpa(semester.subjects, scale);
  return {
    number: semester.number,
    label: semester.label,
    credits: totalCredits,
    weightedPoints,
    sgpa,
    percentage: calculatePercentage(sgpa),
    subjectCount: semester.subjects.length,
    hasData: totalCredits > 0 && sgpa !== null,
    mode: semester.mode,
  };
}

/**
 * CGPA = sum(all semester credits * grade point) / sum(all semester credits)
 */
export function calculateCgpa(
  semesters: Semester[],
  scale: GradeScaleEntry[],
  excludeSemesterNumber?: number
): { cgpa: number | null; percentage: number | null; totalCredits: number; weightedPoints: number; completedSemesters: number } {
  let totalCredits = 0;
  let weightedPoints = 0;
  let completedSemesters = 0;

  for (const sem of semesters) {
    if (excludeSemesterNumber !== undefined && sem.number === excludeSemesterNumber) {
      continue;
    }
    const stats = getSemesterStats(sem, scale);
    if (stats.hasData && stats.credits > 0) {
      totalCredits += stats.credits;
      weightedPoints += stats.weightedPoints;
      completedSemesters += 1;
    }
  }

  if (totalCredits <= 0) {
    return {
      cgpa: null,
      percentage: null,
      totalCredits: 0,
      weightedPoints: 0,
      completedSemesters: 0,
    };
  }

  const cgpa = weightedPoints / totalCredits;
  return {
    cgpa,
    percentage: calculatePercentage(cgpa),
    totalCredits,
    weightedPoints,
    completedSemesters,
  };
}

export function buildTrendData(semesters: Semester[], scale: GradeScaleEntry[]): TrendPoint[] {
  let cumulativeCredits = 0;
  let cumulativePoints = 0;

  return semesters.map((sem) => {
    const stats = getSemesterStats(sem, scale);
    if (stats.hasData) {
      cumulativeCredits += stats.credits;
      cumulativePoints += stats.weightedPoints;
    }

    return {
      semester: sem.label,
      number: sem.number,
      sgpa: stats.hasData && stats.sgpa !== null ? roundTo(stats.sgpa, 2) : null,
      cgpa: cumulativeCredits > 0 ? roundTo(cumulativePoints / cumulativeCredits, 2) : null,
      credits: stats.credits,
    };
  });
}

export function analyzeTargetCgpa(params: {
  completedCredits: number;
  completedWeightedPoints: number;
  upcomingCredits: number;
  targetCgpa: number;
  maxGradePoint: number;
  minGradePoint?: number;
}): TargetAnalysis {
  const {
    completedCredits,
    completedWeightedPoints,
    upcomingCredits,
    targetCgpa,
    maxGradePoint,
    minGradePoint = 0,
  } = params;

  const currentCgpa = completedCredits > 0 ? completedWeightedPoints / completedCredits : 0;

  if (
    !Number.isFinite(targetCgpa) ||
    !Number.isFinite(upcomingCredits) ||
    upcomingCredits <= 0 ||
    targetCgpa < 0 ||
    targetCgpa > maxGradePoint
  ) {
    return {
      status: 'invalid',
      requiredSgpa: 0,
      maxPossibleCgpa: currentCgpa,
      minPossibleCgpa: currentCgpa,
      currentCgpa,
      completedCredits,
      upcomingTotalCredits: Math.max(0, upcomingCredits),
      message: `Please enter a valid target CGPA (0 to ${roundTo(maxGradePoint, 2)}) and positive upcoming credits.`,
    };
  }

  const totalCredits = completedCredits + upcomingCredits;
  const requiredWeightedPoints = targetCgpa * totalCredits - completedWeightedPoints;
  const requiredSgpa = requiredWeightedPoints / upcomingCredits;
  const maxPossibleCgpa = (completedWeightedPoints + upcomingCredits * maxGradePoint) / totalCredits;
  const minPossibleCgpa = (completedWeightedPoints + upcomingCredits * minGradePoint) / totalCredits;
  const eps = 1e-6;

  if (requiredSgpa > maxGradePoint + eps) {
    return {
      status: 'impossible',
      requiredSgpa,
      maxPossibleCgpa,
      minPossibleCgpa,
      currentCgpa,
      completedCredits,
      upcomingTotalCredits: upcomingCredits,
      message: `Not possible. Even scoring a perfect ${roundTo(maxGradePoint, 2)} SGPA in all remaining credits gives a maximum CGPA of ${roundTo(maxPossibleCgpa, 2)}.`,
    };
  }

  if (requiredSgpa <= minGradePoint + eps) {
    return {
      status: 'achieved',
      requiredSgpa: Math.max(minGradePoint, requiredSgpa),
      maxPossibleCgpa,
      minPossibleCgpa,
      currentCgpa,
      completedCredits,
      upcomingTotalCredits: upcomingCredits,
      message: `Target already secured! Even with the minimum grade point (${roundTo(minGradePoint, 2)}), your CGPA stays at ${roundTo(minPossibleCgpa, 2)}.`,
    };
  }

  return {
    status: 'achievable',
    requiredSgpa: Math.min(maxGradePoint, requiredSgpa),
    maxPossibleCgpa,
    minPossibleCgpa,
    currentCgpa,
    completedCredits,
    upcomingTotalCredits: upcomingCredits,
    message: `You need an average SGPA of ${roundTo(requiredSgpa, 2)} across ${upcomingCredits} upcoming credits to reach ${roundTo(targetCgpa, 2)} CGPA.`,
  };
}

export function getAcademicStanding(cgpa: number | null, maxGradePoint = 10): string {
  if (cgpa === null) return 'Getting Started';
  const ratio = maxGradePoint > 0 ? cgpa / maxGradePoint : 0;
  if (ratio >= 0.9) return 'Outstanding';
  if (ratio >= 0.8) return 'First Class Distinction';
  if (ratio >= 0.7) return 'First Class';
  if (ratio >= 0.6) return 'Second Class Upper';
  if (ratio >= 0.5) return 'Second Class';
  if (ratio >= 0.4) return 'Pass';
  return 'Needs Attention';
}
