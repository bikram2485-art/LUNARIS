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
import { CompareResponse } from '../../services/api';
import { SectionCard } from '../ui/SectionCard';

interface ScenarioChartPoint {
  name: string;
  waterKg: number;
  oxygenKg: number;
  waterEnergyKwh: number;
  oxygenEnergyKwh: number;
}

interface ScenarioTradeStudySectionProps {
  compareResult: CompareResponse | null;
  chartData: ScenarioChartPoint[];
  paretoIds: Set<string>;
}

export const ScenarioTradeStudySection: React.FC<ScenarioTradeStudySectionProps> = ({
  compareResult,
  chartData,
  paretoIds,
}) => {
  const details = compareResult?.details ?? [];
  if (details.length === 0) return null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <SectionCard className="lg:col-span-7 p-5">
        <h2 className="font-display text-sm font-semibold text-white mb-1">
          Independent Yield &amp; Process Energy Comparison
        </h2>
        <p className="text-xs text-slate-400 mb-4">{compareResult?.summary}</p>
        <div
          className="h-64 w-full"
          role="img"
          aria-label="Grouped bar chart comparing water yield, oxygen yield, and scaled process energy across saved scenarios"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
              <XAxis dataKey="name" stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
              <YAxis stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#07090E',
                  borderColor: '#1E293B',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Bar dataKey="waterKg" name="Achievable H2O (kg)" fill="#22D3EE" />
              <Bar dataKey="oxygenKg" name="Achievable O2 (kg)" fill="#F59E0B" />
              <Bar dataKey="waterEnergyKwh" name="Water Energy (×10 kWh)" fill="#38BDF8" />
              <Bar dataKey="oxygenEnergyKwh" name="Oxygen Energy (×10 kWh)" fill="#D97706" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="sr-only">
          {chartData.map((row) => (
            <span key={row.name}>
              {row.name}: {row.waterKg} kg H2O, {row.oxygenKg} kg O2.{' '}
            </span>
          ))}
        </div>
      </SectionCard>

      <SectionCard className="lg:col-span-5 p-5">
        <h2 className="font-display text-sm font-semibold text-white mb-2">
          Pareto Frontier &amp; Ranked Candidates
        </h2>
        <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
          {details.map((d, idx) => {
            const sc = d.scenario;
            const isPareto = paretoIds.has(sc.id);
            return (
              <div
                key={sc.id}
                className={`rounded border p-3 ${
                  idx === 0 ? 'border-cyan-500/50 bg-cyan-500/10' : 'border-slate-800 bg-[#07090E]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-white">
                    #{idx + 1} · {sc.name}
                  </span>
                  <span className="font-mono text-[11px] text-emerald-400">
                    {isPareto ? '★ Pareto Optimal' : sc.physics.energyFeasibility}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums text-slate-300">
                  <span className="text-cyan-300">
                    H₂O: {sc.physics.achievableWaterKg.toFixed(1)} kg (
                    {sc.physics.waterSpecificEnergyKwhPerKg} kWh/kg)
                  </span>
                  <span className="text-amber-300">
                    O₂: {sc.physics.achievableOxygenKg.toFixed(1)} kg (
                    {sc.physics.oxygenSpecificEnergyKwhPerKg} kWh/kg)
                  </span>
                  <span>Score: {d.utilityScore}</span>
                </div>
              </div>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
};
