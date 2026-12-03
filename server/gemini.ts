import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  ChatMessage,
  ComplaintAnalysis,
  ComplaintCategory,
  ComplaintIssue,
  ComplaintPriority,
  RecommendedDepartment,
} from '../src/types/complaint.ts';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

const DEPARTMENT_MAP: Record<ComplaintCategory, RecommendedDepartment> = {
  'Payment and Billing': 'Billing Department',
  'Delivery and Logistics': 'Logistics Department',
  'Product Quality': 'Product Support',
  'Returns and Refunds': 'Returns and Refunds Team',
  'Customer Support': 'Customer Support Team',
  'Account and Technical Issues': 'Technical Support',
  Other: 'General Support',
};

const VALID_CATEGORIES = new Set<ComplaintCategory>([
  'Payment and Billing',
  'Delivery and Logistics',
  'Product Quality',
  'Returns and Refunds',
  'Customer Support',
  'Account and Technical Issues',
  'Other',
]);

const VALID_PRIORITIES = new Set<ComplaintPriority>([
  'Critical',
  'High',
  'Medium',
  'Low',
]);

const PRIORITY_RANK: Record<ComplaintPriority, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

function getApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

function createAiClient(): GoogleGenAI {
  const apiKey = getApiKey();
  if (!apiKey) {
    const err = new Error(
      'AI service is not configured. Please verify GEMINI_API_KEY in Settings > Secrets.'
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function getServiceHealth(): { available: boolean; model: string; message: string } {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      available: false,
      model: PRIMARY_MODEL,
      message: 'AI service unavailable: API key is not configured.',
    };
  }
  return {
    available: true,
    model: PRIMARY_MODEL,
    message: 'AI service ready',
  };
}

function isRetryableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const errObj = error as { status?: number; code?: number; message?: string };
  const status = errObj.status ?? errObj.code;
  if (status === 429 || (typeof status === 'number' && status >= 500)) {
    return true;
  }
  const msg = (errObj.message || '').toLowerCase();
  return (
    msg.includes('fetch failed') ||
    msg.includes('network') ||
    msg.includes('timeout') ||
    msg.includes('econnreset') ||
    msg.includes('unavailable') ||
    msg.includes('high demand')
  );
}

function isHighDemandOrUnavailable(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const errObj = error as { status?: number; code?: number; message?: string };
  const status = errObj.status ?? errObj.code;
  const msg = (errObj.message || '').toLowerCase();
  return (
    status === 503 ||
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand')
  );
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < maxRetries && isRetryableError(error)) {
        const delayMs = 700 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

function extractReadableMessage(rawMsg: string): string {
  const trimmed = rawMsg.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { message?: string };
        message?: string;
      };
      if (parsed?.error?.message) return parsed.error.message;
      if (parsed?.message) return parsed.message;
    } catch {
      // keep original string if not valid JSON
    }
  }
  return trimmed;
}

export function formatGeminiError(error: unknown): { statusCode: number; message: string } {
  if (error && typeof error === 'object') {
    const err = error as { statusCode?: number; status?: number; message?: string };
    const rawMsg =
      err.message || 'An unexpected error occurred while contacting the AI service.';
    const readable = extractReadableMessage(rawMsg);
    const lower = readable.toLowerCase();

    if (err.statusCode === 503 && lower.includes('not configured')) {
      return { statusCode: 503, message: readable };
    }
    if (
      err.status === 400 &&
      (lower.includes('api_key_invalid') || lower.includes('api key'))
    ) {
      return {
        statusCode: 503,
        message: 'Invalid Gemini API key. Please check your key in Settings > Secrets.',
      };
    }
    if (err.status === 403 || lower.includes('permission_denied')) {
      return {
        statusCode: 503,
        message:
          'Permission denied by Gemini API. Please check your API key in Settings > Secrets.',
      };
    }
    if (err.status === 429 || lower.includes('resource_exhausted')) {
      return {
        statusCode: 429,
        message:
          'AI service rate limit or quota exceeded. Please wait a moment and try again.',
      };
    }
    if (err.status === 503 || lower.includes('unavailable') || lower.includes('high demand')) {
      return {
        statusCode: 503,
        message:
          'The Gemini AI service is temporarily experiencing high demand. Please try again in a moment.',
      };
    }
    if (err.status === 404 || lower.includes('not_found')) {
      return {
        statusCode: 502,
        message: 'Configured Gemini model is currently unavailable.',
      };
    }
    return { statusCode: err.statusCode ?? 502, message: readable };
  }
  return {
    statusCode: 502,
    message: 'Unable to reach the AI analysis service. Please try again.',
  };
}

const ANALYSIS_SYSTEM_INSTRUCTION = `You are IntelliComplain, an expert e-commerce customer complaint analysis engine for a customer support operations team.

Your task is to read a customer complaint in natural language and return a rigorous, accurate structured JSON analysis.

CRITICAL ANALYSIS RULES:
1. Independent Multi-Issue Extraction:
   - Identify EVERY distinct issue mentioned in the complaint independently, even when multiple issues appear in the same sentence.
   - Do NOT merge unrelated issues (e.g., duplicate charge, missing delivery, and unanswered support emails are 3 separate issues).
   - Do NOT create duplicate issues for the same problem.
   - Sequential Issue IDs: ISS-001, ISS-002, ISS-003, etc.

2. Negation, Context & Hypothetical Filtering:
   - Handle negation accurately! If a customer says "My payment was successful and I was charged only once, but my order is delayed", do NOT report a payment issue or duplicate charge. Only report the delayed order.
   - Distinguish actual experienced problems from hypothetical statements, positive remarks, or background context (e.g., "I ordered a laptop last week" is context, not an issue by itself unless paired with non-delivery/delay).
   - Understand synonyms and natural phrasing (e.g., "charged twice" / "deducted twice" = duplicate payment; "never showed up" / "hasn't arrived" = missing or undelivered order; "ghosting my emails" / "nobody is replying" = unresponsive customer support).

3. Strict Anti-Hallucination & Grounding:
   - NEVER invent facts, order numbers, dates, dollar amounts, days delayed, tracking statuses, or causes not stated by the customer.
   - If the customer says an order is delayed without specifying how many days, say the duration is unspecified—do not invent a number of days.
   - List missing details that support staff would need (e.g., order ID, transaction reference, email thread/ticket ID, photos of damage) in missingInformation.

4. Allowed Categories (use exact strings):
   - "Payment and Billing"
   - "Delivery and Logistics"
   - "Product Quality"
   - "Returns and Refunds"
   - "Customer Support"
   - "Account and Technical Issues"
   - "Other"

5. Department Routing (MUST match category strictly):
   - "Payment and Billing" -> "Billing Department"
   - "Delivery and Logistics" -> "Logistics Department"
   - "Product Quality" -> "Product Support"
   - "Returns and Refunds" -> "Returns and Refunds Team"
   - "Customer Support" -> "Customer Support Team"
   - "Account and Technical Issues" -> "Technical Support"
   - "Other" -> "General Support"

6. Priority Guidelines (use exact strings: "Critical", "High", "Medium", "Low"):
   - "Critical": Suspected fraud, unauthorized transactions, account compromise/hack, serious security or safety incidents, or situations requiring immediate escalation.
   - "High": Duplicate payments or significant financial loss, missing/undelivered orders or serious delivery failures, damaged or defective products, or urgent/long-pending refund or replacement issues (e.g., pending for weeks).
   - "Medium": Unanswered customer support requests, delayed support responses, shipping delays without total loss, or routine unresolved complaints.
   - "Low": General enquiries, non-urgent requests, feedback, or minor informational issues.
   - Do NOT inflate priorities unnecessarily. Base urgency strictly on the actual facts and customer impact stated.
   - Always explain clearly in priorityReason WHY the issue received that priority.

7. Ambiguity & Human Review:
   - If the input is too vague, ambiguous, contradictory, or has no clear actionable complaint (or confidenceScore < 70, or category is "Other"), set requiresHumanReview to true on that issue and/or overall, and populate clarificationQuestions with helpful questions for the customer.
   - If the text contains zero actual complaints (e.g., pure compliment or unrelated nonsense), return an empty issues array, set requiresHumanReview to true, explain in humanReviewReason, and ask clarifying questions.

8. Actionability:
   - Provide specific, practical next steps for support agents in recommendedAction (e.g., "Verify duplicate transaction and investigate refund eligibility", "Check shipment tracking and delivery status", "Review support communication history and arrange a response"). Never claim an action has already been taken.`;

const ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    overallSummary: {
      type: Type.STRING,
      description: 'Concise 1-2 sentence factual summary of the complaint based only on stated facts.',
    },
    overallUrgency: {
      type: Type.STRING,
      enum: ['Critical', 'High', 'Medium', 'Low'],
      description: 'Highest or overall urgency level justified by the detected issues.',
    },
    requiresHumanReview: {
      type: Type.BOOLEAN,
      description: 'True if any issue is ambiguous, low-confidence, categorized as Other, or lacks actionable details.',
    },
    humanReviewReason: {
      type: Type.STRING,
      nullable: true,
      description: 'Brief explanation if human review is needed, otherwise null.',
    },
    clarificationQuestions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Specific questions to ask the customer if details are ambiguous or missing.',
    },
    issues: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          issueId: {
            type: Type.STRING,
            description: 'Sequential identifier such as ISS-001, ISS-002.',
          },
          originalDescription: {
            type: Type.STRING,
            description: 'Faithful phrase or clause from the customer complaint describing this specific issue.',
          },
          normalizedDescription: {
            type: Type.STRING,
            description: 'Clear, standardized problem statement without invented details.',
          },
          category: {
            type: Type.STRING,
            enum: [
              'Payment and Billing',
              'Delivery and Logistics',
              'Product Quality',
              'Returns and Refunds',
              'Customer Support',
              'Account and Technical Issues',
              'Other',
            ],
          },
          priority: {
            type: Type.STRING,
            enum: ['Critical', 'High', 'Medium', 'Low'],
          },
          priorityReason: {
            type: Type.STRING,
            description: 'Clear justification tying stated customer facts to the assigned priority.',
          },
          recommendedDepartment: {
            type: Type.STRING,
            enum: [
              'Billing Department',
              'Logistics Department',
              'Product Support',
              'Returns and Refunds Team',
              'Customer Support Team',
              'Technical Support',
              'General Support',
            ],
          },
          recommendedAction: {
            type: Type.STRING,
            description: 'Concrete next step for the support team.',
          },
          confidenceScore: {
            type: Type.INTEGER,
            description: 'Confidence score from 0 to 100.',
          },
          missingInformation: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'List of missing details helpful for resolution (e.g., Order ID, Transaction ID).',
          },
          requiresHumanReview: {
            type: Type.BOOLEAN,
            description: 'True if this issue is ambiguous or confidenceScore < 70.',
          },
        },
        required: [
          'issueId',
          'originalDescription',
          'normalizedDescription',
          'category',
          'priority',
          'priorityReason',
          'recommendedDepartment',
          'recommendedAction',
          'confidenceScore',
          'missingInformation',
          'requiresHumanReview',
        ],
      },
    },
  },
  required: [
    'overallSummary',
    'overallUrgency',
    'requiresHumanReview',
    'clarificationQuestions',
    'issues',
  ],
};

export async function analyzeComplaintWithGemini(
  complaintText: string
): Promise<ComplaintAnalysis> {
  const ai = createAiClient();

  const runAnalysis = (model: string, useThinking: boolean) =>
    ai.models.generateContent({
      model,
      contents: `Analyze the following customer complaint and extract all distinct issues:\n\n"""\n${complaintText.trim()}\n"""`,
      config: {
        systemInstruction: ANALYSIS_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: ANALYSIS_RESPONSE_SCHEMA,
        ...(useThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM } } : {}),
      },
    });

  let response;
  try {
    response = await withRetry(() => runAnalysis(PRIMARY_MODEL, true), 1);
  } catch (err) {
    if (isHighDemandOrUnavailable(err)) {
      response = await withRetry(() => runAnalysis(FALLBACK_MODEL, false), 1);
    } else {
      throw err;
    }
  }

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('The AI service returned an empty analysis response.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new Error('The AI service returned malformed JSON. Please retry.');
  }

  const rawIssues = Array.isArray(parsed.issues) ? parsed.issues : [];

  const normalizedIssues: ComplaintIssue[] = rawIssues.map((item, idx) => {
    const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const rawCategory = String(rec.category ?? 'Other') as ComplaintCategory;
    const category: ComplaintCategory = VALID_CATEGORIES.has(rawCategory)
      ? rawCategory
      : 'Other';

    const rawPriority = String(rec.priority ?? 'Medium') as ComplaintPriority;
    const priority: ComplaintPriority = VALID_PRIORITIES.has(rawPriority)
      ? rawPriority
      : 'Medium';

    const numericConfidence = Number(rec.confidenceScore);
    const confidenceScore = Number.isFinite(numericConfidence)
      ? Math.max(0, Math.min(100, Math.round(numericConfidence)))
      : 50;

    const missingInformation = Array.isArray(rec.missingInformation)
      ? rec.missingInformation.map((m) => String(m).trim()).filter(Boolean)
      : [];

    const requiresHumanReview =
      Boolean(rec.requiresHumanReview) || confidenceScore < 70 || category === 'Other';

    const issueId =
      typeof rec.issueId === 'string' && rec.issueId.trim()
        ? rec.issueId.trim()
        : `ISS-${String(idx + 1).padStart(3, '0')}`;

    return {
      issueId,
      originalDescription: String(rec.originalDescription ?? '').trim() || 'Unspecified issue',
      normalizedDescription:
        String(rec.normalizedDescription ?? '').trim() || 'Unspecified issue',
      category,
      priority,
      priorityReason:
        String(rec.priorityReason ?? '').trim() ||
        'Assigned based on stated customer impact.',
      recommendedDepartment: DEPARTMENT_MAP[category],
      recommendedAction:
        String(rec.recommendedAction ?? '').trim() ||
        'Review customer details and follow standard resolution workflow.',
      confidenceScore,
      missingInformation,
      requiresHumanReview,
    };
  });

  const highestIssuePriority = normalizedIssues.reduce<ComplaintPriority>((highest, issue) => {
    return PRIORITY_RANK[issue.priority] > PRIORITY_RANK[highest] ? issue.priority : highest;
  }, 'Low');

  const rawOverallUrgency = String(parsed.overallUrgency ?? highestIssuePriority) as ComplaintPriority;
  const overallUrgency: ComplaintPriority =
    normalizedIssues.length === 0
      ? 'Low'
      : VALID_PRIORITIES.has(rawOverallUrgency) &&
          PRIORITY_RANK[rawOverallUrgency] >= PRIORITY_RANK[highestIssuePriority]
        ? rawOverallUrgency
        : highestIssuePriority;

  const anyIssueNeedsReview = normalizedIssues.some((i) => i.requiresHumanReview);
  const requiresHumanReview =
    Boolean(parsed.requiresHumanReview) ||
    anyIssueNeedsReview ||
    normalizedIssues.length === 0;

  const clarificationQuestions = Array.isArray(parsed.clarificationQuestions)
    ? parsed.clarificationQuestions.map((q) => String(q).trim()).filter(Boolean)
    : [];

  let humanReviewReason: string | null =
    typeof parsed.humanReviewReason === 'string' && parsed.humanReviewReason.trim()
      ? parsed.humanReviewReason.trim()
      : null;

  if (requiresHumanReview && !humanReviewReason) {
    humanReviewReason =
      normalizedIssues.length === 0
        ? 'No clear actionable complaint issue was detected; human verification recommended.'
        : 'One or more issues have low classification confidence or require additional context.';
  }

  return {
    totalIssues: normalizedIssues.length,
    overallSummary:
      String(parsed.overallSummary ?? '').trim() ||
      'Complaint analyzed based on customer-provided details.',
    overallUrgency,
    requiresHumanReview,
    humanReviewReason,
    clarificationQuestions,
    issues: normalizedIssues,
    analyzedAt: new Date().toISOString(),
  };
}

const CHATBOT_SYSTEM_INSTRUCTION = `You are Complaint Assistant, the built-in AI assistant inside IntelliComplain – Intelligent Complaint Management System for an e-commerce customer support team.

CAPABILITIES:
1. Explain how the IntelliComplain complaint analysis system works (multi-issue extraction, categorization, priority scoring, department routing, human review flagging).
2. Help customers or agents write clearer, more complete complaints.
3. Explain the 7 allowed categories (Payment and Billing, Delivery and Logistics, Product Quality, Returns and Refunds, Customer Support, Account and Technical Issues, Other) and 4 priority levels (Critical, High, Medium, Low) along with department routing.
4. Explain why a particular analyzed issue received its priority and department recommendation.
5. Suggest what additional information (e.g., order ID, transaction reference, dates, photos) the customer should provide.
6. Answer questions about the most recently analyzed complaint and help support staff understand recommended next actions.

STRICT GROUNDING & HONESTY RULES:
- Always clearly distinguish between:
  (a) Facts explicitly stated by the customer in the complaint,
  (b) AI-generated analysis and recommendations, and
  (c) Information that remains unknown or unavailable.
- NEVER fabricate order status, tracking numbers, refund completion, payment confirmation, delivery updates, SLA timelines, or company policies.
- NEVER claim that an actual refund, replacement, email, or escalation has been processed or sent.
- If the user asks for live order lookup, account records, or company-specific policy details not present in the context, clearly state that this application does not have access to live order databases or internal company systems and only analyzes the submitted complaint text.
- Keep responses concise, structured, helpful, and directly grounded in the provided context.`;

export async function chatWithAssistantGemini(params: {
  message: string;
  history: ChatMessage[];
  latestComplaint: string | null;
  latestAnalysis: ComplaintAnalysis | null;
}): Promise<string> {
  const ai = createAiClient();
  const { message, history, latestComplaint, latestAnalysis } = params;

  const contextBlock =
    latestComplaint && latestAnalysis
      ? `CURRENTLY ANALYZED COMPLAINT CONTEXT:
Customer Complaint Text (Explicitly Stated by Customer):
"""
${latestComplaint}
"""

Structured AI Analysis Output (AI-Generated):
${JSON.stringify(latestAnalysis, null, 2)}`
      : `CURRENTLY ANALYZED COMPLAINT CONTEXT:
No complaint has been analyzed yet in the current session.`;

  const systemInstruction = `${CHATBOT_SYSTEM_INSTRUCTION}\n\n${contextBlock}`;

  const recentHistory = history.slice(-12).map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  const runChat = async (model: string, useThinking: boolean) => {
    const chat = ai.chats.create({
      model,
      history: recentHistory,
      config: {
        systemInstruction,
        ...(useThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
      },
    });

    return chat.sendMessage({
      message: message.trim(),
    });
  };

  let response;
  try {
    response = await withRetry(() => runChat(PRIMARY_MODEL, true), 1);
  } catch (err) {
    if (isHighDemandOrUnavailable(err)) {
      response = await withRetry(() => runChat(FALLBACK_MODEL, false), 1);
    } else {
      throw err;
    }
  }

  const reply = response.text?.trim();
  if (!reply) {
    throw new Error('Complaint Assistant did not return a response.');
  }
  return reply;
}
