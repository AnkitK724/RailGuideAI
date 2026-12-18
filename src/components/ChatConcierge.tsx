import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  Send,
  Settings,
  Sparkles,
  Train,
  Trash2,
} from 'lucide-react';
import { streamRailGuideChat } from '../lib/api';
import { ChatMessage, ChatStep, HealthStatus } from '../types';

interface ChatConciergeProps {
  health: HealthStatus | null;
  onOpenSettings: () => void;
  externalPrompt?: { text: string; key: number } | null;
}

const QUICK_PROMPTS = [
  {
    title: 'Delhi → Mumbai Overnight (3A)',
    prompt: 'Find the best overnight trains from New Delhi to Mumbai tomorrow in 3A General quota. Compare timings, fares, availability, and punctuality.',
  },
  {
    title: 'Hinglish: ASR → NDLS Morning 3A',
    prompt: 'kal subah ASR se NDLS 3A ki seat available hai kya?',
  },
  {
    title: 'Hinglish: Dilli → Mumbai Rajdhani WL',
    prompt: '25 dec ko dilli se mumbai rajdhani mein waiting list kitni hai',
  },
  {
    title: 'Howrah → Bengaluru (SL / 3A)',
    prompt: 'Which trains run from Howrah (HWH) to Bengaluru this Sunday? Compare Sleeper and 3A availability and highlight any waitlist risks.',
  },
];

export const ChatConcierge: React.FC<ChatConciergeProps> = ({
  health,
  onOpenSettings,
  externalPrompt,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Namaste! I am **RailGuide AI**, your multilingual Indian Railways route, seat availability, and waitlist assistant.\n\nAsk in **English, Hindi, Hinglish, Punjabi, Tamil, Bengali**, or casual shorthand — tell me your **origin**, **destination**, and **travel date** (plus preferred class like `3A`, `2A`, `SL`, `CC` or `Tatkal`), or share a **10-digit PNR** or **train number**.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);
  const [liveSteps, setLiveSteps] = useState<ChatStep[]>([]);
  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>({});

  const bottomRef = useRef<HTMLDivElement>(null);
  const lastExternalKeyRef = useRef<number | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, liveStatus, liveSteps]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isStreaming) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const historyForApi = messages
      .filter((m) => m.id !== 'welcome' && !m.error)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsStreaming(true);
    setLiveStatus('Connecting to RailGuide AI...');
    setLiveSteps([]);

    try {
      const result = await streamRailGuideChat({
        message: trimmed,
        history: historyForApi,
        onStatus: (msg) => setLiveStatus(msg),
        onStep: (step) => setLiveSteps((prev) => [...prev, step]),
      });

      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: result.reply,
        steps: result.steps,
        model: result.model,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errorText =
        err instanceof Error ? err.message : 'Live railway data is temporarily unavailable.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: `${errorText}\n\nPlease verify your RailKit and Gemini API keys in **Settings** and try again.`,
          error: true,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsStreaming(false);
      setLiveStatus(null);
      setLiveSteps([]);
    }
  };

  useEffect(() => {
    if (externalPrompt && externalPrompt.key !== lastExternalKeyRef.current) {
      lastExternalKeyRef.current = externalPrompt.key;
      void sendMessage(externalPrompt.text);
    }
  }, [externalPrompt]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const resetChat = () => {
    if (isStreaming) return;
    setMessages((prev) => prev.slice(0, 1));
  };

  const missingKeys = !health?.railkitConfigured || !health?.geminiConfigured;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Main Chat Column */}
      <div className="flex h-[calc(100vh-12.5rem)] min-h-[540px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-8">
        {/* Chat Subheader */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F2942] text-amber-400">
              <Bot className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900">RailGuide AI Concierge</span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  Live RailKit Tools
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Natural language route comparison, seat availability, and waitlist probability guidance
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={resetChat}
            title="Clear conversation"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            New Chat
          </button>
        </div>

        {/* Missing Keys Banner */}
        {missingKeys && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                {!health?.railkitConfigured && !health?.geminiConfigured
                  ? 'Add your RailKit and Gemini API keys to enable live AI route analysis.'
                  : !health?.railkitConfigured
                    ? 'RailKit API key is missing for live railway lookups.'
                    : 'Gemini API key is missing for AI reasoning.'}
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-900 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-950"
            >
              <Settings className="h-3.5 w-3.5" />
              Configure Keys
            </button>
          </div>
        )}

        {/* Messages Feed */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            const showSteps = Boolean(expandedSteps[msg.id]);
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-4 py-3 sm:max-w-[86%] ${
                    isUser
                      ? 'bg-[#0F2942] text-white shadow-xs'
                      : msg.error
                        ? 'border border-rose-200 bg-rose-50 text-rose-900'
                        : 'border border-slate-200 bg-slate-50/80 text-slate-800'
                  }`}
                >
                  {!isUser && msg.steps && msg.steps.length > 0 && (
                    <div className="mb-2.5 border-b border-slate-200/80 pb-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSteps((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                        }
                        className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Checked {msg.steps.length} live railway record{msg.steps.length > 1 ? 's' : ''}</span>
                        {showSteps ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                      {showSteps && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {msg.steps.map((s, idx) => (
                            <span
                              key={idx}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                                s.ok
                                  ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                                  : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                              }`}
                            >
                              {s.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {isUser ? (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.content}</p>
                  ) : (
                    <div className="railguide-prose text-sm">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                    </div>
                  )}
                </div>

                <div className="mt-1 flex items-center gap-2 px-1 text-[10px] text-slate-400">
                  <span>{isUser ? 'You' : 'RailGuide AI'}</span>
                  <span>•</span>
                  <span>{msg.timestamp}</span>
                  {msg.model && (
                    <>
                      <span>•</span>
                      <span className="font-mono-code">{msg.model}</span>
                    </>
                  )}
                </div>
              </div>
            );
          })}

          {isStreaming && (
            <div className="flex items-start">
              <div className="max-w-[88%] rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F2942]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#C84B31]" />
                  <span>{liveStatus || 'Checking live railway data...'}</span>
                </div>
                {liveSteps.length > 0 && (
                  <div className="mt-2.5 space-y-1">
                    {liveSteps.map((s, i) => (
                      <div key={i} className="flex items-center gap-1.5 text-[11px] text-slate-600">
                        <CheckCircle2
                          className={`h-3.5 w-3.5 shrink-0 ${
                            s.ok ? 'text-emerald-600' : 'text-amber-500'
                          }`}
                        />
                        <span>{s.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Composer */}
        <form onSubmit={handleSubmit} className="border-t border-slate-200 bg-white p-3.5">
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage(input);
                }
              }}
              placeholder="Ask in English, Hindi, Hinglish, or regional languages — e.g. 'kal subah ASR se NDLS 3A ki seat available hai kya?'"
              className="max-h-32 flex-1 resize-none rounded-xl border border-slate-300 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F2942] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F2942]/15"
            />
            <button
              type="submit"
              disabled={isStreaming || !input.trim()}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#C84B31] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#b03e26] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Ask</span>
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
            <span>Press Enter to send • Shift+Enter for new line</span>
            <span>Verify & book tickets only on official IRCTC channels</span>
          </div>
        </form>
      </div>

      {/* Sidebar Guidance & Quick Prompts */}
      <div className="space-y-4 lg:col-span-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#C84B31]" />
            <h3 className="text-sm font-bold text-slate-900">Try Sample Queries</h3>
          </div>
          <div className="space-y-2">
            {QUICK_PROMPTS.map((item) => (
              <button
                key={item.title}
                type="button"
                disabled={isStreaming}
                onClick={() => void sendMessage(item.prompt)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-[#0F2942]/40 hover:bg-slate-100/80 disabled:opacity-50"
              >
                <div className="text-xs font-bold text-[#0F2942]">{item.title}</div>
                <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">{item.prompt}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-2.5 flex items-center gap-2">
            <Train className="h-4 w-4 text-[#0F2942]" />
            <h3 className="text-sm font-bold text-slate-900">Waitlist Quick Decoder</h3>
          </div>
          <div className="space-y-2 text-xs">
            <div className="rounded-lg bg-emerald-50 p-2.5 text-emerald-900">
              <span className="font-mono-code font-bold">GNWL</span> — General Waitlist.{' '}
              <span className="font-medium">Highest confirmation chance.</span>
            </div>
            <div className="rounded-lg bg-amber-50 p-2.5 text-amber-900">
              <span className="font-mono-code font-bold">RLWL</span> — Remote Location Waitlist.{' '}
              <span className="font-medium">Moderate to lower chance.</span>
            </div>
            <div className="rounded-lg bg-rose-50 p-2.5 text-rose-900">
              <span className="font-mono-code font-bold">PQWL</span> — Pooled Quota Waitlist.{' '}
              <span className="font-medium">Lowest confirmation chance.</span>
            </div>
            <div className="rounded-lg bg-orange-50 p-2.5 text-orange-900">
              <span className="font-mono-code font-bold">TQWL / CKWL</span> — Tatkal Waitlist.{' '}
              <span className="font-medium">Clears only on Tatkal cancellations.</span>
            </div>
          </div>
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-slate-50 p-2.5 text-[11px] text-slate-600">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>
              Waitlist predictions are trend-based estimates, not guarantees. Check post-charting vacant
              berths for last-minute journeys.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
