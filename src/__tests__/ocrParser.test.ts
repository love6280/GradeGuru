import { describe, expect, it } from 'vitest';
import { DEFAULT_GRADE_SCALE } from '../constants/defaults';
import { parseMarksheetText } from '../utils/ocrParser';

describe('parseMarksheetText', () => {
  it('extracts subjects, credits, and grades from standard marksheet lines', () => {
    const sample = `
      UNIVERSITY EXAMINATION GRADE SHEET
      Course Code   Course Title                Credits   Grade
      CS301         Data Structures             4         A+
      CS302         Operating Systems           4         A
      CS303         Database Systems            3         B+
      MA301         Discrete Mathematics        3         B
      Total Credits: 14    SGPA: 8.64
    `;

    const rows = parseMarksheetText(sample, DEFAULT_GRADE_SCALE);
    expect(rows.length).toBe(4);
    expect(rows[0].name).toContain('Data Structures');
    expect(rows[0].credits).toBe('4');
    expect(rows[0].grade).toBe('A+');

    expect(rows[2].name).toContain('Database Systems');
    expect(rows[2].credits).toBe('3');
    expect(rows[2].grade).toBe('B+');
  });

  it('handles pipe-delimited rows and grade points column before letter grade', () => {
    const sample = `
      Computer Networks | 3 | 9 | A
      Web Development Lab | 2 | 10 | A+
    `;
    const rows = parseMarksheetText(sample, DEFAULT_GRADE_SCALE);
    expect(rows).toHaveLength(2);
    expect(rows[0].credits).toBe('3');
    expect(rows[0].grade).toBe('A');
    expect(rows[1].credits).toBe('2');
    expect(rows[1].grade).toBe('A+');
  });

  it('ignores blank lines and non-subject headers cleanly', () => {
    const sample = `
      Statement of Marks
      Enrollment No: 210451
      Roll No: 42
      SGPA: 8.5
    `;
    const rows = parseMarksheetText(sample, DEFAULT_GRADE_SCALE);
    expect(rows).toHaveLength(0);
  });
});
