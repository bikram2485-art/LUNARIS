import React from 'react';
import { PhysicsResults, SimulationInputs } from '../../types/simulation';
import { SectionCard } from '../ui/SectionCard';

interface PrimaryKpiGridProps {
  inputs: SimulationInputs;
  physics: PhysicsResults | undefined;
}

export const PrimaryKpiGrid: React.FC<PrimaryKpiGridProps> = ({ inputs, physics }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <SectionCard className="p-4">
        <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
          Excavated &amp; Max Process Mass
        </div>
        <div className="mt-2 flex items-baseline">
          <span className="font-mono text-2xl font-semibold tabular-nums text-white">
            {physics ? physics.maxAchievableProcessMassKg.toLocaleString() : '—'}
          </span>
          <span className="ml-1.5 font-mono text-xs text-slate-400">kg proc</span>
        </div>
        <div className="mt-2 text-xs font-mono tabular-nums text-slate-400">
          Excavated {physics?.excavatedMassKg.toLocaleString() ?? '—'} kg ·{' '}
          {inputs.allowSequentialTailingsReuse ? 'Sequential' : 'Split'}
        </div>
      </SectionCard>

      <SectionCard className="p-4">
        <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
          Energy-Constrained Water
        </div>
        <div className="mt-2 flex items-baseline">
          <span className="font-mono text-2xl font-semibold tabular-nums text-cyan-300">
            {physics ? physics.achievableWaterKg.toFixed(1) : '—'}
          </span>
          <span className="ml-1.5 font-mono text-xs text-slate-400">kg H₂O</span>
        </div>
        <div className="mt-2 text-xs font-mono tabular-nums text-slate-400">
          Theoretical {physics?.theoreticalWaterKg.toFixed(1) ?? '—'} kg · Alloc{' '}
          {physics ? `${(physics.waterThrottleRatio * 100).toFixed(0)}%` : '—'}
        </div>
      </SectionCard>

      <SectionCard className="p-4">
        <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
          Energy-Constrained Oxygen
        </div>
        <div className="mt-2 flex items-baseline">
          <span className="font-mono text-2xl font-semibold tabular-nums text-amber-300">
            {physics ? physics.achievableOxygenKg.toFixed(1) : '—'}
          </span>
          <span className="ml-1.5 font-mono text-xs text-slate-400">kg O₂</span>
        </div>
        <div className="mt-2 text-xs font-mono tabular-nums text-slate-400">
          Theoretical {physics?.theoreticalOxygenKg.toFixed(1) ?? '—'} kg · Alloc{' '}
          {physics ? `${(physics.oxygenThrottleRatio * 100).toFixed(0)}%` : '—'}
        </div>
      </SectionCard>

      <SectionCard className="p-4">
        <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
          Net Energy &amp; Feasibility Prob.
        </div>
        <div className="mt-2 flex items-baseline">
          <span
            className={`font-mono text-2xl font-semibold tabular-nums ${
              (physics?.energySurplusOrDeficitKwh ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {physics
              ? `${physics.energySurplusOrDeficitKwh >= 0 ? '+' : ''}${physics.energySurplusOrDeficitKwh.toFixed(0)}`
              : '—'}
          </span>
          <span className="ml-1.5 font-mono text-xs text-slate-400">kWh</span>
        </div>
        <div className="mt-2 text-xs font-mono tabular-nums text-slate-400">
          MC Feasibility {physics?.monteCarlo.feasibilityProbabilityPct ?? '—'}% · Avail{' '}
          {physics?.totalAvailableEnergyKwh.toFixed(0) ?? '—'} kWh
        </div>
      </SectionCard>
    </div>
  );
};
