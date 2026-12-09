import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { OXYGEN_METHOD_SPECS } from '../../data/lunarSites';
import { OxygenMethod, PhysicsResults, SimulationInputs } from '../../types/simulation';
import { RangeSliderField } from '../ui/RangeSliderField';
import { SectionCard } from '../ui/SectionCard';
import { StatCard } from '../ui/StatCard';

interface OxygenComparisonRow {
  method: string;
  boundOxygenPct: number;
  recoverablePct: number;
  estimatedO2Kg: number;
}

interface OxygenChemistryTabProps {
  inputs: SimulationInputs;
  physics: PhysicsResults | undefined;
  oxygenComparisonData: OxygenComparisonRow[];
  onUpdate: (patch: Partial<SimulationInputs>) => void;
  onSetOxygenMethod: (method: OxygenMethod) => void;
}

export const OxygenChemistryTab: React.FC<OxygenChemistryTabProps> = ({
  inputs,
  physics,
  oxygenComparisonData,
  onUpdate,
  onSetOxygenMethod,
}) => {
  const oxSpec = OXYGEN_METHOD_SPECS[inputs.oxygenMethod];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <SectionCard className="lg:col-span-5 p-6 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Process-Specific Oxygen Chemistry
          </h2>
          <p className="text-xs text-slate-400 mt-1 font-mono">{oxSpec.chemicalFormula}</p>
        </div>

        <div
          className="grid grid-cols-1 gap-2"
          role="radiogroup"
          aria-label="Oxygen extraction pathway"
        >
          {(Object.keys(OXYGEN_METHOD_SPECS) as OxygenMethod[]).map((method) => {
            const spec = OXYGEN_METHOD_SPECS[method];
            const active = inputs.oxygenMethod === method;
            return (
              <button
                key={method}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSetOxygenMethod(method)}
                className={`text-left rounded border p-3 transition-colors ${
                  active
                    ? 'border-amber-400 bg-amber-500/10'
                    : 'border-slate-800 bg-[#07090E] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">{spec.label}</span>
                  <span className="font-mono text-[11px] text-amber-300">
                    {spec.defaultTempK} K
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{spec.description}</p>
              </button>
            );
          })}
        </div>

        <div className="space-y-3 pt-2">
          {inputs.oxygenMethod === 'hydrogen_reduction' && (
            <RangeSliderField
              label="Ilmenite (FeTiO₃) Fraction"
              valueText={`${inputs.ilmeniteFractionPct}% wt`}
              valueClassName="text-amber-300"
              value={inputs.ilmeniteFractionPct}
              min={0.5}
              max={22}
              step={0.5}
              onChange={(val) => onUpdate({ ilmeniteFractionPct: val })}
            />
          )}

          <RangeSliderField
            label="Effective Recoverable O₂ Fraction"
            valueText={`${physics?.oxygenChemistry.effectiveRecoverableFractionPct ?? inputs.recoverableOxygenFractionPct}% wt`}
            valueClassName="text-amber-300"
            value={inputs.recoverableOxygenFractionPct}
            min={0.5}
            max={32}
            step={0.5}
            onChange={(val) => onUpdate({ recoverableOxygenFractionPct: val })}
          />

          <RangeSliderField
            label="Extraction Efficiency (ηo)"
            valueText={`${inputs.oxygenExtractionEfficiencyPct}%`}
            valueClassName="text-amber-300"
            value={inputs.oxygenExtractionEfficiencyPct}
            min={10}
            max={95}
            step={1}
            onChange={(val) => onUpdate({ oxygenExtractionEfficiencyPct: val })}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-800 font-mono tabular-nums text-xs">
          <StatCard
            label="Achievable O₂"
            value={`${physics ? physics.achievableOxygenKg.toFixed(2) : '—'} kg`}
            valueClassName="text-lg font-semibold text-amber-300"
            className="p-2.5"
          />
          <StatCard
            label="Intermediate Product"
            value={`${physics?.oxygenChemistry.intermediateProductKg ?? '—'} kg`}
            sublabel={physics?.oxygenChemistry.intermediateProductLabel}
            valueClassName="text-sm text-slate-200"
            className="p-2.5"
          />
        </div>
      </SectionCard>

      <div className="lg:col-span-7 space-y-6">
        <SectionCard className="p-6">
          <div className="mb-4">
            <h3 className="font-display text-sm font-semibold text-white">
              Chemically Bound Oxygen vs. Pathway Recoverable Mass
            </h3>
            <p className="text-xs text-slate-400">
              Bound oxygen (~{inputs.chemicallyBoundOxygenPct}% wt) is strictly separated from
              process-recoverable yields.
            </p>
          </div>
          <div
            className="h-56 w-full"
            role="img"
            aria-label="Bar chart comparing chemically bound oxygen, recoverable fraction, and theoretical oxygen mass across extraction pathways"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={oxygenComparisonData}>
                <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
                <XAxis dataKey="method" stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <YAxis stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#07090E',
                    borderColor: '#1E293B',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="boundOxygenPct" name="Bound O2 (% wt)" fill="#334155" />
                <Bar dataKey="recoverablePct" name="Recoverable Co (% wt)" fill="#F59E0B" />
                <Bar dataKey="estimatedO2Kg" name="Theoretical O2 (kg)" fill="#22D3EE" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="sr-only">
            {oxygenComparisonData.map((row) => (
              <span key={row.method}>
                {row.method}: bound {row.boundOxygenPct}%, recoverable {row.recoverablePct}%,
                theoretical {row.estimatedO2Kg} kg O2.{' '}
              </span>
            ))}
          </div>
        </SectionCard>

        {physics && (
          <SectionCard className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
              <StatCard
                label="Sensible / Melt Heat"
                value={`${physics.oxygenChemistry.sensibleThermalEnergyKwh} kWh`}
                valueClassName="text-sm font-semibold text-white"
              />
              <StatCard
                label="Primary Reactor"
                value={`${physics.oxygenChemistry.reactionOrElectrolysisEnergyKwh} kWh`}
                valueClassName="text-sm font-semibold text-amber-300"
              />
              <StatCard
                label="Downstream H₂O Electrolysis / Loop"
                value={`${physics.oxygenChemistry.gasLoopOrDownstreamEnergyKwh} kWh`}
                valueClassName="text-sm font-semibold text-cyan-300"
              />
              <StatCard
                label="Reactant Makeup Loss"
                value={`${physics.oxygenChemistry.reactantMakeupRequiredKg} kg`}
                valueClassName="text-sm font-semibold text-slate-200"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="font-semibold text-slate-200 mb-1">Expected Products</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-400">
                  {physics.oxygenChemistry.expectedProducts.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-slate-200 mb-1">
                  Operational Constraints ({oxSpec.reference})
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-400">
                  {physics.oxygenChemistry.operationalConstraints.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>
          </SectionCard>
        )}
      </div>
    </div>
  );
};
