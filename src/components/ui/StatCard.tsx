import React from 'react';

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  sublabel?: React.ReactNode;
  valueClassName?: string;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  sublabel,
  valueClassName = 'text-base font-semibold text-white',
  className = 'p-3',
}) => {
  return (
    <div className={`bg-[#07090E] border border-slate-800 rounded ${className}`}>
      <span className="text-slate-400 block">{label}</span>
      <span className={`block ${valueClassName}`}>{value}</span>
      {sublabel && <span className="text-[11px] text-slate-400 block">{sublabel}</span>}
    </div>
  );
};
