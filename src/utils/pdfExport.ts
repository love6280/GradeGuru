import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AppState, GradePlan, TargetAnalysis } from '../types/grade';
import {
  calculateCgpa,
  getAcademicStanding,
  getMaxGradePoint,
  getSemesterStats,
  roundTo,
} from './calculations';

export function exportGradeReportPdf(params: {
  state: AppState;
  activePlan?: GradePlan | null;
  targetAnalysis?: TargetAnalysis | null;
}): void {
  const { state, activePlan, targetAnalysis } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxGP = getMaxGradePoint(state.gradeScale);
  const overall = calculateCgpa(state.semesters, state.gradeScale);

  // Header Banner
  doc.setFillColor(79, 70, 229);
  doc.rect(0, 0, pageWidth, 96, 'F');
  doc.setFillColor(147, 51, 234);
  doc.rect(pageWidth * 0.55, 0, pageWidth * 0.45, 96, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('GradeGuru Academic Report', 40, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  const studentLine = [
    state.profile.name ? `Student: ${state.profile.name}` : null,
    state.profile.program ? `Program: ${state.profile.program}` : null,
    `Generated: ${new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })}`,
  ]
    .filter(Boolean)
    .join('   |   ');
  doc.text(studentLine, 40, 66);

  // KPI Summary Cards
  let y = 122;
  const cardWidth = (pageWidth - 80 - 24) / 3;
  const kpis = [
    {
      label: 'Cumulative CGPA',
      value: overall.cgpa !== null ? roundTo(overall.cgpa, 2).toFixed(2) : '—',
      sub: `out of ${roundTo(maxGP, 1)} (${getAcademicStanding(overall.cgpa, maxGP)})`,
    },
    {
      label: 'Percentage',
      value: overall.percentage !== null ? `${roundTo(overall.percentage, 1).toFixed(1)}%` : '—',
      sub: 'Formula: CGPA × 10',
    },
    {
      label: 'Credits Completed',
      value: String(roundTo(overall.totalCredits, 1)),
      sub: `${overall.completedSemesters} of 8 semesters`,
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = 40 + idx * (cardWidth + 12);
    doc.setFillColor(245, 243, 255);
    doc.roundedRect(x, y, cardWidth, 64, 8, 8, 'F');
    doc.setDrawColor(199, 210, 254);
    doc.roundedRect(x, y, cardWidth, 64, 8, 8, 'S');

    doc.setTextColor(79, 70, 229);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(kpi.label.toUpperCase(), x + 12, y + 18);

    doc.setTextColor(17, 24, 39);
    doc.setFontSize(18);
    doc.text(kpi.value, x + 12, y + 40);

    doc.setTextColor(107, 114, 128);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(kpi.sub, x + 12, y + 54);
  });

  y += 88;

  // Semester Overview Table
  doc.setTextColor(17, 24, 39);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Semester Overview (Sem 1 – 8)', 40, y);

  const semRows = state.semesters.map((sem) => {
    const stats = getSemesterStats(sem, state.gradeScale);
    return [
      sem.label,
      stats.hasData ? (stats.mode === 'summary' ? 'Summary' : `${stats.subjectCount} Subjects`) : 'Empty',
      stats.hasData ? String(roundTo(stats.credits, 1)) : '—',
      stats.hasData && stats.sgpa !== null ? roundTo(stats.sgpa, 2).toFixed(2) : '—',
      stats.hasData && stats.percentage !== null ? `${roundTo(stats.percentage, 1).toFixed(1)}%` : '—',
    ];
  });

  autoTable(doc, {
    startY: y + 10,
    head: [['Semester', 'Entry Type', 'Credits', 'SGPA', 'Percentage']],
    body: semRows,
    margin: { left: 40, right: 40 },
    headStyles: { fillColor: [79, 70, 229], textColor: 255, fontSize: 9.5 },
    bodyStyles: { fontSize: 9.5, textColor: [31, 41, 55] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;

  // Active Semester Subject Breakdown
  const activeSem = state.semesters.find((s) => s.number === state.activeSemester);
  if (activeSem && activeSem.subjects.length > 0) {
    if (y > pageHeight - 160) {
      doc.addPage();
      y = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(17, 24, 39);
    doc.text(`${activeSem.label} Subject Breakdown`, 40, y);

    const subjectRows = activeSem.subjects.map((sub) => {
      const entry = state.gradeScale.find(
        (g) => g.label.trim().toUpperCase() === sub.grade.trim().toUpperCase()
      );
      const pts = entry ? entry.points : 0;
      return [
        sub.name,
        String(sub.credits),
        sub.grade,
        String(pts),
        sub.difficulty,
        String(roundTo(sub.credits * pts, 1)),
      ];
    });

    autoTable(doc, {
      startY: y + 10,
      head: [['Subject', 'Credits', 'Grade', 'Points', 'Difficulty', 'Weighted']],
      body: subjectRows,
      margin: { left: 40, right: 40 },
      headStyles: { fillColor: [14, 165, 233], textColor: 255, fontSize: 9.5 },
      bodyStyles: { fontSize: 9, textColor: [31, 41, 55] },
      alternateRowStyles: { fillColor: [240, 249, 255] },
    });

    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
  }

  // Target CGPA Summary
  if (targetAnalysis && targetAnalysis.status !== 'invalid') {
    if (y > pageHeight - 120) {
      doc.addPage();
      y = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(17, 24, 39);
    doc.text('Target CGPA Analysis', 40, y);

    doc.setFillColor(248, 250, 252);
    doc.roundedRect(40, y + 10, pageWidth - 80, 52, 8, 8, 'F');
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(40, y + 10, pageWidth - 80, 52, 8, 8, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(79, 70, 229);
    doc.text(
      `Goal: ${roundTo(state.target.targetCgpa, 2).toFixed(2)} CGPA   |   Upcoming Credits: ${state.target.upcomingCredits}   |   Status: ${targetAnalysis.status.toUpperCase()}`,
      52,
      y + 28
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const wrappedMsg = doc.splitTextToSize(targetAnalysis.message, pageWidth - 104);
    doc.text(wrappedMsg, 52, y + 44);
    y += 82;
  }

  // Smart Grade Plan Table
  if (activePlan && activePlan.subjects.length > 0) {
    if (y > pageHeight - 160) {
      doc.addPage();
      y = 48;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(17, 24, 39);
    doc.text(
      `Smart Grade Planner — ${activePlan.title} (Target SGPA: ${activePlan.achievedSgpa.toFixed(2)})`,
      40,
      y
    );

    const planRows = activePlan.subjects.map((sub) => [
      sub.name,
      sub.difficulty,
      String(sub.credits),
      `${sub.grade}${sub.locked ? ' (Locked)' : ''}`,
      `${sub.weeklyHours.toFixed(1)} hrs/wk`,
    ]);

    autoTable(doc, {
      startY: y + 10,
      head: [['Subject', 'Difficulty', 'Credits', 'Suggested Grade', 'Study Time']],
      body: planRows,
      margin: { left: 40, right: 40 },
      headStyles: { fillColor: [236, 72, 153], textColor: 255, fontSize: 9.5 },
      bodyStyles: { fontSize: 9, textColor: [31, 41, 55] },
      alternateRowStyles: { fillColor: [253, 242, 248] },
    });
  }

  // Footer on every page
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(107, 114, 128);
    doc.text('Created by Love Kumar Jha', 40, pageHeight - 24);
    doc.text(`GradeGuru  •  Page ${p} of ${pageCount}`, pageWidth - 40, pageHeight - 24, {
      align: 'right',
    });
  }

  const safeName = (state.profile.name || 'Student').replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '');
  doc.save(`GradeGuru_Report_${safeName || 'Student'}.pdf`);
}
