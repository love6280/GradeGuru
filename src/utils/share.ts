import type { AppState, GradePlan } from '../types/grade';
import { calculateCgpa, getMaxGradePoint, getSemesterStats, roundTo } from './calculations';

export function buildShareSummary(state: AppState, activePlan?: GradePlan | null): string {
  const maxGP = getMaxGradePoint(state.gradeScale);
  const overall = calculateCgpa(state.semesters, state.gradeScale);

  const lines: string[] = ['GradeGuru Academic Summary'];
  if (state.profile.name) {
    lines.push(`Student: ${state.profile.name}${state.profile.program ? ` (${state.profile.program})` : ''}`);
  }
  lines.push('------------------------');
  lines.push(
    `CGPA: ${overall.cgpa !== null ? `${roundTo(overall.cgpa, 2).toFixed(2)} / ${roundTo(maxGP, 1)}` : 'Not calculated yet'}`
  );
  lines.push(
    `Percentage: ${overall.percentage !== null ? `${roundTo(overall.percentage, 1).toFixed(1)}%` : '—'}`
  );
  lines.push(`Credits Completed: ${roundTo(overall.totalCredits, 1)}`);

  const activeStats = state.semesters
    .map((s) => getSemesterStats(s, state.gradeScale))
    .filter((s) => s.hasData);

  if (activeStats.length > 0) {
    lines.push('');
    lines.push('Semester Scores:');
    for (const s of activeStats) {
      lines.push(`• ${s.label}: ${s.sgpa?.toFixed(2)} SGPA (${roundTo(s.credits, 1)} credits)`);
    }
  }

  if (activePlan) {
    lines.push('');
    lines.push(`Study Plan (${activePlan.title}): ${activePlan.achievedSgpa.toFixed(2)} SGPA`);
    for (const sub of activePlan.subjects) {
      lines.push(`• ${sub.name}: ${sub.grade} (${sub.weeklyHours.toFixed(1)} hrs/wk)`);
    }
  }

  lines.push('');
  lines.push('Tracked with GradeGuru — Created by Love Kumar Jha');
  return lines.join('\n');
}

export async function shareSummary(
  text: string
): Promise<{ method: 'native' | 'clipboard' | 'failed'; message: string }> {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({
        title: 'GradeGuru Academic Summary',
        text,
      });
      return { method: 'native', message: 'Summary shared successfully!' };
    }
  } catch (err) {
    // User cancelled share sheet or browser rejected; don't throw error
    if (err instanceof Error && err.name === 'AbortError') {
      return { method: 'native', message: 'Share cancelled.' };
    }
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return { method: 'clipboard', message: 'Summary copied to clipboard!' };
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    if (ok) {
      return { method: 'clipboard', message: 'Summary copied to clipboard!' };
    }
  } catch {
    // Ignore
  }

  return { method: 'failed', message: 'Unable to share or copy summary in this browser.' };
}
