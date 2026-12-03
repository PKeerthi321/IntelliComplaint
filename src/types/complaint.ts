export type ComplaintCategory =
  | 'Payment and Billing'
  | 'Delivery and Logistics'
  | 'Product Quality'
  | 'Returns and Refunds'
  | 'Customer Support'
  | 'Account and Technical Issues'
  | 'Other';

export type ComplaintPriority = 'Critical' | 'High' | 'Medium' | 'Low';

export type RecommendedDepartment =
  | 'Billing Department'
  | 'Logistics Department'
  | 'Product Support'
  | 'Returns and Refunds Team'
  | 'Customer Support Team'
  | 'Technical Support'
  | 'General Support';

export interface ComplaintIssue {
  issueId: string;
  originalDescription: string;
  normalizedDescription: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  priorityReason: string;
  recommendedDepartment: RecommendedDepartment;
  recommendedAction: string;
  confidenceScore: number;
  missingInformation: string[];
  requiresHumanReview: boolean;
}

export interface ComplaintAnalysis {
  totalIssues: number;
  overallSummary: string;
  overallUrgency: ComplaintPriority;
  requiresHumanReview: boolean;
  humanReviewReason: string | null;
  clarificationQuestions: string[];
  issues: ComplaintIssue[];
  analyzedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface HealthStatus {
  available: boolean;
  model: string;
  message: string;
}

export interface StoredComplaintRecord {
  id: string;
  complaintText: string;
  analysis: ComplaintAnalysis;
}

