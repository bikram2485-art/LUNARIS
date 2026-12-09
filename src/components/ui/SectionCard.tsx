import React from 'react';

interface SectionCardProps {
  children: React.ReactNode;
  className?: string;
}

export const SectionCard: React.FC<SectionCardProps> = ({ children, className = '' }) => {
  return (
    <div className={`bg-[#0B101B] border border-slate-800 rounded ${className}`}>{children}</div>
  );
};
