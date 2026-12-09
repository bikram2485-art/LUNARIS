import { z } from 'zod';
import { SavedScenario, SimulationInputs, SimulationResponse } from '../../types/simulation';

export const VALID_OBJECTIVES = [
  'max_water',
  'max_oxygen',
  'min_energy',
  'water_efficiency',
  'oxygen_efficiency',
  'balanced_utility',
] as const;

const FiniteNumber = z.number().finite();

export const ScenarioPhysicsSchema = z
  .object({
    achievableWaterKg: FiniteNumber,
    achievableOxygenKg: FiniteNumber,
    totalRequiredEnergyKwh: FiniteNumber,
    waterThermalEnergyKwh: FiniteNumber,
    oxygenProcessingEnergyKwh: FiniteNumber,
    waterSpecificEnergyKwhPerKg: FiniteNumber,
    oxygenSpecificEnergyKwhPerKg: FiniteNumber,
    waterAllocatedEnergyKwh: FiniteNumber.optional(),
    oxygenAllocatedEnergyKwh: FiniteNumber.optional(),
    energyFeasibility: z.string().min(1),
  })
  .passthrough();

export const SavedScenarioSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    inputs: z
      .object({
        siteName: z.string().min(1),
      })
      .passthrough(),
    physics: ScenarioPhysicsSchema,
  })
  .passthrough();

export const CompareWeightsSchema = z
  .object({
    waterWeight: FiniteNumber.min(0).max(1),
    oxygenWeight: FiniteNumber.min(0).max(1),
    energyPenaltyWeight: FiniteNumber.min(0).max(1),
  })
  .strict();

export const CompareBodySchema = z.object({
  scenarios: z.array(z.unknown()).max(20, 'Maximum of 20 scenarios allowed per comparison.'),
  objective: z.enum(VALID_OBJECTIVES).default('balanced_utility'),
  weights: CompareWeightsSchema.optional(),
});

export const AssistantBodySchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, 'Question prompt is required.')
    .max(4000, 'Question prompt exceeds 4000 characters.'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      }),
    )
    .optional(),
  context: z.object({
    inputs: z.custom<SimulationInputs>(
      (val) =>
        typeof val === 'object' &&
        val !== null &&
        !Array.isArray(val) &&
        typeof (val as Partial<SimulationInputs>).siteName === 'string' &&
        typeof (val as Partial<SimulationInputs>).surfaceTempK === 'number',
      'Active simulation inputs context is invalid.',
    ),
    physics: z.custom<SimulationResponse['physics']>(
      (val) =>
        typeof val === 'object' &&
        val !== null &&
        !Array.isArray(val) &&
        typeof (val as Partial<SimulationResponse['physics']>).simulationId === 'string' &&
        typeof (val as Partial<SimulationResponse['physics']>).achievableWaterKg === 'number',
      'Active simulation physics context is invalid.',
    ),
    ml: z.custom<SimulationResponse['ml']>(
      (val) =>
        typeof val === 'object' &&
        val !== null &&
        !Array.isArray(val) &&
        typeof (val as Partial<SimulationResponse['ml']>).modelType === 'string',
      'Active simulation ML context is invalid.',
    ),
    recommendations: z
      .array(
        z.object({
          id: z.string(),
          category: z.enum(['energy', 'water', 'oxygen', 'excavation', 'comparison', 'thermal']),
          priority: z.enum(['critical', 'advisory', 'optimization']),
          title: z.string(),
          detail: z.string(),
          impactMetric: z.string().optional(),
        }),
      )
      .optional(),
    savedScenarios: z.array(z.unknown()).optional(),
  }),
});

export function formatZodError(error: z.ZodError, fallbackMessage: string): string {
  const firstIssue = error.issues[0];
  if (!firstIssue) return fallbackMessage;
  const pathStr = firstIssue.path.join('.');
  if (!pathStr) {
    return firstIssue.message;
  }
  if (firstIssue.message === 'Required') {
    return `${pathStr} is required.`;
  }
  if (firstIssue.message.toLowerCase().includes(pathStr.toLowerCase())) {
    return firstIssue.message;
  }
  return `${pathStr}: ${firstIssue.message}`;
}

export function filterValidScenarios(raw: unknown): SavedScenario[] {
  if (!Array.isArray(raw)) return [];
  const valid: SavedScenario[] = [];
  for (const item of raw.slice(0, 20)) {
    const parsed = SavedScenarioSchema.safeParse(item);
    if (parsed.success) {
      valid.push(item as SavedScenario);
    }
  }
  return valid;
}
