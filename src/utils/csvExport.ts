import type { ComplaintAnalysis } from '../types/complaint.ts';

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildAnalysisCsv(
  analysis: ComplaintAnalysis,
  complaintText?: string | null
): string {
  const headers = [
    'Analyzed At',
    'Overall Urgency',
    'Total Issues',
    'Overall Summary',
    'Complaint Text',
    'Issue ID',
    'Original Issue Description',
    'Normalized Issue Description',
    'Category',
    'Priority',
    'Priority Reason',
    'Recommended Department',
    'Recommended Action',
    'Confidence Score (%)',
    'Requires Human Review',
    'Missing Information',
  ];

  const rows: string[][] = [];

  if (analysis.issues.length === 0) {
    rows.push([
      analysis.analyzedAt,
      analysis.overallUrgency,
      String(analysis.totalIssues),
      analysis.overallSummary,
      complaintText ?? '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      analysis.requiresHumanReview ? 'Yes' : 'No',
      analysis.clarificationQuestions.join('; '),
    ]);
  } else {
    for (const issue of analysis.issues) {
      rows.push([
        analysis.analyzedAt,
        analysis.overallUrgency,
        String(analysis.totalIssues),
        analysis.overallSummary,
        complaintText ?? '',
        issue.issueId,
        issue.originalDescription,
        issue.normalizedDescription,
        issue.category,
        issue.priority,
        issue.priorityReason,
        issue.recommendedDepartment,
        issue.recommendedAction,
        String(issue.confidenceScore),
        issue.requiresHumanReview ? 'Yes' : 'No',
        issue.missingInformation.join('; '),
      ]);
    }
  }

  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];

  return '\uFEFF' + csvLines.join('\r\n');
}

export function downloadAnalysisCsvReport(
  analysis: ComplaintAnalysis,
  complaintText?: string | null
): void {
  const csvContent = buildAnalysisCsv(analysis, complaintText);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const dateStamp = new Date(analysis.analyzedAt || Date.now())
    .toISOString()
    .replace(/[:.]/g, '-')
    .slice(0, 19);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `intellicomplain-report-${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface BatchExportItem {
  rowNumber: number;
  complaintText: string;
  analysis: ComplaintAnalysis;
}

export function downloadBatchAnalysisCsvReport(items: BatchExportItem[]): void {
  const headers = [
    'Row #',
    'Analyzed At',
    'Overall Urgency',
    'Total Issues',
    'Overall Summary',
    'Complaint Text',
    'Issue ID',
    'Original Issue Description',
    'Normalized Issue Description',
    'Category',
    'Priority',
    'Priority Reason',
    'Recommended Department',
    'Recommended Action',
    'Confidence Score (%)',
    'Requires Human Review',
    'Missing Information',
  ];

  const rows: string[][] = [];

  for (const item of items) {
    const { rowNumber, complaintText, analysis } = item;
    if (analysis.issues.length === 0) {
      rows.push([
        String(rowNumber),
        analysis.analyzedAt,
        analysis.overallUrgency,
        String(analysis.totalIssues),
        analysis.overallSummary,
        complaintText,
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        '',
        analysis.requiresHumanReview ? 'Yes' : 'No',
        analysis.clarificationQuestions.join('; '),
      ]);
    } else {
      for (const issue of analysis.issues) {
        rows.push([
          String(rowNumber),
          analysis.analyzedAt,
          analysis.overallUrgency,
          String(analysis.totalIssues),
          analysis.overallSummary,
          complaintText,
          issue.issueId,
          issue.originalDescription,
          issue.normalizedDescription,
          issue.category,
          issue.priority,
          issue.priorityReason,
          issue.recommendedDepartment,
          issue.recommendedAction,
          String(issue.confidenceScore),
          issue.requiresHumanReview ? 'Yes' : 'No',
          issue.missingInformation.join('; '),
        ]);
      }
    }
  }

  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.map(escapeCsvCell).join(','))].join(
      '\r\n'
    );

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `intellicomplain-batch-report-${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

