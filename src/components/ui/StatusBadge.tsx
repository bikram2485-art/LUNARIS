import React from 'react';

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function getFeasibilityBadgeParts(status: string) {
  if (status === 'Nominal' || status === 'Feasible' || status === 'Cryogenic-Stable') {
    return { glyph: '●', label: status, cls: 'text-emerald-400' };
  }
  if (
    status === 'Energy-Limited' ||
    status === 'Thermally Unstable' ||
    status === 'Thermally-Unstable' ||
    status === 'Marginal-Volatile'
  ) {
    return { glyph: '▲', label: status, cls: 'text-amber-400' };
  }
  if (status === 'No Ice Assumed') {
    return { glyph: '○', label: status, cls: 'text-slate-400' };
  }
  return { glyph: '✖', label: status, cls: 'text-rose-400' };
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const badge = getFeasibilityBadgeParts(status);
  return (
    <span className={`${badge.cls} ${className}`.trim()}>
      {badge.glyph} {badge.label}
    </span>
  );
};
