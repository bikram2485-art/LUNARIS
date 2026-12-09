# LUNARIS — Lunar Resource Intelligence System

**LUNARIS** is an AI-assisted lunar In-Situ Resource Utilization (ISRU) decision-support platform for estimating water-ice recovery, mineral oxygen production, excavation mass, subsurface thermal stability, stochastic uncertainty, and coupled electrical energy feasibility across lunar environments.

---

## Architecture & Project Structure

```text
├── server.ts                        # Server bootstrap entrypoint (port 3000)
├── docs/
│   └── PHYSICS.md                   # Governing equations, chemistry, MC & ML surrogate docs
├── src/
│   ├── App.tsx                      # Root SPA shell with lazy-loaded route views
│   ├── data/
│   │   └── lunarSites.ts            # Site presets & Verified/Derived/Analogous/Hypothetical provenance
│   ├── hooks/
│   │   └── useLunarisSimulation.ts  # Debounced + AbortController simulation state & localStorage persistence
│   ├── services/
│   │   ├── api.ts                   # Typed API client with ApiError handling & cancellation
│   │   └── reportGenerator.ts       # Markdown mission report generator & browser download helper
│   ├── utils/
│   │   └── scenarioComparison.ts    # Baseline delta metrics, thermal margin & mission risk helpers
│   ├── server/
│   │   ├── app.ts                   # Express app factory (compression, security, routes, Vite/static)
│   │   ├── constants.ts             # Scientific assumptions & model limitations
│   │   ├── assistant/               # Server-side @google/genai telemetry-grounded AI analyst
│   │   ├── calculations/            # Physics engine, 1D thermal model, O2 chemistry, Monte Carlo
│   │   ├── models/                  # 28-tree Random Forest surrogate with 5-fold CV & held-out metrics
│   │   ├── recommendations/         # Rule-based engineering recommendation engine
│   │   ├── routes/                  # Modular Express routers (/health, /simulate, /compare, /assistant)
│   │   ├── scenarios/               # Multi-objective Pareto frontier & utility ranking
│   │   └── validation/              # Input bounds clamping + Zod request schema validation
│   └── components/
│       ├── ui/                      # Shared accessible UI primitives (SectionCard, StatCard, sliders)
│       ├── parameters/              # Modular parameter control groups
│       ├── dashboard/               # KPI cards, telemetry ribbon, charts, MC/ML panels, history
│       ├── simulators/              # Excavation, Water-Thermal, Oxygen Chemistry & Power tabs
│       ├── scenarios/               # Side-by-side comparison cards/matrix, trade study & PDF report
│       ├── HomePage.tsx
│       ├── SiteExplorer.tsx
│       ├── ExcavationDigitalTwin.tsx
│       ├── MissionAssistantDrawer.tsx
│       └── Navbar.tsx
└── tests/
    └── lunaris.test.ts              # Physics, chemistry, ML & API schema unit tests
```

See [docs/PHYSICS.md](docs/PHYSICS.md) for the complete mathematical, thermal, chemical, Monte Carlo, and ML surrogate formulation.

---

## API Reference

| Endpoint | Method | Description | Error Behavior |
| :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Returns server status and `assistantAvailable` boolean | `200 OK` |
| `/api/simulate` | `POST` | Validates inputs, executes physics + 150-trial MC + RF surrogate + recommendations | `400` on invalid JSON / non-object body |
| `/api/compare` | `POST` | Computes Pareto frontier & utility ranking across up to 20 saved scenarios | `400` on invalid Zod payload |
| `/api/assistant` | `POST` | Queries `@google/genai` grounded in active telemetry + saved scenarios | `400` validation, `503` unconfigured/upstream, `504` timeout |

---

## Environment Variables

Copy `.env.example` to `.env` if you want to enable the AI Mission Assistant locally:

```env
GEMINI_API_KEY="your_gemini_api_key"
```

- All physics simulations, thermal conduction calculations, Monte Carlo intervals, Random Forest surrogates, and Pareto scenario comparisons execute locally **without** an API key.
- `GEMINI_API_KEY` stays strictly server-side and is never exposed to client bundles.

---

## Available Scripts

| Script | Command | Purpose |
| :--- | :--- | :--- |
| `npm run dev` | `tsx server.ts` | Start full-stack dev server with Vite middleware on port 3000 |
| `npm run build` | `vite build` | Build optimized production frontend bundle into `dist/` |
| `npm start` | `cross-env NODE_ENV=production tsx server.ts` | Serve built `dist/` bundle + API in production mode |
| `npm run typecheck` | `tsc --noEmit` | Run strict TypeScript typechecking |
| `npm run lint` | `tsc --noEmit` | Alias for TypeScript check |
| `npm run lint:eslint` | `eslint .` | Run ESLint v9 checks |
| `npm run format:check` | `prettier --check .` | Verify Prettier formatting on refactored modules |
| `npm test` | `tsx --test tests/lunaris.test.ts` | Run core physics, chemistry, ML & comparison unit tests |

---

## Key Scientific Limitations

- **Site Provenance**: Sunlit polar rim ice concentrations are hypothetical estimates; PSR values use LCROSS Cabeus Crater (`5.6 wt%`) as an analog rather than a local Shackleton measurement.
- **1D Thermal Approximation**: Uses homogeneous regolith properties and neglects temperature-dependent $T^3$ radiative conductivity and lateral crater-wall reflections.
- **Synthetic ML Surrogate**: Trained on 450 synthetic physics samples (150 held-out test samples) to benchmark emulator fidelity—not empirical lunar assays.
