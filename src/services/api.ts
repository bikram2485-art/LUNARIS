import {
  AssistantMessage,
  MlPredictionResults,
  PhysicsResults,
  RecommendationItem,
  SavedScenario,
  SimulationInputs,
  SimulationResponse,
} from '../types/simulation';

export class ApiError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(
  url: string,
  init?: RequestInit,
  fallbackError = 'Request failed.',
): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as { error?: unknown } | null;
    const message =
      errBody && typeof errBody.error === 'string' && errBody.error.trim()
        ? errBody.error
        : `${fallbackError} (HTTP ${res.status})`;
    throw new ApiError(res.status, message);
  }
  return (await res.json()) as T;
}

export async function runSimulationApi(
  inputs: SimulationInputs,
  savedScenarios: SavedScenario[] = [],
  signal?: AbortSignal,
): Promise<SimulationResponse> {
  return request<SimulationResponse>(
    '/api/simulate',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inputs, savedScenarios }),
      signal,
    },
    'Simulation request failed.',
  );
}

export interface RankedScenarioDetail {
  scenario: SavedScenario;
  isParetoOptimal: boolean;
  utilityScore: number;
  waterPerKwh: number;
  oxygenPerKwh: number;
}

export interface CompareResponse {
  ranked: SavedScenario[];
  paretoIds: string[];
  details: RankedScenarioDetail[];
  summary: string;
}

export async function compareScenariosApi(
  scenarios: SavedScenario[],
  objective: string,
  weights?: { waterWeight: number; oxygenWeight: number; energyPenaltyWeight: number },
): Promise<CompareResponse> {
  return request<CompareResponse>(
    '/api/compare',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenarios, objective, weights }),
    },
    'Comparison failed.',
  );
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
  const data = await request<{ reply: string }>(
    '/api/assistant',
    {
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
    },
    'Assistant error',
  );
  return data.reply;
}

export interface HealthResponse {
  status: string;
  service: string;
  timestamp: string;
  assistantAvailable: boolean;
}

export async function fetchHealthApi(): Promise<HealthResponse> {
  return request<HealthResponse>('/api/health', undefined, 'Health check failed.');
}
