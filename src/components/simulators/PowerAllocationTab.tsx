import React, { useId } from 'react';
import { EnergyPriorityStrategy, PhysicsResults, SimulationInputs } from '../../types/simulation';
import { RangeSliderField } from '../ui/RangeSliderField';
import { SectionCard } from '../ui/SectionCard';
import { StatCard } from '../ui/StatCard';

interface PowerAllocationTabProps {
  inputs: SimulationInputs;
  physics: PhysicsResults | undefined;
  onUpdate: (patch: Partial<SimulationInputs>) => void;
}

export const PowerAllocationTab: React.FC<PowerAllocationTabProps> = ({
  inputs,
  physics,
  onUpdate,
}) => {
  const strategyId = useId();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <SectionCard className="lg:col-span-5 p-6 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            Independent Power &amp; Strategy Allocation
          </h2>
          <p className="text-xs text-slate-400 mt-1 font-mono">
            Total Req = Excav + Water + Oxygen + Thermal Mgmt + Support
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor={strategyId} className="block text-xs font-medium text-slate-300 mb-1">
              Energy Allocation Strategy
            </label>
            <select
              id={strategyId}
              value={inputs.energyStrategy}
              onChange={(e) =>
                onUpdate({ energyStrategy: e.target.value as EnergyPriorityStrategy })
              }
              className="w-full rounded border border-slate-700 bg-[#07090E] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            >
              <option value="proportional">Proportional Split</option>
              <option value="water_first">Water Extraction First</option>
              <option value="oxygen_first">Oxygen Production First</option>
              <option value="custom_split">Custom Process Split</option>
            </select>
          </div>

          {inputs.energyStrategy === 'custom_split' && (
            <RangeSliderField
              label="Water Budget Share"
              valueText={`${inputs.customWaterEnergySharePct}% H₂O / ${
                100 - inputs.customWaterEnergySharePct
              }% O₂`}
              value={inputs.customWaterEnergySharePct}
              min={0}
              max={100}
              step={5}
              onChange={(val) => onUpdate({ customWaterEnergySharePct: val })}
            />
          )}

          <RangeSliderField
            label="Solar Panel Area (Ap)"
            valueText={`${inputs.solarPanelAreaM2} m²`}
            value={inputs.solarPanelAreaM2}
            min={5}
            max={500}
            step={5}
            onChange={(val) => onUpdate({ solarPanelAreaM2: val })}
          />

          <RangeSliderField
            label="Auxiliary Power Supply"
            valueText={`${inputs.auxiliaryPowerKw} kW`}
            value={inputs.auxiliaryPowerKw}
            min={0}
            max={120}
            step={1}
            onChange={(val) => onUpdate({ auxiliaryPowerKw: val })}
          />

          <RangeSliderField
            label="Battery Storage Reserve"
            valueText={`${inputs.storedEnergyKwh} kWh`}
            value={inputs.storedEnergyKwh}
            min={0}
            max={5000}
            step={25}
            onChange={(val) => onUpdate({ storedEnergyKwh: val })}
          />
        </div>
      </SectionCard>

      <SectionCard className="lg:col-span-7 p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Independent Subsystem Budgets &amp; Achievable Throttling
            </h3>
            <p className="text-xs text-slate-400">
              Water and oxygen receive independent energy limits based on your selected priority.
            </p>
          </div>
          <span
            className={`font-mono text-sm font-semibold ${
              physics?.energyFeasibility === 'Nominal'
                ? 'text-emerald-400'
                : physics?.energyFeasibility === 'Energy-Limited'
                  ? 'text-amber-400'
                  : 'text-rose-400'
            }`}
          >
            {physics?.energyFeasibility ?? '—'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 font-mono tabular-nums text-xs">
          <StatCard
            label="Total Available (Net)"
            value={`${physics?.totalAvailableEnergyKwh.toFixed(1) ?? '—'} kWh`}
            sublabel={`Loss: -${physics?.distributionLossKwh.toFixed(1) ?? '0'} kWh`}
            valueClassName="text-base font-semibold text-emerald-400"
            className="p-3.5"
          />
          <StatCard
            label="Total Required"
            value={`${physics?.totalRequiredEnergyKwh.toFixed(1) ?? '—'} kWh`}
            sublabel={`Overhead: ${
              physics
                ? (
                    physics.excavationEnergyKwh +
                    physics.supportEnergyKwh +
                    physics.thermalManagementEnergyKwh
                  ).toFixed(0)
                : '0'
            } kWh`}
            valueClassName="text-base font-semibold text-white"
            className="p-3.5"
          />
          <StatCard
            label="Water Alloc / Req"
            value={`${physics?.waterAllocatedEnergyKwh.toFixed(0) ?? '—'} / ${
              physics?.waterThermalEnergyKwh.toFixed(0) ?? '—'
            } kWh`}
            sublabel={`Cap: ${physics ? `${(physics.waterThrottleRatio * 100).toFixed(0)}%` : '—'}`}
            valueClassName="text-base font-semibold text-cyan-300"
            className="p-3.5"
          />
          <StatCard
            label="Oxygen Alloc / Req"
            value={`${physics?.oxygenAllocatedEnergyKwh.toFixed(0) ?? '—'} / ${
              physics?.oxygenProcessingEnergyKwh.toFixed(0) ?? '—'
            } kWh`}
            sublabel={`Cap: ${physics ? `${(physics.oxygenThrottleRatio * 100).toFixed(0)}%` : '—'}`}
            valueClassName="text-base font-semibold text-amber-300"
            className="p-3.5"
          />
          <StatCard
            label="Max Processable H₂O Batch"
            value={`${physics?.maxProcessableWaterMassKg.toLocaleString() ?? '—'} kg`}
            valueClassName="text-base font-semibold text-cyan-200"
            className="p-3.5"
          />
          <StatCard
            label="Max Processable O₂ Batch"
            value={`${physics?.maxProcessableOxygenMassKg.toLocaleString() ?? '—'} kg`}
            valueClassName="text-base font-semibold text-amber-200"
            className="p-3.5"
          />
        </div>
      </SectionCard>
    </div>
  );
};
