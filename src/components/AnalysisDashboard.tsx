import {
  AlertTriangle,
  Building2,
  ClipboardList,
  Download,
  FileSearch,
  HelpCircle,
  PlusCircle,
  UserCheck,
} from 'lucide-react';
import type { ComplaintAnalysis } from '../types/complaint.ts';
import { downloadAnalysisCsvReport } from '../utils/csvExport.ts';
import { PriorityBadge } from './PriorityBadge.tsx';

interface AnalysisDashboardProps {
  analysis: ComplaintAnalysis | null;
  complaintText?: string | null;
  isAnalyzing: boolean;
  onLoadExample: () => void;
  onResetForNew: () => void;
}

export function AnalysisDashboard({
  analysis,
  complaintText,
  isAnalyzing,
  onLoadExample,
  onResetForNew,
}: AnalysisDashboardProps) {
  if (isAnalyzing) {
    return (
      <section aria-label="Analyzing complaint" className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pb-6 border-b border-slate-100">
            <div className="space-y-2">
              <div className="h-3 w-28 bg-slate-200 rounded" />
              <div className="h-8 w-16 bg-slate-200 rounded" />
            </div>
            <div className="space-y-2">
              <div className="h-3 w-28 bg-slate-200 rounded" />
              <div className="h-8 w-24 bg-slate-200 rounded" />
            </div>
            <div className="space-y-2">
              <div className="h-3 w-28 bg-slate-200 rounded" />
              <div className="h-8 w-36 bg-slate-200 rounded" />
            </div>
          </div>
          <div className="pt-5 space-y-2">
            <div className="h-3 w-36 bg-slate-200 rounded" />
            <div className="h-4 w-full bg-slate-200 rounded" />
            <div className="h-4 w-3/4 bg-slate-200 rounded" />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[1, 2].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 animate-pulse"
            >
              <div className="flex items-center justify-between">
                <div className="h-4 w-48 bg-slate-200 rounded" />
                <div className="h-6 w-16 bg-slate-200 rounded" />
              </div>
              <div className="h-3 w-64 bg-slate-200 rounded" />
              <div className="h-12 w-full bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (!analysis) {
    return (
      <section
        aria-label="Empty results state"
        className="bg-white border border-slate-200 rounded-xl p-10 text-center"
      >
        <div className="mx-auto w-11 h-11 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 mb-4">
          <FileSearch className="w-5 h-5" aria-hidden="true" />
        </div>
        <h3 className="text-base font-semibold text-slate-900">
          No Complaint Analysis Yet
        </h3>
        <p className="text-sm text-slate-600 max-w-md mx-auto mt-1.5 leading-relaxed">
          Submit a customer complaint above to generate issue-by-issue classification, priority
          scoring, department routing, and actionable support recommendations.
        </p>
        <div className="mt-5">
          <button
            type="button"
            onClick={onLoadExample}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Load Example Complaint
          </button>
        </div>
      </section>
    );
  }

  const humanReviewCount = analysis.issues.filter((i) => i.requiresHumanReview).length;

  return (
    <section aria-labelledby="results-dashboard-heading" className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2
            id="results-dashboard-heading"
            className="text-lg font-semibold text-slate-900 tracking-tight"
          >
            Analysis Results
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
            Analyzed {new Date(analysis.analyzedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => downloadAnalysisCsvReport(analysis, complaintText)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-600" aria-hidden="true" />
            <span>Download Report</span>
          </button>

          <button
            type="button"
            onClick={onResetForNew}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            <span>Submit Another Complaint</span>
          </button>
        </div>
      </div>

      {/* Summary Statistics & Overview */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pb-6 border-b border-slate-100">
          <div>
            <p className="text-xs font-medium text-slate-500">Total Issues Detected</p>
            <p className="text-3xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5">
              {analysis.totalIssues}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">Overall Urgency</p>
            <div className="mt-2">
              <PriorityBadge priority={analysis.overallUrgency} size="md" />
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">Triage Status</p>
            <div className="mt-2 flex items-center gap-2 text-sm font-medium">
              {analysis.requiresHumanReview ? (
                <span className="inline-flex items-center gap-1.5 text-amber-800">
                  <UserCheck className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                  <span>
                    Human Review Required
                    {humanReviewCount > 0 ? ` (${humanReviewCount} flagged)` : ''}
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-slate-800">
                  <ClipboardList className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                  <span>Ready for Department Routing</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="pt-5 space-y-4">
          <div>
            <h3 className="text-xs font-semibold text-slate-500 tracking-wide">
              Overall Complaint Summary
            </h3>
            <p className="text-sm text-slate-800 leading-relaxed mt-1.5">
              {analysis.overallSummary}
            </p>
          </div>

          {analysis.requiresHumanReview && analysis.humanReviewReason && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-950">
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="w-4 h-4 mt-0.5 text-amber-700 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium">Human Review Advisory</p>
                  <p className="text-amber-900 mt-0.5">{analysis.humanReviewReason}</p>
                </div>
              </div>
            </div>
          )}

          {analysis.clarificationQuestions.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
              <div className="flex items-start gap-2.5">
                <HelpCircle
                  className="w-4 h-4 mt-0.5 text-slate-600 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium text-slate-900">
                    Suggested Clarification Questions for Customer
                  </p>
                  <ul className="mt-1.5 space-y-1 text-slate-700 list-disc list-inside">
                    {analysis.clarificationQuestions.map((question, idx) => (
                      <li key={idx}>{question}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Individual Issue Cards */}
      {analysis.issues.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h3 className="text-base font-semibold text-slate-900">
              Identified Issues ({analysis.issues.length})
            </h3>
            <span className="text-xs text-slate-500">
              Each distinct issue is routed and prioritized independently
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {analysis.issues.map((issue) => (
              <article
                key={issue.issueId}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="text-base font-semibold text-slate-900 leading-snug">
                        {issue.normalizedDescription}
                      </h4>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mt-1">
                        <span className="font-mono tabular-nums text-slate-700 font-medium">
                          {issue.issueId}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-700 font-medium">{issue.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {issue.confidenceScore}% confidence
                        </span>
                      </div>
                    </div>

                    <PriorityBadge priority={issue.priority} />
                  </div>

                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-md px-3 py-2 italic">
                    &ldquo;{issue.originalDescription}&rdquo;
                  </p>

                  <dl className="space-y-2.5 text-sm">
                    <div>
                      <dt className="text-xs font-medium text-slate-500">
                        Reason for Assigned Priority
                      </dt>
                      <dd className="text-slate-800 mt-0.5 leading-relaxed">
                        {issue.priorityReason}
                      </dd>
                    </div>

                    <div>
                      <dt className="text-xs font-medium text-slate-500">Recommended Action</dt>
                      <dd className="text-slate-900 font-medium mt-0.5 leading-relaxed">
                        {issue.recommendedAction}
                      </dd>
                    </div>

                    {issue.missingInformation.length > 0 && (
                      <div>
                        <dt className="text-xs font-medium text-slate-500">
                          Missing Information
                        </dt>
                        <dd className="text-slate-700 text-xs mt-1">
                          {issue.missingInformation.join(' · ')}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                    <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                    <span>{issue.recommendedDepartment}</span>
                  </div>

                  {issue.requiresHumanReview && (
                    <span className="inline-flex items-center gap-1 font-medium text-amber-800">
                      <UserCheck className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                      <span>Human Review Flagged</span>
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Structured Results Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h3 className="text-base font-semibold text-slate-900">
            Structured Routing Table
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {analysis.issues.length} {analysis.issues.length === 1 ? 'row' : 'rows'}
          </span>
        </div>

        {analysis.issues.length === 0 ? (
          <div className="px-6 py-8 text-sm text-slate-600 text-center">
            No distinct actionable issues were extracted from this text. Review the advisory note
            above or clarify the customer complaint.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th scope="col" className="py-3 px-4 w-[24%]">
                    Issue
                  </th>
                  <th scope="col" className="py-3 px-4 w-[17%]">
                    Category
                  </th>
                  <th scope="col" className="py-3 px-4 w-[12%]">
                    Priority
                  </th>
                  <th scope="col" className="py-3 px-4 w-[18%]">
                    Department
                  </th>
                  <th scope="col" className="py-3 px-4 w-[29%]">
                    Recommended Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {analysis.issues.map((issue) => (
                  <tr key={issue.issueId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-medium text-slate-900">
                        {issue.normalizedDescription}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                        {issue.issueId}
                        {issue.requiresHumanReview ? ' · Review required' : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-slate-700">{issue.category}</td>
                    <td className="py-3.5 px-4 align-top">
                      <PriorityBadge priority={issue.priority} />
                    </td>
                    <td className="py-3.5 px-4 align-top text-slate-800 font-medium">
                      {issue.recommendedDepartment}
                    </td>
                    <td className="py-3.5 px-4 align-top text-slate-700 leading-relaxed">
                      {issue.recommendedAction}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
