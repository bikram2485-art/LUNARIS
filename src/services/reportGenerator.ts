import { LUNAR_SITE_PRESETS, OXYGEN_METHOD_SPECS } from '../data/lunarSites';
import { SimulationResponse } from '../types/simulation';

export function buildMarkdownReport(sim: SimulationResponse): string {
  const { inputs, physics, ml, recommendations, scientificAssumptions, limitations } = sim;
  const oxMethod = OXYGEN_METHOD_SPECS[inputs.oxygenMethod];
  const sitePreset = LUNAR_SITE_PRESETS.find((s) => s.id === inputs.siteId);

  const provenanceRows = sitePreset
    ? sitePreset.provenance
        .map(
          (p) =>
            `| ${p.parameterGroup} | **${p.category}** | ${p.sourceName} (${p.measurementLocation}) | ${p.scientificReference} |`
        )
        .join('\n')
    : '';

  const sensRows = physics.sensitivityRanking
    .slice(0, 6)
    .map(
      (s) =>
        `| ${s.parameter} | ${s.waterSensitivityPct}% | ${s.oxygenSensitivityPct}% | ${s.energySensitivityPct}% |`
    )
    .join('\n');

  return `# LUNARIS — Lunar ISRU Mission Analysis Report

**Simulation ID:** ${physics.simulationId}  
**Generated (UTC):** ${physics.timestampIso}  
**Selected Lunar Site:** ${inputs.siteName} (\`${inputs.siteId}\`)  
**Energy Allocation Strategy:** ${inputs.energyStrategy}  
**Energy Feasibility Status:** ${physics.energyFeasibility}  

---

## 1. Site Data Provenance
| Parameter Group | Classification | Source & Measurement Location | Scientific Reference |
| :--- | :--- | :--- | :--- |
${provenanceRows}

## 2. Environmental & 1D Subsurface Thermal Model
- **Mean Surface Temperature:** ${inputs.surfaceTempK} K (Diurnal Swing: ±${inputs.diurnalAmplitudeK} K)
- **Thermal Conductivity (k):** ${inputs.regolithThermalConductivityWmK} W/(m·K) | **Specific Heat (c_p):** ${inputs.regolithSpecificHeatJKgK} J/(kg·K)
- **Thermal Diffusivity (α):** ${physics.thermal.thermalDiffusivityM2S} m²/s | **Diurnal Skin Depth (z_s):** ${physics.thermal.thermalSkinDepthM} m
- **Estimated Subsurface Temperature:** **${physics.thermal.estimatedSubsurfaceTempK} K** (${physics.thermal.thermalFeasibility})
- **Thermal Stability Retention f(T_sub):** ${(physics.iceThermalStabilityFactor * 100).toFixed(1)}%
- **Solar Illumination:** ${inputs.illuminationPct}% over ${inputs.solarExposureHours} h (${physics.effectiveIlluminationHours} h effective)

## 3. Regolith Excavation & Material Batch Accounting
- **Excavation Footprint:** ${inputs.excavationAreaM2} m² × ${inputs.excavationDepthM} m depth = **${physics.excavatedVolumeM3} m³**
- **Bulk Regolith Density:** ${inputs.regolithDensityKgM3} kg/m³
- **Total Excavated Mass (M = A × D × ρ):** **${physics.excavatedMassKg} kg**
- **Batch Mode:** ${inputs.allowSequentialTailingsReuse ? 'Sequential Tailings Reuse Enabled' : 'Strict Independent Batches (No Double-Processing)'}
- **Water Batch Feedstock:** ${physics.waterFeedstockMassKg} kg (Max Processable: ${physics.maxProcessableWaterMassKg} kg)
- **Oxygen Batch Feedstock:** ${physics.oxygenFeedstockMassKg} kg (Max Processable: ${physics.maxProcessableOxygenMassKg} kg)

## 4. Water-Ice Extraction Analysis
- **Assumed Ice Concentration (Ci):** ${inputs.iceConcentrationPct}% wt (Explicit assumption / analog)
- **Theoretical Water Yield (Pre-Power):** ${physics.theoreticalWaterKg} kg H₂O
- **Energy-Constrained Achievable Water:** **${physics.achievableWaterKg} kg H₂O** (Throttle: ${(physics.waterThrottleRatio * 100).toFixed(1)}%)
- **Water Energy Demand / Allocated:** ${physics.waterThermalEnergyKwh} kWh / ${physics.waterAllocatedEnergyKwh} kWh (${physics.waterSpecificEnergyKwhPerKg} kWh/kg H₂O)
- **Water Feasibility:** ${physics.waterFeasibility}

## 5. Process-Specific Oxygen Extraction Analysis
- **Method:** ${oxMethod.label} (${inputs.oxygenProcessingTempK} K)
- **Chemically Bound Oxygen (Informational):** ${inputs.chemicallyBoundOxygenPct}% wt
- **Effective Recoverable O₂ Fraction:** ${physics.oxygenChemistry.effectiveRecoverableFractionPct}% wt
- **Intermediate Product:** ${physics.oxygenChemistry.intermediateProductKg} kg (${physics.oxygenChemistry.intermediateProductLabel})
- **Reactant Makeup Loss:** ${physics.oxygenChemistry.reactantMakeupRequiredKg} kg
- **Theoretical Oxygen Yield (Pre-Power):** ${physics.theoreticalOxygenKg} kg O₂
- **Energy-Constrained Achievable Oxygen:** **${physics.achievableOxygenKg} kg O₂** (Throttle: ${(physics.oxygenThrottleRatio * 100).toFixed(1)}%)
- **Energy Breakdown:** Sensible ${physics.oxygenChemistry.sensibleThermalEnergyKwh} kWh + Reactor ${physics.oxygenChemistry.reactionOrElectrolysisEnergyKwh} kWh + Downstream Electrolysis/Loop ${physics.oxygenChemistry.gasLoopOrDownstreamEnergyKwh} kWh
- **Oxygen Energy Demand / Allocated:** ${physics.oxygenProcessingEnergyKwh} kWh / ${physics.oxygenAllocatedEnergyKwh} kWh (${physics.oxygenSpecificEnergyKwhPerKg} kWh/kg O₂)

## 6. Independent Energy Budget & Losses
- **Solar Generation (Es):** ${physics.solarEnergyKwh} kWh (Peak: ${physics.peakSolarPowerKw} kW)
- **Auxiliary Supply:** ${physics.auxiliaryEnergyKwh} kWh | **Effective Storage:** ${physics.effectiveStoredEnergyKwh} kWh
- **Bus & Storage Distribution Losses:** -${physics.distributionLossKwh} kWh
- **Total Net Available Energy:** **${physics.totalAvailableEnergyKwh} kWh**
- **Total Required Energy:** **${physics.totalRequiredEnergyKwh} kWh** (Excavation ${physics.excavationEnergyKwh} + Water ${physics.waterThermalEnergyKwh} + Oxygen ${physics.oxygenProcessingEnergyKwh} + Thermal Mgmt ${physics.thermalManagementEnergyKwh} + Support ${physics.supportEnergyKwh} kWh)
- **Net Energy Balance:** ${physics.energySurplusOrDeficitKwh >= 0 ? '+' : ''}${physics.energySurplusOrDeficitKwh} kWh

## 7. Monte Carlo Uncertainty (${physics.monteCarlo.sampleCount} Trials) & Sensitivity Ranking
- **Water Yield Distribution:** Mean ${physics.monteCarlo.waterMeanKg} kg | Median ${physics.monteCarlo.waterMedianKg} kg | StdDev ${physics.monteCarlo.waterStdDevKg} kg | **P05–P95: ${physics.monteCarlo.waterP05Kg} – ${physics.monteCarlo.waterP95Kg} kg**
- **Oxygen Yield Distribution:** Mean ${physics.monteCarlo.oxygenMeanKg} kg | Median ${physics.monteCarlo.oxygenMedianKg} kg | StdDev ${physics.monteCarlo.oxygenStdDevKg} kg | **P05–P95: ${physics.monteCarlo.oxygenP05Kg} – ${physics.monteCarlo.oxygenP95Kg} kg**
- **Stochastic Energy Feasibility Probability:** **${physics.monteCarlo.feasibilityProbabilityPct}%**
- *Note:* ${physics.monteCarlo.disclaimer}

| Parameter (±20% Swing) | Water Sens. | Oxygen Sens. | Energy Sens. |
| :--- | :---: | :---: | :---: |
${sensRows}

## 8. Experimental ML Surrogate Validation (Out-of-Sample)
- **Architecture:** ${ml.modelType} (${ml.trainingSampleCount} Train / ${ml.testSampleCount} Held-Out Test, ${ml.cvFolds}-Fold CV)
- **Water Model:** Pred ${ml.waterModel.predictedValue} kg | Test R²=${ml.waterModel.testR2} | CV R²=${ml.waterModel.cvMeanR2} | MAE=${ml.waterModel.testMae} | RMSE=${ml.waterModel.testRmse}
- **Oxygen Model:** Pred ${ml.oxygenModel.predictedValue} kg | Test R²=${ml.oxygenModel.testR2} | CV R²=${ml.oxygenModel.cvMeanR2} | MAE=${ml.oxygenModel.testMae} | RMSE=${ml.oxygenModel.testRmse}
- **Energy Model:** Pred ${ml.energyModel.predictedValue} kWh | Test R²=${ml.energyModel.testR2} | CV R²=${ml.energyModel.cvMeanR2} | MAE=${ml.energyModel.testMae} | RMSE=${ml.energyModel.testRmse}
- *Disclaimer:* ${ml.disclaimer}

## 9. AI Engineering Recommendations
${recommendations.map((r) => `- **[${r.priority.toUpperCase()}] ${r.title}:** ${r.detail}`).join('\n')}

## 10. Scientific Assumptions & Limitations
### Assumptions
${scientificAssumptions.map((a) => `- ${a}`).join('\n')}

### Limitations
${limitations.map((l) => `- ${l}`).join('\n')}
`;
}

export function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
