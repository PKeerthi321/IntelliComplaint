import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Loader2,
  Play,
  RefreshCw,
  Square,
  X,
} from 'lucide-react';
import type { ComplaintAnalysis } from '../types/complaint.ts';
import { downloadBatchAnalysisCsvReport } from '../utils/csvExport.ts';
import { extractComplaintsFromCsv, type ParsedCsvData } from '../utils/csvImport.ts';
import { PriorityBadge } from './PriorityBadge.tsx';

type RowStatus = 'pending' | 'analyzing' | 'completed' | 'failed';

interface BatchRowState {
  rowNumber: number;
  complaintText: string;
  status: RowStatus;
  analysis?: ComplaintAnalysis;
  error?: string;
}

interface CsvBatchPanelProps {
  fileName: string;
  parsedCsv: ParsedCsvData;
  onClose: () => void;
  onRecordAnalyzed: (complaintText: string, analysis: ComplaintAnalysis) => void;
  onViewAnalysis: (complaintText: string, analysis: ComplaintAnalysis) => void;
  onLoadIntoEditor: (complaintText: string) => void;
}

const MAX_BATCH_ROWS = 50;

export function CsvBatchPanel({
  fileName,
  parsedCsv,
  onClose,
  onRecordAnalyzed,
  onViewAnalysis,
  onLoadIntoEditor,
}: CsvBatchPanelProps) {
  const [hasHeader, setHasHeader] = useState<boolean>(parsedCsv.hasHeaderDefault);
  const [columnIndex, setColumnIndex] = useState<number>(parsedCsv.recommendedColumnIndex);
  const [rowStates, setRowStates] = useState<Map<number, Omit<BatchRowState, 'rowNumber' | 'complaintText'>>>(
    () => new Map()
  );
  const [isRunning, setIsRunning] = useState(false);
  const stopRequestedRef = useRef(false);

  const columnOptions = useMemo(() => {
    const firstRow = parsedCsv.rows[0] ?? [];
    return firstRow.map((cell, idx) => ({
      index: idx,
      label: hasHeader && cell ? cell : `Column ${idx + 1}`,
    }));
  }, [parsedCsv.rows, hasHeader]);

  const extractedComplaints = useMemo(() => {
    return extractComplaintsFromCsv(parsedCsv, columnIndex, hasHeader).slice(0, MAX_BATCH_ROWS);
  }, [parsedCsv, columnIndex, hasHeader]);

  const totalExtractedCount = useMemo(
    () => extractComplaintsFromCsv(parsedCsv, columnIndex, hasHeader).length,
    [parsedCsv, columnIndex, hasHeader]
  );

  const batchRows: BatchRowState[] = useMemo(() => {
    return extractedComplaints.map((text, idx) => {
      const rowNumber = idx + 1;
      const saved = rowStates.get(rowNumber);
      return {
        rowNumber,
        complaintText: text,
        status: saved?.status ?? 'pending',
        analysis: saved?.analysis,
        error: saved?.error,
      };
    });
  }, [extractedComplaints, rowStates]);

  const completedRows = useMemo(
    () => batchRows.filter((r) => r.status === 'completed' && r.analysis),
    [batchRows]
  );
  const failedRows = useMemo(
    () => batchRows.filter((r) => r.status === 'failed'),
    [batchRows]
  );
  const finishedCount = completedRows.length + failedRows.length;

  function handleColumnOrHeaderChange(nextCol: number, nextHasHeader: boolean) {
    if (isRunning) return;
    setColumnIndex(nextCol);
    setHasHeader(nextHasHeader);
    setRowStates(new Map());
  }

  async function analyzeSingleRow(rowNumber: number, text: string) {
    setRowStates((prev) => {
      const next = new Map(prev);
      next.set(rowNumber, { status: 'analyzing' });
      return next;
    });

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ complaint: text }),
      });

      const data = (await res.json()) as {
        analysis?: ComplaintAnalysis;
        error?: string;
      };

      if (!res.ok || !data.analysis) {
        throw new Error(data.error || 'Analysis failed for this row.');
      }

      const analysis = data.analysis;
      setRowStates((prev) => {
        const next = new Map(prev);
        next.set(rowNumber, { status: 'completed', analysis });
        return next;
      });
      onRecordAnalyzed(text, analysis);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to analyze this complaint row.';
      setRowStates((prev) => {
        const next = new Map(prev);
        next.set(rowNumber, { status: 'failed', error: message });
        return next;
      });
    }
  }

  async function runBatch(onlyFailed = false) {
    if (isRunning || batchRows.length === 0) return;

    stopRequestedRef.current = false;
    setIsRunning(true);

    const targets = batchRows.filter((row) =>
      onlyFailed ? row.status === 'failed' : row.status === 'pending' || row.status === 'failed'
    );

    for (const row of targets) {
      if (stopRequestedRef.current) {
        break;
      }
      await analyzeSingleRow(row.rowNumber, row.complaintText);
    }

    setIsRunning(false);
  }

  function handleStopBatch() {
    stopRequestedRef.current = true;
  }

  function handleDownloadBatchReport() {
    const exportItems = completedRows.map((r) => ({
      rowNumber: r.rowNumber,
      complaintText: r.complaintText,
      analysis: r.analysis!,
    }));
    downloadBatchAnalysisCsvReport(exportItems);
  }

  const progressPct =
    batchRows.length > 0 ? Math.round((finishedCount / batchRows.length) * 100) : 0;

  return (
    <section
      aria-labelledby="csv-batch-heading"
      className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0 mt-0.5">
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3
              id="csv-batch-heading"
              className="text-base font-semibold text-slate-900 truncate"
            >
              CSV Batch Import · {fileName}
            </h3>
            <p className="text-xs text-slate-600 mt-0.5 font-mono tabular-nums">
              {batchRows.length} {batchRows.length === 1 ? 'complaint' : 'complaints'} queued
              {totalExtractedCount > MAX_BATCH_ROWS
                ? ` (capped at first ${MAX_BATCH_ROWS} of ${totalExtractedCount} rows)`
                : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          disabled={isRunning}
          aria-label="Close CSV batch panel"
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 transition-colors self-start cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Close</span>
        </button>
      </div>

      {/* Column Mapping & Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          {columnOptions.length > 1 && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="csv-column-select"
                className="text-xs font-medium text-slate-700 whitespace-nowrap"
              >
                Complaint Column
              </label>
              <select
                id="csv-column-select"
                value={columnIndex}
                disabled={isRunning}
                onChange={(e) =>
                  handleColumnOrHeaderChange(Number(e.target.value), hasHeader)
                }
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-700 focus:outline-none disabled:bg-slate-50"
              >
                {columnOptions.map((col) => (
                  <option key={col.index} value={col.index}>
                    {col.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hasHeader}
              disabled={isRunning}
              onChange={(e) =>
                handleColumnOrHeaderChange(columnIndex, e.target.checked)
              }
              className="rounded border-slate-300 text-blue-700 focus:ring-blue-700"
            />
            <span>First row is header</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isRunning ? (
            <button
              type="button"
              onClick={handleStopBatch}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Stop Batch</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void runBatch(false)}
              disabled={
                batchRows.length === 0 ||
                batchRows.every((r) => r.status === 'completed')
              }
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {completedRows.length > 0
                  ? 'Analyze Remaining'
                  : `Analyze All (${batchRows.length})`}
              </span>
            </button>
          )}

          {!isRunning && failedRows.length > 0 && (
            <button
              type="button"
              onClick={() => void runBatch(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry Failed ({failedRows.length})</span>
            </button>
          )}

          {completedRows.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadBatchReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
              <span>Download Batch Report ({completedRows.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      {(isRunning || finishedCount > 0) && batchRows.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600 font-mono tabular-nums">
            <span>
              Processed {finishedCount} of {batchRows.length} complaints
              {failedRows.length > 0 ? ` · ${failedRows.length} failed` : ''}
            </span>
            <span>{progressPct}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200">
            <div
              className="h-full bg-blue-700 transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Queue Table */}
      {batchRows.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">
          No non-empty complaint rows were found in the selected column. Try selecting a
          different column or toggling &ldquo;First row is header&rdquo;.
        </div>
      ) : (
        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 z-10">
                <tr>
                  <th scope="col" className="py-2.5 px-3 w-[7%]">
                    Row
                  </th>
                  <th scope="col" className="py-2.5 px-3 w-[43%]">
                    Complaint Excerpt
                  </th>
                  <th scope="col" className="py-2.5 px-3 w-[16%]">
                    Status
                  </th>
                  <th scope="col" className="py-2.5 px-3 w-[8%] text-right">
                    Issues
                  </th>
                  <th scope="col" className="py-2.5 px-3 w-[12%]">
                    Urgency
                  </th>
                  <th scope="col" className="py-2.5 px-3 w-[14%] text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {batchRows.map((row) => (
                  <tr key={row.rowNumber} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 align-top font-mono tabular-nums text-slate-500">
                      #{row.rowNumber}
                    </td>
                    <td className="py-2.5 px-3 align-top text-slate-800">
                      <p className="line-clamp-2 leading-relaxed">{row.complaintText}</p>
                      {row.status === 'failed' && row.error && (
                        <p className="text-red-700 mt-1">{row.error}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-3 align-top whitespace-nowrap">
                      {row.status === 'pending' && (
                        <span className="text-slate-500">Pending</span>
                      )}
                      {row.status === 'analyzing' && (
                        <span className="inline-flex items-center gap-1.5 text-blue-700 font-medium">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          <span>Analyzing</span>
                        </span>
                      )}
                      {row.status === 'completed' && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Completed</span>
                        </span>
                      )}
                      {row.status === 'failed' && (
                        <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                          <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Failed</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 align-top text-right font-mono tabular-nums font-medium text-slate-900">
                      {row.analysis ? row.analysis.totalIssues : '—'}
                    </td>
                    <td className="py-2.5 px-3 align-top">
                      {row.analysis ? (
                        <PriorityBadge priority={row.analysis.overallUrgency} />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                      {row.status === 'completed' && row.analysis ? (
                        <button
                          type="button"
                          onClick={() => onViewAnalysis(row.complaintText, row.analysis!)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3 h-3" aria-hidden="true" />
                          <span>View</span>
                        </button>
                      ) : row.status === 'failed' ? (
                        <button
                          type="button"
                          disabled={isRunning}
                          onClick={() =>
                            void analyzeSingleRow(row.rowNumber, row.complaintText)
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" aria-hidden="true" />
                          <span>Retry</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isRunning}
                          onClick={() => onLoadIntoEditor(row.complaintText)}
                          className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 transition-colors cursor-pointer"
                        >
                          Load
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
