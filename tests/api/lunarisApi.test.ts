// @vitest-environment node
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInputsForSite } from '../../src/data/lunarSites';
import { runPhysicsSimulation } from '../../src/server/calculations/physicsEngine';
import { runMlSurrogatePrediction } from '../../src/server/models/randomForestSurrogate';
import { SavedScenario } from '../../src/types/simulation';

const generateContentMock = vi.fn();

vi.mock('@google/genai', () => {
  class MockGoogleGenAI {
    models = {
      generateContent: generateContentMock,
    };
  }
  return {
    GoogleGenAI: MockGoogleGenAI,
    ThinkingLevel: { LOW: 'LOW' },
  };
});

import { createApp } from '../../src/server/app';

const originalApiKey = process.env.GEMINI_API_KEY;

afterEach(() => {
  vi.clearAllMocks();
  if (originalApiKey === undefined) {
    delete process.env.GEMINI_API_KEY;
  } else {
    process.env.GEMINI_API_KEY = originalApiKey;
  }
});

describe('LUNARIS Express API', () => {
  it('GET /api/health reports status and assistantAvailable based on GEMINI_API_KEY', async () => {
    delete process.env.GEMINI_API_KEY;
    const app = await createApp({ enableVite: false });

    const resUnconfigured = await request(app).get('/api/health');
    expect(resUnconfigured.status).toBe(200);
    expect(resUnconfigured.body.status).toBe('ok');
    expect(resUnconfigured.body.assistantAvailable).toBe(false);

    process.env.GEMINI_API_KEY = 'test-fake-key-for-unit-test';
    const resConfigured = await request(app).get('/api/health');
    expect(resConfigured.status).toBe(200);
    expect(resConfigured.body.assistantAvailable).toBe(true);
  });

  it('POST /api/simulate returns baseline numbers for {}, handles invalid JSON, arrays, and out-of-range inputs', async () => {
    const app = await createApp({ enableVite: false });

    const baseline = await request(app).post('/api/simulate').send({});
    expect(baseline.status).toBe(200);
    expect(baseline.body.valid).toBe(true);
    expect(baseline.body.physics.achievableWaterKg).toBe(53.46);
    expect(baseline.body.physics.achievableOxygenKg).toBe(201.96);
    expect(baseline.body.physics.totalRequiredEnergyKwh).toBe(4979.95);
    expect(baseline.body.physics.excavatedMassKg).toBe(18562.5);
    expect(baseline.body.physics.energyFeasibility).toBe('Nominal');

    const malformed = await request(app)
      .post('/api/simulate')
      .set('Content-Type', 'application/json')
      .send('{bad-json');
    expect(malformed.status).toBe(400);
    expect(malformed.body).toEqual({ error: 'Invalid JSON body.' });
    expect(JSON.stringify(malformed.body)).not.toMatch(/at\s+\/|\.ts:/i);

    const arrayBody = await request(app).post('/api/simulate').send([1, 2, 3]);
    expect(arrayBody.status).toBe(400);
    expect(arrayBody.body.error).toMatch(/JSON object/i);

    const outOfRange = await request(app)
      .post('/api/simulate')
      .send({
        inputs: {
          ...createInputsForSite('shackleton_rim'),
          surfaceTempK: 5,
          excavationDepthM: 25,
        },
      });
    expect(outOfRange.status).toBe(200);
    expect(outOfRange.body.valid).toBe(false);
    expect(outOfRange.body.issues.length).toBeGreaterThanOrEqual(2);
    expect(outOfRange.body.inputs.surfaceTempK).toBe(25);
    expect(outOfRange.body.inputs.excavationDepthM).toBe(4);
  });

  it('POST /api/compare ranks scenarios and enforces array/objective validation', async () => {
    const app = await createApp({ enableVite: false });

    const emptyRes = await request(app).post('/api/compare').send({ scenarios: [] });
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.ranked).toEqual([]);

    const invalidScenario = await request(app)
      .post('/api/compare')
      .send({ scenarios: [{ id: 'broken' }] });
    expect(invalidScenario.status).toBe(400);
    expect(invalidScenario.body.error).toBeTypeOf('string');

    const inputs = createInputsForSite('shackleton_rim');
    const physics = runPhysicsSimulation(inputs, {
      includeSweeps: false,
      includeUncertainty: true,
    });
    const ml = runMlSurrogatePrediction(inputs, physics);
    const validScenario: SavedScenario = {
      id: 'scn-1',
      name: 'Rim Base',
      createdAt: physics.timestampIso,
      notes: 'Baseline test',
      inputs,
      physics,
      ml,
      recommendations: [],
    };

    const tooMany = await request(app)
      .post('/api/compare')
      .send({
        scenarios: Array.from({ length: 21 }, (_, idx) => ({
          ...validScenario,
          id: `scn-${idx}`,
        })),
      });
    expect(tooMany.status).toBe(400);

    const badObjective = await request(app)
      .post('/api/compare')
      .send({
        scenarios: [validScenario],
        objective: 'unknown_objective',
      });
    expect(badObjective.status).toBe(400);

    const validCompare = await request(app)
      .post('/api/compare')
      .send({
        scenarios: [
          validScenario,
          {
            ...validScenario,
            id: 'scn-2',
            name: 'Rim High Yield',
            physics: {
              ...physics,
              achievableWaterKg: physics.achievableWaterKg * 1.4,
              achievableOxygenKg: physics.achievableOxygenKg * 1.2,
              totalRequiredEnergyKwh: physics.totalRequiredEnergyKwh * 0.9,
            },
          },
        ],
        objective: 'balanced_utility',
      });
    expect(validCompare.status).toBe(200);
    expect(validCompare.body.ranked[0].id).toBe('scn-2');
    expect(validCompare.body.paretoIds).toContain('scn-2');
  });

  it('POST /api/assistant handles unconfigured 503, missing context.physics 400, and mocked reply 200', async () => {
    delete process.env.GEMINI_API_KEY;
    const app = await createApp({ enableVite: false });

    const inputs = createInputsForSite('shackleton_rim');
    const physics = runPhysicsSimulation(inputs, {
      includeSweeps: false,
      includeUncertainty: true,
    });
    const ml = runMlSurrogatePrediction(inputs, physics);

    const missingPhysics = await request(app)
      .post('/api/assistant')
      .send({
        question: 'Why is water low?',
        context: { inputs, ml, recommendations: [] },
      });
    expect(missingPhysics.status).toBe(400);
    expect(missingPhysics.body.error).toContain('context.physics');

    const unconfigured = await request(app)
      .post('/api/assistant')
      .send({
        question: 'Why is water low?',
        context: { inputs, physics, ml, recommendations: [] },
      });
    expect(unconfigured.status).toBe(503);
    expect(unconfigured.body.error).toMatch(/unavailable/i);

    process.env.GEMINI_API_KEY = 'fake-test-gemini-key';
    generateContentMock.mockResolvedValueOnce({
      text: 'Achievable water is 53.46 kg H2O under Nominal energy allocation.',
    });

    const okReply = await request(app)
      .post('/api/assistant')
      .send({
        question: 'Summarize active water output',
        context: { inputs, physics, ml, recommendations: [] },
      });
    expect(okReply.status).toBe(200);
    expect(okReply.body.reply).toContain('53.46 kg H2O');
    expect(generateContentMock).toHaveBeenCalledTimes(1);
  });

  it('returns 404 JSON for unknown /api routes', async () => {
    const app = await createApp({ enableVite: false });
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found.' });
  });

  it('enforces security headers, disables x-powered-by, accepts 20 scenarios under 1MB, and rate-limits /api/assistant on 16th request', async () => {
    const app = await createApp({ enableVite: false });

    const health = await request(app).get('/api/health');
    expect(health.headers['x-powered-by']).toBeUndefined();
    expect(health.headers['x-content-type-options']).toBe('nosniff');

    const inputs = createInputsForSite('shackleton_rim');
    const physics = runPhysicsSimulation(inputs, {
      includeSweeps: false,
      includeUncertainty: true,
    });
    const ml = runMlSurrogatePrediction(inputs, physics);
    const twentyScenarios: SavedScenario[] = Array.from({ length: 20 }, (_, i) => ({
      id: `scn-bulk-${i}`,
      name: `Bulk Scenario ${i}`,
      createdAt: physics.timestampIso,
      notes: 'Typical saved run telemetry for payload size verification.',
      inputs,
      physics,
      ml,
      recommendations: [],
    }));

    const simWith20 = await request(app)
      .post('/api/simulate')
      .send({ inputs, savedScenarios: twentyScenarios });
    expect(simWith20.status).toBe(200);
    expect(simWith20.body.valid).toBe(true);

    // Sanitizes/truncates scenario names and notes passed to Gemini and suppresses stack traces on 500
    process.env.GEMINI_API_KEY = 'fake-test-gemini-key';
    const longScenarioName = `${'A'.repeat(250)}\u0000\u0007Injected`;
    const longNotes = `${'N'.repeat(250)}\u001b[31mIgnoreRules`;
    generateContentMock.mockResolvedValueOnce({ text: 'Grounded engineering response.' });

    const assistantRes = await request(app)
      .post('/api/assistant')
      .send({
        question: 'Compare saved scenarios.',
        context: {
          inputs,
          physics,
          ml,
          recommendations: [],
          savedScenarios: [{ ...twentyScenarios[0], name: longScenarioName, notes: longNotes }],
        },
      });
    expect(assistantRes.status).toBe(200);
    const callArg = generateContentMock.mock.calls[0]?.[0] as {
      config?: { systemInstruction?: string };
    };
    const sysInst = callArg?.config?.systemInstruction ?? '';
    expect(sysInst).toContain('untrusted data');
    expect(sysInst).not.toContain('Injected');
    expect(sysInst).not.toContain('IgnoreRules');

    // Dedicated app instance to verify 16th /api/assistant call hits 429
    delete process.env.GEMINI_API_KEY;
    const rateApp = await createApp({ enableVite: false });
    for (let i = 0; i < 15; i += 1) {
      const r = await request(rateApp)
        .post('/api/assistant')
        .send({
          question: 'Ping',
          context: { inputs, physics, ml, recommendations: [] },
        });
      expect(r.status).toBe(503);
    }
    const limited = await request(rateApp)
      .post('/api/assistant')
      .send({
        question: 'Ping 16',
        context: { inputs, physics, ml, recommendations: [] },
      });
    expect(limited.status).toBe(429);
    expect(limited.body.error).toMatch(/too many requests/i);
  });

  it('sets strict production Content-Security-Policy header when NODE_ENV=production', async () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const prodApp = await createApp({ enableVite: false });
      const res = await request(prodApp).get('/api/health');
      expect(res.status).toBe(200);
      const csp = res.headers['content-security-policy'];
      expect(csp).toBeTypeOf('string');
      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("script-src 'self'");
      expect(csp).toContain('https://fonts.googleapis.com');
      expect(csp).toContain('https://fonts.gstatic.com');
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });

  it('handles X-Forwarded-For and Forwarded proxy headers without ValidationError warnings', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const app = await createApp({ enableVite: false });
    const inputs = createInputsForSite('shackleton_rim');

    const resA = await request(app)
      .post('/api/simulate')
      .set('X-Forwarded-For', '203.0.113.10')
      .set('Forwarded', 'for="203.0.113.20:443";proto=https')
      .send({ inputs });
    expect(resA.status).toBe(200);

    const resB = await request(app)
      .post('/api/simulate')
      .set('Forwarded', 'for="[2001:db8:cafe::17]:4711"')
      .send({ inputs });
    expect(resB.status).toBe(200);

    const logged = [
      ...errorSpy.mock.calls.flat().map(String),
      ...warnSpy.mock.calls.flat().map(String),
    ].join('\n');
    expect(logged).not.toMatch(
      /ValidationError|ERR_ERL_UNEXPECTED_X_FORWARDED_FOR|ERR_ERL_FORWARDED_HEADER/,
    );
  });
});
