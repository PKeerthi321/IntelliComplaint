import { AlertTriangle, CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import type { ComplaintPriority } from '../types/complaint.ts';

interface PriorityBadgeProps {
  priority: ComplaintPriority;
  size?: 'sm' | 'md';
}

const PRIORITY_STYLES: Record<
  ComplaintPriority,
  {
    container: string;
    swatch: string;
    label: string;
  }
> = {
  Critical: {
    container: 'bg-[#7F1D1D] text-white border-[#450A0A]',
    swatch: 'bg-red-200',
    label: 'Critical',
  },
  High: {
    container: 'bg-red-50 text-red-700 border-red-300',
    swatch: 'bg-red-600',
    label: 'High',
  },
  Medium: {
    container: 'bg-orange-50 text-orange-700 border-orange-300',
    swatch: 'bg-orange-500',
    label: 'Medium',
  },
  Low: {
    container: 'bg-emerald-50 text-emerald-700 border-emerald-300',
    swatch: 'bg-emerald-600',
    label: 'Low',
  },
};

export function PriorityBadge({ priority, size = 'sm' }: PriorityBadgeProps) {
  const style = PRIORITY_STYLES[priority] ?? PRIORITY_STYLES.Medium;
  const padding = size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-xs';

  const Icon =
    priority === 'Critical'
      ? ShieldAlert
      : priority === 'High'
        ? AlertTriangle
        : priority === 'Medium'
          ? Clock
          : CheckCircle2;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium border rounded-md whitespace-nowrap shrink-0 ${padding} ${style.container}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{style.label}</span>
    </span>
  );
}
