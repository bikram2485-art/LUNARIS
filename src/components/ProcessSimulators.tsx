import React, { useMemo, useState } from 'react';
import { Activity, Droplets, Flame, Layers, Zap } from 'lucide-react';
import { OXYGEN_METHOD_SPECS } from '../data/lunarSites';
import { OxygenMethod, SimulationInputs, SimulationResponse } from '../types/simulation';
import { ExcavationDigitalTwin } from './ExcavationDigitalTwin';
import { ExcavationTab } from './simulators/ExcavationTab';
import { OxygenChemistryTab } from './simulators/OxygenChemistryTab';
import { PowerAllocationTab } from './simulators/PowerAllocationTab';
import { WaterThermalTab } from './simulators/WaterThermalTab';
import { ErrorAlertBanner } from './ui/ErrorAlertBanner';

interface ProcessSimulatorsProps {
  inputs: SimulationInputs;
  simulation: SimulationResponse | null;
  onUpdate: (patch: Partial<SimulationInputs>) => void;
  onSetOxygenMethod: (method: OxygenMethod) => void;
}

type SimulatorTab = 'twin' | 'excavation' | 'water' | 'oxygen' | 'power';

export const ProcessSimulators: React.FC<ProcessSimulatorsProps> = ({
  inputs,
  simulation,
  onUpdate,
  onSetOxygenMethod,
}) => {
  const [activeTab, setActiveTab] = useState<SimulatorTab>('twin');

  const physics = simulation?.physics;

  const tabs: Array<{ id: SimulatorTab; label: string; icon: React.ElementType }> = [
    { id: 'twin', label: 'Digital Twin', icon: Activity },
    { id: 'excavation', label: 'Excavation', icon: Layers },
    { id: 'water', label: 'Water-Ice & Thermal', icon: Droplets },
    { id: 'oxygen', label: 'Oxygen Chemistry', icon: Flame },
    { id: 'power', label: 'Power & Allocation', icon: Zap },
  ];

  const oxygenComparisonData = useMemo(
    () =>
      (Object.keys(OXYGEN_METHOD_SPECS) as OxygenMethod[]).map((key) => {
        const spec = OXYGEN_METHOD_SPECS[key];
        const feed = Number.isFinite(physics?.oxygenFeedstockMassKg)
          ? (physics?.oxygenFeedstockMassKg ?? 0)
          : 0;
        const estTheoretical =
          feed * (spec.defaultRecoverablePct / 100) * (spec.defaultEfficiencyPct / 100);
        return {
          method: spec.shortLabel,
          boundOxygenPct: Number.isFinite(inputs.chemicallyBoundOxygenPct)
            ? inputs.chemicallyBoundOxygenPct
            : 0,
          recoverablePct: spec.defaultRecoverablePct,
          estimatedO2Kg: Number.isFinite(estTheoretical) ? Number(estTheoretical.toFixed(1)) : 0,
        };
      }),
    [physics?.oxygenFeedstockMassKg, inputs.chemicallyBoundOxygenPct],
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <p className="font-mono text-xs tracking-wider text-cyan-400 mb-2">
            COUPLED ISRU SUBSYSTEM WORKBENCH
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Digital Twin &amp; Subsystem Physics Simulators
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Inspect the live extraction digital twin, 1D thermal conduction, process-specific oxygen
            chemistry, and independent energy budgets for {inputs.siteName}.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Subsystem simulator views"
          className="flex flex-wrap items-center gap-1 p-1 bg-[#0B101B] border border-slate-800 rounded"
        >
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {simulation && !simulation.valid && (
        <ErrorAlertBanner variant="warning" role="status" className="py-2.5">
          Results are <strong>outdated</strong> — one or more active inputs failed validation.
          Showing last valid simulation ({simulation.physics.simulationId}).
        </ErrorAlertBanner>
      )}

      {activeTab === 'twin' && (
        <ExcavationDigitalTwin inputs={inputs} simulation={simulation} onUpdate={onUpdate} />
      )}

      {activeTab === 'excavation' && (
        <ExcavationTab inputs={inputs} physics={physics} onUpdate={onUpdate} />
      )}

      {activeTab === 'water' && (
        <WaterThermalTab inputs={inputs} physics={physics} onUpdate={onUpdate} />
      )}

      {activeTab === 'oxygen' && (
        <OxygenChemistryTab
          inputs={inputs}
          physics={physics}
          oxygenComparisonData={oxygenComparisonData}
          onUpdate={onUpdate}
          onSetOxygenMethod={onSetOxygenMethod}
        />
      )}

      {activeTab === 'power' && (
        <PowerAllocationTab inputs={inputs} physics={physics} onUpdate={onUpdate} />
      )}
    </div>
  );
};
