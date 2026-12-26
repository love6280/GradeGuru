import type { GradeScaleEntry, OcrReviewRow } from '../types/grade';

const IGNORED_KEYWORDS = [
  'subject',
  'course',
  'title',
  'credits',
  'credit',
  'grade point',
  'letter grade',
  'sgpa',
  'cgpa',
  'total',
  'result',
  'semester',
  'enrollment',
  'roll no',
  'student name',
  'university',
  'college',
  'transcript',
  'marksheet',
  'grade sheet',
  'statement of marks',
  'printed on',
  'controller',
  'registrar',
  'pass',
  'promoted',
  'date of birth',
  'father',
  'mother',
  'sr.no',
  's.no',
];

function makeId(index: number): string {
  return `ocr-${Date.now()}-${index}`;
}

function normalizeGradeToken(raw: string, validLabels: Map<string, string>): string | null {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[|]/g, '')
    .replace(/^0$/, 'O')
    .replace(/£/g, 'B')
    .replace(/§/g, 'B');

  if (validLabels.has(cleaned)) {
    return validLabels.get(cleaned)!;
  }
  // Common OCR confusion for A+ / B+ / C+
  const plusFix = cleaned.replace(/[†t\*]/g, '+');
  if (validLabels.has(plusFix)) {
    return validLabels.get(plusFix)!;
  }
  // Handle "O" grade mapped to highest grade if scale doesn't have O
  if (cleaned === 'O' && !validLabels.has('O')) {
    if (validLabels.has('A+')) return validLabels.get('A+')!;
  }
  // Handle "S" grade mapped to top grade if missing
  if (cleaned === 'S' && !validLabels.has('S')) {
    if (validLabels.has('A+')) return validLabels.get('A+')!;
  }
  // Handle "P" mapped to D if missing
  if (cleaned === 'P' && !validLabels.has('P') && validLabels.has('D')) {
    return validLabels.get('D')!;
  }
  return null;
}

function cleanSubjectName(raw: string): string {
  return raw
    // Strip leading serial numbers or typical course codes (e.g. CS301, 21CS42, 01)
    .replace(/^\s*(?:\d{1,2}[.)]\s+)?(?:[A-Z]{2,5}[-\s]?\d{2,4}[A-Z]?\s+)?/i, '')
    .replace(/^\s*\d{2}[A-Z]{2,4}\d{2,4}\s+/i, '')
    .replace(/[|•·_=~`^]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[-–—:.,/]+|[-–—:.,/]+$/g, '')
    .trim();
}

function isNoiseLine(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length < 4) return true;
  if (!/[a-zA-Z]{3,}/.test(trimmed)) return true;

  const lower = trimmed.toLowerCase();
  // Pure header lines containing multiple header words
  let headerHits = 0;
  for (const kw of ['subject', 'course', 'credit', 'grade', 'point', 'code', 'status', 'internal', 'external', 'marks']) {
    if (lower.includes(kw)) headerHits += 1;
  }
  if (headerHits >= 2) return true;

  for (const kw of IGNORED_KEYWORDS) {
    if (
      lower === kw ||
      lower.startsWith(`${kw}:`) ||
      lower.startsWith(`${kw} `) && (kw === 'total' || kw === 'sgpa' || kw === 'cgpa' || kw === 'university' || kw === 'enrollment' || kw === 'student name' || kw === 'roll no')
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Parses raw Tesseract OCR text from a marksheet screenshot into editable rows.
 * Handles common formats such as:
 *   "CS301 Data Structures 4 A+"
 *   "Operating Systems | 3 | A"
 *   "DBMS   4.0   8   B+"
 *   "Math III   3   B"
 */
export function parseMarksheetText(rawText: string, scale: GradeScaleEntry[]): OcrReviewRow[] {
  const validLabels = new Map<string, string>();
  for (const g of scale) {
    validLabels.set(g.label.trim().toUpperCase(), g.label);
  }
  const defaultGrade = scale.find((g) => g.points > 0)?.label ?? scale[0]?.label ?? 'B+';

  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/\t+/g, '  ').trim())
    .filter((line) => line.length > 0);

  const rows: OcrReviewRow[] = [];

  lines.forEach((rawLine, index) => {
    if (isNoiseLine(rawLine)) return;

    const normalized = rawLine.replace(/[|;]+/g, '  ').trim();
    const tokens = normalized.split(/\s+/).filter(Boolean);
    if (tokens.length < 2) return;

    // Locate grade token scanning from the right (avoiding trailing "PASS"/"P" if an actual grade exists earlier)
    let gradeIdx = -1;
    let matchedGrade: string | null = null;

    for (let i = tokens.length - 1; i >= 1; i -= 1) {
      const tok = tokens[i].replace(/^[(\[]|[)\],.;:]+$/g, '');
      if (/^(PASS|FAIL|COMP|CR|ABS|AB)$/i.test(tok) && i === tokens.length - 1) {
        if (/^FAIL$/i.test(tok) && validLabels.has('F')) {
          gradeIdx = i;
          matchedGrade = validLabels.get('F')!;
          break;
        }
        continue;
      }
      const normalizedG = normalizeGradeToken(tok, validLabels);
      if (normalizedG) {
        // Avoid accidentally treating single letter "I"/"C" inside a course title at start
        if (i < tokens.length - 3 && tok.length === 1 && !/^\d+(\.\d+)?$/.test(tokens[i - 1])) {
          continue;
        }
        gradeIdx = i;
        matchedGrade = normalizedG;
        break;
      }
    }

    // Find plausible credit number (typically 0.5 to 12, often before the grade)
    let creditsIdx = -1;
    let matchedCredits: string | null = null;

    const searchEnd = gradeIdx > 0 ? gradeIdx : tokens.length;
    for (let i = searchEnd - 1; i >= 1; i -= 1) {
      const tok = tokens[i].replace(/^[(\[]|[)\],;]+$/g, '');
      if (/^\d{1,2}(?:\.\d{1,2})?$/.test(tok)) {
        const val = parseFloat(tok);
        if (val >= 0.5 && val <= 12) {
          // If there is another small integer right before it (e.g. credits=4, gradePoint=9, grade=A),
          // prefer the earlier one as credit when the closer one looks like a grade point (5-10)
          if (
            i >= 2 &&
            val >= 4 &&
            val <= 10 &&
            /^\d(?:\.\d)?$/.test(tokens[i - 1]) &&
            parseFloat(tokens[i - 1]) >= 0.5 &&
            parseFloat(tokens[i - 1]) <= 6 &&
            gradeIdx > i
          ) {
            matchedCredits = String(parseFloat(tokens[i - 1]));
            creditsIdx = i - 1;
          } else {
            matchedCredits = String(val);
            creditsIdx = i;
          }
          break;
        }
      }
    }

    // Skip lines that have neither grade nor credits
    if (!matchedGrade && !matchedCredits) return;

    const nameCutIdx =
      creditsIdx > 0
        ? Math.min(creditsIdx, gradeIdx > 0 ? gradeIdx : creditsIdx)
        : gradeIdx > 0
          ? gradeIdx
          : tokens.length;

    const rawName = tokens.slice(0, nameCutIdx).join(' ');
    const cleanedName = cleanSubjectName(rawName);
    if (cleanedName.length < 3) return;

    let confidence: OcrReviewRow['confidence'] = 'high';
    const warnings: string[] = [];

    if (!matchedCredits) {
      confidence = 'low';
      warnings.push('Credits not detected — please verify.');
    }
    if (!matchedGrade) {
      confidence = 'low';
      warnings.push('Grade not detected — please select.');
    }
    if (cleanedName.length < 5 && confidence === 'high') {
      confidence = 'medium';
      warnings.push('Check subject name.');
    }

    rows.push({
      id: makeId(index),
      name: cleanedName,
      credits: matchedCredits ?? '3',
      grade: matchedGrade ?? defaultGrade,
      confidence,
      warning: warnings.length > 0 ? warnings.join(' ') : undefined,
    });
  });

  return rows;
}
