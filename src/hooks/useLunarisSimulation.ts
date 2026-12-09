import { useCallback, useEffect, useRef, useState } from 'react';
import { createInputsForSite, LUNAR_SITE_PRESETS, OXYGEN_METHOD_SPECS } from '../data/lunarSites';
import { runSimulationApi } from '../services/api';
import {
  OxygenMethod,
  SavedScenario,
  SimulationInputs,
  SimulationResponse,
} from '../types/simulation';

const STORAGE_SCENARIOS_KEY = 'lunaris_saved_scenarios_v2';
const STORAGE_HISTORY_KEY = 'lunaris_sim_history_v2';

export interface HistoryEntry {
  simulationId: string;
  timestampIso: string;
  siteName: string;
  excavatedMassKg: number;
  achievableWaterKg: number;
  achievableOxygenKg: number;
  energyFeasibility: string;
  inputs: SimulationInputs;
}

function isSavedScenarioRecord(value: unknown): value is SavedScenario {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const candidate = value as Partial<SavedScenario>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    typeof candidate.name === 'string' &&
    Boolean(candidate.inputs) &&
    typeof candidate.inputs?.siteId === 'string' &&
    typeof candidate.inputs?.siteName === 'string' &&
    Boolean(candidate.physics) &&
    typeof candidate.physics?.achievableWaterKg === 'number' &&
    Number.isFinite(candidate.physics.achievableWaterKg) &&
    typeof candidate.physics?.achievableOxygenKg === 'number' &&
    Number.isFinite(candidate.physics.achievableOxygenKg) &&
    Boolean(candidate.physics?.thermal) &&
    Boolean(candidate.physics?.monteCarlo)
  );
}

function isHistoryEntryRecord(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const candidate = value as Partial<HistoryEntry>;
  return (
    typeof candidate.simulationId === 'string' &&
    candidate.simulationId.length > 0 &&
    typeof candidate.siteName === 'string' &&
    typeof candidate.excavatedMassKg === 'number' &&
    Number.isFinite(candidate.excavatedMassKg) &&
    typeof candidate.achievableWaterKg === 'number' &&
    Number.isFinite(candidate.achievableWaterKg) &&
    typeof candidate.achievableOxygenKg === 'number' &&
    Number.isFinite(candidate.achievableOxygenKg) &&
    typeof candidate.energyFeasibility === 'string' &&
    Boolean(candidate.inputs) &&
    typeof candidate.inputs?.siteId === 'string'
  );
}

function loadSavedScenariosFromStorage(): SavedScenario[] {
  try {
    const raw = localStorage.getItem(STORAGE_SCENARIOS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSavedScenarioRecord);
  } catch {
    return [];
  }
}

function loadHistoryFromStorage(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isHistoryEntryRecord);
  } catch {
    return [];
  }
}

export function useLunarisSimulation() {
  const [inputs, setInputs] = useState<SimulationInputs>(() =>
    createInputsForSite('shackleton_rim')
  );
  const [simulation, setSimulation] = useState<SimulationResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>(loadSavedScenariosFromStorage);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistoryFromStorage);

  const savedScenariosRef = useRef(savedScenarios);
  savedScenariosRef.current = savedScenarios;

  const lastValidSimulationRef = useRef<SimulationResponse | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SCENARIOS_KEY, JSON.stringify(savedScenarios));
    } catch {
      // ignore quota errors
    }
  }, [savedScenarios]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history));
    } catch {
      // ignore quota errors
    }
  }, [history]);

  // Seed comparative baseline scenarios on first launch if empty
  const seededRef = useRef(false);
  useEffect(() => {
    if (seededRef.current || savedScenarios.length > 0) return;
    seededRef.current = true;

    const seedBaselineScenarios = async () => {
      try {
        const rimInputs = createInputsForSite('shackleton_rim');
        const psrInputs = createInputsForSite('shackleton_psr');
        const mareInputs = {
          ...createInputsForSite('mare_tranquillitatis'),
          oxygenMethod: 'molten_electrolysis' as OxygenMethod,
          oxygenProcessingTempK: 1873,
          recoverableOxygenFractionPct: 22,
          oxygenExtractionEfficiencyPct: 62,
          waterFeedstockSharePct: 0,
        };
        const [rimRes, psrRes, mareRes] = await Promise.all([
          runSimulationApi(rimInputs, []),
          runSimulationApi(psrInputs, []),
          runSimulationApi(mareInputs, []),
        ]);
        const initial: SavedScenario[] = [
          {
            id: 'seed-shackleton-rim',
            name: 'Baseline A · South Pole Sunlit Rim',
            createdAt: rimRes.physics.timestampIso,
            notes: 'Derived LRO/Diviner rim profile with conservative 0.8% hypothetical ice.',
            inputs: rimRes.inputs,
            physics: rimRes.physics,
            ml: rimRes.ml,
            recommendations: rimRes.recommendations,
          },
          {
            id: 'seed-shackleton-psr',
            name: 'Baseline B · PSR Cryogenic Basin',
            createdAt: psrRes.physics.timestampIso,
            notes: 'Cryogenic basin (<50 K) using LCROSS Cabeus 5.6% analogous volatile reference.',
            inputs: psrRes.inputs,
            physics: psrRes.physics,
            ml: psrRes.ml,
            recommendations: psrRes.recommendations,
          },
          {
            id: 'seed-mare-mre',
            name: 'Baseline C · Mare Tranquillitatis MRE',
            createdAt: mareRes.physics.timestampIso,
            notes: 'Apollo 11 high-Ti basalt regolith targeting Molten Regolith Electrolysis O2.',
            inputs: mareRes.inputs,
            physics: mareRes.physics,
            ml: mareRes.ml,
            recommendations: mareRes.recommendations,
          },
        ];
        setSavedScenarios(initial);
      } catch {
        // non-fatal
      }
    };

    seedBaselineScenarios();
  }, [savedScenarios.length]);

  const activeAbortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (activeAbortControllerRef.current) {
        activeAbortControllerRef.current.abort();
      }
      const controller = new AbortController();
      activeAbortControllerRef.current = controller;

      setIsLoading(true);
      setError(null);
      try {
        const result = await runSimulationApi(
          inputs,
          savedScenariosRef.current,
          controller.signal
        );
        if (!cancelled) {
          if (result.valid) {
            lastValidSimulationRef.current = result;
            setSimulation(result);
            setHistory((prev) => {
              const entry: HistoryEntry = {
                simulationId: result.physics.simulationId,
                timestampIso: result.physics.timestampIso,
                siteName: result.inputs.siteName,
                excavatedMassKg: result.physics.excavatedMassKg,
                achievableWaterKg: result.physics.achievableWaterKg,
                achievableOxygenKg: result.physics.achievableOxygenKg,
                energyFeasibility: result.physics.energyFeasibility,
                inputs: result.inputs,
              };
              const filtered = prev.filter(
                (item) =>
                  item.inputs.siteId !== entry.inputs.siteId ||
                  item.achievableWaterKg !== entry.achievableWaterKg ||
                  item.achievableOxygenKg !== entry.achievableOxygenKg
              );
              return [entry, ...filtered].slice(0, 8);
            });
          } else {
            const lastValid = lastValidSimulationRef.current;
            setSimulation(
              lastValid
                ? {
                    ...lastValid,
                    valid: false,
                    issues: result.issues,
                  }
                : result
            );
          }
        }
      } catch (err) {
        const isAbort =
          (err instanceof DOMException && err.name === 'AbortError') ||
          (typeof err === 'object' &&
            err !== null &&
            (err as { name?: string }).name === 'AbortError');
        if (isAbort) {
          return;
        }
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Simulation failed.');
        }
      } finally {
        if (!cancelled && activeAbortControllerRef.current === controller) {
          activeAbortControllerRef.current = null;
          setIsLoading(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (activeAbortControllerRef.current) {
        activeAbortControllerRef.current.abort();
        activeAbortControllerRef.current = null;
      }
    };
  }, [inputs]);

  const updateInputs = useCallback((patch: Partial<SimulationInputs>) => {
    setInputs((prev) => ({ ...prev, ...patch }));
  }, []);

  const selectSite = useCallback((siteId: string) => {
    const preset = LUNAR_SITE_PRESETS.find((s) => s.id === siteId);
    if (!preset) return;
    setInputs((prev) => ({
      ...prev,
      ...createInputsForSite(siteId),
      solarPanelAreaM2: prev.solarPanelAreaM2,
      solarPanelEfficiencyPct: prev.solarPanelEfficiencyPct,
      excavationAreaM2: prev.excavationAreaM2,
      excavationDepthM: prev.excavationDepthM,
      energyStrategy: prev.energyStrategy,
      customWaterEnergySharePct: prev.customWaterEnergySharePct,
      oxygenMethod: prev.oxygenMethod,
      oxygenProcessingTempK: OXYGEN_METHOD_SPECS[prev.oxygenMethod].defaultTempK,
      oxygenExtractionEfficiencyPct: OXYGEN_METHOD_SPECS[prev.oxygenMethod].defaultEfficiencyPct,
      recoverableOxygenFractionPct:
        prev.oxygenMethod === 'hydrogen_reduction'
          ? Number((preset.defaults.recoverableOxygenFraction * 100).toFixed(1))
          : OXYGEN_METHOD_SPECS[prev.oxygenMethod].defaultRecoverablePct,
    }));
  }, []);

  const setOxygenMethod = useCallback((method: OxygenMethod) => {
    const spec = OXYGEN_METHOD_SPECS[method];
    setInputs((prev) => ({
      ...prev,
      oxygenMethod: method,
      oxygenProcessingTempK: spec.defaultTempK,
      recoverableOxygenFractionPct: spec.defaultRecoverablePct,
      oxygenExtractionEfficiencyPct: spec.defaultEfficiencyPct,
    }));
  }, []);

  const saveCurrentScenario = useCallback(
    (name: string, notes = '') => {
      if (!simulation) return null;
      const newScenario: SavedScenario = {
        id: `SCN-${Date.now().toString(36).toUpperCase()}`,
        name: name.trim() || `${simulation.inputs.siteName} Run`,
        createdAt: new Date().toISOString(),
        notes: notes.trim(),
        inputs: simulation.inputs,
        physics: simulation.physics,
        ml: simulation.ml,
        recommendations: simulation.recommendations,
      };
      setSavedScenarios((prev) => [newScenario, ...prev]);
      return newScenario;
    },
    [simulation]
  );

  const deleteScenario = useCallback((id: string) => {
    setSavedScenarios((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const loadScenarioInputs = useCallback((scenarioInputs: SimulationInputs) => {
    setInputs({ ...createInputsForSite(scenarioInputs.siteId), ...scenarioInputs });
  }, []);

  return {
    inputs,
    simulation,
    isLoading,
    error,
    savedScenarios,
    history,
    updateInputs,
    selectSite,
    setOxygenMethod,
    saveCurrentScenario,
    deleteScenario,
    loadScenarioInputs,
  };
}
