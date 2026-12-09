import React from 'react';
import { Menu, X } from 'lucide-react';

export type AppView = 'home' | 'dashboard' | 'sites' | 'simulators' | 'scenarios';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenAssistant: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'home', label: 'Overview' },
  { id: 'dashboard', label: 'Mission Control' },
  { id: 'sites', label: 'Site Explorer' },
  { id: 'simulators', label: 'Simulators' },
  { id: 'scenarios', label: 'Scenarios' },
];

export const Navbar: React.FC<NavbarProps> = ({ activeView, onNavigate, onOpenAssistant }) => {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const handlePrimaryAction = () => {
    if (activeView === 'home') {
      onNavigate('dashboard');
    } else {
      onOpenAssistant();
    }
  };

  return (
    <header className="print:hidden sticky top-0 z-40 border-b border-slate-800/90 bg-[#07090E]/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-lg font-bold tracking-[0.14em] text-slate-100 hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm"
        >
          LUNARIS
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onNavigate(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm ${
                  isActive ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-cyan-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action + mobile menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="hidden sm:inline-flex items-center justify-center rounded border border-cyan-400/40 bg-cyan-500/15 px-4 py-1.5 text-xs font-semibold tracking-wide text-cyan-200 hover:bg-cyan-500/25 hover:border-cyan-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {activeView === 'home' ? 'Launch Simulation' : 'Ask Assistant'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center rounded border border-slate-800 p-2 text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Navigation */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-800 bg-[#0B101B] px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={activeView === item.id ? 'page' : undefined}
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              className={`block w-full text-left px-3 py-2.5 text-sm font-medium rounded ${
                activeView === item.id
                  ? 'bg-cyan-500/15 text-cyan-300'
                  : 'text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              handlePrimaryAction();
              setMobileOpen(false);
            }}
            className="mt-2 w-full rounded border border-cyan-400/40 bg-cyan-500/15 px-4 py-2.5 text-xs font-semibold text-cyan-200"
          >
            {activeView === 'home' ? 'Launch Simulation' : 'Ask Assistant'}
          </button>
        </div>
      )}
    </header>
  );
};
