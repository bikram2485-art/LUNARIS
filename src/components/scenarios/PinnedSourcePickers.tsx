import React from 'react';
import { Plus } from 'lucide-react';
import { LUNAR_SITE_PRESETS } from '../../data/lunarSites';
import type { HistoryEntry } from '../../hooks/useLunarisSimulation';
import { SavedScenario } from '../../types/simulation';

interface PinnedSourcePickersProps {
  savedScenarios: SavedScenario[];
  history: HistoryEntry[];
  pinnedRuns: SavedScenario[];
  effectiveSavedId: string;
  selectedPresetId: string;
  effectiveHistoryId: string;
  isMaxPinned: boolean;
  isRunningPin: boolean;
  onSelectSavedId: (id: string) => void;
  onSelectPresetId: (id: string) => void;
  onSelectHistoryId: (id: string) => void;
  onPinSaved: () => void;
  onPinPreset: () => void;
  onPinHistory: () => void;
}

export const PinnedSourcePickers: React.FC<PinnedSourcePickersProps> = ({
  savedScenarios,
  history,
  pinnedRuns,
  effectiveSavedId,
  selectedPresetId,
  effectiveHistoryId,
  isMaxPinned,
  isRunningPin,
  onSelectSavedId,
  onSelectPresetId,
  onSelectHistoryId,
  onPinSaved,
  onPinPreset,
  onPinHistory,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      {/* Pin from Saved / Seeded Scenarios */}
      <div className="rounded border border-slate-800 bg-[#07090E] p-3 space-y-2">
        <label htmlFor="pin-saved-select" className="block text-[11px] font-medium text-slate-400">
          Pin from Saved Scenarios ({savedScenarios.length})
        </label>
        <div className="flex items-center gap-2">
          <select
            id="pin-saved-select"
            value={effectiveSavedId}
            onChange={(e) => onSelectSavedId(e.target.value)}
            disabled={savedScenarios.length === 0}
            className="min-w-0 flex-1 rounded border border-slate-700 bg-[#0B101B] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none disabled:opacity-50"
          >
            {savedScenarios.length === 0 ? (
              <option value="">No saved scenarios</option>
            ) : (
              savedScenarios.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            onClick={onPinSaved}
            disabled={
              isMaxPinned || !effectiveSavedId || pinnedRuns.some((r) => r.id === effectiveSavedId)
            }
            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-cyan-300 hover:border-cyan-500/50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{pinnedRuns.some((r) => r.id === effectiveSavedId) ? 'Pinned' : 'Pin'}</span>
          </button>
        </div>
      </div>

      {/* Pin directly from Lunar Site Presets */}
      <div className="rounded border border-slate-800 bg-[#07090E] p-3 space-y-2">
        <label htmlFor="pin-preset-select" className="block text-[11px] font-medium text-slate-400">
          Pin Lunar Site Preset
        </label>
        <div className="flex items-center gap-2">
          <select
            id="pin-preset-select"
            value={selectedPresetId}
            onChange={(e) => onSelectPresetId(e.target.value)}
            className="min-w-0 flex-1 rounded border border-slate-700 bg-[#0B101B] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
          >
            {LUNAR_SITE_PRESETS.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onPinPreset}
            disabled={isMaxPinned || isRunningPin}
            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-cyan-300 hover:border-cyan-500/50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isRunningPin ? 'Running…' : 'Pin Site'}</span>
          </button>
        </div>
      </div>

      {/* Pin from Recent Simulation History */}
      <div className="rounded border border-slate-800 bg-[#07090E] p-3 space-y-2">
        <label
          htmlFor="pin-history-select"
          className="block text-[11px] font-medium text-slate-400"
        >
          Pin from Recent Runs ({history.length})
        </label>
        <div className="flex items-center gap-2">
          <select
            id="pin-history-select"
            value={effectiveHistoryId}
            onChange={(e) => onSelectHistoryId(e.target.value)}
            disabled={history.length === 0}
            className="min-w-0 flex-1 rounded border border-slate-700 bg-[#0B101B] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none disabled:opacity-50"
          >
            {history.length === 0 ? (
              <option value="">No recent runs yet</option>
            ) : (
              history.map((h) => (
                <option key={h.simulationId} value={h.simulationId}>
                  {h.siteName} · {h.achievableOxygenKg.toFixed(1)} kg O₂ ({h.simulationId})
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            onClick={onPinHistory}
            disabled={isMaxPinned || isRunningPin || !effectiveHistoryId}
            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-cyan-300 hover:border-cyan-500/50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pin Run</span>
          </button>
        </div>
      </div>
    </div>
  );
};
