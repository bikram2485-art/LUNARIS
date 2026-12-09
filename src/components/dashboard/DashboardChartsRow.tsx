import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PhysicsResults } from '../../types/simulation';
import { SectionCard } from '../ui/SectionCard';

interface EnergyBreakdownPoint {
  category: string;
  Solar?: number;
  Auxiliary?: number;
  EffectiveStorage?: number;
  Excavation?: number;
  WaterProcess?: number;
  OxygenProcess?: number;
  ThermalMgmt?: number;
  Support?: number;
}

interface DashboardChartsRowProps {
  physics: PhysicsResults | undefined;
  energyBreakdownData: EnergyBreakdownPoint[];
}

export const DashboardChartsRow: React.FC<DashboardChartsRowProps> = ({
  physics,
  energyBreakdownData,
}) => {
  const depthSweep = physics?.depthSweep ?? [];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Depth Sensitivity Dual-Line Chart */}
      <SectionCard className="xl:col-span-7 p-5">
        <div className="mb-4">
          <h3 className="font-display text-sm font-semibold text-white">
            Excavation Depth Sweep (Achievable Yield &amp; Energy Demand)
          </h3>
          <p className="text-xs text-slate-400">
            Solid cyan: Achievable H₂O (kg) · Dashed amber: Achievable O₂ (kg) · Grey: Required kWh
          </p>
        </div>
        <div
          className="h-64 w-full"
          role="img"
          aria-label="Line chart of achievable water, oxygen, and required energy across excavation depth"
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={depthSweep}>
              <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
              <XAxis
                dataKey="depthM"
                stroke="#64748B"
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                tickFormatter={(v) => `${v}m`}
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
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="achievableWaterKg"
                name="Achievable H2O (kg)"
                stroke="#22D3EE"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="achievableOxygenKg"
                name="Achievable O2 (kg)"
                stroke="#F59E0B"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={{ r: 3 }}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="requiredEnergyKwh"
                name="Required Energy (kWh)"
                stroke="#94A3B8"
                strokeWidth={1.5}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="sr-only">
          {depthSweep.map((pt) => (
            <span key={pt.depthM}>
              Depth {pt.depthM}m: {pt.achievableWaterKg} kg water, {pt.achievableOxygenKg} kg
              oxygen, {pt.requiredEnergyKwh} kWh required.{' '}
            </span>
          ))}
        </div>
      </SectionCard>

      {/* Independent Energy Supply, Demand & Allocated Budget */}
      <SectionCard className="xl:col-span-5 p-5">
        <div className="mb-4">
          <h3 className="font-display text-sm font-semibold text-white">
            Independent Energy Supply vs. Allocated Budget (kWh)
          </h3>
          <p className="text-xs text-slate-400">
            Separates Excavation, Water, Oxygen, Thermal Mgmt &amp; Support
          </p>
        </div>
        <div
          className="h-64 w-full"
          role="img"
          aria-label="Stacked bar chart comparing available energy supply, required demand, and allocated energy budget"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={energyBreakdownData}>
              <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
              <XAxis dataKey="category" stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
              <YAxis stroke="#64748B" tick={{ fill: '#94A3B8', fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#07090E',
                  borderColor: '#1E293B',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '10px' }} />
              <Bar dataKey="Solar" stackId="a" fill="#22D3EE" />
              <Bar dataKey="Auxiliary" stackId="a" fill="#0EA5E9" />
              <Bar dataKey="EffectiveStorage" name="Net Storage" stackId="a" fill="#0369A1" />
              <Bar dataKey="Excavation" stackId="b" fill="#94A3B8" />
              <Bar dataKey="WaterProcess" name="Water" stackId="b" fill="#38BDF8" />
              <Bar dataKey="OxygenProcess" name="Oxygen" stackId="b" fill="#F59E0B" />
              <Bar dataKey="ThermalMgmt" name="Thermal Mgmt" stackId="b" fill="#A78BFA" />
              <Bar dataKey="Support" stackId="b" fill="#475569" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        {physics && (
          <div className="sr-only">
            Available energy {physics.totalAvailableEnergyKwh} kWh; required energy{' '}
            {physics.totalRequiredEnergyKwh} kWh; water allocated {physics.waterAllocatedEnergyKwh}{' '}
            kWh; oxygen allocated {physics.oxygenAllocatedEnergyKwh} kWh.
          </div>
        )}
      </SectionCard>
    </div>
  );
};
