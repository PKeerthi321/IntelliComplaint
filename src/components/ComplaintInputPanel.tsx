import { useRef } from 'react';
import {
  AlertCircle,
  Download,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { ASSESSMENT_SAMPLE_COMPLAINT, COMPLAINT_PRESETS } from '../data/sampleComplaints.ts';
import { SAMPLE_UPLOAD_CSV } from '../utils/csvImport.ts';

interface ComplaintInputPanelProps {
  complaint: string;
  onComplaintChange: (value: string) => void;
  onAnalyze: () => void;
  onClear: () => void;
  onCsvUpload: (fileName: string, content: string) => void;
  isAnalyzing: boolean;
  error: string | null;
  hasResults: boolean;
}

export function ComplaintInputPanel({
  complaint,
  onComplaintChange,
  onAnalyze,
  onClear,
  onCsvUpload,
  isAnalyzing,
  error,
  hasResults,
}: ComplaintInputPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const charCount = complaint.length;
  const isEmpty = complaint.trim().length === 0;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      onCsvUpload(file.name, content);
    } finally {
      e.target.value = '';
    }
  }

  function handleDownloadSampleCsv() {
    const blob = new Blob([SAMPLE_UPLOAD_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'sample-complaints.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <section
      aria-labelledby="complaint-intake-heading"
      className="bg-white border border-slate-200 rounded-xl p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2
            id="complaint-intake-heading"
            className="text-lg font-semibold text-slate-900 tracking-tight"
          >
            Complaint Intake
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Enter a natural-language customer complaint to extract distinct issues, assign priority,
            and route to the right team.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {COMPLAINT_PRESETS.filter((p) => p.id !== 'sample').map((preset) => {
            const isActive = complaint.trim() === preset.text;
            return (
              <button
                key={preset.id}
                type="button"
                title={preset.description}
                disabled={isAnalyzing}
                onClick={() => onComplaintChange(preset.text)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                  isActive
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between mb-2">
          <label
            htmlFor="complaint-textarea"
            className="text-sm font-medium text-slate-800"
          >
            Customer Complaint Text
          </label>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {charCount.toLocaleString()} / 10,000 chars
          </span>
        </div>

        <textarea
          id="complaint-textarea"
          rows={5}
          value={complaint}
          onChange={(e) => onComplaintChange(e.target.value)}
          disabled={isAnalyzing}
          placeholder="Paste or type a customer complaint here (e.g., billing issues, delivery delays, damaged items, unresponsive support)..."
          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 disabled:bg-slate-50 disabled:text-slate-500 transition-colors"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
          <div>
            <p className="font-medium text-red-900">Analysis failed</p>
            <p className="text-red-700 mt-0.5">{error}</p>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onAnalyze}
            disabled={isAnalyzing || isEmpty}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Analyzing Complaint...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Analyze Complaint</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onComplaintChange(ASSESSMENT_SAMPLE_COMPLAINT)}
            disabled={isAnalyzing}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Example Complaint</span>
          </button>

          <button
            type="button"
            onClick={onClear}
            disabled={isAnalyzing || (isEmpty && !hasResults)}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Clear</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => void handleFileChange(e)}
            className="sr-only"
            aria-label="Upload complaints CSV file"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isAnalyzing}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-slate-600" aria-hidden="true" />
            <span>Upload CSV</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleDownloadSampleCsv}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Sample CSV</span>
        </button>
      </div>
    </section>
  );
}
