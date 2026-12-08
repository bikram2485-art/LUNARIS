# LUNARIS — Lunar Resource Intelligence System

**LUNARIS** is an AI-assisted lunar In-Situ Resource Utilization (ISRU) decision-support and engineering simulation platform for estimating water-ice recovery, mineral oxygen production, excavation mass, subsurface thermal stability, and coupled electrical energy feasibility across realistic lunar environments.

---

## Key Capabilities & Technical Architecture

### 1. Independent Process Energy & Priority Allocation (`src/server/calculations/physicsEngine.ts`)
- Computes **independent energy budgets** for:
  - Depth-penalized mechanical excavation (`1.65 kWh/t × (1 + 0.22·D)`)
  - Avionics, comms & dust mitigation support (`0.45 kW × exposure hours`)
  - Thermal management (cryogenic survival heating `<80 K` or daytime radiator rejection `>220 K`)
  - Water thermal sublimation extraction & cold-trap condensation
  - Oxygen reactor heating, electrochemical/reduction demand, and downstream electrolysis / gas-loop recycling
  - Solar/auxiliary bus conditioning losses (`3%`) and storage distribution efficiency (`60%–99%`)
- Separates **Theoretical Resource Yield** (pre-power) from **Energy-Constrained Achievable Yield** across four allocation strategies: `proportional`, `water_first`, `oxygen_first`, and `custom_split`.
- Enforces strict material batch partitioning (`waterFeedstockSharePct` vs. `oxygenFeedstockSharePct`) so feedstock is never silently double-processed unless `allowSequentialTailingsReuse` is explicitly enabled.

### 2. 1D Subsurface Thermal Conduction & Stability (`src/server/calculations/thermalModel.ts`)
- Models thermal diffusivity $\alpha = k / (\rho c_p)$ and synodic diurnal skin depth $z_s = \sqrt{\alpha P / \pi}$ over the 29.53-day lunar synodic period.
- Computes subsurface temperature attenuation across trench depth and vacuum sublimation stability $f(T_{\text{sub}})$ (stable $\le 110\text{ K}$, transitional $110\text{--}175\text{ K}$, rapid vacuum loss $>175\text{ K}$).
- Strictly decouples thermal stability from ice existence: cryogenic stability alone yields `0 kg H₂O` unless ice concentration $C_i > 0$ is supplied via reference or explicit assumption.

### 3. Process-Specific Oxygen Chemistry (`src/server/calculations/oxygenChemistry.ts`)
- **Hydrogen Reduction (`hydrogen_reduction`)**: Stoichiometrically bounded by ilmenite ($\text{FeTiO}_3$) content; produces **intermediate $\text{H}_2\text{O}$ vapor** requiring mandatory downstream PEM/SOEC water electrolysis + $\text{H}_2$ loop recycling makeup.
- **Molten Regolith Electrolysis (`molten_electrolysis`)**: High-temperature ($\sim 1873\text{ K}$) silicate melt direct oxide electrolysis with fusion latent heat and inert-anode/crucible thermal demands.
- **Carbothermal Reduction (`carbothermal`)**: High-temperature ($\sim 1923\text{ K}$) $\text{CH}_4/\text{C}$ reduction yielding $\text{CO}+\text{H}_2$ syngas, followed by catalytic Sabatier methanation and water electrolysis.

### 4. Lunar Site Data Provenance (`src/data/lunarSites.ts`)
Every preset classifies parameter groups explicitly as:
- **Measured** (e.g., LRO LOLA elevation, Diviner radiometric temperature, Apollo 11 mare assays)
- **Derived** (e.g., horizon ray-traced illumination, Diviner thermal inertia density)
- **Analogous** (e.g., LCROSS Cabeus Crater `5.6 wt%` water-ice applied as an analog for Shackleton PSR)
- **Hypothetical** (e.g., assumed sunlit polar rim ice concentrations pending Artemis/VIPER prospecting)

### 5. Monte Carlo Uncertainty & OAT Sensitivity (`src/server/calculations/uncertaintyEngine.ts`)
- Runs **150 seeded Box–Muller stochastic trials** over configurable uncertainties (`iceUncertaintyPct`, `densityUncertaintyPct`, `powerUncertaintyPct`, `efficiencyUncertaintyPct`) reporting Mean, Median, StdDev, P05–P95 intervals, and stochastic energy feasibility probability (%).
- Ranks the dominant system drivers via ±20% One-At-A-Time (OAT) elasticity across Water, Oxygen, Energy, and Feasibility impact.

### 6. Honest Out-of-Sample Random Forest Surrogate (`src/server/models/randomForestSurrogate.ts`)
- Trained strictly on **450 synthetic samples** and evaluated on **150 held-out test samples** plus **5-fold cross-validation**, with **13 input features** and separate **28-tree CART ensembles** for Water, Oxygen, and Energy.
- Reports un-capped out-of-sample `testR2`, `cvMeanR2`, `MAE`, and `RMSE`, and clamps predictions against physical mass conservation bounds.

### 7. Interactive Digital Twin, Pareto Scenario Trade-Study & Reports
- Animated 2D SVG **Excavation Digital Twin** (`src/components/ExcavationDigitalTwin.tsx`) driven by active simulation physics (`Start`/`Pause`/`Reset`, timeline scrubbing, depth/area controls).
- **Site Explorer** (`src/components/SiteExplorer.tsx`) with interactive pan/zoom polar elevation map, toggleable Diviner Thermal / LRO Illumination / PSR overlays, and full provenance inspection.
- **Pareto Trade-Study & Aerospace Reporting** (`src/components/ScenariosAndReports.tsx`): multi-objective Pareto optimality, configurable utility weights, Markdown/JSON export, and light-paper Print/Save PDF mission reports.
- **Telemetry-Grounded AI Assistant** (`src/server/assistant/geminiAssistant.ts`): backed by server-side `@google/genai` (`GEMINI_API_KEY`).

---

## Tech Stack
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide React
- **Backend**: Node.js 22, Express, `tsx`, `@google/genai`
- **Build & Tooling**: Vite 8, ESLint / TypeScript 7, Node built-in `node:test`

---

## Setup & Running Locally

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment variables** (copy `.env.example` to `.env` if needed):
   ```env
   GEMINI_API_KEY="your_gemini_api_key"
   ```
   *(The simulation engine, ML surrogate, Monte Carlo analysis, and scenario comparison run fully locally without an API key; `GEMINI_API_KEY` enables the interactive AI Mission Assistant.)*
3. **Start the full-stack server (port 3000)**:
   ```bash
   npm run dev
   ```
4. **Run the automated unit, scientific consistency, and ML test suite**:
   ```bash
   npx tsx --test tests/lunaris.test.ts
   ```
5. **Typecheck, lint, and build for production**:
   ```bash
   npm run lint
   npm run build
   ```
