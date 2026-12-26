import { DIFFICULTY_WEIGHTS } from '../constants/defaults';
import type {
  Difficulty,
  GradePlan,
  GradeScaleEntry,
  PlannedSubjectResult,
  PlanKind,
  Subject,
} from '../types/grade';
import { getGradePoints, getMaxGradePoint, getMinGradePoint, getSortedGradeScale, roundTo } from './calculations';

const CREDIT_SCALE = 100;

function getGradeIndexFromBottom(points: number, ascendingScale: GradeScaleEntry[]): number {
  const idx = ascendingScale.findIndex((g) => Math.abs(g.points - points) < 1e-6);
  return idx >= 0 ? idx : 0;
}

/**
 * Effort cost model:
 * - Scales by subject difficulty (Easy=1.0, Medium=1.8, Hard=3.0)
 * - Scales mildly with subject credit weight (heavier courses take more work)
 * - Convex curve on grade tier so pushing a Hard subject to the very top grade
 *   costs dramatically more than boosting an Easy subject one tier.
 */
export function computeGradeEffortCost(
  difficulty: Difficulty,
  credits: number,
  gradeTierIndex: number,
  totalTiers: number,
  bias: PlanKind
): number {
  const diffWeight = DIFFICULTY_WEIGHTS[difficulty];
  const creditFactor = 0.65 + credits * 0.14;
  const maxIdx = Math.max(1, totalTiers - 1);
  const norm = gradeTierIndex / maxIdx; // 0..1

  // Base convex effort curve
  let curve = norm + Math.pow(norm, 2.35) * 2.2;

  if (bias === 'Safe') {
    // Slightly penalize the lowest passing grades to spread scores more evenly
    if (norm < 0.4) curve += (0.4 - norm) * 2.6;
  } else if (bias === 'Stretch') {
    // Reward pushing Easy & Medium subjects to higher grades with slightly lower marginal penalty
    if (difficulty === 'Easy') curve *= 0.78;
    else if (difficulty === 'Medium') curve *= 0.92;
    else curve *= 1.15;
  }

  return roundTo(diffWeight * creditFactor * curve, 3);
}

/**
 * Splits total weekly study hours proportionally across subjects based on
 * credits * difficultyWeight * targetGradeEffortFactor, rounded cleanly to
 * 0.5-hour increments so the sum equals `totalWeeklyHours` exactly (within 0.5).
 */
export function splitWeeklyStudyHours(
  items: Array<{
    subjectId: string;
    credits: number;
    difficulty: Difficulty;
    gradePoints: number;
  }>,
  totalWeeklyHours: number,
  maxGradePoint: number
): Record<string, number> {
  const result: Record<string, number> = {};
  if (items.length === 0 || !Number.isFinite(totalWeeklyHours) || totalWeeklyHours <= 0) {
    for (const item of items) result[item.subjectId] = 0;
    return result;
  }

  const weights = items.map((item) => {
    const diff = DIFFICULTY_WEIGHTS[item.difficulty];
    const ratio = maxGradePoint > 0 ? Math.max(0.25, item.gradePoints / maxGradePoint) : 0.5;
    const gradeIntensity = 0.7 + Math.pow(ratio, 1.35) * 0.9;
    return Math.max(0.1, item.credits * diff * gradeIntensity);
  });

  const weightSum = weights.reduce((acc, w) => acc + w, 0);
  // Work in half-hour units for crisp human-friendly schedules
  const targetUnits = Math.round(totalWeeklyHours * 2);

  const rawUnits = weights.map((w) => (w / weightSum) * targetUnits);
  const floorUnits = rawUnits.map((u) => Math.floor(u));
  let remainder = targetUnits - floorUnits.reduce((acc, u) => acc + u, 0);

  const indicesByFraction = rawUnits
    .map((u, idx) => ({ idx, frac: u - Math.floor(u) }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < indicesByFraction.length && remainder > 0; i += 1) {
    floorUnits[indicesByFraction[i].idx] += 1;
    remainder -= 1;
  }

  items.forEach((item, idx) => {
    result[item.subjectId] = floorUnits[idx] / 2;
  });

  return result;
}

interface SolvedResult {
  assignments: Map<string, GradeScaleEntry>;
  totalEffort: number;
  achievedWeightedPoints: number;
  achievedSgpa: number;
  meetsGoal: boolean;
  reachable: boolean;
}

/**
 * Discrete dynamic programming solver minimizing total effort subject to
 * sum(credits * gradePoints) >= goalSgpa * totalCredits.
 * Locked subjects are pinned and never altered.
 * Failing grade (lowest 0-pt grade) is excluded for unlocked subjects unless
 * no other passing grade exists.
 */
function solveMinimumEffort(
  subjects: Subject[],
  scale: GradeScaleEntry[],
  goalSgpa: number,
  bias: PlanKind
): SolvedResult {
  const sortedDesc = getSortedGradeScale(scale);
  const ascending = [...sortedDesc].reverse();
  const passingCandidates = ascending.filter((g) => g.points > 0);
  const unlockedCandidates = passingCandidates.length > 0 ? passingCandidates : ascending;
  const maxEntry = sortedDesc[0];

  const totalCredits = subjects.reduce((sum, s) => sum + Math.max(0, s.credits), 0);
  const targetScaled = Math.ceil(goalSgpa * totalCredits * CREDIT_SCALE - 1e-6);

  const assignments = new Map<string, GradeScaleEntry>();
  let fixedWeightedScaled = 0;
  let fixedEffort = 0;
  const unlocked: Subject[] = [];

  for (const subject of subjects) {
    if (subject.lockedGrade) {
      const lockedPts = getGradePoints(subject.lockedGrade, scale);
      const lockedEntry =
        lockedPts !== null
          ? ascending.find((g) => g.label.toUpperCase() === subject.lockedGrade!.trim().toUpperCase()) ??
            ascending[0]
          : null;
      if (lockedEntry) {
        assignments.set(subject.id, lockedEntry);
        fixedWeightedScaled += Math.round(subject.credits * lockedEntry.points * CREDIT_SCALE);
        const tierIdx = getGradeIndexFromBottom(lockedEntry.points, ascending);
        fixedEffort += computeGradeEffortCost(
          subject.difficulty,
          subject.credits,
          tierIdx,
          ascending.length,
          bias
        );
        continue;
      }
    }
    unlocked.push(subject);
  }

  const requiredRemainingScaled = Math.max(0, targetScaled - fixedWeightedScaled);
  const maxRemainingScaled = unlocked.reduce(
    (sum, s) => sum + Math.round(s.credits * maxEntry.points * CREDIT_SCALE),
    0
  );

  // If even all max grades on unlocked subjects cannot reach the goal
  if (requiredRemainingScaled > maxRemainingScaled) {
    let effort = fixedEffort;
    let totalWeightedScaled = fixedWeightedScaled;
    for (const s of unlocked) {
      assignments.set(s.id, maxEntry);
      totalWeightedScaled += Math.round(s.credits * maxEntry.points * CREDIT_SCALE);
      const tierIdx = getGradeIndexFromBottom(maxEntry.points, ascending);
      effort += computeGradeEffortCost(s.difficulty, s.credits, tierIdx, ascending.length, bias);
    }
    const achievedWeightedPoints = totalWeightedScaled / CREDIT_SCALE;
    const achievedSgpa = totalCredits > 0 ? achievedWeightedPoints / totalCredits : 0;
    return {
      assignments,
      totalEffort: roundTo(effort, 2),
      achievedWeightedPoints,
      achievedSgpa,
      meetsGoal: false,
      reachable: false,
    };
  }

  // If locked subjects alone already achieve the goal
  if (unlocked.length === 0) {
    const achievedWeightedPoints = fixedWeightedScaled / CREDIT_SCALE;
    const achievedSgpa = totalCredits > 0 ? achievedWeightedPoints / totalCredits : 0;
    return {
      assignments,
      totalEffort: roundTo(fixedEffort, 2),
      achievedWeightedPoints,
      achievedSgpa,
      meetsGoal: fixedWeightedScaled >= targetScaled,
      reachable: true,
    };
  }

  // Run DP over achieved weighted points in bucketed units (1 bucket = 0.05 point * credit)
  // Actually CREDIT_SCALE=100 means 1 credit * 10 pts = 1000 units; for 10 subjects max = 40,000.
  // To guarantee exactness & speed even with decimal credits/points, bucket at 0.05 (step=5)
  // and keep a slight safety rounding upward, or exact GCD step when clean integers.
  const allInteger =
    unlocked.every((s) => Number.isInteger(s.credits)) &&
    unlockedCandidates.every((g) => Number.isInteger(g.points));

  const step = allInteger ? CREDIT_SCALE : 10; // exact integer math for integer credits/points
  const capBucket = Math.ceil(requiredRemainingScaled / step);

  // Use sparse Map per layer or flat Float64Array depending on state size
  const arraySize = capBucket + 1;
  const INF = Number.POSITIVE_INFINITY;
  let dp = new Float64Array(arraySize).fill(INF);
  dp[0] = 0;

  // Track backpointers compactly
  const parentBucket: Int32Array[] = [];
  const chosenGradeIdx: Uint8Array[] = [];

  for (const subject of unlocked) {
    const nextDp = new Float64Array(arraySize).fill(INF);
    const pBucket = new Int32Array(arraySize).fill(-1);
    const cGrade = new Uint8Array(arraySize);

    const options = unlockedCandidates.map((entry, idx) => {
      const tierIdx = getGradeIndexFromBottom(entry.points, ascending);
      const rawScaled = Math.round(subject.credits * entry.points * CREDIT_SCALE);
      const bucketDelta = allInteger
        ? Math.round(rawScaled / step)
        : Math.floor(rawScaled / step);
      const cost = computeGradeEffortCost(
        subject.difficulty,
        subject.credits,
        tierIdx,
        ascending.length,
        bias
      );
      return { idx, bucketDelta, cost, entry };
    });

    for (let b = 0; b <= capBucket; b += 1) {
      const baseCost = dp[b];
      if (!Number.isFinite(baseCost)) continue;
      for (const opt of options) {
        const nb = Math.min(capBucket, b + opt.bucketDelta);
        const candidateCost = baseCost + opt.cost;
        if (candidateCost + 1e-9 < nextDp[nb]) {
          nextDp[nb] = candidateCost;
          pBucket[nb] = b;
          cGrade[nb] = opt.idx;
        }
      }
    }

    dp = nextDp;
    parentBucket.push(pBucket);
    chosenGradeIdx.push(cGrade);
  }

  // Reconstruct optimal choices
  let curBucket = capBucket;
  let unlockedEffort = 0;
  let unlockedWeightedScaled = 0;

  for (let i = unlocked.length - 1; i >= 0; i -= 1) {
    const gIdx = chosenGradeIdx[i][curBucket];
    const entry = unlockedCandidates[gIdx] ?? maxEntry;
    const subject = unlocked[i];
    assignments.set(subject.id, entry);
    unlockedWeightedScaled += Math.round(subject.credits * entry.points * CREDIT_SCALE);
    const tierIdx = getGradeIndexFromBottom(entry.points, ascending);
    unlockedEffort += computeGradeEffortCost(
      subject.difficulty,
      subject.credits,
      tierIdx,
      ascending.length,
      bias
    );
    curBucket = Math.max(0, parentBucket[i][curBucket]);
  }

  // Guard against any sub-bucket rounding shortfall when decimal credits exist
  let totalWeightedScaled = fixedWeightedScaled + unlockedWeightedScaled;
  if (totalWeightedScaled < targetScaled) {
    // Greedily bump the unlocked subject with smallest marginal effort per gained point
    while (totalWeightedScaled < targetScaled) {
      let bestSubject: Subject | null = null;
      let bestNextEntry: GradeScaleEntry | null = null;
      let bestRatio = Number.POSITIVE_INFINITY;
      let bestEffortGain = 0;

      for (const s of unlocked) {
        const current = assignments.get(s.id)!;
        const pos = unlockedCandidates.findIndex((g) => g.id === current.id);
        if (pos < 0 || pos >= unlockedCandidates.length - 1) continue;
        const nextEntry = unlockedCandidates[pos + 1];
        const curTier = getGradeIndexFromBottom(current.points, ascending);
        const nxtTier = getGradeIndexFromBottom(nextEntry.points, ascending);
        const effGain =
          computeGradeEffortCost(s.difficulty, s.credits, nxtTier, ascending.length, bias) -
          computeGradeEffortCost(s.difficulty, s.credits, curTier, ascending.length, bias);
        const ptsGain = (nextEntry.points - current.points) * s.credits;
        const ratio = ptsGain > 0 ? effGain / ptsGain : Number.POSITIVE_INFINITY;
        if (ratio < bestRatio) {
          bestRatio = ratio;
          bestSubject = s;
          bestNextEntry = nextEntry;
          bestEffortGain = effGain;
        }
      }

      if (!bestSubject || !bestNextEntry) break;
      const oldEntry = assignments.get(bestSubject.id)!;
      assignments.set(bestSubject.id, bestNextEntry);
      totalWeightedScaled += Math.round(
        bestSubject.credits * (bestNextEntry.points - oldEntry.points) * CREDIT_SCALE
      );
      unlockedEffort += bestEffortGain;
    }
  }

  const achievedWeightedPoints = totalWeightedScaled / CREDIT_SCALE;
  const achievedSgpa = totalCredits > 0 ? achievedWeightedPoints / totalCredits : 0;

  return {
    assignments,
    totalEffort: roundTo(fixedEffort + unlockedEffort, 2),
    achievedWeightedPoints,
    achievedSgpa,
    meetsGoal: totalWeightedScaled >= targetScaled - 1,
    reachable: true,
  };
}

export function generateGradePlans(params: {
  subjects: Subject[];
  scale: GradeScaleEntry[];
  targetSgpa: number;
  weeklyHours: number;
  completedCredits: number;
  completedWeightedPoints: number;
}): GradePlan[] {
  const { subjects, scale, targetSgpa, weeklyHours, completedCredits, completedWeightedPoints } =
    params;

  const validSubjects = subjects.filter((s) => Number.isFinite(s.credits) && s.credits > 0);
  if (validSubjects.length === 0 || scale.length === 0) {
    return [];
  }

  const maxGP = getMaxGradePoint(scale);
  const minGP = getMinGradePoint(scale);
  const totalCredits = validSubjects.reduce((sum, s) => sum + s.credits, 0);
  const clampedTarget = Math.min(maxGP, Math.max(minGP, targetSgpa));

  const planSpecs: Array<{
    kind: PlanKind;
    title: string;
    subtitle: string;
    goalSgpa: number;
    noteForReachable: string;
  }> = [
    {
      kind: 'Balanced',
      title: 'Balanced Plan',
      subtitle: 'Minimum effort to hit your exact target',
      goalSgpa: clampedTarget,
      noteForReachable: 'Lowest combined study effort that meets your target SGPA.',
    },
    {
      kind: 'Safe',
      title: 'Safe Plan',
      subtitle: 'Cushion against one unexpected exam slip',
      goalSgpa: Math.min(maxGP, roundTo(clampedTarget + 0.35, 2)),
      noteForReachable: 'Builds a buffer above your target and spreads grades evenly.',
    },
    {
      kind: 'Stretch',
      title: 'Stretch Plan',
      subtitle: 'Push GPA higher via Easy & Medium wins',
      goalSgpa: Math.min(maxGP, roundTo(clampedTarget + 0.75, 2)),
      noteForReachable: 'Maximizes upside on manageable courses without overloading Hard ones.',
    },
  ];

  const ascending = [...getSortedGradeScale(scale)].reverse();

  return planSpecs.map((spec) => {
    const solved = solveMinimumEffort(validSubjects, scale, spec.goalSgpa, spec.kind);

    const hoursMap = splitWeeklyStudyHours(
      validSubjects.map((s) => ({
        subjectId: s.id,
        credits: s.credits,
        difficulty: s.difficulty,
        gradePoints: solved.assignments.get(s.id)?.points ?? 0,
      })),
      weeklyHours,
      maxGP
    );

    const plannedSubjects: PlannedSubjectResult[] = validSubjects.map((s) => {
      const assigned = solved.assignments.get(s.id) ?? ascending[ascending.length - 1];
      const tierIdx = getGradeIndexFromBottom(assigned.points, ascending);
      const isLocked = Boolean(
        s.lockedGrade && getGradePoints(s.lockedGrade, scale) !== null
      );
      return {
        subjectId: s.id,
        name: s.name || 'Untitled Subject',
        credits: s.credits,
        difficulty: s.difficulty,
        grade: assigned.label,
        points: assigned.points,
        locked: isLocked,
        weeklyHours: hoursMap[s.id] ?? 0,
        effortCost: computeGradeEffortCost(
          s.difficulty,
          s.credits,
          tierIdx,
          ascending.length,
          spec.kind
        ),
      };
    });

    const combinedCredits = completedCredits + totalCredits;
    const projectedCgpa =
      combinedCredits > 0
        ? (completedWeightedPoints + solved.achievedWeightedPoints) / combinedCredits
        : null;

    let note = spec.noteForReachable;
    if (!solved.reachable) {
      note = `Cannot reach ${roundTo(spec.goalSgpa, 2)} with current locks or credit ceiling. Best possible is ${roundTo(solved.achievedSgpa, 2)} SGPA.`;
    } else if (spec.goalSgpa === maxGP && spec.kind !== 'Balanced') {
      note = `Capped at maximum possible SGPA (${roundTo(maxGP, 2)}).`;
    }

    return {
      kind: spec.kind,
      title: spec.title,
      subtitle: spec.subtitle,
      goalSgpa: spec.goalSgpa,
      achievedSgpa: roundTo(solved.achievedSgpa, 2),
      projectedCgpa: projectedCgpa !== null ? roundTo(projectedCgpa, 2) : null,
      totalEffort: solved.totalEffort,
      meetsGoal: solved.meetsGoal,
      reachable: solved.reachable,
      subjects: plannedSubjects,
      note,
    };
  });
}
