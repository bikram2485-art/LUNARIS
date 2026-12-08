import React, { useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import { askMissionAssistantApi } from '../services/api';
import {
  AssistantMessage,
  SavedScenario,
  SimulationResponse,
} from '../types/simulation';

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

  if (!isOpen) return null;

  const sendQuestion = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || !simulation || isSending) return;

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputText('');
    setIsSending(true);
    setErrorMsg(null);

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
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to reach AI Mission Assistant.'
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]">
      <div className="w-full max-w-lg bg-[#0B101B] border-l border-slate-800 flex flex-col h-full shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-cyan-400" />
            <div>
              <h2 className="font-display text-sm font-semibold text-white">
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
            type="button"
            onClick={onClose}
            aria-label="Close AI Mission Assistant"
            className="rounded border border-slate-800 p-1.5 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quick Prompts */}
        <div className="px-4 py-3 border-b border-slate-800 bg-[#07090E] space-y-2">
          <div className="text-[11px] font-mono text-slate-400">Quick Engineering Queries</div>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={!simulation || isSending}
                onClick={() => sendQuestion(q)}
                className="text-left rounded border border-slate-800 bg-[#0B101B] px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200 transition-colors disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded border p-3.5 text-xs leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'ml-8 border-cyan-500/35 bg-cyan-500/10 text-slate-100'
                  : 'mr-4 border-slate-800 bg-[#07090E] text-slate-300'
              }`}
            >
              <div className="font-mono text-[10px] text-slate-500 mb-1">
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
            <div className="rounded border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {errorMsg}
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
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Ask about yields, depth, energy limits, or scenarios..."
            disabled={!simulation || isSending}
            className="flex-1 rounded border border-slate-700 bg-[#0B101B] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!simulation || isSending || !inputText.trim()}
            aria-label="Send query"
            className="inline-flex items-center justify-center rounded border border-cyan-400/50 bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
};
