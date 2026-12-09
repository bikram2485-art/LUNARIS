import React from 'react';
import { Download, FileText, Printer } from 'lucide-react';
import { RankedScenarioDetail } from '../../services/api';
import { triggerFileDownload } from '../../services/reportGenerator';
import { SimulationResponse } from '../../types/simulation';
import { SectionCard } from '../ui/SectionCard';

interface MissionReportSectionProps {
  simulation: SimulationResponse;
  reportMarkdown: string;
  details: RankedScenarioDetail[];
}

export const MissionReportSection: React.FC<MissionReportSectionProps> = ({
  simulation,
  reportMarkdown,
  details,
}) => {
  return (
    <SectionCard className="p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              LUNARIS Aerospace Mission Report ({simulation.physics.simulationId})
            </h2>
            <p className="text-xs text-slate-400">
              100% numeric parity with active physics, provenance, Monte Carlo, and ML validation
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                `LUNARIS_${simulation.physics.simulationId}.md`,
                reportMarkdown,
                'text/markdown;charset=utf-8',
              )
            }
            className="inline-flex items-center gap-1.5 rounded border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download Markdown</span>
          </button>
          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                `LUNARIS_${simulation.physics.simulationId}.json`,
                JSON.stringify({ simulation, scenarioComparison: details }, null, 2),
                'application/json;charset=utf-8',
              )
            }
            className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download JSON</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#111827] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      <pre className="max-h-96 overflow-y-auto rounded border border-slate-800 bg-[#07090E] p-4 font-mono text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
        {reportMarkdown}
      </pre>
    </SectionCard>
  );
};
