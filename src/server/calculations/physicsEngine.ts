import {
  MonteCarloSummary,
  PhysicsResults,
  SensitivityRankingItem,
  SimulationInputs,
} from '../../types/simulation';
import { evaluateOxygenChemistry } from './oxygenChemistry';
import { evaluateOneDimensionalThermalModel } from './thermalModel';
import { runMonteCarloUncertainty, runSensitivityAnalysis } from './uncertaintyEngine';

const SOLAR_IRRADIANCE_WM2 = 1361; // 1 AU mean solar irradiance (W/m^2)
const WATER_SUBLIMATION_LATENT_KJ_KG = 2834;
const WATER_EXTRACTION_TARGET_TEMP_K = 473; // 200 C thermal volatile extraction chamber

function round(val: number, digits = 2): number {
  const p = Math.pow(10, digits);
  return Math.round(val * p) / p;
}

const EMPTY_MC: MonteCarloSummary = {
  sampleCount: 0,
  waterMeanKg: 0,
  waterMedianKg: 0,
  waterStdDevKg: 0,
  waterP05Kg: 0,
  waterP95Kg: 0,
  oxygenMeanKg: 0,
  oxygenMedianKg: 0,
  oxygenStdDevKg: 0,
  oxygenP05Kg: 0,
  oxygenP95Kg: 0,
  energyMeanKwh: 0,
  energyP05Kwh: 0,
  energyP95Kwh: 0,
  feasibilityProbabilityPct: 0,
  disclaimer: '',
};

export function runPhysicsSimulation(
  inputs: SimulationInputs,
  options?: {
    includeSweeps?: boolean;
    includeUncertainty?: boolean;
    simulationId?: string;
  }
): PhysicsResults {
  const includeSweeps = options?.includeSweeps ?? true;
  const includeUncertainty = options?.includeUncertainty ?? true;
  const simulationId =
    options?.simulationId ?? `LUN-${Date.now().toString(36).toUpperCase().slice(-6)}`;

  // 1. Excavated Regolith Mass: M = A * D * rho
  const excavatedVolumeM3 = inputs.excavationAreaM2 * inputs.excavationDepthM;
  const excavatedMassKg = excavatedVolumeM3 * inputs.regolithDensityKgM3;
  const excavationDurationHours = excavatedMassKg / Math.max(1, inputs.excavatorCapacityKgHr);

  // Depth-dependent compaction drag energy (kWh)
  const depthPenaltyFactor = 1 + 0.22 * inputs.excavationDepthM;
  const baseExcavationKwhPerTonne = 1.65;
  const excavationEnergyKwh =
    (excavatedMassKg / 1000) * baseExcavationKwhPerTonne * depthPenaltyFactor;

  // 2. Material Batch Accounting (Strict no-double-processing unless user opts into sequential tailings reuse)
  const waterShare = inputs.waterFeedstockSharePct / 100;
  const waterFeedstockMassKg = excavatedMassKg * waterShare;
  const oxygenFeedstockMassKg = inputs.allowSequentialTailingsReuse
    ? excavatedMassKg
    : excavatedMassKg * (1 - waterShare);

  // 3. 1D Subsurface Thermal Conduction & Ice Stability Model
  const thermal = evaluateOneDimensionalThermalModel(inputs);
  const stabilityFactor = thermal.iceThermalStabilityFactor;

  // 4. Independent Water-Ice Extraction Pathway
  const ci = inputs.iceConcentrationPct / 100;
  const etaW = inputs.waterRecoveryEfficiencyPct / 100;
  const thermalContainment = Math.max(0.15, inputs.thermalContainmentEffPct / 100);
  const cpKjKgK = inputs.regolithSpecificHeatJKgK / 1000;

  // Theoretical water before energy limits: Mw = M_water_feed * Ci * eta_w * f_thermal(z, T)
  const theoreticalWaterKg = waterFeedstockMassKg * ci * etaW * stabilityFactor;

  // Water process energy: sensible heat of icy regolith + ice sublimation latent heat + cold-trap condensation pump
  const deltaTWater = Math.max(
    20,
    WATER_EXTRACTION_TARGET_TEMP_K - thermal.estimatedSubsurfaceTempK
  );
  const sensibleHeatKj = waterFeedstockMassKg * cpKjKgK * deltaTWater;
  const iceMassInFeedKg = waterFeedstockMassKg * ci;
  const latentHeatKj = iceMassInFeedKg * WATER_SUBLIMATION_LATENT_KJ_KG;
  const coldTrapCompressionKwh = theoreticalWaterKg * 0.45;
  const waterThermalEnergyKwh =
    waterFeedstockMassKg > 0 && ci > 0
      ? (sensibleHeatKj + latentHeatKj) / 3600 / thermalContainment + coldTrapCompressionKwh
      : 0;

  // 5. Independent Process-Specific Oxygen Chemistry Pathway
  const oxygenEval = evaluateOxygenChemistry(inputs, oxygenFeedstockMassKg);
  const theoreticalOxygenKg = oxygenEval.theoreticalOxygenKg;
  const oxygenProcessingEnergyKwh = oxygenEval.totalRequiredEnergyKwh;

  // 6. Independent Solar, Storage Distribution, Thermal Management & Support Energy Budget
  const orientationFactor = Math.max(
    0.05,
    Math.cos((inputs.panelOrientationDeg * Math.PI) / 180)
  );
  const shadingFactor = Math.max(0, 1 - inputs.shadingPct / 100);
  const effectiveSolarIrradianceWm2 =
    SOLAR_IRRADIANCE_WM2 * orientationFactor * shadingFactor;
  const effectiveIlluminationHours =
    inputs.solarExposureHours * (inputs.illuminationPct / 100);
  const etaP = inputs.solarPanelEfficiencyPct / 100;
  const peakSolarPowerKw =
    (effectiveSolarIrradianceWm2 * inputs.solarPanelAreaM2 * etaP) / 1000;

  const solarEnergyKwh = peakSolarPowerKw * effectiveIlluminationHours;
  const auxiliaryEnergyKwh = inputs.auxiliaryPowerKw * inputs.solarExposureHours;
  const storageEff = Math.max(0.6, Math.min(0.99, inputs.storageDistributionEffPct / 100));
  const effectiveStoredEnergyKwh = inputs.storedEnergyKwh * storageEff;

  // Bus distribution loss (~3% on solar/auxiliary power conditioning)
  const rawGenerationKwh = solarEnergyKwh + auxiliaryEnergyKwh;
  const busLossKwh = rawGenerationKwh * 0.03;
  const storageLossKwh = inputs.storedEnergyKwh - effectiveStoredEnergyKwh;
  const distributionLossKwh = busLossKwh + storageLossKwh;

  const totalAvailableEnergyKwh = Math.max(
    0,
    rawGenerationKwh * 0.97 + effectiveStoredEnergyKwh
  );

  // Support equipment (avionics, comms, dust mitigation) + Thermal Management (radiator/cryo-keep-alive)
  const supportEnergyKwh = 0.45 * inputs.solarExposureHours;
  const thermalManagementPowerKw =
    thermal.estimatedSubsurfaceTempK < 80
      ? 0.65 // Cryogenic rover electronics survival heating inside PSR
      : thermal.estimatedSubsurfaceTempK > 220
      ? 0.55 // Equatorial daytime active radiator/loop rejection
      : 0.35;
  const thermalManagementEnergyKwh = thermalManagementPowerKw * inputs.solarExposureHours;

  const mandatoryOverheadEnergyKwh =
    excavationEnergyKwh + supportEnergyKwh + thermalManagementEnergyKwh;
  const totalRequiredEnergyKwh =
    mandatoryOverheadEnergyKwh + waterThermalEnergyKwh + oxygenProcessingEnergyKwh;
  const energySurplusOrDeficitKwh = totalAvailableEnergyKwh - totalRequiredEnergyKwh;

  // 7. Independent Energy Budget Allocation & Priority Strategy
  let waterAllocatedEnergyKwh = waterThermalEnergyKwh;
  let oxygenAllocatedEnergyKwh = oxygenProcessingEnergyKwh;
  let waterThrottleRatio = 1.0;
  let oxygenThrottleRatio = 1.0;
  let energyFeasibility: PhysicsResults['energyFeasibility'] = 'Nominal';
  let excavationFeasible = true;

  if (totalAvailableEnergyKwh < mandatoryOverheadEnergyKwh) {
    // Cannot cover mandatory excavation + support + thermal management overhead
    excavationFeasible = false;
    energyFeasibility = 'Infeasible';
    waterAllocatedEnergyKwh = 0;
    oxygenAllocatedEnergyKwh = 0;
    waterThrottleRatio = 0;
    oxygenThrottleRatio = 0;
  } else {
    const remainingProcessBudgetKwh = Math.max(
      0,
      totalAvailableEnergyKwh - mandatoryOverheadEnergyKwh
    );
    const totalProcessDemandKwh = waterThermalEnergyKwh + oxygenProcessingEnergyKwh;

    if (totalProcessDemandKwh > 0 && remainingProcessBudgetKwh < totalProcessDemandKwh - 0.01) {
      energyFeasibility = 'Energy-Limited';

      switch (inputs.energyStrategy) {
        case 'water_first': {
          waterAllocatedEnergyKwh = Math.min(waterThermalEnergyKwh, remainingProcessBudgetKwh);
          const leftover = Math.max(0, remainingProcessBudgetKwh - waterAllocatedEnergyKwh);
          oxygenAllocatedEnergyKwh = Math.min(oxygenProcessingEnergyKwh, leftover);
          break;
        }
        case 'oxygen_first': {
          oxygenAllocatedEnergyKwh = Math.min(oxygenProcessingEnergyKwh, remainingProcessBudgetKwh);
          const leftover = Math.max(0, remainingProcessBudgetKwh - oxygenAllocatedEnergyKwh);
          waterAllocatedEnergyKwh = Math.min(waterThermalEnergyKwh, leftover);
          break;
        }
        case 'custom_split': {
          const wTarget = remainingProcessBudgetKwh * (inputs.customWaterEnergySharePct / 100);
          const oTarget = remainingProcessBudgetKwh - wTarget;
          waterAllocatedEnergyKwh = Math.min(waterThermalEnergyKwh, wTarget);
          oxygenAllocatedEnergyKwh = Math.min(oxygenProcessingEnergyKwh, oTarget);
          // Reclaim any unused cap if one pathway needed less than its custom share
          const unused =
            remainingProcessBudgetKwh - (waterAllocatedEnergyKwh + oxygenAllocatedEnergyKwh);
          if (unused > 0.01) {
            if (waterAllocatedEnergyKwh < waterThermalEnergyKwh) {
              const addW = Math.min(unused, waterThermalEnergyKwh - waterAllocatedEnergyKwh);
              waterAllocatedEnergyKwh += addW;
            } else if (oxygenAllocatedEnergyKwh < oxygenProcessingEnergyKwh) {
              const addO = Math.min(unused, oxygenProcessingEnergyKwh - oxygenAllocatedEnergyKwh);
              oxygenAllocatedEnergyKwh += addO;
            }
          }
          break;
        }
        case 'proportional':
        default: {
          const ratio = remainingProcessBudgetKwh / totalProcessDemandKwh;
          waterAllocatedEnergyKwh = waterThermalEnergyKwh * ratio;
          oxygenAllocatedEnergyKwh = oxygenProcessingEnergyKwh * ratio;
          break;
        }
      }

      waterThrottleRatio =
        waterThermalEnergyKwh > 0
          ? Math.min(1, waterAllocatedEnergyKwh / waterThermalEnergyKwh)
          : 1;
      oxygenThrottleRatio =
        oxygenProcessingEnergyKwh > 0
          ? Math.min(1, oxygenAllocatedEnergyKwh / oxygenProcessingEnergyKwh)
          : 1;

      if (waterThrottleRatio <= 0.005 && oxygenThrottleRatio <= 0.005) {
        energyFeasibility = 'Infeasible';
      }
    }
  }

  // Strictly enforce physical upper bounds: achievable <= theoretical <= resource content
  const achievableWaterKg = Math.min(
    theoreticalWaterKg,
    waterFeedstockMassKg * ci,
    theoreticalWaterKg * waterThrottleRatio
  );
  const achievableOxygenKg = Math.min(
    theoreticalOxygenKg,
    oxygenFeedstockMassKg * (inputs.chemicallyBoundOxygenPct / 100),
    theoreticalOxygenKg * oxygenThrottleRatio
  );

  const maxProcessableWaterMassKg = waterFeedstockMassKg * waterThrottleRatio;
  const maxProcessableOxygenMassKg = oxygenFeedstockMassKg * oxygenThrottleRatio;
  const maxAchievableProcessMassKg = inputs.allowSequentialTailingsReuse
    ? Math.min(excavatedMassKg, Math.max(maxProcessableWaterMassKg, maxProcessableOxygenMassKg))
    : maxProcessableWaterMassKg + maxProcessableOxygenMassKg;

  const totalProcessDemand = waterThermalEnergyKwh + oxygenProcessingEnergyKwh;
  const energyThrottleRatio =
    totalProcessDemand > 0
      ? (waterAllocatedEnergyKwh + oxygenAllocatedEnergyKwh) / totalProcessDemand
      : excavationFeasible
      ? 1
      : 0;

  let waterFeasibility: PhysicsResults['waterFeasibility'] = 'Feasible';
  if (inputs.iceConcentrationPct <= 0.001 || waterFeedstockMassKg <= 0) {
    waterFeasibility = 'No Ice Assumed';
  } else if (stabilityFactor < 0.25) {
    waterFeasibility = 'Thermally Unstable';
  } else if (waterThrottleRatio < 0.999) {
    waterFeasibility = 'Energy-Limited';
  }

  let oxygenFeasibility: PhysicsResults['oxygenFeasibility'] = 'Feasible';
  if (!excavationFeasible || oxygenThrottleRatio < 0.005) {
    oxygenFeasibility = 'Infeasible';
  } else if (oxygenThrottleRatio < 0.999) {
    oxygenFeasibility = 'Energy-Limited';
  }

  const waterSpecificEnergyKwhPerKg =
    achievableWaterKg > 0.01 ? waterAllocatedEnergyKwh / achievableWaterKg : 0;
  const oxygenSpecificEnergyKwhPerKg =
    achievableOxygenKg > 0.01 ? oxygenAllocatedEnergyKwh / achievableOxygenKg : 0;

  const totalTheoreticalOutput = theoreticalWaterKg + theoreticalOxygenKg;
  const totalAchievableOutput = achievableWaterKg + achievableOxygenKg;
  const overallProcessingEfficiencyPct =
    totalTheoreticalOutput > 0 ? (totalAchievableOutput / totalTheoreticalOutput) * 100 : 0;

  // 8. Sensitivity Sweeps
  const depthSweep: PhysicsResults['depthSweep'] = [];
  const temperatureSweep: PhysicsResults['temperatureSweep'] = [];

  if (includeSweeps) {
    const depthPoints = [0.1, 0.25, 0.45, 0.75, 1.0, 1.5, 2.0, 2.5, 3.0];
    for (const d of depthPoints) {
      const sub = runPhysicsSimulation(
        { ...inputs, excavationDepthM: d },
        { includeSweeps: false, includeUncertainty: false, simulationId }
      );
      depthSweep.push({
        depthM: d,
        excavatedMassKg: sub.excavatedMassKg,
        subsurfaceTempK: sub.thermal.estimatedSubsurfaceTempK,
        theoreticalWaterKg: sub.theoreticalWaterKg,
        achievableWaterKg: sub.achievableWaterKg,
        achievableOxygenKg: sub.achievableOxygenKg,
        requiredEnergyKwh: sub.totalRequiredEnergyKwh,
        availableEnergyKwh: sub.totalAvailableEnergyKwh,
      });
    }

    const tempPoints = [40, 70, 95, 110, 125, 145, 175, 220, 280];
    for (const t of tempPoints) {
      const sub = runPhysicsSimulation(
        { ...inputs, surfaceTempK: t },
        { includeSweeps: false, includeUncertainty: false, simulationId }
      );
      temperatureSweep.push({
        tempK: t,
        stabilityFactorPct: round(sub.iceThermalStabilityFactor * 100, 1),
        waterEnergyKwh: sub.waterThermalEnergyKwh,
        achievableWaterKg: sub.achievableWaterKg,
      });
    }
  }

  // Base result before Monte Carlo
  const baseResults: PhysicsResults = {
    simulationId,
    timestampIso: new Date().toISOString(),
    excavatedVolumeM3: round(excavatedVolumeM3, 2),
    excavatedMassKg: round(excavatedMassKg, 1),
    excavationDurationHours: round(excavationDurationHours, 2),
    excavationEnergyKwh: round(excavationEnergyKwh, 2),
    excavationFeasible,
    waterFeedstockMassKg: round(waterFeedstockMassKg, 1),
    oxygenFeedstockMassKg: round(oxygenFeedstockMassKg, 1),
    maxProcessableWaterMassKg: round(maxProcessableWaterMassKg, 1),
    maxProcessableOxygenMassKg: round(maxProcessableOxygenMassKg, 1),
    maxAchievableProcessMassKg: round(maxAchievableProcessMassKg, 1),
    thermal,
    iceThermalStabilityFactor: thermal.iceThermalStabilityFactor,
    theoreticalWaterKg: round(theoreticalWaterKg, 2),
    achievableWaterKg: round(achievableWaterKg, 2),
    waterUncertaintyRangeKg: [round(achievableWaterKg, 2), round(achievableWaterKg, 2)],
    waterThermalEnergyKwh: round(waterThermalEnergyKwh, 2),
    waterAllocatedEnergyKwh: round(waterAllocatedEnergyKwh, 2),
    waterThrottleRatio: round(waterThrottleRatio, 3),
    waterSpecificEnergyKwhPerKg: round(waterSpecificEnergyKwhPerKg, 2),
    waterFeasibility,
    oxygenChemistry: oxygenEval.diagnostics,
    theoreticalOxygenKg: round(theoreticalOxygenKg, 2),
    achievableOxygenKg: round(achievableOxygenKg, 2),
    oxygenUncertaintyRangeKg: [round(achievableOxygenKg, 2), round(achievableOxygenKg, 2)],
    oxygenProcessingEnergyKwh: round(oxygenProcessingEnergyKwh, 2),
    oxygenAllocatedEnergyKwh: round(oxygenAllocatedEnergyKwh, 2),
    oxygenThrottleRatio: round(oxygenThrottleRatio, 3),
    oxygenSpecificEnergyKwhPerKg: round(oxygenSpecificEnergyKwhPerKg, 2),
    oxygenFeasibility,
    solarIrradianceWm2: SOLAR_IRRADIANCE_WM2,
    effectiveSolarIrradianceWm2: round(effectiveSolarIrradianceWm2, 1),
    effectiveIlluminationHours: round(effectiveIlluminationHours, 1),
    peakSolarPowerKw: round(peakSolarPowerKw, 2),
    solarEnergyKwh: round(solarEnergyKwh, 2),
    auxiliaryEnergyKwh: round(auxiliaryEnergyKwh, 2),
    effectiveStoredEnergyKwh: round(effectiveStoredEnergyKwh, 2),
    distributionLossKwh: round(distributionLossKwh, 2),
    totalAvailableEnergyKwh: round(totalAvailableEnergyKwh, 2),
    thermalManagementEnergyKwh: round(thermalManagementEnergyKwh, 2),
    supportEnergyKwh: round(supportEnergyKwh, 2),
    totalRequiredEnergyKwh: round(totalRequiredEnergyKwh, 2),
    energySurplusOrDeficitKwh: round(energySurplusOrDeficitKwh, 2),
    energyThrottleRatio: round(energyThrottleRatio, 3),
    overallProcessingEfficiencyPct: round(overallProcessingEfficiencyPct, 1),
    energyFeasibility,
    monteCarlo: EMPTY_MC,
    sensitivityRanking: [],
    depthSweep,
    temperatureSweep,
  };

  if (includeUncertainty) {
    const mc = runMonteCarloUncertainty(inputs, runPhysicsSimulation, 150);
    const sensitivityRanking: SensitivityRankingItem[] = runSensitivityAnalysis(
      inputs,
      baseResults,
      runPhysicsSimulation
    );
    baseResults.monteCarlo = mc;
    baseResults.sensitivityRanking = sensitivityRanking;
    baseResults.waterUncertaintyRangeKg = [mc.waterP05Kg, mc.waterP95Kg];
    baseResults.oxygenUncertaintyRangeKg = [mc.oxygenP05Kg, mc.oxygenP95Kg];
  }

  return baseResults;
}
