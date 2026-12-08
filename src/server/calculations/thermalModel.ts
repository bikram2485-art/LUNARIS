import { SimulationInputs, ThermalModelDiagnostics } from '../../types/simulation';

const SYNODIC_LUNAR_PERIOD_S = 29.53059 * 86400; // ~2.551e6 seconds

/**
 * 1D Lunar Regolith Thermal Conduction & Diurnal Damping Model.
 *
 * Uses classical 1D semi-infinite Fourier heat conduction with periodic boundary forcing:
 *   alpha = k / (rho * c_p)                  [thermal diffusivity, m^2/s]
 *   z_s   = sqrt((alpha * P) / pi)           [diurnal thermal skin depth, m]
 *   T_peak_sub(z) = T_mean + A_diurnal * exp(-z / z_s)
 *
 * Subsurface temperatures below 110 K preserve water-ice over geologic timescales
 * against vacuum sublimation (Schorghofer & Taylor 2007; Paige et al. 2010).
 * Crucially, thermal stability does NOT establish ice presence—ice concentration C_i
 * must come from independent measurements or explicit user assumptions.
 */
export function evaluateOneDimensionalThermalModel(
  inputs: SimulationInputs,
  overrideDepthM?: number,
  overrideSurfaceTempK?: number
): ThermalModelDiagnostics {
  const depthM = overrideDepthM ?? inputs.excavationDepthM;
  const surfaceMeanTempK = overrideSurfaceTempK ?? inputs.surfaceTempK;
  const k = Math.max(0.002, inputs.regolithThermalConductivityWmK);
  const rho = Math.max(1000, inputs.regolithDensityKgM3);
  const cp = Math.max(500, inputs.regolithSpecificHeatJKgK);

  // Thermal diffusivity alpha = k / (rho * c_p)
  const thermalDiffusivityM2S = k / (rho * cp);

  // Diurnal thermal skin depth z_s = sqrt(alpha * P / pi)
  const thermalSkinDepthM = Math.sqrt((thermalDiffusivityM2S * SYNODIC_LUNAR_PERIOD_S) / Math.PI);

  // Characteristic trench midpoint depth (average excavated material depth = D / 2)
  const characteristicDepthM = Math.max(0.02, depthM * 0.5);
  const dampingRatio = Math.exp(-characteristicDepthM / Math.max(0.01, thermalSkinDepthM));

  // Illumination shifts mean diurnal forcing slightly while damped peak determines sublimation risk
  const illuminationFactor = 0.5 + 0.5 * (inputs.illuminationPct / 100);
  const effectiveDiurnalSwingK = inputs.diurnalAmplitudeK * illuminationFactor;

  // Estimated peak-weighted subsurface temperature experienced across trench column
  // Plus minor geothermal/steady-state gradient (~1.5 K/m in upper few meters)
  const peakDampedSwingK = effectiveDiurnalSwingK * dampingRatio;
  const estimatedSubsurfaceTempK = Math.max(
    25,
    surfaceMeanTempK + 0.35 * peakDampedSwingK - (1 - dampingRatio) * 6 + depthM * 0.8
  );

  // Vacuum sublimation stability factor f(T_sub):
  // <= 110 K: negligible vapor pressure (< 10^-11 Pa), full retention (1.0)
  // 110 K - 175 K: steep Clausius-Clapeyron vapor pressure increase attenuating retained ice
  // >= 175 K: rapid vacuum sublimation loss (floor 0.03 for transient buried pockets)
  let stabilityFactor = 1.0;
  if (estimatedSubsurfaceTempK <= 110) {
    stabilityFactor = 1.0;
  } else if (estimatedSubsurfaceTempK >= 175) {
    stabilityFactor = 0.03;
  } else {
    const norm = (estimatedSubsurfaceTempK - 110) / (175 - 110);
    stabilityFactor = Math.max(0.03, 1 - 0.97 * Math.pow(norm, 1.4));
  }

  let thermalFeasibility: ThermalModelDiagnostics['thermalFeasibility'] = 'Cryogenic-Stable';
  let explanation =
    'Subsurface temperature stays within the cryogenic vacuum stability envelope (≤110 K), minimizing sublimation losses during excavation.';

  if (stabilityFactor < 0.35) {
    thermalFeasibility = 'Thermally-Unstable';
    explanation = `Estimated subsurface temperature (${estimatedSubsurfaceTempK.toFixed(1)} K) exceeds the 145–175 K vacuum sublimation threshold across the ${thermalSkinDepthM.toFixed(2)} m thermal skin depth, rapidly volatilizing shallow water-ice.`;
  } else if (stabilityFactor < 0.85) {
    thermalFeasibility = 'Marginal-Volatile';
    explanation = `Estimated subsurface temperature (${estimatedSubsurfaceTempK.toFixed(1)} K) lies in the 110–150 K transition zone; diurnal damping (${(dampingRatio * 100).toFixed(0)}%) partially shields deeper strata, though surface exposure losses remain significant.`;
  }

  return {
    surfaceMeanTempK: Number(surfaceMeanTempK.toFixed(1)),
    diurnalAmplitudeK: Number(inputs.diurnalAmplitudeK.toFixed(1)),
    estimatedSubsurfaceTempK: Number(estimatedSubsurfaceTempK.toFixed(1)),
    thermalConductivityWmK: Number(k.toFixed(4)),
    specificHeatJKgK: Number(cp.toFixed(0)),
    thermalDiffusivityM2S: Number(thermalDiffusivityM2S.toExponential(3)),
    thermalSkinDepthM: Number(thermalSkinDepthM.toFixed(3)),
    dampingRatio: Number(dampingRatio.toFixed(3)),
    iceThermalStabilityFactor: Number(stabilityFactor.toFixed(3)),
    thermalFeasibility,
    explanation,
    limitations: [
      '1D homogeneous half-space approximation neglects lateral crater-wall radiative scattering and boulders.',
      'Thermal conductivity k in porous lunar regolith varies strongly with temperature (radiative T^3 term) and depth compaction.',
      'Thermal stability indicates only whether ice could persist thermodynamically—never whether ice actually exists at the site.',
    ],
  };
}
