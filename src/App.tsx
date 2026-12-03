import { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, ClipboardList, RefreshCw, XCircle } from 'lucide-react';
import { AnalysisDashboard } from './components/AnalysisDashboard.tsx';
import { AnalyticsDashboard } from './components/AnalyticsDashboard.tsx';
import { ComplaintAssistant } from './components/ComplaintAssistant.tsx';
import { ComplaintInputPanel } from './components/ComplaintInputPanel.tsx';
import { CsvBatchPanel } from './components/CsvBatchPanel.tsx';
import { ASSESSMENT_SAMPLE_COMPLAINT } from './data/sampleComplaints.ts';
import type {
  ComplaintAnalysis,
  HealthStatus,
  StoredComplaintRecord,
} from './types/complaint.ts';
import { parseCsvString, type ParsedCsvData } from './utils/csvImport.ts';
import {
  appendComplaintRecord,
  clearComplaintHistory,
  deleteComplaintRecord,
  loadComplaintHistory,
} from './utils/storage.ts';

type WorkspaceTab = 'analysis' | 'analytics';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('analysis');
  const [complaint, setComplaint] = useState<string>(ASSESSMENT_SAMPLE_COMPLAINT);
  const [analyzedComplaint, setAnalyzedComplaint] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ComplaintAnalysis | null>(null);
  const [history, setHistory] = useState<StoredComplaintRecord[]>(() =>
    loadComplaintHistory()
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [csvBatch, setCsvBatch] = useState<{
    fileName: string;
    parsedCsv: ParsedCsvData;
    batchKey: number;
  } | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [isCheckingHealth, setIsCheckingHealth] = useState(true);

  async function fetchHealth() {
    setIsCheckingHealth(true);
    try {
      const res = await fetch('/api/health');
      if (!res.ok) {
        throw new Error('Health endpoint returned an error.');
      }
      const data = (await res.json()) as HealthStatus;
      setHealth(data);
    } catch {
      setHealth({
        available: false,
        model: 'gemini-4-hydrogen',
        message: 'Unable to reach AI backend service.',
      });
    } finally {
      setIsCheckingHealth(false);
    }
  }

  useEffect(() => {
    void fetchHealth();
  }, []);

  async function handleAnalyze() {
    const trimmed = complaint.trim();
    if (!trimmed || isAnalyzing) return;

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ complaint: trimmed }),
      });

      const data = (await res.json()) as {
        analysis?: ComplaintAnalysis;
        error?: string;
      };

      if (!res.ok || !data.analysis) {
        throw new Error(data.error || 'Failed to analyze complaint. Please try again.');
      }

      setAnalysis(data.analysis);
      setAnalyzedComplaint(trimmed);
      setHistory(appendComplaintRecord(trimmed, data.analysis));

      if (health && !health.available) {
        void fetchHealth();
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'The AI analysis service is currently unavailable.';
      setAnalysisError(message);
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleClear() {
    setComplaint('');
    setAnalysis(null);
    setAnalyzedComplaint(null);
    setAnalysisError(null);
  }

  function handleResetForNew() {
    setComplaint('');
    setAnalysis(null);
    setAnalyzedComplaint(null);
    setAnalysisError(null);
    const textarea = document.getElementById('complaint-textarea');
    textarea?.focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleLoadExample() {
    setComplaint(ASSESSMENT_SAMPLE_COMPLAINT);
    setAnalysisError(null);
    const textarea = document.getElementById('complaint-textarea');
    textarea?.focus();
  }

  function handleSelectHistoryRecord(record: StoredComplaintRecord) {
    setComplaint(record.complaintText);
    setAnalyzedComplaint(record.complaintText);
    setAnalysis(record.analysis);
    setAnalysisError(null);
    setActiveTab('analysis');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleDeleteHistoryRecord(id: string) {
    setHistory(deleteComplaintRecord(id));
  }

  function handleClearHistory() {
    setHistory(clearComplaintHistory());
  }

  function handleCsvUpload(fileName: string, content: string) {
    const parsedCsv = parseCsvString(content);
    if (parsedCsv.rows.length === 0) {
      setAnalysisError(`The uploaded CSV file "${fileName}" appears to be empty.`);
      return;
    }
    setAnalysisError(null);
    setCsvBatch({
      fileName,
      parsedCsv,
      batchKey: Date.now(),
    });
  }

  function handleRecordAnalyzed(complaintText: string, analyzed: ComplaintAnalysis) {
    setHistory(appendComplaintRecord(complaintText, analyzed));
  }

  function handleViewBatchResult(complaintText: string, analyzed: ComplaintAnalysis) {
    setComplaint(complaintText);
    setAnalyzedComplaint(complaintText);
    setAnalysis(analyzed);
    setAnalysisError(null);
  }

  function handleLoadIntoEditor(complaintText: string) {
    setComplaint(complaintText);
    setAnalysisError(null);
    const textarea = document.getElementById('complaint-textarea');
    textarea?.focus();
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                <path d="M8 9h8" />
                <path d="M8 13h5" />
              </svg>
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-slate-900 tracking-tight whitespace-nowrap">
                IntelliComplain
              </h1>
              <p className="text-xs text-slate-500 truncate">
                AI-Powered Complaint Intelligence
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isCheckingHealth ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-slate-500" aria-hidden="true" />
                <span>Checking AI Service</span>
              </span>
            ) : health?.available ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-2.5 py-1 whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>AI Service Available</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void fetchHealth()}
                title={health?.message || 'Retry AI service connection'}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-md px-2.5 py-1 whitespace-nowrap cursor-pointer transition-colors"
              >
                <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
                <span>AI Service Unavailable</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 pb-24 space-y-6">
        {/* Workspace Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Workspace views"
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 border border-slate-200 rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'analysis'}
            onClick={() => setActiveTab('analysis')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'analysis'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Complaint Analysis</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'analytics'}
            onClick={() => setActiveTab('analytics')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Analytics{' '}
              <span className="font-mono tabular-nums text-xs opacity-75">
                ({history.length})
              </span>
            </span>
          </button>
        </div>

        {activeTab === 'analysis' ? (
          <div className="space-y-8">
            <ComplaintInputPanel
              complaint={complaint}
              onComplaintChange={setComplaint}
              onAnalyze={() => void handleAnalyze()}
              onClear={handleClear}
              onCsvUpload={handleCsvUpload}
              isAnalyzing={isAnalyzing}
              error={analysisError}
              hasResults={Boolean(analysis)}
            />

            {csvBatch && (
              <CsvBatchPanel
                key={csvBatch.batchKey}
                fileName={csvBatch.fileName}
                parsedCsv={csvBatch.parsedCsv}
                onClose={() => setCsvBatch(null)}
                onRecordAnalyzed={handleRecordAnalyzed}
                onViewAnalysis={handleViewBatchResult}
                onLoadIntoEditor={handleLoadIntoEditor}
              />
            )}

            <AnalysisDashboard
              analysis={analysis}
              complaintText={analyzedComplaint}
              isAnalyzing={isAnalyzing}
              onLoadExample={handleLoadExample}
              onResetForNew={handleResetForNew}
            />
          </div>
        ) : (
          <AnalyticsDashboard
            records={history}
            onClearHistory={handleClearHistory}
            onDeleteRecord={handleDeleteHistoryRecord}
            onSelectRecord={handleSelectHistoryRecord}
            onGoToAnalysis={() => setActiveTab('analysis')}
          />
        )}
      </main>

      <ComplaintAssistant
        latestComplaint={analyzedComplaint}
        latestAnalysis={analysis}
      />
    </div>
  );
}
