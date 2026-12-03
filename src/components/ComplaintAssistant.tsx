import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import type { ChatMessage, ComplaintAnalysis } from '../types/complaint.ts';

interface ComplaintAssistantProps {
  latestComplaint: string | null;
  latestAnalysis: ComplaintAnalysis | null;
}

const GENERAL_PROMPTS = [
  'How does IntelliComplain analyze complaints?',
  'Explain the priority levels and routing rules.',
  'How can a customer write a clearer complaint?',
];

const CONTEXT_PROMPTS = [
  'Why were these priorities assigned?',
  'What additional information should we request?',
  'Explain the recommended next actions for staff.',
];

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono text-xs bg-slate-100 text-slate-800 px-1 py-0.5 rounded"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedAssistantMessage({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-slate-800">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1" />;
        }
        if (trimmed === '---' || trimmed === '***') {
          return <hr key={idx} className="border-slate-200 my-2" />;
        }
        if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
          const headingText = trimmed.replace(/^#{2,3}\s+/, '');
          return (
            <h4 key={idx} className="font-semibold text-slate-900 text-sm pt-1">
              {renderInlineBold(headingText)}
            </h4>
          );
        }
        if (/^[-*]\s+/.test(trimmed)) {
          const itemText = trimmed.replace(/^[-*]\s+/, '');
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-slate-400 select-none mt-0.5" aria-hidden="true">
                •
              </span>
              <span className="flex-1">{renderInlineBold(itemText)}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

export function ComplaintAssistant({
  latestComplaint,
  latestAnalysis,
}: ComplaintAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => inputRef.current?.focus(), 80);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  async function sendMessage(textToSend?: string) {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed || isLoading) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);
    if (!textToSend) {
      setInput('');
    }
    setError(null);
    setIsLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages,
          latestComplaint,
          latestAnalysis,
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Unable to get a response from Complaint Assistant.');
      }

      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to reach Complaint Assistant. Please try again.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void sendMessage();
  }

  const quickPrompts = latestAnalysis ? CONTEXT_PROMPTS : GENERAL_PROMPTS;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      {isOpen && (
        <div
          role="dialog"
          aria-label="Complaint Assistant chat panel"
          className="mb-3 w-[calc(100vw-2rem)] sm:w-[410px] h-[540px] max-h-[78vh] bg-white border border-slate-200 rounded-xl shadow-xl flex flex-col overflow-hidden"
        >
          {/* Chat Header */}
          <div className="px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold tracking-tight truncate">
                Complaint Assistant
              </h3>
              <p className="text-xs text-slate-300 truncate mt-0.5">
                {latestAnalysis
                  ? `Context: ${latestAnalysis.totalIssues} analyzed ${
                      latestAnalysis.totalIssues === 1 ? 'issue' : 'issues'
                    } (${latestAnalysis.overallUrgency})`
                  : 'Ask about complaint triage, categories, or drafting'}
              </p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setError(null);
                  }}
                  title="Clear chat history"
                  aria-label="Clear chat history"
                  className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close Complaint Assistant"
                className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Message History */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-slate-50">
            {messages.length === 0 ? (
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-lg p-3.5 text-sm text-slate-700 leading-relaxed">
                  <p className="font-medium text-slate-900">
                    Welcome to Complaint Assistant
                  </p>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    I can explain how IntelliComplain categorizes and prioritizes issues, suggest
                    clarifying details to request, and walk through recommended actions for your
                    most recently analyzed complaint.
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-500">Suggested questions</p>
                  <div className="flex flex-col gap-1.5">
                    {quickPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="text-left text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-blue-300 hover:text-blue-800 hover:bg-blue-50/40 rounded-lg px-3 py-2 transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed ${
                        isUser
                          ? 'bg-blue-700 text-white whitespace-pre-wrap'
                          : 'bg-white border border-slate-200 text-slate-800'
                      }`}
                    >
                      {isUser ? msg.content : <FormattedAssistantMessage content={msg.content} />}
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 mt-1 px-1">
                      {isUser ? 'You' : 'Assistant'} ·{' '}
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                );
              })
            )}

            {isLoading && (
              <div className="flex items-start">
                <div className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs text-slate-600">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" aria-hidden="true" />
                  <span>Generating response...</span>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isLoading}
              placeholder="Ask about results, priorities, or next steps..."
              aria-label="Message Complaint Assistant"
              className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={isLoading || input.trim().length === 0}
              aria-label="Send message"
              className="inline-flex items-center justify-center rounded-lg bg-blue-700 p-2.5 text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close Complaint Assistant' : 'Open Complaint Assistant'}
        className="inline-flex items-center gap-2.5 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {isOpen ? (
          <X className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        <span>Complaint Assistant</span>
      </button>
    </div>
  );
}
