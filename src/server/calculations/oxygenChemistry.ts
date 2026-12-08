import { OXYGEN_METHOD_SPECS } from '../../data/lunarSites';
import { OxygenChemistryDiagnostics, SimulationInputs } from '../../types/simulation';

// Stoichiometric mass constants
// FeTiO3 (151.71 g/mol) -> 1 mol O liberated per mol FeTiO3 => 16 / 151.71 = 10.546% O2 mass of pure ilmenite
const ILMENITE_OXYGEN_YIELD_MASS_FRACTION = 0.1055;
// H2O (18.015 g/mol) -> O (15.999 g/mol): 1.126 kg H2O needed per 1.0 kg O2
const H2O_PER_KG_O2 = 1.126;
// Stoichiometric H2 mass required to reduce 1 kg O2 equivalent: 2.016 / 15.999 = 0.126 kg H2 / kg O2
const H2_CIRCULATED_PER_KG_O2 = 0.126;
// Carbothermal CH4 circulation ratio (~0.50 kg CH4 equiv / kg O2)
const CH4_CIRCULATED_PER_KG_O2 = 0.5;

/**
 * Process-Specific Oxygen Extraction Chemistry & Energy Models:
 * 1. Hydrogen Reduction: Bounded by FeTiO3 ilmenite content; produces intermediate H2O vapor,
 *    requires closed-loop H2 recycling + downstream water electrolysis to obtain O2.
 * 2. Molten Regolith Electrolysis (MRE): High-temp (~1873 K) silicate melt direct oxide electrolysis.
 * 3. Carbothermal Reduction: High-temp (~1923 K) CH4/C silicate reduction yielding CO/H2 syngas,
 *    followed by Sabatier methanation + water electrolysis loop.
 */
export function evaluateOxygenChemistry(
  inputs: SimulationInputs,
  oxygenFeedstockMassKg: number
): {
  diagnostics: OxygenChemistryDiagnostics;
  theoreticalOxygenKg: number;
  totalRequiredEnergyKwh: number;
} {
  const spec = OXYGEN_METHOD_SPECS[inputs.oxygenMethod];
  const cpKjKgK = inputs.regolithSpecificHeatJKgK / 1000;
  const thermalContainment = Math.max(0.15, inputs.thermalContainmentEffPct / 100);
  const etaO = inputs.oxygenExtractionEfficiencyPct / 100;

  let effectiveRecoverableFractionPct = inputs.recoverableOxygenFractionPct;
  let intermediateProductLabel = 'Direct Gaseous O2';
  let intermediateProductKg = 0;
  let reactantMakeupRequiredKg = 0;
  let sensibleThermalEnergyKwh = 0;
  let reactionOrElectrolysisEnergyKwh = 0;
  let gasLoopOrDownstreamEnergyKwh = 0;

  // Sensible heating delta T from ambient regolith to reactor temperature
  const deltaTK = Math.max(300, inputs.oxygenProcessingTempK - inputs.surfaceTempK);

  if (inputs.oxygenMethod === 'hydrogen_reduction') {
    // Yield cannot exceed ilmenite stoichiometric oxygen limit OR user-configured ceiling
    const ilmeniteOxygenCeilingPct = inputs.ilmeniteFractionPct * ILMENITE_OXYGEN_YIELD_MASS_FRACTION * 100 * 0.35; // +minor non-ilmenite FeO glass (~35% bonus ceiling)
    const maxPhysicallyJustifiedPct = Math.max(
      inputs.ilmeniteFractionPct * ILMENITE_OXYGEN_YIELD_MASS_FRACTION,
      ilmeniteOxygenCeilingPct
    );
    effectiveRecoverableFractionPct = Math.min(
      inputs.recoverableOxygenFractionPct,
      Math.max(0.5, maxPhysicallyJustifiedPct)
    );

    const theoreticalOxygenKg =
      oxygenFeedstockMassKg * (effectiveRecoverableFractionPct / 100) * etaO;

    // Step A: Fluidized bed reduction produces intermediate H2O vapor (never O2 directly)
    intermediateProductLabel = 'Intermediate H2O Vapor';
    intermediateProductKg = theoreticalOxygenKg * H2O_PER_KG_O2;

    // Step B: H2 makeup loss from incomplete loop recycling
    const h2RecycleLossFraction = Math.max(0.002, 1 - inputs.hydrogenRecycleEffPct / 100);
    reactantMakeupRequiredKg =
      theoreticalOxygenKg * H2_CIRCULATED_PER_KG_O2 * h2RecycleLossFraction;

    // Sensible heat to ~1173 K with 50% regenerative heat recuperation
    sensibleThermalEnergyKwh =
      oxygenFeedstockMassKg > 0
        ? ((oxygenFeedstockMassKg * cpKjKgK * deltaTK) / 3600) *
          (0.5 / thermalContainment)
        : 0;

    // Reduction hearth heat + H2 sweep compression
    reactionOrElectrolysisEnergyKwh = theoreticalOxygenKg * spec.electrochemicalKwhPerKgO2;
    // Downstream PEM/SOEC water electrolysis + condenser energy (mandatory to yield O2!)
    gasLoopOrDownstreamEnergyKwh = theoreticalOxygenKg * spec.waterElectrolysisKwhPerKgO2;

    const totalRequiredEnergyKwh =
      sensibleThermalEnergyKwh + reactionOrElectrolysisEnergyKwh + gasLoopOrDownstreamEnergyKwh;

    return {
      theoreticalOxygenKg,
      totalRequiredEnergyKwh,
      diagnostics: {
        method: inputs.oxygenMethod,
        methodLabel: spec.label,
        operatingTempK: inputs.oxygenProcessingTempK,
        feedstockMassKg: Number(oxygenFeedstockMassKg.toFixed(1)),
        effectiveRecoverableFractionPct: Number(effectiveRecoverableFractionPct.toFixed(2)),
        chemicallyBoundOxygenPct: inputs.chemicallyBoundOxygenPct,
        intermediateProductLabel,
        intermediateProductKg: Number(intermediateProductKg.toFixed(2)),
        reactantMakeupRequiredKg: Number(reactantMakeupRequiredKg.toFixed(3)),
        sensibleThermalEnergyKwh: Number(sensibleThermalEnergyKwh.toFixed(2)),
        reactionOrElectrolysisEnergyKwh: Number(reactionOrElectrolysisEnergyKwh.toFixed(2)),
        gasLoopOrDownstreamEnergyKwh: Number(gasLoopOrDownstreamEnergyKwh.toFixed(2)),
        totalTheoreticalEnergyKwh: Number(totalRequiredEnergyKwh.toFixed(2)),
        expectedProducts: spec.expectedProducts,
        operationalConstraints: spec.operationalConstraints,
      },
    };
  }

  if (inputs.oxygenMethod === 'molten_electrolysis') {
    // MRE can access bulk silicate/oxide oxygen up to ~28-32% of bulk mass depending on melt chemistry
    effectiveRecoverableFractionPct = Math.min(
      inputs.recoverableOxygenFractionPct,
      inputs.chemicallyBoundOxygenPct * 0.72
    );

    const theoreticalOxygenKg =
      oxygenFeedstockMassKg * (effectiveRecoverableFractionPct / 100) * etaO;

    intermediateProductLabel = 'Molten Oxide Electrolyte + Alloy Slag';
    intermediateProductKg = oxygenFeedstockMassKg - theoreticalOxygenKg;
    reactantMakeupRequiredKg = 0; // No consumable reactant gases

    // High sensible heat + latent heat of silicate fusion (~420 kJ/kg) with 35% heat recovery
    const latentFusionKj = oxygenFeedstockMassKg * 420;
    const sensibleKj = oxygenFeedstockMassKg * cpKjKgK * deltaTK;
    sensibleThermalEnergyKwh =
      oxygenFeedstockMassKg > 0
        ? ((sensibleKj + latentFusionKj) / 3600) * (0.65 / thermalContainment)
        : 0;

    // Direct electrochemical dissociation + Joule resistance in melt
    reactionOrElectrolysisEnergyKwh = theoreticalOxygenKg * spec.electrochemicalKwhPerKgO2;
    // Gas scrubbing, cooling & compression
    gasLoopOrDownstreamEnergyKwh = theoreticalOxygenKg * 0.85;

    const totalRequiredEnergyKwh =
      sensibleThermalEnergyKwh + reactionOrElectrolysisEnergyKwh + gasLoopOrDownstreamEnergyKwh;

    return {
      theoreticalOxygenKg,
      totalRequiredEnergyKwh,
      diagnostics: {
        method: inputs.oxygenMethod,
        methodLabel: spec.label,
        operatingTempK: inputs.oxygenProcessingTempK,
        feedstockMassKg: Number(oxygenFeedstockMassKg.toFixed(1)),
        effectiveRecoverableFractionPct: Number(effectiveRecoverableFractionPct.toFixed(2)),
        chemicallyBoundOxygenPct: inputs.chemicallyBoundOxygenPct,
        intermediateProductLabel,
        intermediateProductKg: Number(Math.max(0, intermediateProductKg).toFixed(1)),
        reactantMakeupRequiredKg: 0,
        sensibleThermalEnergyKwh: Number(sensibleThermalEnergyKwh.toFixed(2)),
        reactionOrElectrolysisEnergyKwh: Number(reactionOrElectrolysisEnergyKwh.toFixed(2)),
        gasLoopOrDownstreamEnergyKwh: Number(gasLoopOrDownstreamEnergyKwh.toFixed(2)),
        totalTheoreticalEnergyKwh: Number(totalRequiredEnergyKwh.toFixed(2)),
        expectedProducts: spec.expectedProducts,
        operationalConstraints: spec.operationalConstraints,
      },
    };
  }

  // Carbothermal Reduction (CH4 / C)
  effectiveRecoverableFractionPct = Math.min(
    inputs.recoverableOxygenFractionPct,
    inputs.chemicallyBoundOxygenPct * 0.58
  );

  const theoreticalOxygenKg =
    oxygenFeedstockMassKg * (effectiveRecoverableFractionPct / 100) * etaO;

  intermediateProductLabel = 'CO + H2 Syngas Intermediate';
  // 28/16 = 1.75 kg CO per kg O2 liberated
  intermediateProductKg = theoreticalOxygenKg * 1.75;

  const carbonLossFraction = Math.max(0.005, 1 - inputs.carbonRecoveryEffPct / 100);
  reactantMakeupRequiredKg =
    theoreticalOxygenKg * CH4_CIRCULATED_PER_KG_O2 * carbonLossFraction;

  // High-temp molten zone sensible + fusion heating (~400 kJ/kg)
  const latentFusionKj = oxygenFeedstockMassKg * 400;
  const sensibleKj = oxygenFeedstockMassKg * cpKjKgK * deltaTK;
  sensibleThermalEnergyKwh =
    oxygenFeedstockMassKg > 0
      ? ((sensibleKj + latentFusionKj) / 3600) * (0.6 / thermalContainment)
      : 0;

  reactionOrElectrolysisEnergyKwh = theoreticalOxygenKg * spec.electrochemicalKwhPerKgO2;
  // Downstream Sabatier methanation + water electrolysis loop
  gasLoopOrDownstreamEnergyKwh = theoreticalOxygenKg * spec.waterElectrolysisKwhPerKgO2;

  const totalRequiredEnergyKwh =
    sensibleThermalEnergyKwh + reactionOrElectrolysisEnergyKwh + gasLoopOrDownstreamEnergyKwh;

  return {
    theoreticalOxygenKg,
    totalRequiredEnergyKwh,
    diagnostics: {
      method: inputs.oxygenMethod,
      methodLabel: spec.label,
      operatingTempK: inputs.oxygenProcessingTempK,
      feedstockMassKg: Number(oxygenFeedstockMassKg.toFixed(1)),
      effectiveRecoverableFractionPct: Number(effectiveRecoverableFractionPct.toFixed(2)),
      chemicallyBoundOxygenPct: inputs.chemicallyBoundOxygenPct,
      intermediateProductLabel,
      intermediateProductKg: Number(intermediateProductKg.toFixed(2)),
      reactantMakeupRequiredKg: Number(reactantMakeupRequiredKg.toFixed(3)),
      sensibleThermalEnergyKwh: Number(sensibleThermalEnergyKwh.toFixed(2)),
      reactionOrElectrolysisEnergyKwh: Number(reactionOrElectrolysisEnergyKwh.toFixed(2)),
      gasLoopOrDownstreamEnergyKwh: Number(gasLoopOrDownstreamEnergyKwh.toFixed(2)),
      totalTheoreticalEnergyKwh: Number(totalRequiredEnergyKwh.toFixed(2)),
      expectedProducts: spec.expectedProducts,
      operationalConstraints: spec.operationalConstraints,
    },
  };
}
