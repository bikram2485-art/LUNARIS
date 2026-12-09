import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App';
import { MissionAssistantDrawer } from '../../src/components/MissionAssistantDrawer';
import { ParameterControlPanel } from '../../src/components/ParameterControlPanel';
import { ScenariosAndReports } from '../../src/components/ScenariosAndReports';
import { createInputsForSite } from '../../src/data/lunarSites';
import { runPhysicsSimulation } from '../../src/server/calculations/physicsEngine';
import { SCIENTIFIC_ASSUMPTIONS, SIMULATION_LIMITATIONS } from '../../src/server/constants';
import { runMlSurrogatePrediction } from '../../src/server/models/randomForestSurrogate';
import { generateRecommendations } from '../../src/server/recommendations/recommendationEngine';
import { rankAndAnalyzeScenarios } from '../../src/server/scenarios/rankScenarios';
import { SavedScenario, SimulationResponse } from '../../src/types/simulation';

function buildMockSimulation(siteId = 'shackleton_rim'): SimulationResponse {
  const inputs = createInputsForSite(siteId);
  const physics = runPhysicsSimulation(inputs, {
    includeSweeps: true,
    includeUncertainty: true,
  });
  const ml = runMlSurrogatePrediction(inputs, physics);
  const recommendations = generateRecommendations(inputs, physics, []);
  return {
    valid: true,
    issues: [],
    inputs,
    physics,
    ml,
    recommendations,
    scientificAssumptions: SCIENTIFIC_ASSUMPTIONS,
    limitations: SIMULATION_LIMITATIONS,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('LUNARIS UI Components', () => {
  it('calls onSelectSite when selecting a lunar site preset', async () => {
    const user = userEvent.setup();
    const onSelectSite = vi.fn();

    render(
      <ParameterControlPanel
        inputs={createInputsForSite('shackleton_rim')}
        issues={[]}
        onUpdate={vi.fn()}
        onSelectSite={onSelectSite}
        onSetOxygenMethod={vi.fn()}
      />,
    );

    const select = screen.getByLabelText(/Target Lunar Site Preset/i);
    await user.selectOptions(select, 'shackleton_psr');

    expect(onSelectSite).toHaveBeenCalledWith('shackleton_psr');
  });

  it('calls onUpdate with the expected patch when changing an input control', () => {
    const onUpdate = vi.fn();

    render(
      <ParameterControlPanel
        inputs={createInputsForSite('shackleton_rim')}
        issues={[]}
        onUpdate={onUpdate}
        onSelectSite={vi.fn()}
        onSetOxygenMethod={vi.fn()}
      />,
    );

    const tempInput = screen.getByLabelText(/Mean Surface Temperature slider/i);
    fireEvent.change(tempInput, { target: { value: '150' } });

    expect(onUpdate).toHaveBeenCalledWith({ surfaceTempK: 150 });
  });

  it('supports saving and deleting scenarios in ScenariosAndReports', async () => {
    const user = userEvent.setup();
    const sim = buildMockSimulation();
    const scenarioA: SavedScenario = {
      id: 'scn-test-1',
      name: 'Rim Baseline Alpha',
      createdAt: sim.physics.timestampIso,
      notes: 'Test note',
      inputs: sim.inputs,
      physics: sim.physics,
      ml: sim.ml,
      recommendations: sim.recommendations,
    };

    const onSaveScenario = vi.fn();
    const onDeleteScenario = vi.fn();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/compare')) {
        const body = rankAndAnalyzeScenarios([scenarioA], 'balanced_utility');
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    render(
      <ScenariosAndReports
        simulation={sim}
        savedScenarios={[scenarioA]}
        history={[]}
        onSaveScenario={onSaveScenario}
        onDeleteScenario={onDeleteScenario}
        onLoadScenario={vi.fn()}
      />,
    );

    const nameField = screen.getByLabelText(/Save Current Active Configuration/i);
    const notesField = screen.getByLabelText(/Mission Notes/i);
    await user.type(nameField, 'Polar Deep 2m');
    await user.type(notesField, 'Deep thermal shield');
    await user.click(screen.getByRole('button', { name: /Save Run/i }));

    expect(onSaveScenario).toHaveBeenCalledWith('Polar Deep 2m', 'Deep thermal shield');

    const deleteButton = await screen.findByRole('button', {
      name: /Delete Rim Baseline Alpha/i,
    });
    await user.click(deleteButton);
    expect(onDeleteScenario).toHaveBeenCalledWith('scn-test-1');
  });

  it('shows assistant unavailable notice and disables input when assistantAvailable is false', async () => {
    const sim = buildMockSimulation();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'ok',
          service: 'LUNARIS',
          timestamp: new Date().toISOString(),
          assistantAvailable: false,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(
      <MissionAssistantDrawer
        isOpen={true}
        onClose={vi.fn()}
        simulation={sim}
        savedScenarios={[]}
      />,
    );

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Assistant not configured/i);

    const input = screen.getByPlaceholderText(/Assistant not configured/i);
    expect(input).toBeDisabled();
  });

  it('renders lazy-loaded views cleanly when navigating between App tabs', async () => {
    const user = userEvent.setup();
    const sim = buildMockSimulation();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/simulate')) {
        return new Response(JSON.stringify(sim), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/compare')) {
        return new Response(JSON.stringify(rankAndAnalyzeScenarios([], 'balanced_utility')), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(
        JSON.stringify({
          status: 'ok',
          service: 'LUNARIS',
          timestamp: new Date().toISOString(),
          assistantAvailable: false,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    render(<App />);

    expect(
      screen.getByRole('heading', { name: /In-Situ Resource Intelligence/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Site Explorer$/i }));
    expect(
      await screen.findByRole('heading', {
        name: /Lunar Environments & Source Provenance Registry/i,
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Simulators$/i }));
    expect(
      await screen.findByRole('heading', {
        name: /Digital Twin & Subsystem Physics Simulators/i,
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Scenarios$/i }));
    expect(
      await screen.findByRole('heading', {
        name: /Multi-Objective Scenario Trade-Study & Reports/i,
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Mission Control$/i }));
    await waitFor(() => {
      expect(screen.getByText(/Energy-Constrained Water/i)).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { name: /Mission Verdict/i })).toBeInTheDocument();
    expect(screen.getByText(/Site Provenance:/i)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /How to Read This Dashboard/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Dismiss dashboard guide/i }));
    expect(
      screen.queryByRole('heading', { name: /How to Read This Dashboard/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /How to read this dashboard/i })).toBeInTheDocument();
  });

  it('closes MissionAssistantDrawer on Escape and exposes accessible dialog semantics', async () => {
    const user = userEvent.setup();
    const sim = buildMockSimulation();
    const onClose = vi.fn();

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'ok',
          service: 'LUNARIS',
          timestamp: new Date().toISOString(),
          assistantAvailable: true,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(
      <MissionAssistantDrawer
        isOpen={true}
        onClose={onClose}
        simulation={sim}
        savedScenarios={[]}
      />,
    );

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
