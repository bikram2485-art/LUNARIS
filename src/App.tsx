import { lazy, Suspense, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { HomePage } from './components/HomePage';
import { MissionAssistantDrawer } from './components/MissionAssistantDrawer';
import { AppView, Navbar } from './components/Navbar';
import { useLunarisSimulation } from './hooks/useLunarisSimulation';

const MissionDashboard = lazy(() =>
  import('./components/MissionDashboard').then((m) => ({ default: m.MissionDashboard })),
);
const SiteExplorer = lazy(() =>
  import('./components/SiteExplorer').then((m) => ({ default: m.SiteExplorer })),
);
const ProcessSimulators = lazy(() =>
  import('./components/ProcessSimulators').then((m) => ({ default: m.ProcessSimulators })),
);
const ScenariosAndReports = lazy(() =>
  import('./components/ScenariosAndReports').then((m) => ({ default: m.ScenariosAndReports })),
);

function ViewLoadingFallback() {
  return (
    <div
      role="status"
      className="mx-auto max-w-[1440px] px-4 sm:px-6 py-16 flex items-center justify-center"
    >
      <div className="rounded border border-slate-800 bg-[#0B101B] px-5 py-3 font-mono text-xs text-cyan-300">
        Loading…
      </div>
    </div>
  );
}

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
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#07090E] text-slate-100 print:bg-white print:text-slate-900">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:border focus:border-cyan-400 focus:bg-[#0B101B] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-cyan-200"
        >
          Skip to main content
        </a>

        <Navbar
          activeView={activeView}
          onNavigate={setActiveView}
          onOpenAssistant={() => setAssistantOpen(true)}
        />

        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          {activeView === 'home' && <HomePage onNavigate={setActiveView} />}

          <Suspense fallback={<ViewLoadingFallback />}>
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
          </Suspense>
        </main>

        <footer className="print:hidden border-t border-slate-800/80 bg-[#07090E] py-6 px-4 sm:px-6">
          <div className="mx-auto max-w-[1440px] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-400">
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
    </MotionConfig>
  );
}
