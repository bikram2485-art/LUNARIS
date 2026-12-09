import {
  EnergyPriorityStrategy,
  OxygenMethod,
  SimulationInputs,
  ValidationIssue,
} from '../../types/simulation';

export function validateSimulationInputs(raw: Partial<SimulationInputs>): {
  sanitized: SimulationInputs;
  issues: ValidationIssue[];
  hasErrors: boolean;
} {
  const issues: ValidationIssue[] = [];

  const clamp = (
    val: unknown,
    min: number,
    max: number,
    fallback: number,
    field: string,
    label: string,
  ): number => {
    const num = typeof val === 'number' ? val : Number(val);
    if (!Number.isFinite(num)) {
      issues.push({ field, severity: 'error', message: `${label} must be a valid finite number.` });
      return fallback;
    }
    if (num < min || num > max) {
      issues.push({
        field,
        severity: 'error',
        message: `${label} (${num}) is outside valid bounds [${min}, ${max}]. Clamped for safety.`,
      });
      return Math.min(max, Math.max(min, num));
    }
    return num;
  };

  const oxygenMethod: OxygenMethod =
    raw.oxygenMethod === 'hydrogen_reduction' ||
    raw.oxygenMethod === 'molten_electrolysis' ||
    raw.oxygenMethod === 'carbothermal'
      ? raw.oxygenMethod
      : 'hydrogen_reduction';

  const energyStrategy: EnergyPriorityStrategy =
    raw.energyStrategy === 'proportional' ||
    raw.energyStrategy === 'water_first' ||
    raw.energyStrategy === 'oxygen_first' ||
    raw.energyStrategy === 'custom_split'
      ? raw.energyStrategy
      : 'proportional';

  const sanitized: SimulationInputs = {
    siteId:
      typeof raw.siteId === 'string' && raw.siteId.trim() ? raw.siteId.trim() : 'shackleton_rim',
    siteName:
      typeof raw.siteName === 'string' && raw.siteName.trim()
        ? raw.siteName.trim()
        : 'Shackleton Crater Rim',
    surfaceTempK: clamp(raw.surfaceTempK, 25, 410, 112, 'surfaceTempK', 'Surface temperature (K)'),
    diurnalAmplitudeK: clamp(
      raw.diurnalAmplitudeK ?? 48,
      0,
      160,
      48,
      'diurnalAmplitudeK',
      'Diurnal amplitude (K)',
    ),
    regolithThermalConductivityWmK: clamp(
      raw.regolithThermalConductivityWmK ?? 0.012,
      0.002,
      0.08,
      0.012,
      'regolithThermalConductivityWmK',
      'Thermal conductivity (W/m·K)',
    ),
    regolithSpecificHeatJKgK: clamp(
      raw.regolithSpecificHeatJKgK ?? 840,
      500,
      1200,
      840,
      'regolithSpecificHeatJKgK',
      'Specific heat capacity (J/kg·K)',
    ),
    illuminationPct: clamp(raw.illuminationPct, 0, 100, 78, 'illuminationPct', 'Illumination (%)'),
    solarExposureHours: clamp(
      raw.solarExposureHours,
      1,
      708,
      240,
      'solarExposureHours',
      'Solar exposure duration (h)',
    ),
    solarPanelAreaM2: clamp(
      raw.solarPanelAreaM2,
      1,
      2000,
      65,
      'solarPanelAreaM2',
      'Solar panel area (m²)',
    ),
    solarPanelEfficiencyPct: clamp(
      raw.solarPanelEfficiencyPct,
      5,
      45,
      28,
      'solarPanelEfficiencyPct',
      'Solar panel efficiency (%)',
    ),
    panelOrientationDeg: clamp(
      raw.panelOrientationDeg,
      0,
      80,
      15,
      'panelOrientationDeg',
      'Panel off-axis angle (°)',
    ),
    shadingPct: clamp(raw.shadingPct, 0, 100, 12, 'shadingPct', 'Terrain shading (%)'),
    auxiliaryPowerKw: clamp(
      raw.auxiliaryPowerKw,
      0,
      500,
      8,
      'auxiliaryPowerKw',
      'Auxiliary/tethered power (kW)',
    ),
    storedEnergyKwh: clamp(
      raw.storedEnergyKwh,
      0,
      25000,
      320,
      'storedEnergyKwh',
      'Stored energy reserve (kWh)',
    ),
    storageDistributionEffPct: clamp(
      raw.storageDistributionEffPct ?? 90,
      60,
      99,
      90,
      'storageDistributionEffPct',
      'Storage & bus efficiency (%)',
    ),
    energyStrategy,
    customWaterEnergySharePct: clamp(
      raw.customWaterEnergySharePct ?? 50,
      0,
      100,
      50,
      'customWaterEnergySharePct',
      'Custom water energy share (%)',
    ),
    excavationAreaM2: clamp(
      raw.excavationAreaM2,
      0.5,
      1000,
      25,
      'excavationAreaM2',
      'Excavation area (m²)',
    ),
    excavationDepthM: clamp(
      raw.excavationDepthM,
      0.05,
      4.0,
      0.45,
      'excavationDepthM',
      'Excavation depth (m)',
    ),
    regolithDensityKgM3: clamp(
      raw.regolithDensityKgM3,
      1000,
      2500,
      1650,
      'regolithDensityKgM3',
      'Regolith density (kg/m³)',
    ),
    excavatorCapacityKgHr: clamp(
      raw.excavatorCapacityKgHr,
      25,
      5000,
      320,
      'excavatorCapacityKgHr',
      'Excavator capacity (kg/h)',
    ),
    allowSequentialTailingsReuse: Boolean(raw.allowSequentialTailingsReuse ?? false),
    waterFeedstockSharePct: clamp(
      raw.waterFeedstockSharePct,
      0,
      100,
      50,
      'waterFeedstockSharePct',
      'Water feedstock share (%)',
    ),
    iceConcentrationPct: clamp(
      raw.iceConcentrationPct,
      0,
      25,
      0.8,
      'iceConcentrationPct',
      'Assumed ice concentration (%)',
    ),
    waterRecoveryEfficiencyPct: clamp(
      raw.waterRecoveryEfficiencyPct,
      5,
      98,
      72,
      'waterRecoveryEfficiencyPct',
      'Water recovery efficiency (%)',
    ),
    thermalContainmentEffPct: clamp(
      raw.thermalContainmentEffPct,
      15,
      98,
      65,
      'thermalContainmentEffPct',
      'Thermal containment efficiency (%)',
    ),
    oxygenMethod,
    chemicallyBoundOxygenPct: clamp(
      raw.chemicallyBoundOxygenPct,
      30,
      50,
      42,
      'chemicallyBoundOxygenPct',
      'Chemically bound oxygen (%)',
    ),
    ilmeniteFractionPct: clamp(
      raw.ilmeniteFractionPct ?? 3.0,
      0.5,
      25,
      3.0,
      'ilmeniteFractionPct',
      'Ilmenite FeTiO3 fraction (%)',
    ),
    hydrogenRecycleEffPct: clamp(
      raw.hydrogenRecycleEffPct ?? 97.5,
      80,
      99.8,
      97.5,
      'hydrogenRecycleEffPct',
      'H2 recycle efficiency (%)',
    ),
    carbonRecoveryEffPct: clamp(
      raw.carbonRecoveryEffPct ?? 96.0,
      75,
      99.5,
      96.0,
      'carbonRecoveryEffPct',
      'Carbon/CH4 recovery efficiency (%)',
    ),
    recoverableOxygenFractionPct: clamp(
      raw.recoverableOxygenFractionPct,
      0.5,
      38,
      3.2,
      'recoverableOxygenFractionPct',
      'Recoverable oxygen fraction (%)',
    ),
    oxygenExtractionEfficiencyPct: clamp(
      raw.oxygenExtractionEfficiencyPct,
      5,
      98,
      68,
      'oxygenExtractionEfficiencyPct',
      'Oxygen extraction efficiency (%)',
    ),
    oxygenProcessingTempK: clamp(
      raw.oxygenProcessingTempK,
      800,
      2300,
      1173,
      'oxygenProcessingTempK',
      'Oxygen reactor temperature (K)',
    ),
    iceUncertaintyPct: clamp(
      raw.iceUncertaintyPct ?? 35,
      5,
      80,
      35,
      'iceUncertaintyPct',
      'Ice concentration uncertainty (%)',
    ),
    densityUncertaintyPct: clamp(
      raw.densityUncertaintyPct ?? 8,
      1,
      25,
      8,
      'densityUncertaintyPct',
      'Regolith density uncertainty (%)',
    ),
    powerUncertaintyPct: clamp(
      raw.powerUncertaintyPct ?? 12,
      1,
      35,
      12,
      'powerUncertaintyPct',
      'Available power uncertainty (%)',
    ),
    efficiencyUncertaintyPct: clamp(
      raw.efficiencyUncertaintyPct ?? 12,
      2,
      30,
      12,
      'efficiencyUncertaintyPct',
      'Recovery efficiency uncertainty (%)',
    ),
  };

  if (sanitized.recoverableOxygenFractionPct > sanitized.chemicallyBoundOxygenPct) {
    issues.push({
      field: 'recoverableOxygenFractionPct',
      severity: 'error',
      message: 'Recoverable oxygen fraction cannot exceed total chemically bound oxygen.',
    });
    sanitized.recoverableOxygenFractionPct = sanitized.chemicallyBoundOxygenPct;
  }

  if (sanitized.surfaceTempK > 135 && sanitized.iceConcentrationPct > 0.2) {
    issues.push({
      field: 'surfaceTempK',
      severity: 'warning',
      message: `Mean temperature (${sanitized.surfaceTempK} K) exceeds cryogenic vacuum ice stability (~110 K); stability depends on thermal skin-depth damping.`,
    });
  }

  if (
    sanitized.illuminationPct === 0 &&
    sanitized.auxiliaryPowerKw === 0 &&
    sanitized.storedEnergyKwh === 0
  ) {
    issues.push({
      field: 'illuminationPct',
      severity: 'warning',
      message:
        'Zero solar illumination with zero auxiliary power or battery storage leaves 0 kWh available.',
    });
  }

  if (sanitized.excavationDepthM > 1.8) {
    issues.push({
      field: 'excavationDepthM',
      severity: 'warning',
      message: 'Depth >1.8 m encounters dense compacted regolith, raising mechanical haulage drag.',
    });
  }

  return {
    sanitized,
    issues,
    hasErrors: issues.some((i) => i.severity === 'error'),
  };
}
