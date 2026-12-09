import React, { useEffect, useId, useRef, useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import { askMissionAssistantApi, fetchHealthApi } from '../services/api';
import { AssistantMessage, SavedScenario, SimulationResponse } from '../types/simulation';

interface MissionAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  simulation: SimulationResponse | null;
  savedScenarios: SavedScenario[];
}

const SUGGESTED_QUESTIONS = [
  'Why is the estimated water yield low?',
  'What happens if excavation depth increases?',
  'Why is energy insufficient or constrained?',
  'Which saved scenario is more efficient?',
  'How can oxygen production be improved?',
  'What are the limitations of the current simulation?',
];

export const MissionAssistantDrawer: React.FC<MissionAssistantDrawerProps> = ({
  isOpen,
  onClose,
  simulation,
  savedScenarios,
}) => {
  const titleId = useId();
  const inputId = useId();
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'LUNARIS Mission Assistant ready. I have direct telemetry access to your active simulation parameters, energy balance, ML surrogate outputs, and saved scenarios. Ask any engineering or mission-planning question.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedQuestion, setLastFailedQuestion] = useState<string | null>(null);
  const [assistantAvailable, setAssistantAvailable] = useState<boolean>(true);
  const [healthChecked, setHealthChecked] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetchHealthApi()
      .then((h) => {
        if (!cancelled) {
          setAssistantAvailable(Boolean(h.assistantAvailable));
          setHealthChecked(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHealthChecked(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab' && drawerRef.current) {
        const focusable = Array.from(
          drawerRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sendQuestion = async (question: string, appendUserMessage = true) => {
    const trimmed = question.trim();
    if (!trimmed || !simulation || isSending || !assistantAvailable) return;

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = appendUserMessage ? [...messages, userMsg] : messages;
    if (appendUserMessage) {
      setMessages(nextHistory);
      setInputText('');
    }
    setIsSending(true);
    setErrorMsg(null);
    setLastFailedQuestion(null);

    try {
      const reply = await askMissionAssistantApi({
        question: trimmed,
        history: nextHistory,
        inputs: simulation.inputs,
        physics: simulation.physics,
        ml: simulation.ml,
        recommendations: simulation.recommendations,
        savedScenarios,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: reply,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setLastFailedQuestion(trimmed);
      setErrorMsg(
        err instanceof Error ? err.message : 'The AI assistant is temporarily unavailable.',
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-lg bg-[#0B101B] border-l border-slate-800 flex flex-col h-full shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            <div>
              <h2 id={titleId} className="font-display text-sm font-semibold text-white">
                AI Mission Assistant
              </h2>
              <p className="font-mono text-[11px] text-slate-400">
                {simulation
                  ? `${simulation.inputs.siteName} · ${simulation.physics.simulationId}`
                  : 'Waiting for simulation'}
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close AI Mission Assistant"
            className="rounded border border-slate-800 p-1.5 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Quick Prompts */}
        <div className="px-4 py-3 border-b border-slate-800 bg-[#07090E] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-slate-400">Quick Engineering Queries</span>
            {healthChecked && !assistantAvailable && (
              <span className="text-[11px] font-mono text-amber-300">Assistant not configured</span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={!simulation || isSending || !assistantAvailable}
                onClick={() => sendQuestion(q)}
                className="text-left rounded border border-slate-800 bg-[#0B101B] px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {healthChecked && !assistantAvailable && (
            <div
              role="alert"
              className="rounded border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200"
            >
              Assistant not configured. Deterministic physics simulations, Monte Carlo intervals,
              and scenario comparisons continue to operate normally.
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded border p-3.5 text-xs leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'ml-8 border-cyan-500/35 bg-cyan-500/10 text-slate-100'
                  : 'mr-4 border-slate-800 bg-[#07090E] text-slate-300'
              }`}
            >
              <div className="font-mono text-[10px] text-slate-400 mb-1">
                {msg.role === 'user' ? 'MISSION ENGINEER' : 'LUNARIS AI ANALYST'}
              </div>
              {msg.content}
            </div>
          ))}

          {isSending && (
            <div className="mr-4 rounded border border-slate-800 bg-[#07090E] p-3.5 text-xs font-mono text-cyan-300">
              Analyzing simulation telemetry...
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200 flex items-center justify-between gap-3"
            >
              <span>{errorMsg}</span>
              {lastFailedQuestion && assistantAvailable && (
                <button
                  type="button"
                  onClick={() => sendQuestion(lastFailedQuestion, false)}
                  disabled={isSending}
                  className="rounded border border-rose-400/50 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-100 hover:bg-rose-500/30 whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  Try again
                </button>
              )}
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(inputText);
          }}
          className="p-4 border-t border-slate-800 bg-[#07090E] flex items-center gap-2"
        >
          <label htmlFor={inputId} className="sr-only">
            Ask a mission engineering question
          </label>
          <input
            id={inputId}
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              healthChecked && !assistantAvailable
                ? 'Assistant not configured'
                : 'Ask about yields, depth, energy limits, or scenarios...'
            }
            disabled={!simulation || isSending || !assistantAvailable}
            className="flex-1 rounded border border-slate-700 bg-[#0B101B] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!simulation || isSending || !assistantAvailable || !inputText.trim()}
            aria-label="Send query"
            className="inline-flex items-center justify-center rounded border border-cyan-400/50 bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
};
