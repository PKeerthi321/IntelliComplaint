export interface ParsedCsvData {
  rows: string[][];
  hasHeaderDefault: boolean;
  recommendedColumnIndex: number;
}

const HEADER_KEYWORDS = new Set([
  'complaint',
  'complaint_text',
  'complainttext',
  'complaints',
  'description',
  'details',
  'message',
  'text',
  'feedback',
  'issue',
  'issues',
  'comment',
  'comments',
  'body',
  'notes',
  'ticket',
  'summary',
  'id',
  'order_id',
  'orderid',
  'customer',
  'customer_id',
  'date',
  'created_at',
  'timestamp',
  'email',
  'subject',
]);

const COMPLAINT_COLUMN_PRIORITY = [
  'complaint_text',
  'complainttext',
  'complaint',
  'complaints',
  'message',
  'description',
  'feedback',
  'details',
  'issue',
  'text',
  'body',
  'comment',
  'comments',
  'notes',
  'summary',
];

export function parseCsvString(rawContent: string): ParsedCsvData {
  const content = rawContent.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];

    if (inQuotes) {
      if (ch === '"') {
        const nextChar = content[i + 1];
        if (nextChar === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && content[i + 1] === '\n') {
        i++;
      }
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell.length > 0)) {
    rows.push(currentRow);
  }

  if (rows.length === 0) {
    return { rows: [], hasHeaderDefault: false, recommendedColumnIndex: 0 };
  }

  const firstRow = rows[0];
  const normalizedFirstRow = firstRow.map((cell) =>
    cell.toLowerCase().replace(/[\s-]+/g, '_')
  );

  const hasKeywordHeader = normalizedFirstRow.some((cell) => HEADER_KEYWORDS.has(cell));
  const looksLikeHeader =
    rows.length > 1 &&
    (hasKeywordHeader ||
      firstRow.every((cell) => cell.length > 0 && cell.length <= 32 && !/[.!?]/.test(cell)));

  let recommendedColumnIndex = 0;

  if (looksLikeHeader) {
    for (const candidate of COMPLAINT_COLUMN_PRIORITY) {
      const idx = normalizedFirstRow.indexOf(candidate);
      if (idx !== -1) {
        recommendedColumnIndex = idx;
        break;
      }
    }
    if (
      recommendedColumnIndex === 0 &&
      !COMPLAINT_COLUMN_PRIORITY.includes(normalizedFirstRow[0]) &&
      rows.length > 1
    ) {
      // Pick the column with the longest average text length in data rows
      let bestIdx = 0;
      let bestAvgLen = -1;
      const colCount = firstRow.length;
      for (let col = 0; col < colCount; col++) {
        let totalLen = 0;
        const sampleRows = rows.slice(1, 11);
        for (const r of sampleRows) {
          totalLen += (r[col] ?? '').length;
        }
        const avg = totalLen / Math.max(1, sampleRows.length);
        if (avg > bestAvgLen) {
          bestAvgLen = avg;
          bestIdx = col;
        }
      }
      recommendedColumnIndex = bestIdx;
    }
  } else if (firstRow.length > 1) {
    let bestIdx = 0;
    let bestAvgLen = -1;
    for (let col = 0; col < firstRow.length; col++) {
      let totalLen = 0;
      const sampleRows = rows.slice(0, 10);
      for (const r of sampleRows) {
        totalLen += (r[col] ?? '').length;
      }
      const avg = totalLen / Math.max(1, sampleRows.length);
      if (avg > bestAvgLen) {
        bestAvgLen = avg;
        bestIdx = col;
      }
    }
    recommendedColumnIndex = bestIdx;
  }

  return {
    rows,
    hasHeaderDefault: looksLikeHeader,
    recommendedColumnIndex,
  };
}

export function extractComplaintsFromCsv(
  parsed: ParsedCsvData,
  columnIndex: number,
  hasHeader: boolean
): string[] {
  const dataRows = hasHeader ? parsed.rows.slice(1) : parsed.rows;
  return dataRows
    .map((row) => (row[columnIndex] ?? '').trim())
    .filter((text) => text.length > 0);
}

export const SAMPLE_UPLOAD_CSV = [
  'customer_id,complaint_text',
  'CUST-101,"I ordered a laptop last week. My payment was deducted twice, my order has not arrived, and nobody is responding to my emails."',
  'CUST-102,"I received a damaged phone and my replacement request has been pending for two weeks."',
  'CUST-103,"My payment was successful and I was charged only once, but my order is delayed."',
].join('\r\n');
