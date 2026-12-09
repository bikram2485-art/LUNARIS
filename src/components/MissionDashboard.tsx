import React, { useMemo, useState } from 'react';
import { HistoryEntry } from '../hooks/useLunarisSimulation';
import { buildMarkdownReport, triggerFileDownload } from '../services/reportGenerator';
import { SimulationInputs, SimulationResponse } from '../types/simulation';
import { ParameterControlPanel } from './ParameterControlPanel';
import { AnalyticsInsightsRow } from './dashboard/AnalyticsInsightsRow';
import { DashboardChartsRow } from './dashboard/DashboardChartsRow';
import { MissionVerdictCard } from './dashboard/MissionVerdictCard';
import { PrimaryKpiGrid } from './dashboard/PrimaryKpiGrid';
import { RecentHistoryTable } from './dashboard/RecentHistoryTable';
import { TelemetryHeaderRibbon } from './dashboard/TelemetryHeaderRibbon';
import { ThermalEnergyStrip } from './dashboard/ThermalEnergyStrip';
import { ErrorAlertBanner } from './ui/ErrorAlertBanner';

interface MissionDashboardProps {
  inputs: SimulationInputs;
  simulation: SimulationResponse | null;
  isLoading: boolean;
  error: string | null;
  history: HistoryEntry[];
  onUpdate: (patch: Partial<SimulationInputs>) => void;
  onSelectSite: (siteId: string) => void;
  onSetOxygenMethod: (method: SimulationInputs['oxygenMethod']) => void;
  onSaveScenario: (name: string, notes: string) => void;
  onLoadHistory: (inputs: SimulationInputs) => void;
  onOpenAssistant: () => void;
}

export const MissionDashboard: React.FC<MissionDashboardProps> = ({
  inputs,
  simulation,
  isLoading,
  error,
  history,
  onUpdate,
  onSelectSite,
  onSetOxygenMethod,
  onSaveScenario,
  onLoadHistory,
  onOpenAssistant,
}) => {
  const [scenarioName, setScenarioName] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const physics = simulation?.physics;
  const ml = simulation?.ml;
  const recs = simulation?.recommendations ?? [];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const label = scenarioName.trim() || `${inputs.siteName} · ${inputs.excavationDepthM}m`;
    onSaveScenario(
      label,
      `Subsurface ${physics?.thermal.estimatedSubsurfaceTempK ?? inputs.surfaceTempK}K`,
    );
    setScenarioName('');
    setSavedNotice(`Saved "${label}"`);
    setTimeout(() => setSavedNotice(null), 2600);
  };

  const handleDownloadReport = () => {
    if (!simulation) return;
    const md = buildMarkdownReport(simulation);
    triggerFileDownload(
      `LUNARIS_${simulation.physics.simulationId}.md`,
      md,
      'text/markdown;charset=utf-8',
    );
  };

  const energyBreakdownData = useMemo(
    () =>
      physics
        ? [
            {
              category: 'Available Supply',
              Solar: physics.solarEnergyKwh,
              Auxiliary: physics.auxiliaryEnergyKwh,
              EffectiveStorage: physics.effectiveStoredEnergyKwh,
            },
            {
              category: 'Required Demand',
              Excavation: physics.excavationEnergyKwh,
              WaterProcess: physics.waterThermalEnergyKwh,
              OxygenProcess: physics.oxygenProcessingEnergyKwh,
              ThermalMgmt: physics.thermalManagementEnergyKwh,
              Support: physics.supportEnergyKwh,
            },
            {
              category: 'Allocated Budget',
              Excavation: physics.excavationFeasible ? physics.excavationEnergyKwh : 0,
              WaterProcess: physics.waterAllocatedEnergyKwh,
              OxygenProcess: physics.oxygenAllocatedEnergyKwh,
              ThermalMgmt: physics.excavationFeasible ? physics.thermalManagementEnergyKwh : 0,
              Support: physics.excavationFeasible ? physics.supportEnergyKwh : 0,
            },
          ]
        : [],
    [physics],
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-6">
      <h1 className="sr-only">Mission Control &amp; ISRU Resource Telemetry Dashboard</h1>

      <TelemetryHeaderRibbon
        inputs={inputs}
        simulation={simulation}
        physics={physics}
        isLoading={isLoading}
        scenarioName={scenarioName}
        onScenarioNameChange={setScenarioName}
        onSave={handleSave}
        onDownloadReport={handleDownloadReport}
        onOpenAssistant={onOpenAssistant}
      />

      {savedNotice && (
        <ErrorAlertBanner variant="info" role="status" className="mb-4 py-2">
          {savedNotice} — View and rank it in Scenarios.
        </ErrorAlertBanner>
      )}

      {error && (
        <ErrorAlertBanner variant="error" className="mb-4">
          Simulation Engine Error: {error}
        </ErrorAlertBanner>
      )}

      {simulation && !simulation.valid && (
        <ErrorAlertBanner variant="warning" role="status" className="mb-4">
          Results are <strong>outdated</strong> — current parameter values contain validation
          errors. Showing last valid simulation ({simulation.physics.simulationId}) until corrected.
        </ErrorAlertBanner>
      )}

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <ParameterControlPanel
          inputs={inputs}
          issues={simulation?.issues ?? []}
          onUpdate={onUpdate}
          onSelectSite={onSelectSite}
          onSetOxygenMethod={onSetOxygenMethod}
        />

        <div aria-live="polite" aria-busy={isLoading} className="flex-1 min-w-0 space-y-6 w-full">
          <h2 className="sr-only">Active Simulation Results &amp; Visualizations</h2>

          <MissionVerdictCard inputs={inputs} physics={physics} recommendations={recs} />

          <PrimaryKpiGrid inputs={inputs} physics={physics} />

          <ThermalEnergyStrip physics={physics} />

          <DashboardChartsRow physics={physics} energyBreakdownData={energyBreakdownData} />

          <AnalyticsInsightsRow
            physics={physics}
            ml={ml}
            recommendations={recs}
            onOpenAssistant={onOpenAssistant}
          />

          <RecentHistoryTable history={history} onLoadHistory={onLoadHistory} />
        </div>
      </div>
    </div>
  );
};
