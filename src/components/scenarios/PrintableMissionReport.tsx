import React from 'react';
import { OXYGEN_METHOD_SPECS } from '../../data/lunarSites';
import { RankedScenarioDetail } from '../../services/api';
import { LunarSitePreset, SimulationResponse } from '../../types/simulation';

interface PrintableMissionReportProps {
  simulation: SimulationResponse;
  activeSitePreset: LunarSitePreset | undefined;
  details: RankedScenarioDetail[];
}

export const PrintableMissionReport: React.FC<PrintableMissionReportProps> = ({
  simulation,
  activeSitePreset,
  details,
}) => {
  return (
    <article className="hidden print:block text-slate-900 bg-white space-y-5 font-sans text-[10.5pt] leading-snug">
      <header className="border-b-2 border-slate-900 pb-3 flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[9pt] uppercase tracking-widest text-slate-600">
            LUNARIS · Lunar Resource Intelligence System
          </p>
          <h2 className="text-xl font-bold text-slate-950 mt-0.5">
            Aerospace ISRU Mission Feasibility &amp; Yield Report
          </h2>
          <p className="text-[9.5pt] text-slate-700 mt-1">
            Site: <strong>{simulation.inputs.siteName}</strong> ({simulation.inputs.siteId}) ·
            Method: <strong>{OXYGEN_METHOD_SPECS[simulation.inputs.oxygenMethod].label}</strong> ·
            Priority: <strong>{simulation.inputs.energyStrategy}</strong>
          </p>
        </div>
        <div className="text-right font-mono text-[8.5pt] text-slate-700">
          <div>ID: {simulation.physics.simulationId}</div>
          <div>UTC: {simulation.physics.timestampIso}</div>
          <div className="font-bold text-slate-950 mt-0.5">
            Status: {simulation.physics.energyFeasibility}
          </div>
        </div>
      </header>

      {/* Executive Summary KPIs */}
      <section className="print-section">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
          1. Executive Mission Summary
        </h3>
        <div className="grid grid-cols-4 gap-3 font-mono text-[9.5pt]">
          <div className="border border-slate-300 p-2">
            <div className="text-[8pt] text-slate-600">Excavated Mass</div>
            <div className="text-sm font-bold text-slate-950">
              {simulation.physics.excavatedMassKg.toLocaleString()} kg
            </div>
            <div className="text-[8pt] text-slate-600">
              {simulation.physics.excavatedVolumeM3} m³ @ {simulation.inputs.regolithDensityKgM3}{' '}
              kg/m³
            </div>
          </div>
          <div className="border border-slate-300 p-2">
            <div className="text-[8pt] text-slate-600">Achievable H₂O</div>
            <div className="text-sm font-bold text-slate-950">
              {simulation.physics.achievableWaterKg} kg
            </div>
            <div className="text-[8pt] text-slate-600">
              Theoretical: {simulation.physics.theoreticalWaterKg} kg (
              {(simulation.physics.waterThrottleRatio * 100).toFixed(0)}%)
            </div>
          </div>
          <div className="border border-slate-300 p-2">
            <div className="text-[8pt] text-slate-600">Achievable O₂</div>
            <div className="text-sm font-bold text-slate-950">
              {simulation.physics.achievableOxygenKg} kg
            </div>
            <div className="text-[8pt] text-slate-600">
              Theoretical: {simulation.physics.theoreticalOxygenKg} kg (
              {(simulation.physics.oxygenThrottleRatio * 100).toFixed(0)}%)
            </div>
          </div>
          <div className="border border-slate-300 p-2">
            <div className="text-[8pt] text-slate-600">Net Energy Balance</div>
            <div className="text-sm font-bold text-slate-950">
              {simulation.physics.energySurplusOrDeficitKwh >= 0 ? '+' : ''}
              {simulation.physics.energySurplusOrDeficitKwh} kWh
            </div>
            <div className="text-[8pt] text-slate-600">
              Avail {simulation.physics.totalAvailableEnergyKwh} / Req{' '}
              {simulation.physics.totalRequiredEnergyKwh} kWh
            </div>
          </div>
        </div>
      </section>

      {/* 1D Thermal & Independent Energy Breakdown */}
      <section className="print-section grid grid-cols-2 gap-4">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
            2. 1D Thermal Conduction &amp; Stability
          </h3>
          <table className="w-full text-[9pt] border-collapse">
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-1 text-slate-600">Mean Surface / Diurnal Swing</td>
                <td className="py-1 text-right font-mono">
                  {simulation.inputs.surfaceTempK} K / ±{simulation.inputs.diurnalAmplitudeK} K
                </td>
              </tr>
              <tr>
                <td className="py-1 text-slate-600">Conductivity / Diffusivity</td>
                <td className="py-1 text-right font-mono">
                  {simulation.inputs.regolithThermalConductivityWmK} W/m·K ·{' '}
                  {simulation.physics.thermal.thermalDiffusivityM2S} m²/s
                </td>
              </tr>
              <tr>
                <td className="py-1 text-slate-600">Synodic Skin Depth (z_s)</td>
                <td className="py-1 text-right font-mono">
                  {simulation.physics.thermal.thermalSkinDepthM} m
                </td>
              </tr>
              <tr>
                <td className="py-1 text-slate-600">Est. Subsurface Temperature</td>
                <td className="py-1 text-right font-mono font-semibold">
                  {simulation.physics.thermal.estimatedSubsurfaceTempK} K (
                  {simulation.physics.thermal.thermalFeasibility})
                </td>
              </tr>
              <tr>
                <td className="py-1 text-slate-600">Vacuum Retention f(T_sub)</td>
                <td className="py-1 text-right font-mono">
                  {(simulation.physics.iceThermalStabilityFactor * 100).toFixed(1)}%
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
            3. Independent Energy &amp; Chemistry Budget
          </h3>
          <table className="w-full text-[9pt] border-collapse">
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-1 text-slate-600">Excavation / Thermal Mgmt / Support</td>
                <td className="py-1 text-right font-mono">
                  {simulation.physics.excavationEnergyKwh} /{' '}
                  {simulation.physics.thermalManagementEnergyKwh} /{' '}
                  {simulation.physics.supportEnergyKwh} kWh
                </td>
              </tr>
              <tr>
                <td className="py-1 text-slate-600">Water Demand / Allocated</td>
                <td className="py-1 text-right font-mono">
                  {simulation.physics.waterThermalEnergyKwh} /{' '}
                  {simulation.physics.waterAllocatedEnergyKwh} kWh (
                  {simulation.physics.waterSpecificEnergyKwhPerKg} kWh/kg)
                </td>
              </tr>
              <tr>
                <td className="py-1 text-slate-600">Oxygen Demand / Allocated</td>
                <td className="py-1 text-right font-mono">
                  {simulation.physics.oxygenProcessingEnergyKwh} /{' '}
                  {simulation.physics.oxygenAllocatedEnergyKwh} kWh (
                  {simulation.physics.oxygenSpecificEnergyKwhPerKg} kWh/kg)
                </td>
              </tr>
              <tr>
                <td className="py-1 text-slate-600">Chemistry Intermediate &amp; Makeup</td>
                <td className="py-1 text-right font-mono">
                  {simulation.physics.oxygenChemistry.intermediateProductKg} kg (
                  {simulation.physics.oxygenChemistry.reactantMakeupRequiredKg} kg makeup)
                </td>
              </tr>
              <tr>
                <td className="py-1 text-slate-600">Bus &amp; Storage Distribution Loss</td>
                <td className="py-1 text-right font-mono">
                  -{simulation.physics.distributionLossKwh} kWh
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Monte Carlo & Out-of-Sample ML */}
      <section className="print-section grid grid-cols-2 gap-4">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
            4. Monte Carlo Uncertainty ({simulation.physics.monteCarlo.sampleCount} Trials)
          </h3>
          <table className="w-full text-[9pt] border-collapse font-mono">
            <thead>
              <tr className="border-b border-slate-300 text-slate-600 text-left">
                <th className="py-1">Output</th>
                <th className="py-1">Mean</th>
                <th className="py-1">P05–P95 Range</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-1 font-sans">Water (kg)</td>
                <td className="py-1">{simulation.physics.monteCarlo.waterMeanKg}</td>
                <td className="py-1">
                  {simulation.physics.monteCarlo.waterP05Kg} –{' '}
                  {simulation.physics.monteCarlo.waterP95Kg}
                </td>
              </tr>
              <tr>
                <td className="py-1 font-sans">Oxygen (kg)</td>
                <td className="py-1">{simulation.physics.monteCarlo.oxygenMeanKg}</td>
                <td className="py-1">
                  {simulation.physics.monteCarlo.oxygenP05Kg} –{' '}
                  {simulation.physics.monteCarlo.oxygenP95Kg}
                </td>
              </tr>
              <tr>
                <td className="py-1 font-sans">Feasibility Probability</td>
                <td colSpan={2} className="py-1 font-bold">
                  {simulation.physics.monteCarlo.feasibilityProbabilityPct}% stochastic pass rate
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
            5. Out-of-Sample RF Surrogate ({simulation.ml.trainingSampleCount}/
            {simulation.ml.testSampleCount} Split)
          </h3>
          <table className="w-full text-[9pt] border-collapse font-mono">
            <thead>
              <tr className="border-b border-slate-300 text-slate-600 text-left">
                <th className="py-1">Sub-Model</th>
                <th className="py-1">Pred</th>
                <th className="py-1">Test R²</th>
                <th className="py-1">MAE / RMSE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-1 font-sans">Water RF</td>
                <td className="py-1">{simulation.ml.waterModel.predictedValue} kg</td>
                <td className="py-1">{simulation.ml.waterModel.testR2}</td>
                <td className="py-1">
                  {simulation.ml.waterModel.testMae} / {simulation.ml.waterModel.testRmse}
                </td>
              </tr>
              <tr>
                <td className="py-1 font-sans">Oxygen RF</td>
                <td className="py-1">{simulation.ml.oxygenModel.predictedValue} kg</td>
                <td className="py-1">{simulation.ml.oxygenModel.testR2}</td>
                <td className="py-1">
                  {simulation.ml.oxygenModel.testMae} / {simulation.ml.oxygenModel.testRmse}
                </td>
              </tr>
              <tr>
                <td className="py-1 font-sans">Energy RF</td>
                <td className="py-1">{simulation.ml.energyModel.predictedValue} kWh</td>
                <td className="py-1">{simulation.ml.energyModel.testR2}</td>
                <td className="py-1">
                  {simulation.ml.energyModel.testMae} / {simulation.ml.energyModel.testRmse}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Site Provenance */}
      {activeSitePreset && (
        <section className="print-section">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
            6. Site Parameter Provenance ({activeSitePreset.name})
          </h3>
          <table className="w-full text-[8.5pt] border-collapse">
            <thead>
              <tr className="border-b border-slate-300 text-slate-600 text-left">
                <th className="py-1 pr-2">Parameter Group</th>
                <th className="py-1 pr-2">Class</th>
                <th className="py-1 pr-2">Source &amp; Location</th>
                <th className="py-1">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {activeSitePreset.provenance.map((p) => (
                <tr key={p.parameterGroup}>
                  <td className="py-1 pr-2 font-medium">{p.parameterGroup}</td>
                  <td className="py-1 pr-2 font-mono font-semibold">{p.category}</td>
                  <td className="py-1 pr-2">
                    {p.sourceName} ({p.measurementLocation})
                  </td>
                  <td className="py-1 text-slate-600">{p.scientificReference}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Scenario Trade-Study Summary if available */}
      {details.length > 0 && (
        <section className="print-section">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
            7. Scenario Trade-Study &amp; Pareto Dominance
          </h3>
          <table className="w-full text-[8.5pt] border-collapse font-mono">
            <thead>
              <tr className="border-b border-slate-300 text-slate-600 text-left">
                <th className="py-1 pr-2">Scenario</th>
                <th className="py-1 pr-2">H₂O (kg)</th>
                <th className="py-1 pr-2">H₂O kWh/kg</th>
                <th className="py-1 pr-2">O₂ (kg)</th>
                <th className="py-1 pr-2">O₂ kWh/kg</th>
                <th className="py-1 pr-2">Feasibility</th>
                <th className="py-1">Pareto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {details.map((d) => (
                <tr key={d.scenario.id}>
                  <td className="py-1 pr-2 font-sans font-medium">{d.scenario.name}</td>
                  <td className="py-1 pr-2">{d.scenario.physics.achievableWaterKg.toFixed(1)}</td>
                  <td className="py-1 pr-2">
                    {d.scenario.physics.waterSpecificEnergyKwhPerKg.toFixed(1)}
                  </td>
                  <td className="py-1 pr-2">{d.scenario.physics.achievableOxygenKg.toFixed(1)}</td>
                  <td className="py-1 pr-2">
                    {d.scenario.physics.oxygenSpecificEnergyKwhPerKg.toFixed(1)}
                  </td>
                  <td className="py-1 pr-2">{d.scenario.physics.energyFeasibility}</td>
                  <td className="py-1">{d.isParetoOptimal ? 'Optimal' : 'Dominated'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Recommendations & Limitations */}
      <section className="print-section">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
          8. Engineering Recommendations &amp; Model Limitations
        </h3>
        <ul className="list-disc pl-4 space-y-1 text-[9pt]">
          {simulation.recommendations.map((rec) => (
            <li key={rec.id}>
              <strong>
                [{rec.priority.toUpperCase()}] {rec.title}:
              </strong>{' '}
              {rec.detail}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[8.5pt] text-slate-600 border-t border-slate-200 pt-1.5">
          <strong>Key Limitations:</strong> {simulation.limitations.join(' ')}
        </p>
      </section>
    </article>
  );
};
