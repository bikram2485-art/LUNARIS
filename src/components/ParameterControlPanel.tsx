import React, { useId, useState } from 'react';
import { ChevronDown, ChevronRight, RotateCcw } from 'lucide-react';
import { LUNAR_SITE_PRESETS } from '../data/lunarSites';
import { OxygenMethod, SimulationInputs, ValidationIssue } from '../types/simulation';
import { EnvironmentSection } from './parameters/EnvironmentSection';
import { ExcavationBatchSection } from './parameters/ExcavationBatchSection';
import { PowerPrioritySection } from './parameters/PowerPrioritySection';
import { ResourceChemistrySection } from './parameters/ResourceChemistrySection';
import { UncertaintyBoundsSection } from './parameters/UncertaintyBoundsSection';

interface ParameterControlPanelProps {
  inputs: SimulationInputs;
  issues: ValidationIssue[];
  onUpdate: (patch: Partial<SimulationInputs>) => void;
  onSelectSite: (siteId: string) => void;
  onSetOxygenMethod: (method: OxygenMethod) => void;
}

const GROUP_FIELDS: Record<string, Array<keyof SimulationInputs>> = {
  environment: [
    'surfaceTempK',
    'diurnalAmplitudeK',
    'regolithThermalConductivityWmK',
    'illuminationPct',
    'solarExposureHours',
    'shadingPct',
  ],
  power: [
    'customWaterEnergySharePct',
    'solarPanelAreaM2',
    'solarPanelEfficiencyPct',
    'panelOrientationDeg',
    'auxiliaryPowerKw',
    'storedEnergyKwh',
    'storageDistributionEffPct',
  ],
  excavation: [
    'excavationAreaM2',
    'excavationDepthM',
    'regolithDensityKgM3',
    'excavatorCapacityKgHr',
    'waterFeedstockSharePct',
  ],
  resources: [
    'iceConcentrationPct',
    'waterRecoveryEfficiencyPct',
    'thermalContainmentEffPct',
    'ilmeniteFractionPct',
    'hydrogenRecycleEffPct',
    'carbonRecoveryEffPct',
    'recoverableOxygenFractionPct',
    'oxygenExtractionEfficiencyPct',
    'oxygenProcessingTempK',
  ],
  uncertainty: ['iceUncertaintyPct', 'powerUncertaintyPct', 'efficiencyUncertaintyPct'],
};

export const ParameterControlPanel: React.FC<ParameterControlPanelProps> = ({
  inputs,
  issues,
  onUpdate,
  onSelectSite,
  onSetOxygenMethod,
}) => {
  const siteSelectId = useId();
  const customSiteInputId = useId();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    environment: true,
    power: true,
    excavation: true,
    resources: true,
    uncertainty: false,
  });

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderGroupBadge = (groupKey: string) => {
    const fields = GROUP_FIELDS[groupKey] ?? [];
    const matching = issues.filter((i) => fields.includes(i.field as keyof SimulationInputs));
    if (matching.length === 0) return null;
    const hasErr = matching.some((i) => i.severity === 'error');
    return (
      <span className={`ml-2 font-mono text-[10px] ${hasErr ? 'text-rose-300' : 'text-amber-300'}`}>
        ({matching.length})
      </span>
    );
  };

  const renderedFields = new Set<string>(
    Object.entries(GROUP_FIELDS).flatMap(([groupKey, fields]) =>
      openGroups[groupKey] ? (fields as string[]) : [],
    ),
  );
  const unshownIssues = issues.filter((issue) => !renderedFields.has(issue.field));

  return (
    <aside
      aria-label="Environmental and ISRU simulation parameters"
      className="w-full lg:w-[355px] shrink-0 bg-[#0B101B] border border-slate-800 rounded flex flex-col"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800">
        <div>
          <h2 className="font-display text-sm font-semibold text-white">
            Environmental &amp; ISRU Parameters
          </h2>
          <p className="text-[11px] text-slate-400">Live physics &amp; stochastic inputs</p>
        </div>
        <button
          type="button"
          onClick={() => onSelectSite(inputs.siteId)}
          title="Reset to selected site defaults"
          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200 transition-colors"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {/* Site Selector */}
      <div className="p-4 border-b border-slate-800 space-y-2">
        <label htmlFor={siteSelectId} className="block text-xs font-medium text-slate-300">
          Target Lunar Site Preset
        </label>
        <select
          id={siteSelectId}
          value={inputs.siteId}
          onChange={(e) => onSelectSite(e.target.value)}
          className="w-full rounded border border-slate-700 bg-[#07090E] px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
        >
          {LUNAR_SITE_PRESETS.map((site) => (
            <option key={site.id} value={site.id}>
              {site.name} ({site.dataStatusSummary})
            </option>
          ))}
        </select>
        {inputs.siteId === 'custom_site' && (
          <input
            id={customSiteInputId}
            type="text"
            aria-label="Custom site label"
            value={inputs.siteName}
            onChange={(e) => onUpdate({ siteName: e.target.value })}
            placeholder="Custom site label"
            className="w-full rounded border border-slate-700 bg-[#07090E] px-3 py-1.5 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
          />
        )}
      </div>

      {/* Summary for hidden-group or unmapped validation issues */}
      {unshownIssues.length > 0 && (
        <div
          role="alert"
          className="px-4 py-2.5 border-b border-slate-800 bg-amber-500/10 space-y-1"
        >
          {unshownIssues.map((issue) => (
            <p
              key={`${issue.field}-${issue.severity}-${issue.message}`}
              className={`text-[11px] leading-snug ${
                issue.severity === 'error' ? 'text-rose-300' : 'text-amber-300'
              }`}
            >
              {issue.severity === 'error' ? '✖ ' : '▲ '}
              {issue.message}
            </p>
          ))}
        </div>
      )}

      <div className="divide-y divide-slate-800/80">
        <div>
          <button
            type="button"
            aria-expanded={openGroups.environment}
            onClick={() => toggleGroup('environment')}
            className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-800/30 transition-colors"
          >
            <span>
              01. Surface &amp; 1D Thermal Conduction
              {renderGroupBadge('environment')}
            </span>
            {openGroups.environment ? (
              <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            )}
          </button>
          {openGroups.environment && (
            <EnvironmentSection inputs={inputs} issues={issues} onUpdate={onUpdate} />
          )}
        </div>

        <div>
          <button
            type="button"
            aria-expanded={openGroups.power}
            onClick={() => toggleGroup('power')}
            className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-800/30 transition-colors"
          >
            <span>
              02. Power &amp; Energy Priority
              {renderGroupBadge('power')}
            </span>
            {openGroups.power ? (
              <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            )}
          </button>
          {openGroups.power && (
            <PowerPrioritySection inputs={inputs} issues={issues} onUpdate={onUpdate} />
          )}
        </div>

        <div>
          <button
            type="button"
            aria-expanded={openGroups.excavation}
            onClick={() => toggleGroup('excavation')}
            className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-800/30 transition-colors"
          >
            <span>
              03. Excavation &amp; Batch Partition
              {renderGroupBadge('excavation')}
            </span>
            {openGroups.excavation ? (
              <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            )}
          </button>
          {openGroups.excavation && (
            <ExcavationBatchSection inputs={inputs} issues={issues} onUpdate={onUpdate} />
          )}
        </div>

        <div>
          <button
            type="button"
            aria-expanded={openGroups.resources}
            onClick={() => toggleGroup('resources')}
            className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-800/30 transition-colors"
          >
            <span>
              04. Water-Ice &amp; Oxygen Chemistry
              {renderGroupBadge('resources')}
            </span>
            {openGroups.resources ? (
              <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            )}
          </button>
          {openGroups.resources && (
            <ResourceChemistrySection
              inputs={inputs}
              issues={issues}
              onUpdate={onUpdate}
              onSetOxygenMethod={onSetOxygenMethod}
            />
          )}
        </div>

        <div>
          <button
            type="button"
            aria-expanded={openGroups.uncertainty}
            onClick={() => toggleGroup('uncertainty')}
            className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-800/30 transition-colors"
          >
            <span>
              05. Stochastic Uncertainty Bounds
              {renderGroupBadge('uncertainty')}
            </span>
            {openGroups.uncertainty ? (
              <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            )}
          </button>
          {openGroups.uncertainty && (
            <UncertaintyBoundsSection inputs={inputs} issues={issues} onUpdate={onUpdate} />
          )}
        </div>
      </div>
    </aside>
  );
};
