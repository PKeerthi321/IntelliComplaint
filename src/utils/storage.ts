import type { ComplaintAnalysis, StoredComplaintRecord } from '../types/complaint.ts';

const STORAGE_KEY = 'intellicomplain_analysis_history_v1';
const MAX_STORED_RECORDS = 100;

export function loadComplaintHistory(): StoredComplaintRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredComplaintRecord =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as StoredComplaintRecord).id === 'string' &&
        typeof (item as StoredComplaintRecord).complaintText === 'string' &&
        Boolean((item as StoredComplaintRecord).analysis) &&
        Array.isArray((item as StoredComplaintRecord).analysis.issues)
    );
  } catch {
    return [];
  }
}

export function saveComplaintHistory(records: StoredComplaintRecord[]): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(records.slice(-MAX_STORED_RECORDS))
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function appendComplaintRecord(
  complaintText: string,
  analysis: ComplaintAnalysis
): StoredComplaintRecord[] {
  const existing = loadComplaintHistory();
  const nextRecord: StoredComplaintRecord = {
    id: `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    complaintText,
    analysis,
  };
  const updated = [...existing, nextRecord].slice(-MAX_STORED_RECORDS);
  saveComplaintHistory(updated);
  return updated;
}

export function deleteComplaintRecord(id: string): StoredComplaintRecord[] {
  const existing = loadComplaintHistory();
  const updated = existing.filter((record) => record.id !== id);
  saveComplaintHistory(updated);
  return updated;
}

export function clearComplaintHistory(): StoredComplaintRecord[] {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
  return [];
}
