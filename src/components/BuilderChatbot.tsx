import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  MessageSquare,
  RotateCcw,
  Send,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { fmtKsh } from '../data/kenyaCatalog';
import type { BuilderChatContext, ChatHistoryMessage } from '../../functions/api/_chatPrompt';

interface ChatMessageItem extends ChatHistoryMessage {
  id: string;
}

interface BuilderChatbotProps {
  context: BuilderChatContext;
  isOnline: boolean;
}

function renderFormattedAssistantText(text: string): React.ReactNode {
  const blocks = text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2 text-[13px] leading-relaxed text-[#1C1917]">
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
        const allBullets = lines.length > 0 && lines.every((l) => /^[-•*]\s+/.test(l));
        if (allBullets) {
          return (
            <ul key={bIdx} className="space-y-1 pl-3.5 list-disc marker:text-amber-800">
              {lines.map((line, lIdx) => (
                <li key={lIdx}>{line.replace(/^[-•*]\s+/, '').replace(/\*\*/g, '')}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bIdx} className="whitespace-pre-line">
            {block.replace(/\*\*/g, '')}
          </p>
        );
      })}
    </div>
  );
}

export const BuilderChatbot: React.FC<BuilderChatbotProps> = ({ context, isOnline }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const starterPrompts = useMemo(() => {
    const isSpace = context.mode === 'space-builder';
    const countyLabel = context.countyName || 'Nairobi';
    if (isSpace) {
      return [
        `Explain my ${countyLabel} build estimate`,
        'How can I cut 15% off this budget?',
        `How does ${countyLabel} freight affect costs?`,
        'How do I audit a fundi WhatsApp quote?',
      ];
    }
    const shortTrade = context.tradeName.replace(/^\d+\.\s*/, '');
    return [
      `Explain my ${shortTrade} estimate`,
      'Break down materials vs labour here',
      `Why does ${countyLabel} have ${context.countyMultiplier.toFixed(2)}×?`,
      'How do I avoid hidden fundi extras?',
    ];
  }, [context.mode, context.countyName, context.countyMultiplier, context.tradeName]);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages, isSending, errorMessage]);

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 160);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  const sendMessagesToServer = async (conversation: ChatMessageItem[]) => {
    if (!isOnline) {
      setErrorMessage('You are offline. Reconnect to ask the BuildSmart QS Assistant.');
      return;
    }

    setIsSending(true);
    setErrorMessage(null);

    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: conversation.slice(-14).map(({ role, text }) => ({ role, text })),
          context,
        }),
      });

      const data = (await resp.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };

      if (!resp.ok || !data.reply) {
        throw new Error(
          data.error || `Assistant request failed (${resp.status}). Please try again.`
        );
      }

      const assistantReply: ChatMessageItem = {
        id: `asst_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        text: data.reply,
      };
      setMessages((prev) => [...prev, assistantReply]);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not reach the assistant. Try again.'
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleSend = async (overrideText?: string) => {
    const clean = (overrideText ?? draft).trim();
    if (!clean || isSending) return;

    const userMsg: ChatMessageItem = {
      id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: clean,
    };

    const nextThread = [...messages, userMsg];
    setMessages(nextThread);
    if (!overrideText) setDraft('');
    await sendMessagesToServer(nextThread);
  };

  const handleRetryLast = async () => {
    if (isSending || messages.length === 0) return;
    const last = messages[messages.length - 1];
    if (last.role !== 'user') return;
    await sendMessagesToServer(messages);
  };

  const handleReset = () => {
    if (isSending) return;
    setMessages([]);
    setErrorMessage(null);
    setDraft('');
    inputRef.current?.focus();
  };

  const rateSourceBadge =
    context.rateSource === 'sheet-synced'
      ? { label: 'Sheet Live', className: 'bg-emerald-600/12 text-emerald-800 border-emerald-700/25' }
      : context.rateSource === 'custom-edited'
      ? { label: 'Custom Rates', className: 'bg-amber-500/15 text-amber-900 border-amber-700/25' }
      : { label: '2026 Rates', className: 'bg-[#E3DAC9] text-[#57534E] border-[#C8BFAF]' };

  return (
    <>
      {isOpen && (
        <section
          aria-label="BuildSmart Kenya Builder Assistant"
          className="fixed bottom-16 right-3 left-3 sm:left-auto sm:right-5 sm:bottom-20 z-50 flex flex-col overflow-hidden rounded-2xl border border-[#D6CEC0] bg-[#F4EFE6]/96 backdrop-blur-md shadow-2xl sm:w-[390px] h-[520px] max-h-[calc(100vh-6.25rem)]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[#D6CEC0] bg-[#EAE2D3] px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-900 border border-amber-700/25">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-[#1C1917]">
                  BuildSmart QS Assistant
                </h2>
                <p className="truncate text-[11px] text-[#57534E]">
                  2026 Kenya Costs · 12 Trades · Kenya-Wide
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={isSending}
                  title="New chat"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#C8BFAF] bg-[#F4EFE6] px-2 text-[11px] font-semibold text-[#57534E] transition hover:text-[#1C1917] hover:bg-[#DFD5C3] disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden xs:inline">Reset</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Minimize chat"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#C8BFAF] bg-[#F4EFE6] text-[#57534E] transition hover:text-[#1C1917] hover:bg-[#DFD5C3]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Live Screen Context Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6CEC0] bg-[#E3DAC9] px-3.5 py-2 text-[11px]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-700" />
              <span className="truncate font-semibold text-[#1C1917]">
                {context.countyName} ({context.countyMultiplier.toFixed(2)}×)
              </span>
              <span className="text-[#78716C]">·</span>
              <span className="truncate text-[#57534E] max-w-[130px]">{context.tradeName}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${rateSourceBadge.className}`}
              >
                {rateSourceBadge.label}
              </span>
              <span className="font-mono-nums font-bold text-amber-800">
                {fmtKsh(context.grandTotalKsh)}
              </span>
            </div>
          </div>

          {/* Message Feed */}
          <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3 bg-[#F4EFE6]">
            {messages.length === 0 ? (
              <div className="space-y-3 pt-1">
                <div className="rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] p-3 text-xs leading-relaxed text-[#57534E]">
                  <p className="font-semibold text-[#1C1917] mb-1">
                    Reading your live {context.countyName} quote ({fmtKsh(context.grandTotalKsh)})
                  </p>
                  <p>
                    Ask me about material &amp; labour splits, county transport markups, any of the
                    12 Kenyan trades, or how to check a fundi quotation.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#78716C]">
                    Quick Questions
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {starterPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void handleSend(prompt)}
                        disabled={isSending || !isOnline}
                        className="w-full rounded-xl border border-[#D6CEC0] bg-[#EAE2D3] px-3 py-2 text-left text-xs font-medium text-[#1C1917] transition hover:border-[#D97706] hover:bg-[#E3DAC9] disabled:opacity-45"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'user' ? (
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#F59E0B] px-3.5 py-2 text-[13px] font-semibold leading-relaxed text-[#1C1917]">
                      {msg.text}
                    </div>
                  ) : (
                    <div className="max-w-[92%] rounded-2xl rounded-bl-sm border border-[#D6CEC0] bg-[#EAE2D3] px-3.5 py-2.5">
                      {renderFormattedAssistantText(msg.text)}
                    </div>
                  )}
                </div>
              ))
            )}

            {isSending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-[#D6CEC0] bg-[#EAE2D3] px-3.5 py-2.5 text-xs text-[#57534E]">
                  <span className="h-2 w-2 rounded-full bg-[#D97706] animate-pulse" />
                  Checking 2026 {context.countyName} benchmarks…
                </div>
              </div>
            )}

            {errorMessage && (
              <div className="rounded-xl border border-rose-700/25 bg-rose-600/10 p-3 text-xs text-rose-800">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-700 mt-0.5" />
                  <div className="flex-1 space-y-2">
                    <p>{errorMessage}</p>
                    {messages[messages.length - 1]?.role === 'user' && (
                      <button
                        type="button"
                        onClick={() => void handleRetryLast()}
                        disabled={isSending}
                        className="rounded-lg border border-rose-700/30 bg-[#F4EFE6] px-2.5 py-1 text-[11px] font-semibold text-rose-800 transition hover:bg-[#EAE2D3]"
                      >
                        Retry message
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="border-t border-[#D6CEC0] bg-[#EAE2D3] p-3"
          >
            {!isOnline && (
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-amber-900">
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
                <span>Offline — connect to the internet to chat with the QS assistant.</span>
              </div>
            )}
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={`Ask about ${context.countyName} costs, trades, or this quote…`}
                disabled={!isOnline || isSending}
                maxLength={1500}
                className="flex-1 resize-none rounded-xl border border-[#C8BFAF] bg-[#F4EFE6] px-3 py-2 text-xs text-[#1C1917] placeholder-[#78716C] outline-none transition focus:border-[#D97706] disabled:opacity-50 max-h-24"
              />
              <button
                type="submit"
                disabled={!isOnline || isSending || !draft.trim()}
                aria-label="Send message"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F59E0B] text-[#1C1917] transition hover:bg-[#D97706] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Compact Bottom-Right Floating Launcher */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close BuildSmart QS Assistant' : 'Open BuildSmart QS Assistant'}
        className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 inline-flex h-11 items-center gap-2 rounded-xl border border-amber-700/35 bg-[#F4EFE6]/95 backdrop-blur-md px-3.5 text-xs font-bold text-[#1C1917] shadow-lg transition hover:border-[#D97706] hover:bg-[#EAE2D3]"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#F59E0B] text-[#1C1917]">
          {isOpen ? <X className="h-3.5 w-3.5" /> : <MessageSquare className="h-3.5 w-3.5" />}
        </span>
        <span>{isOpen ? 'Close' : 'Ask QS'}</span>
      </button>
    </>
  );
};
