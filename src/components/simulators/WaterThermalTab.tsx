import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PhysicsResults, SimulationInputs } from '../../types/simulation';
import { RangeSliderField } from '../ui/RangeSliderField';
import { SectionCard } from '../ui/SectionCard';
import { StatCard } from '../ui/StatCard';

interface WaterThermalTabProps {
  inputs: SimulationInputs;
  physics: PhysicsResults | undefined;
  onUpdate: (patch: Partial<SimulationInputs>) => void;
}

export const WaterThermalTab: React.FC<WaterThermalTabProps> = ({ inputs, physics, onUpdate }) => {
  const temperatureSweep = physics?.temperatureSweep ?? [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <SectionCard className="lg:col-span-5 p-6 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-white">
            1D Thermal Conduction &amp; Water-Ice Stability
          </h2>
          <p className="text-xs text-slate-400 mt-1 font-mono">
            α = k / (ρ·c_p) · z_s = √(α·P / π)
          </p>
        </div>

        <div className="space-y-3.5">
          <RangeSliderField
            label="Assumed Ice Concentration (Ci)"
            valueText={`${inputs.iceConcentrationPct}% wt`}
            value={inputs.iceConcentrationPct}
            min={0}
            max={15}
            step={0.1}
            onChange={(val) => onUpdate({ iceConcentrationPct: val })}
          />

          <RangeSliderField
            label="Mean Surface Temp (T)"
            valueText={`${inputs.surfaceTempK} K`}
            value={inputs.surfaceTempK}
            min={25}
            max={380}
            step={1}
            onChange={(val) => onUpdate({ surfaceTempK: val })}
          />

          <RangeSliderField
            label="Thermal Conductivity (k)"
            valueText={`${inputs.regolithThermalConductivityWmK} W/m·K`}
            value={inputs.regolithThermalConductivityWmK}
            min={0.003}
            max={0.05}
            step={0.001}
            onChange={(val) => onUpdate({ regolithThermalConductivityWmK: val })}
          />

          <RangeSliderField
            label="Water Recovery Efficiency (ηw)"
            valueText={`${inputs.waterRecoveryEfficiencyPct}%`}
            value={inputs.waterRecoveryEfficiencyPct}
            min={10}
            max={95}
            step={1}
            onChange={(val) => onUpdate({ waterRecoveryEfficiencyPct: val })}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-800 font-mono tabular-nums text-xs">
          <StatCard
            label="Subsurface Temp (1D)"
            value={`${physics?.thermal.estimatedSubsurfaceTempK ?? '—'} K`}
            valueClassName="text-lg font-semibold text-white"
            className="p-2.5"
          />
          <StatCard
            label="Diurnal Skin Depth"
            value={`${physics?.thermal.thermalSkinDepthM ?? '—'} m`}
            valueClassName="text-lg font-semibold text-cyan-300"
            className="p-2.5"
          />
          <StatCard
            label="Achievable Water"
            value={
              physics
                ? `${physics.achievableWaterKg.toFixed(2)} kg (Theor. ${physics.theoreticalWaterKg.toFixed(2)} kg)`
                : '—'
            }
            valueClassName="text-sm font-semibold text-cyan-300"
            className="p-2.5"
          />
          <StatCard
            label="MC P05–P95 Interval"
            value={
              physics ? `${physics.monteCarlo.waterP05Kg}–${physics.monteCarlo.waterP95Kg} kg` : '—'
            }
            valueClassName="text-sm text-slate-200"
            className="p-2.5"
          />
        </div>

        <div className="rounded border border-slate-800 bg-[#07090E] p-3 text-xs text-slate-400 space-y-1.5">
          <div className="font-semibold text-slate-200">
            Thermal Assessment: {physics?.thermal.thermalFeasibility}
          </div>
          <p className="leading-relaxed">{physics?.thermal.explanation}</p>
          <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-400">
            {(physics?.thermal.limitations ?? []).map((lim) => (
              <li key={lim}>{lim}</li>
            ))}
          </ul>
        </div>
      </SectionCard>

      <SectionCard className="lg:col-span-7 p-6">
        <h3 className="font-display text-sm font-semibold text-white mb-1">
          Temperature Influence on 1D Thermal Ice Stability &amp; Achievable Recovery
        </h3>
        <p className="text-xs text-slate-400 mb-4">
          Thermal stability models persistence only; ice presence must be measured or explicitly
          assumed
        </p>
        <div
          className="h-80 w-full"
          role="img"
          aria-label="Area chart showing water-ice thermal stability percentage and achievable water yield across surface temperatures"
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={temperatureSweep}>
              <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
              <XAxis
                dataKey="tempK"
                stroke="#64748B"
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                tickFormatter={(v) => `${v}K`}
              />
              <YAxis yAxisId="left" stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#64748B"
                tick={{ fill: '#94A3B8', fontSize: 11 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#07090E',
                  borderColor: '#1E293B',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="stabilityFactorPct"
                name="Ice Stability Retention (%)"
                stroke="#38BDF8"
                fill="#38BDF8"
                fillOpacity={0.18}
              />
              <Area
                yAxisId="right"
                type="monotone"
                dataKey="achievableWaterKg"
                name="Achievable Water (kg)"
                stroke="#22D3EE"
                fill="#22D3EE"
                fillOpacity={0.12}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="sr-only">
          {temperatureSweep.map((pt) => (
            <span key={pt.tempK}>
              {pt.tempK} K: {pt.stabilityFactorPct}% stability, {pt.achievableWaterKg} kg
              water.{' '}
            </span>
          ))}
        </div>
      </SectionCard>
    </div>
  );
};
