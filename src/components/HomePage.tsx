import React from 'react';
import { ArrowRight, Compass, Cpu, Droplets, Flame, Layers, Zap } from 'lucide-react';
import { AppView } from './Navbar';

interface HomePageProps {
  onNavigate: (view: AppView) => void;
}

const CAPABILITIES = [
  {
    index: '01',
    title: 'Regolith Mass & Excavation Modeling',
    metric: 'M = A × D × ρ',
    description:
      'Quantifies excavated volume, bulk mass, haulage duration, and depth-dependent mechanical overburden energy across polar and mare densities.',
    icon: Layers,
  },
  {
    index: '02',
    title: 'Cryogenic Water-Ice Yield Estimation',
    metric: 'Mw = M × Ci × ηw × f(T)',
    description:
      'Models thermal sublimation stability across 35–390 K alongside sensible regolith heating and latent ice vaporization energy.',
    icon: Droplets,
  },
  {
    index: '03',
    title: 'Oxygen Extraction Pathways',
    metric: 'Mo = M × Co × ηo',
    description:
      'Compares Hydrogen Reduction, Molten Regolith Electrolysis, and Carbothermal processing while distinguishing chemically bound from recoverable oxygen.',
    icon: Flame,
  },
  {
    index: '04',
    title: 'Independent Process Energy Priority',
    metric: 'Excavation + H₂O + O₂ + Support',
    description:
      'Models solar arrays, storage bus losses, thermal management, and configurable energy priority strategies without cross-resource multiplier distortion.',
    icon: Zap,
  },
  {
    index: '05',
    title: 'Out-of-Sample RF & Monte Carlo',
    metric: '28-Tree RF + 150-Trial MC',
    description:
      'Pairs 5-fold cross-validated CART surrogates and 150-trial Monte Carlo P05–P95 uncertainty intervals with rule-based optimization alerts.',
    icon: Cpu,
  },
  {
    index: '06',
    title: 'Multi-Site Provenance & AI Analyst',
    metric: 'Measured · Analogous · Derived',
    description:
      'Benchmarks Shackleton Rim, PSRs, and mare basalts with transparent data provenance, Pareto scenario ranking, and telemetry-grounded AI Q&A.',
    icon: Compass,
  },
];

const CapabilityCard = React.memo<{ cap: (typeof CAPABILITIES)[number] }>(({ cap }) => {
  const Icon = cap.icon;
  return (
    <div className="bg-[#0B101B] border border-slate-800 rounded p-6 flex flex-col justify-between hover:border-slate-700 transition-colors">
      <div>
        <div className="flex items-center justify-between gap-4 mb-4">
          <span className="font-mono text-xs text-slate-400">{cap.index}</span>
          <Icon className="h-4 w-4 text-cyan-400" aria-hidden="true" />
        </div>
        <h3 className="font-display text-lg font-semibold text-white">{cap.title}</h3>
        <p className="mt-2 text-sm text-slate-400 leading-relaxed">{cap.description}</p>
      </div>
      <div className="mt-5 pt-4 border-t border-slate-800/80 font-mono text-xs text-cyan-300">
        {cap.metric}
      </div>
    </div>
  );
});
CapabilityCard.displayName = 'CapabilityCard';

export const HomePage: React.FC<HomePageProps> = ({ onNavigate }) => {
  const [heroImgError, setHeroImgError] = React.useState(false);
  const [plantImgError, setPlantImgError] = React.useState(false);
  const [roverImgError, setRoverImgError] = React.useState(false);

  return (
    <div className="bg-[#07090E] text-slate-100">
      {/* Full-Screen Lunar Surface Hero */}
      <section className="relative min-h-[82vh] flex items-end border-b border-slate-800/80 overflow-hidden">
        {!heroImgError ? (
          <img
            src="/src/assets/images/lunar_south_pole_hero_1796735940758.jpg"
            alt="Lunar South Pole crater rim under low-angle grazing sunlight with distant Earth crescent"
            width={1376}
            height={768}
            loading="eager"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgError(true)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#07090E] via-[#0F172A] to-[#07090E] flex items-start justify-end p-6 sm:p-10">
            <div className="rounded border border-slate-700/70 bg-[#0B101B]/80 px-4 py-3 max-w-xs text-xs font-mono text-slate-400">
              Lunar South Pole crater rim under low-angle grazing sunlight with distant Earth
              crescent
            </div>
          </div>
        )}

        {/* Measured Contrast Scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#07090E] via-[#07090E]/70 to-[#07090E]/25"
        />

        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-6 pb-14 pt-28">
          <div className="max-w-3xl">
            <p className="font-mono text-xs tracking-[0.16em] text-cyan-300 mb-3">
              LUNARIS · LUNAR RESOURCE INTELLIGENCE SYSTEM
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
              In-Situ Resource Intelligence for Sustainable Lunar Exploration
            </h1>
            <p className="mt-5 max-w-2xl text-base sm:text-lg text-slate-300 leading-relaxed">
              Simulate water-ice recovery, mineral oxygen extraction, excavation mechanics, and
              solar-thermal energy feasibility across South Pole ridges, Permanently Shadowed
              Regions, and equatorial mare baselines.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="inline-flex items-center gap-2.5 rounded border border-cyan-400/50 bg-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <span>Launch Simulation</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('sites')}
                className="inline-flex items-center gap-2 rounded border border-slate-700 bg-[#0B101B]/85 px-5 py-3 text-sm font-medium text-slate-200 hover:border-slate-500 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <span>Explore Lunar Sites</span>
              </button>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-mono tabular-nums text-slate-400 border-t border-slate-800/80 pt-5">
              <span>1 AU Irradiance · 1,361 W/m²</span>
              <span aria-hidden="true">·</span>
              <span>3 Oxygen Reduction Pathways</span>
              <span aria-hidden="true">·</span>
              <span>Energy-Locked Yield Verification</span>
              <span aria-hidden="true">·</span>
              <span>NASA LRO / Diviner / VIPER Informed</span>
            </div>
          </div>
        </div>
      </section>

      {/* ISRU Technology & Architecture Split Section */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 py-16 border-b border-slate-800/80">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between bg-[#0B101B] border border-slate-800 rounded p-6 sm:p-8">
            <div>
              <p className="font-mono text-xs tracking-wider text-amber-400 mb-2">
                IN-SITU RESOURCE UTILIZATION (ISRU)
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white [text-wrap:balance]">
                Living Off the Lunar Land Requires Coupled Mass & Power Physics
              </h2>
              <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
                Transporting propellant and life-support consumables from Earth costs tens of
                thousands of dollars per kilogram. Lunar regolith contains both cryogenic polar
                water-ice deposits in Permanently Shadowed Regions (PSRs) and roughly 40–45 wt%
                chemically bound oxygen locked within silicate and oxide minerals.
              </p>
              <p className="mt-3 text-sm sm:text-base text-slate-400 leading-relaxed">
                However, extracting those resources is sharply power-limited. A region rich in
                cryogenic ice (such as Shackleton&apos;s interior floor below 50 K) receives zero
                direct sunlight, whereas high-illumination polar ridges require deeper excavation or
                imported thermal energy. LUNARIS couples excavation mechanics, thermal sublimation
                physics, and power budgets so infeasible extraction plans are caught before mission
                commit.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4 pt-6 border-t border-slate-800">
              <div>
                <div className="text-xs text-slate-400">Cryogenic Ice Stability</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-cyan-300">
                  &le; 110 K
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Vacuum persistence threshold</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Bound Regolith Oxygen</div>
                <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-400">
                  41 – 44 % wt
                </div>
                <div className="text-xs text-slate-400 mt-0.5">Silicate &amp; ilmenite oxides</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-6 items-stretch">
            <div className="flex flex-col bg-[#0B101B] border border-slate-800 rounded overflow-hidden">
              <div className="relative aspect-[4/3] w-full bg-[#111827]">
                {!plantImgError ? (
                  <img
                    src="/src/assets/images/lunar_isru_plant_1796735942080.jpg"
                    alt="Modular lunar ISRU thermal extractor and molten regolith electrolysis reactor with solar arrays"
                    width={1200}
                    height={896}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setPlantImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0B101B] via-[#111827] to-[#07090E] p-4 text-center">
                    <Flame className="h-5 w-5 text-slate-400" aria-hidden="true" />
                    <span className="text-slate-400 text-xs font-mono leading-snug">
                      Modular lunar ISRU thermal extractor and molten regolith electrolysis reactor
                      with solar arrays
                    </span>
                  </div>
                )}
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-base font-semibold text-white">
                    Dual-Stream Volatile &amp; Oxide Processing
                  </h3>
                  <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                    Separate thermal volatile extraction and mineral oxygen reduction pathways
                    prevent mass or energy double-counting across feedstock allocations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('simulators')}
                  className="mt-4 text-left text-xs font-medium text-cyan-300 hover:text-cyan-200"
                >
                  Open Process Simulators →
                </button>
              </div>
            </div>

            <div className="flex flex-col bg-[#0B101B] border border-slate-800 rounded overflow-hidden">
              <div className="relative aspect-[4/3] w-full bg-[#111827]">
                {!roverImgError ? (
                  <img
                    src="/src/assets/images/lunar_excavation_rover_1796735940798.jpg"
                    alt="Autonomous lunar bucket-wheel regolith excavation rover operating on polar ridge"
                    width={1376}
                    height={768}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setRoverImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0B101B] via-[#111827] to-[#07090E] p-4 text-center">
                    <Layers className="h-5 w-5 text-slate-400" aria-hidden="true" />
                    <span className="text-slate-400 text-xs font-mono leading-snug">
                      Autonomous lunar bucket-wheel regolith excavation rover operating on polar
                      ridge
                    </span>
                  </div>
                )}
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-base font-semibold text-white">
                    Low-Gravity Regolith Excavation
                  </h3>
                  <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                    Accounts for 1.62 m/s² excavation traction, depth-dependent compaction drag, and
                    bucket-wheel throughput limits.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('scenarios')}
                  className="mt-4 text-left text-xs font-medium text-cyan-300 hover:text-cyan-200"
                >
                  Compare Mission Scenarios →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Platform Capabilities */}
      <section className="mx-auto max-w-[1440px] px-4 sm:px-6 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="font-mono text-xs tracking-wider text-cyan-400 mb-2">
              SIMULATION ARCHITECTURE
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
              Six Coupled Decision-Support Engines
            </h2>
          </div>
          <p className="text-sm text-slate-400 max-w-md">
            Every slider adjustment recalculates physics constraints, sensitivity curves, and AI
            recommendations in real time.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {CAPABILITIES.map((cap) => (
            <CapabilityCard key={cap.index} cap={cap} />
          ))}
        </div>
      </section>
    </div>
  );
};
