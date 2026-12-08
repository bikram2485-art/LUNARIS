import {
  AssistantMessage,
  MlPredictionResults,
  PhysicsResults,
  RecommendationItem,
  SavedScenario,
  SimulationInputs,
  SimulationResponse,
} from '../types/simulation';

export async function runSimulationApi(
  inputs: SimulationInputs,
  savedScenarios: SavedScenario[] = []
): Promise<SimulationResponse> {
  const res = await fetch('/api/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ inputs, savedScenarios }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Simulation request failed.' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export interface CompareResponse {
  ranked: SavedScenario[];
  paretoIds: string[];
  details: Array<{
    scenario: SavedScenario;
    isParetoOptimal: boolean;
    utilityScore: number;
    waterPerKwh: number;
    oxygenPerKwh: number;
  }>;
  summary: string;
}

export async function compareScenariosApi(
  scenarios: SavedScenario[],
  objective: string,
  weights?: { waterWeight: number; oxygenWeight: number; energyPenaltyWeight: number }
): Promise<CompareResponse> {
  const res = await fetch('/api/compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenarios, objective, weights }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Comparison failed.' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function askMissionAssistantApi(params: {
  question: string;
  history: AssistantMessage[];
  inputs: SimulationInputs;
  physics: PhysicsResults;
  ml: MlPredictionResults;
  recommendations: RecommendationItem[];
  savedScenarios: SavedScenario[];
}): Promise<string> {
  const res = await fetch('/api/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      question: params.question,
      history: params.history.map((m) => ({ role: m.role, content: m.content })),
      context: {
        inputs: params.inputs,
        physics: params.physics,
        ml: params.ml,
        recommendations: params.recommendations,
        savedScenarios: params.savedScenarios,
      },
    }),
  });

  const data = await res.json().catch(() => ({ error: 'Invalid response from assistant endpoint.' }));
  if (!res.ok) {
    throw new Error(data.error || `Assistant error (${res.status})`);
  }
  return data.reply;
}
