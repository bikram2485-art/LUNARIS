export const SCIENTIFIC_ASSUMPTIONS = [
  '1 AU solar irradiance modeled at 1361 W/m² adjusted for panel orientation cos(θ) and terrain shading; 3% bus conditioning loss and configurable storage distribution efficiency applied.',
  '1D semi-infinite Fourier thermal conduction computes thermal diffusivity α = k/(ρ·c_p) and synodic diurnal skin depth z_s = sqrt(α·P/π) to estimate subsurface temperature and vacuum sublimation stability.',
  'Subsurface thermal stability evaluates physical persistence only; ice presence and concentration C_i must be supplied via measured/analogous references or explicit assumptions.',
  'Water and oxygen extraction operate on partitioned material batches unless sequential tailings reuse is explicitly enabled, preventing hidden double-processing.',
  'Independent energy budgets separate excavation, thermal management, avionics support, water thermal extraction, and oxygen chemical processing (including downstream water electrolysis in H2 reduction & carbothermal loops).',
  'Monte Carlo uncertainty propagates user-configured input distributions across 150 stochastic trials to report P05/P95 intervals and feasibility probability.',
];

export const SIMULATION_LIMITATIONS = [
  'Site presets distinguish Measured, Derived, Analogous (e.g., LCROSS Cabeus vs. Shackleton PSR), and Hypothetical data; analogous or hypothetical assumptions are not local ground-truth assays.',
  '1D homogeneous thermal conduction neglects lateral crater-wall infrared scattering, rock abundance, and temperature-dependent radiative conductivity (T³).',
  'Experimental Random Forest models are trained on 450 synthetic physics-derived samples and evaluated on 150 held-out synthetic samples; they cannot substitute for flight hardware telemetry.',
  'Monte Carlo intervals reflect sensitivity to assumed input distributions rather than true geological reserve confidence.',
];
