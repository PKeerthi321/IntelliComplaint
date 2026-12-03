import { useMemo, useState } from 'react';
import {
  BarChart3,
  Eye,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  ComplaintCategory,
  ComplaintPriority,
  StoredComplaintRecord,
} from '../types/complaint.ts';
import { PriorityBadge } from './PriorityBadge.tsx';

interface AnalyticsDashboardProps {
  records: StoredComplaintRecord[];
  onClearHistory: () => void;
  onDeleteRecord: (id: string) => void;
  onSelectRecord: (record: StoredComplaintRecord) => void;
  onGoToAnalysis: () => void;
}

type TimeGranularity = 'submission' | 'day';

const PRIORITIES: ComplaintPriority[] = ['Critical', 'High', 'Medium', 'Low'];

const PRIORITY_COLORS: Record<ComplaintPriority, string> = {
  Critical: '#7F1D1D',
  High: '#DC2626',
  Medium: '#EA580C',
  Low: '#16A34A',
};

const ALL_CATEGORIES: ComplaintCategory[] = [
  'Payment and Billing',
  'Delivery and Logistics',
  'Product Quality',
  'Returns and Refunds',
  'Customer Support',
  'Account and Technical Issues',
  'Other',
];

const CATEGORY_COLORS: Record<ComplaintCategory, string> = {
  'Payment and Billing': '#1D4ED8',
  'Delivery and Logistics': '#0F766E',
  'Product Quality': '#B45309',
  'Returns and Refunds': '#7C3AED',
  'Customer Support': '#BE123C',
  'Account and Technical Issues': '#334155',
  Other: '#64748B',
};

export function AnalyticsDashboard({
  records,
  onClearHistory,
  onDeleteRecord,
  onSelectRecord,
  onGoToAnalysis,
}: AnalyticsDashboardProps) {
  const [granularity, setGranularity] = useState<TimeGranularity>('submission');
  const [confirmClear, setConfirmClear] = useState(false);

  const metrics = useMemo(() => {
    const totalComplaints = records.length;
    let totalIssues = 0;
    let urgentIssues = 0;
    let reviewFlaggedComplaints = 0;

    const categoryTotals: Record<ComplaintCategory, number> = {
      'Payment and Billing': 0,
      'Delivery and Logistics': 0,
      'Product Quality': 0,
      'Returns and Refunds': 0,
      'Customer Support': 0,
      'Account and Technical Issues': 0,
      Other: 0,
    };

    const priorityTotals: Record<ComplaintPriority, number> = {
      Critical: 0,
      High: 0,
      Medium: 0,
      Low: 0,
    };

    for (const record of records) {
      if (record.analysis.requiresHumanReview) {
        reviewFlaggedComplaints += 1;
      }
      for (const issue of record.analysis.issues) {
        totalIssues += 1;
        categoryTotals[issue.category] = (categoryTotals[issue.category] ?? 0) + 1;
        priorityTotals[issue.priority] = (priorityTotals[issue.priority] ?? 0) + 1;
        if (issue.priority === 'Critical' || issue.priority === 'High') {
          urgentIssues += 1;
        }
      }
    }

    const urgentPct = totalIssues > 0 ? Math.round((urgentIssues / totalIssues) * 100) : 0;
    const reviewPct =
      totalComplaints > 0 ? Math.round((reviewFlaggedComplaints / totalComplaints) * 100) : 0;

    return {
      totalComplaints,
      totalIssues,
      urgentIssues,
      urgentPct,
      reviewFlaggedComplaints,
      reviewPct,
      categoryTotals,
      priorityTotals,
    };
  }, [records]);

  const timeSeriesData = useMemo(() => {
    const sorted = [...records].sort(
      (a, b) =>
        new Date(a.analysis.analyzedAt).getTime() - new Date(b.analysis.analyzedAt).getTime()
    );

    if (granularity === 'submission') {
      return sorted.map((record, index) => {
        const dt = new Date(record.analysis.analyzedAt);
        const timeStr = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const row: Record<string, string | number> = {
          label: `#${index + 1} (${timeStr})`,
          Critical: 0,
          High: 0,
          Medium: 0,
          Low: 0,
        };
        for (const cat of ALL_CATEGORIES) {
          row[cat] = 0;
        }
        for (const issue of record.analysis.issues) {
          row[issue.priority] = Number(row[issue.priority]) + 1;
          row[issue.category] = Number(row[issue.category]) + 1;
        }
        return row;
      });
    }

    const grouped = new Map<string, Record<string, string | number>>();
    for (const record of sorted) {
      const dt = new Date(record.analysis.analyzedAt);
      const dayKey = dt.toISOString().slice(0, 10);
      const dayLabel = dt.toLocaleDateString([], { month: 'short', day: 'numeric' });
      let entry = grouped.get(dayKey);
      if (!entry) {
        entry = {
          label: dayLabel,
          Critical: 0,
          High: 0,
          Medium: 0,
          Low: 0,
        };
        for (const cat of ALL_CATEGORIES) {
          entry[cat] = 0;
        }
        grouped.set(dayKey, entry);
      }
      for (const issue of record.analysis.issues) {
        entry[issue.priority] = Number(entry[issue.priority]) + 1;
        entry[issue.category] = Number(entry[issue.category]) + 1;
      }
    }

    return Array.from(grouped.values());
  }, [records, granularity]);

  const categoryBreakdownData = useMemo(() => {
    return ALL_CATEGORIES.map((category) => ({
      category,
      count: metrics.categoryTotals[category],
      fill: CATEGORY_COLORS[category],
    }))
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [metrics]);

  const activeCategories = useMemo(
    () => ALL_CATEGORIES.filter((cat) => metrics.categoryTotals[cat] > 0),
    [metrics]
  );

  const priorityBreakdownData = useMemo(() => {
    return PRIORITIES.map((priority) => ({
      name: priority,
      value: metrics.priorityTotals[priority],
      color: PRIORITY_COLORS[priority],
    })).filter((item) => item.value > 0);
  }, [metrics]);

  const reversedRecords = useMemo(() => [...records].reverse(), [records]);

  if (records.length === 0) {
    return (
      <section
        aria-label="Analytics empty state"
        className="bg-white border border-slate-200 rounded-xl p-12 text-center"
      >
        <div className="mx-auto w-11 h-11 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 mb-4">
          <BarChart3 className="w-5 h-5" aria-hidden="true" />
        </div>
        <h2 className="text-base font-semibold text-slate-900">
          No Complaint Analytics Recorded Yet
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto mt-1.5 leading-relaxed">
          Each analyzed complaint is saved automatically to your browser&apos;s local storage.
          Run one or more complaint analyses to explore category and priority trends over time.
        </p>
        <div className="mt-5">
          <button
            type="button"
            onClick={onGoToAnalysis}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Go to Complaint Analysis
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="analytics-dashboard-heading" className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2
            id="analytics-dashboard-heading"
            className="text-lg font-semibold text-slate-900 tracking-tight"
          >
            Complaint Analytics
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Category and priority distributions stored locally across{' '}
            <span className="font-mono tabular-nums font-medium text-slate-800">
              {metrics.totalComplaints}
            </span>{' '}
            analyzed {metrics.totalComplaints === 1 ? 'complaint' : 'complaints'}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div
            role="group"
            aria-label="Timeline granularity"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
          >
            <button
              type="button"
              onClick={() => setGranularity('submission')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                granularity === 'submission'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              By Submission
            </button>
            <button
              type="button"
              onClick={() => setGranularity('day')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                granularity === 'day'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              By Day
            </button>
          </div>

          {confirmClear ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClearHistory();
                  setConfirmClear(false);
                }}
                className="px-3 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Confirm Clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-red-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear History</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-Column KPI Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs font-medium text-slate-500">Complaints Analyzed</p>
            <p className="text-3xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5">
              {metrics.totalComplaints}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Total Issues Extracted</p>
            <p className="text-3xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5">
              {metrics.totalIssues}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Critical &amp; High Issues</p>
            <div className="flex items-baseline gap-2 mt-1.5">
              <p className="text-3xl font-semibold text-red-700 font-mono tabular-nums">
                {metrics.urgentIssues}
              </p>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                ({metrics.urgentPct}%)
              </span>
            </div>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Human Review Flagged</p>
            <div className="flex items-baseline gap-2 mt-1.5">
              <p className="text-3xl font-semibold text-slate-900 font-mono tabular-nums">
                {metrics.reviewFlaggedComplaints}
              </p>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                ({metrics.reviewPct}%)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Time-Series Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Priority Levels Over Time */}
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900">
              Priority Levels Over Time
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Issue urgency distribution across{' '}
              {granularity === 'submission' ? 'analyzed submissions' : 'calendar days'}
            </p>
          </div>

          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeSeriesData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickLine={false}
                  axisLine={{ stroke: '#CBD5E1' }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                {PRIORITIES.map((priority) => (
                  <Bar
                    key={priority}
                    dataKey={priority}
                    stackId="priority"
                    fill={PRIORITY_COLORS[priority]}
                    maxBarSize={44}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Complaint Categories Over Time */}
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900">
              Complaint Categories Over Time
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Category mix across{' '}
              {granularity === 'submission' ? 'analyzed submissions' : 'calendar days'}
            </p>
          </div>

          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeSeriesData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickLine={false}
                  axisLine={{ stroke: '#CBD5E1' }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                {activeCategories.map((category) => (
                  <Bar
                    key={category}
                    dataKey={category}
                    stackId="category"
                    fill={CATEGORY_COLORS[category]}
                    maxBarSize={44}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Distribution Breakdown Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Distribution Bar Chart */}
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900">
              Category Volume Distribution
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Total extracted issues grouped by department category
            </p>
          </div>

          {categoryBreakdownData.length === 0 ? (
            <p className="text-sm text-slate-500 py-12 text-center">
              No categorized issues recorded yet.
            </p>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={categoryBreakdownData}
                  margin={{ top: 4, right: 20, left: 12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#475569' }}
                    tickLine={false}
                    axisLine={{ stroke: '#CBD5E1' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={160}
                    tick={{ fontSize: 11, fill: '#334155' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Issues" radius={[0, 4, 4, 0]} maxBarSize={24}>
                    {categoryBreakdownData.map((entry) => (
                      <Cell key={entry.category} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Priority Breakdown Pie + Legend Table */}
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900">
              Overall Priority Distribution
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Share of Critical, High, Medium, and Low issues
            </p>
          </div>

          {priorityBreakdownData.length === 0 ? (
            <p className="text-sm text-slate-500 py-12 text-center">
              No issues recorded yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={priorityBreakdownData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={84}
                      paddingAngle={2}
                    >
                      {priorityBreakdownData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8F0',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-3">
                {PRIORITIES.map((priority) => {
                  const count = metrics.priorityTotals[priority];
                  const pct =
                    metrics.totalIssues > 0
                      ? Math.round((count / metrics.totalIssues) * 100)
                      : 0;
                  return (
                    <div
                      key={priority}
                      className="flex items-center justify-between text-sm border-b border-slate-100 pb-2 last:border-b-0 last:pb-0"
                    >
                      <PriorityBadge priority={priority} />
                      <div className="font-mono tabular-nums text-xs text-slate-700">
                        <span className="font-semibold text-slate-900">{count}</span>{' '}
                        <span className="text-slate-500">({pct}%)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Stored History Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h3 className="text-base font-semibold text-slate-900">
            Stored Complaint History
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {records.length} {records.length === 1 ? 'record' : 'records'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th scope="col" className="py-3 px-4 w-[18%]">
                  Analyzed At
                </th>
                <th scope="col" className="py-3 px-4 w-[38%]">
                  Complaint Excerpt
                </th>
                <th scope="col" className="py-3 px-4 w-[10%] text-right">
                  Issues
                </th>
                <th scope="col" className="py-3 px-4 w-[14%]">
                  Urgency
                </th>
                <th scope="col" className="py-3 px-4 w-[20%] text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {reversedRecords.map((record) => {
                const dt = new Date(record.analysis.analyzedAt);
                return (
                  <tr key={record.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 align-top text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {dt.toLocaleDateString([], { month: 'short', day: 'numeric' })}{' '}
                      {dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-3 px-4 align-top text-slate-800">
                      <p className="line-clamp-2 leading-relaxed">{record.complaintText}</p>
                    </td>
                    <td className="py-3 px-4 align-top text-right font-mono tabular-nums font-medium text-slate-900">
                      {record.analysis.totalIssues}
                    </td>
                    <td className="py-3 px-4 align-top">
                      <PriorityBadge priority={record.analysis.overallUrgency} />
                    </td>
                    <td className="py-3 px-4 align-top text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectRecord(record)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecord(record.id)}
                          aria-label="Delete stored complaint"
                          className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
