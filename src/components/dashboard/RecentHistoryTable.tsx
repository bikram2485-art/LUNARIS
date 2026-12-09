import React from 'react';
import { History } from 'lucide-react';
import { HistoryEntry } from '../../hooks/useLunarisSimulation';
import { SimulationInputs } from '../../types/simulation';
import { SectionCard } from '../ui/SectionCard';

interface RecentHistoryTableProps {
  history: HistoryEntry[];
  onLoadHistory: (inputs: SimulationInputs) => void;
}

export const RecentHistoryTable: React.FC<RecentHistoryTableProps> = ({
  history,
  onLoadHistory,
}) => {
  if (history.length === 0) return null;

  return (
    <SectionCard className="p-5">
      <div className="flex items-center gap-2 mb-3">
        <History className="h-4 w-4 text-slate-400" aria-hidden="true" />
        <h3 className="font-display text-sm font-semibold text-white">Recent Simulation Runs</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs font-mono tabular-nums">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-2 pr-4 font-medium">Run ID</th>
              <th className="py-2 pr-4 font-medium">Site</th>
              <th className="py-2 pr-4 font-medium">Regolith Mass</th>
              <th className="py-2 pr-4 font-medium">Achievable H₂O</th>
              <th className="py-2 pr-4 font-medium">Achievable O₂</th>
              <th className="py-2 pr-4 font-medium">Status</th>
              <th className="py-2 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {history.map((h) => (
              <tr key={h.simulationId} className="text-slate-300">
                <td className="py-2 pr-4 text-slate-400">{h.simulationId}</td>
                <td className="py-2 pr-4 font-sans text-slate-200">{h.siteName}</td>
                <td className="py-2 pr-4">{h.excavatedMassKg.toLocaleString()} kg</td>
                <td className="py-2 pr-4 text-cyan-300">{h.achievableWaterKg.toFixed(1)} kg</td>
                <td className="py-2 pr-4 text-amber-300">{h.achievableOxygenKg.toFixed(1)} kg</td>
                <td className="py-2 pr-4">{h.energyFeasibility}</td>
                <td className="py-2 text-right">
                  <button
                    type="button"
                    onClick={() => onLoadHistory(h.inputs)}
                    className="font-sans text-cyan-300 hover:text-cyan-200 underline-offset-2 hover:underline"
                  >
                    Restore
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
};
