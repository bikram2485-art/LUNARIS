import React, { useId } from 'react';
import { BookmarkPlus, Download, Sparkles } from 'lucide-react';
import { PhysicsResults, SimulationInputs, SimulationResponse } from '../../types/simulation';
import { StatusBadge } from '../ui/StatusBadge';

interface TelemetryHeaderRibbonProps {
  inputs: SimulationInputs;
  simulation: SimulationResponse | null;
  physics: PhysicsResults | undefined;
  isLoading: boolean;
  scenarioName: string;
  onScenarioNameChange: (val: string) => void;
  onSave: (e: React.FormEvent) => void;
  onDownloadReport: () => void;
  onOpenAssistant: () => void;
}

export const TelemetryHeaderRibbon: React.FC<TelemetryHeaderRibbonProps> = ({
  inputs,
  simulation,
  physics,
  isLoading,
  scenarioName,
  onScenarioNameChange,
  onSave,
  onDownloadReport,
  onOpenAssistant,
}) => {
  const scenarioInputId = useId();

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border border-slate-800 bg-[#0B101B] rounded px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono tabular-nums">
        <span className="text-slate-200 font-semibold">{inputs.siteName}</span>
        <span className="text-slate-500" aria-hidden="true">
          /
        </span>
        <span className="text-slate-400">
          SIM ID: <strong className="text-slate-200">{physics?.simulationId ?? '...'}</strong>
        </span>
        <span className="text-slate-500" aria-hidden="true">
          /
        </span>
        <StatusBadge status={physics?.energyFeasibility ?? 'Nominal'} />
        <span className="text-slate-500" aria-hidden="true">
          /
        </span>
        <span className="text-slate-400">
          Priority:{' '}
          <strong className="text-slate-200">{inputs.energyStrategy.replace('_', ' ')}</strong>
        </span>
        {simulation && !simulation.valid && (
          <>
            <span className="text-slate-500" aria-hidden="true">
              /
            </span>
            <span className="text-amber-300 font-semibold">OUTDATED RESULTS</span>
          </>
        )}
        {isLoading && <span className="text-cyan-400">Recalculating...</span>}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <form onSubmit={onSave} className="flex items-center gap-2">
          <label htmlFor={scenarioInputId} className="sr-only">
            Scenario name
          </label>
          <input
            id={scenarioInputId}
            type="text"
            value={scenarioName}
            onChange={(e) => onScenarioNameChange(e.target.value)}
            placeholder="Scenario name..."
            className="w-40 sm:w-48 rounded border border-slate-700 bg-[#07090E] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!simulation}
            className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save Scenario</span>
          </button>
        </form>

        <button
          type="button"
          onClick={onDownloadReport}
          disabled={!simulation}
          className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Export MD</span>
        </button>

        <button
          type="button"
          onClick={onOpenAssistant}
          className="inline-flex items-center gap-1.5 rounded border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>AI Analyst</span>
        </button>
      </div>
    </div>
  );
};
