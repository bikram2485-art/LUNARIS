import { useState } from 'react';
import { HomePage } from './components/HomePage';
import { MissionAssistantDrawer } from './components/MissionAssistantDrawer';
import { MissionDashboard } from './components/MissionDashboard';
import { AppView, Navbar } from './components/Navbar';
import { ProcessSimulators } from './components/ProcessSimulators';
import { ScenariosAndReports } from './components/ScenariosAndReports';
import { SiteExplorer } from './components/SiteExplorer';
import { useLunarisSimulation } from './hooks/useLunarisSimulation';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [assistantOpen, setAssistantOpen] = useState(false);

  const {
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
  } = useLunarisSimulation();

  return (
    <div className="min-h-screen flex flex-col bg-[#07090E] text-slate-100 print:bg-white print:text-slate-900">
      <Navbar
        activeView={activeView}
        onNavigate={setActiveView}
        onOpenAssistant={() => setAssistantOpen(true)}
      />

      <main className="flex-1">
        {activeView === 'home' && <HomePage onNavigate={setActiveView} />}

        {activeView === 'dashboard' && (
          <MissionDashboard
            inputs={inputs}
            simulation={simulation}
            isLoading={isLoading}
            error={error}
            history={history}
            onUpdate={updateInputs}
            onSelectSite={selectSite}
            onSetOxygenMethod={setOxygenMethod}
            onSaveScenario={saveCurrentScenario}
            onLoadHistory={loadScenarioInputs}
            onOpenAssistant={() => setAssistantOpen(true)}
          />
        )}

        {activeView === 'sites' && (
          <SiteExplorer
            activeSiteId={inputs.siteId}
            onSelectSite={selectSite}
            onProceedToDashboard={() => setActiveView('dashboard')}
          />
        )}

        {activeView === 'simulators' && (
          <ProcessSimulators
            inputs={inputs}
            simulation={simulation}
            onUpdate={updateInputs}
            onSetOxygenMethod={setOxygenMethod}
          />
        )}

        {activeView === 'scenarios' && (
          <ScenariosAndReports
            simulation={simulation}
            savedScenarios={savedScenarios}
            history={history}
            onSaveScenario={saveCurrentScenario}
            onDeleteScenario={deleteScenario}
            onLoadScenario={(scInputs) => {
              loadScenarioInputs(scInputs);
              setActiveView('dashboard');
            }}
          />
        )}
      </main>

      <footer className="print:hidden border-t border-slate-800/80 bg-[#07090E] py-6 px-4 sm:px-6">
        <div className="mx-auto max-w-[1440px] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            LUNARIS · Lunar Resource Intelligence System · Illustrative ISRU Decision-Support
            Platform
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>Reference context: NASA LRO · Diviner · LCROSS · VIPER · ISRU Studies</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="text-cyan-400 hover:text-cyan-300"
            >
              Open AI Assistant
            </button>
          </div>
        </div>
      </footer>

      <MissionAssistantDrawer
        isOpen={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        simulation={simulation}
        savedScenarios={savedScenarios}
      />
    </div>
  );
}
