# LUNARIS Physics, Chemistry, Uncertainty & Surrogate Modeling

This document describes the governing equations, engineering constants, stochastic sampling design, and known scientific limitations implemented in `src/server/calculations/` and `src/server/models/`.

---

## 1. Excavation Geometry & Mechanical Energy (`physicsEngine.ts`)

Given surface trench area $A$ ($\text{m}^2$), excavation depth $D$ ($\text{m}$), and bulk regolith density $\rho$ ($\text{kg/m}^3$):

$$V = A \cdot D \quad [\text{m}^3], \qquad M_{\text{exc}} = V \cdot \rho \quad [\text{kg}]$$

Mechanical excavation energy applies a baseline specific excavation demand of $1.65\text{ kWh/tonne}$ with a linear depth-compaction penalty $(1 + 0.22\,D)$:

$$E_{\text{exc}} = \left(\frac{M_{\text{exc}}}{1000}\right) \cdot 1.65 \cdot (1 + 0.22\,D) \quad [\text{kWh}]$$

Regolith is partitioned cleanly between water extraction and oxygen reduction:
- **Strict Split Mode** (`allowSequentialTailingsReuse = false`):
  $M_{\text{H}_2\text{O}} = M_{\text{exc}} \cdot f_w$, $\quad M_{\text{O}_2} = M_{\text{exc}} \cdot (1 - f_w)$.
- **Sequential Tailings Mode** (`allowSequentialTailingsReuse = true`):
  $M_{\text{O}_2} = M_{\text{exc}}$ (dried tailings from the thermal water extractor feed the oxygen reactor).

---

## 2. 1D Subsurface Thermal Conduction & Ice Stability (`thermalModel.ts`)

Subsurface heat transport uses a 1D semi-infinite Fourier conduction approximation forced by the lunar synodic period $P = 29.53059\text{ days} \approx 2.551 \times 10^6\text{ s}$:

$$\alpha = \frac{k}{\rho \, c_p} \quad [\text{m}^2/\text{s}], \qquad z_s = \sqrt{\frac{\alpha P}{\pi}} \quad [\text{m}]$$

Using trench midpoint $z_c = \max(0.02,\, D/2)$, the diurnal damping factor is $\gamma = \exp(-z_c / z_s)$, yielding an estimated subsurface column temperature $T_{\text{sub}}$ from mean surface temperature $T_{\text{mean}}$, diurnal swing amplitude $A_{\text{diurnal}}$, and illumination fraction.

Vacuum sublimation stability $f(T_{\text{sub}})$ is modeled across three regimes:
- $T_{\text{sub}} \le 110\text{ K}$: $f(T_{\text{sub}}) = 1.0$ (cryogenic vacuum stability; negligible vapor pressure).
- $110\text{ K} < T_{\text{sub}} < 175\text{ K}$: nonlinear transition $f = \max\left(0.03,\; 1 - 0.97 \left(\frac{T_{\text{sub}} - 110}{65}\right)^{1.4}\right)$.
- $T_{\text{sub}} \ge 175\text{ K}$: $f = 0.03$ (rapid vacuum sublimation loss).

> **Important distinction:** Thermal stability indicates *persistence* only. If assumed ice concentration $C_i = 0$, recoverable water is strictly $0\text{ kg}$ regardless of cryogenic stability.

Theoretical water yield:

$$M_{w,\text{theor}} = M_{\text{H}_2\text{O}} \cdot \left(\frac{C_i}{100}\right) \cdot \left(\frac{\eta_w}{100}\right) \cdot f(T_{\text{sub}})$$

---

## 3. Process-Specific Oxygen Chemistry (`oxygenChemistry.ts`)

Chemically bound regolith oxygen (~41–44 wt%) is strictly separated from pathway-recoverable oxygen $C_{o,\text{eff}}$:

1. **Hydrogen Reduction (`hydrogen_reduction`)** ($\sim 1173\text{ K}$):
   - Stoichiometrically bounded by ilmenite ($\text{FeTiO}_3$) content ($16 / 151.71 \approx 10.55\%$ $\text{O}_2$ mass fraction of pure ilmenite).
   - Produces **intermediate $\text{H}_2\text{O}$ vapor** ($1.126\text{ kg H}_2\text{O}$ per $\text{kg O}_2$), requiring downstream PEM/SOEC water electrolysis plus closed-loop $\text{H}_2$ makeup accounting.
2. **Molten Regolith Electrolysis (`molten_electrolysis`)** ($\sim 1873\text{ K}$):
   - Direct silicate melt electrolysis accessing up to $0.72 \times C_{\text{bound}}$, incorporating $420\text{ kJ/kg}$ latent heat of silicate fusion alongside sensible heating and melt electrolysis demand.
3. **Carbothermal Reduction (`carbothermal`)** ($\sim 1923\text{ K}$):
   - Methane/carbon silicate melt reduction ($400\text{ kJ/kg}$ latent fusion) producing $\text{CO}+\text{H}_2$ syngas ($1.75\text{ kg CO}$ per $\text{kg O}_2$), coupled to Sabatier methanation and water electrolysis with carbon loop makeup tracking.

---

## 4. Independent Energy Balance & Priority Allocation (`physicsEngine.ts`)

Available net energy combines solar array output (at $1\text{ AU} = 1361\text{ W/m}^2$ adjusted for illumination, shading, cosine off-axis incidence, and $3\%$ bus loss), auxiliary/tethered power, and storage reserve scaled by distribution efficiency.

Required energy sums five independent subsystems:
1. Mechanical excavation ($E_{\text{exc}}$)
2. Avionics/communications/dust-mitigation support ($0.45\text{ kW} \times t$)
3. Thermal management (cryogenic survival heating $<80\text{ K}$ or daytime radiator rejection $>220\text{ K}$)
4. Water extraction thermal sublimation & cold-trap demand ($E_w$)
5. Oxygen reactor heating, reaction/electrolysis, and gas loop demand ($E_o$)

If net available energy cannot cover fixed overheads plus full process demand, residual process energy is partitioned according to `energyStrategy` (`proportional`, `water_first`, `oxygen_first`, or `custom_split`), yielding independent throttle ratios $(\tau_w, \tau_o) \in [0, 1]$ and energy-constrained achievable outputs:

$$M_{w,\text{ach}} = \tau_w M_{w,\text{theor}}, \qquad M_{o,\text{ach}} = \tau_o M_{o,\text{theor}}$$

---

## 5. Monte Carlo Uncertainty & OAT Sensitivity (`uncertaintyEngine.ts`)

- **Monte Carlo ($N = 150$ trials)**: Deterministic seeded PRNG (`LCG` + truncated $\pm 2.5\sigma$ Box–Muller normal sampling) perturbs ice concentration, bulk density, trench depth, conductivity, recovery/extraction efficiencies, recoverable $\text{O}_2$ fraction, solar area, and auxiliary power. Reports mean, median, std dev, P05–P95 intervals, and stochastic energy feasibility probability (%).
- **OAT Sensitivity**: Sweeps 8 primary parameters across $\pm 20\%$ to rank relative elasticity on water, oxygen, energy demand, and feasibility margin.

---

## 6. Out-of-Sample Random Forest Surrogate (`randomForestSurrogate.ts`)

- Generates **600 synthetic scenarios** across physical site/process regimes, split **450 train / 150 held-out test** with **5-fold cross-validation** and **13 numeric/encoded features**.
- Trains three separate **28-tree CART regression forests** (Water kg, Oxygen kg, Required Energy kWh), reporting un-capped `testR2`, `cvMeanR2`, `MAE`, and `RMSE`, and clamping outputs to physical mass conservation bounds.
- Surrogate predictions are synthetic emulator checks—never empirical lunar ground truth.
