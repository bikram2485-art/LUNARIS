import React from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { DeltaDirection, MetricDelta } from '../../utils/scenarioComparison';

export const DeltaBadge = React.memo<{ delta: MetricDelta; contextLabel?: string }>(
  ({ delta, contextLabel }) => {
    const styleMap: Record<DeltaDirection, string> = {
      better: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
      worse: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
      neutral: 'border-slate-700 bg-slate-800/70 text-slate-300',
      unavailable: 'border-slate-700 bg-slate-800/50 text-slate-400',
    };

    return (
      <span
        title={contextLabel ? `${contextLabel}: ${delta.diffText}` : delta.diffText}
        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums whitespace-nowrap shrink-0 ${styleMap[delta.direction]}`}
      >
        {delta.direction === 'better' && <ArrowUpRight className="h-3 w-3" aria-hidden="true" />}
        {delta.direction === 'worse' && <ArrowDownRight className="h-3 w-3" aria-hidden="true" />}
        <span>{delta.pctText}</span>
      </span>
    );
  },
);
DeltaBadge.displayName = 'DeltaBadge';
