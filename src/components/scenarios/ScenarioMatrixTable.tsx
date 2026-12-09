import React from 'react';
import { Pin, Trash2 } from 'lucide-react';
import { RankedScenarioDetail } from '../../services/api';
import { SavedScenario, SimulationInputs } from '../../types/simulation';
import { SectionCard } from '../ui/SectionCard';

interface ScenarioMatrixTableProps {
  details: RankedScenarioDetail[];
  pinnedRuns: SavedScenario[];
  maxPinnedRuns: number;
  onPinRun: (scenario: SavedScenario) => void;
  onUnpinRun: (id: string) => void;
  onLoadScenario: (inputs: SimulationInputs) => void;
  onDeleteScenario: (id: string) => void;
}

export const ScenarioMatrixTable: React.FC<ScenarioMatrixTableProps> = ({
  details,
  pinnedRuns,
  maxPinnedRuns,
  onPinRun,
  onUnpinRun,
  onLoadScenario,
  onDeleteScenario,
}) => {
  return (
    <SectionCard className="p-5">
      <h2 className="font-display text-sm font-semibold text-white mb-4">
        Independent Resource &amp; Energy Matrix
      </h2>
      {details.length === 0 ? (
        <p className="text-xs text-slate-400 py-6 text-center">
          No saved scenarios yet. Save your active run above to compare candidates.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono tabular-nums">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3 font-medium">Scenario</th>
                <th className="py-2 pr-3 font-medium">Mass (kg)</th>
                <th className="py-2 pr-3 font-medium">H₂O (kg)</th>
                <th className="py-2 pr-3 font-medium">H₂O kWh/kg</th>
                <th className="py-2 pr-3 font-medium">O₂ (kg)</th>
                <th className="py-2 pr-3 font-medium">O₂ kWh/kg</th>
                <th className="py-2 pr-3 font-medium">Req / Avail kWh</th>
                <th className="py-2 pr-3 font-medium">MC Feas %</th>
                <th className="py-2 pr-3 font-medium">Pareto</th>
                <th className="py-2 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {details.map((d) => {
                const sc = d.scenario;
                const isPinned = pinnedRuns.some((r) => r.id === sc.id);
                return (
                  <tr key={sc.id} className="text-slate-300">
                    <td className="py-2.5 pr-3 font-sans font-medium text-slate-100">{sc.name}</td>
                    <td className="py-2.5 pr-3">{sc.physics.excavatedMassKg.toLocaleString()}</td>
                    <td className="py-2.5 pr-3 text-cyan-300">
                      {sc.physics.achievableWaterKg.toFixed(1)}
                    </td>
                    <td className="py-2.5 pr-3">
                      {sc.physics.waterSpecificEnergyKwhPerKg.toFixed(1)}
                    </td>
                    <td className="py-2.5 pr-3 text-amber-300">
                      {sc.physics.achievableOxygenKg.toFixed(1)}
                    </td>
                    <td className="py-2.5 pr-3">
                      {sc.physics.oxygenSpecificEnergyKwhPerKg.toFixed(1)}
                    </td>
                    <td className="py-2.5 pr-3">
                      {sc.physics.totalRequiredEnergyKwh.toFixed(0)} /{' '}
                      {sc.physics.totalAvailableEnergyKwh.toFixed(0)}
                    </td>
                    <td className="py-2.5 pr-3">
                      {sc.physics.monteCarlo?.feasibilityProbabilityPct ?? '—'}%
                    </td>
                    <td className="py-2.5 pr-3 text-emerald-400">
                      {d.isParetoOptimal ? 'Optimal' : 'Dominated'}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        onClick={() => (isPinned ? onUnpinRun(sc.id) : onPinRun(sc))}
                        disabled={!isPinned && pinnedRuns.length >= maxPinnedRuns}
                        className="font-sans text-slate-300 hover:text-cyan-200 inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Pin className="h-3 w-3" aria-hidden="true" />
                        <span>{isPinned ? 'Unpin' : 'Pin'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onLoadScenario(sc.inputs)}
                        className="font-sans text-cyan-300 hover:text-cyan-200"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onUnpinRun(sc.id);
                          onDeleteScenario(sc.id);
                        }}
                        aria-label={`Delete ${sc.name}`}
                        className="text-slate-400 hover:text-rose-400 inline-flex items-center"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
};
