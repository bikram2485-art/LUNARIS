import React, { useId, useState } from 'react';
import { Info } from 'lucide-react';
import { SimulationInputs, ValidationIssue } from '../../types/simulation';

interface SliderNumberFieldProps {
  field: keyof SimulationInputs;
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  tooltip: string;
  issues?: ValidationIssue[];
  onChange: (val: number) => void;
}

export const SliderNumberField: React.FC<SliderNumberFieldProps> = ({
  field,
  label,
  unit,
  value,
  min,
  max,
  step,
  tooltip,
  issues = [],
  onChange,
}) => {
  const [showTip, setShowTip] = useState(false);
  const baseId = useId();
  const numberId = `${baseId}-num`;
  const rangeId = `${baseId}-range`;

  const fieldIssues = issues.filter((issue) => issue.field === field);
  const hasError = fieldIssues.some((issue) => issue.severity === 'error');
  const hasWarning = !hasError && fieldIssues.some((issue) => issue.severity === 'warning');

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <label htmlFor={numberId} className="text-xs font-medium text-slate-300 truncate">
            {label}
          </label>
          <button
            type="button"
            onClick={() => setShowTip((p) => !p)}
            onMouseEnter={() => setShowTip(true)}
            onMouseLeave={() => setShowTip(false)}
            aria-label={`Info about ${label}`}
            className="text-slate-400 hover:text-cyan-300 shrink-0 focus-visible:outline-none"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <input
            id={numberId}
            type="number"
            value={value}
            min={min}
            max={max}
            step={step}
            aria-invalid={hasError}
            onChange={(e) => {
              const num = parseFloat(e.target.value);
              if (!Number.isNaN(num)) onChange(num);
            }}
            className={`w-20 rounded border bg-[#07090E] px-2 py-0.5 text-right font-mono text-xs tabular-nums text-slate-100 focus:outline-none ${
              hasError
                ? 'border-rose-500 focus:border-rose-400'
                : hasWarning
                  ? 'border-amber-500/70 focus:border-amber-400'
                  : 'border-slate-700 focus:border-cyan-400'
            }`}
          />
          <span className="font-mono text-[11px] text-slate-400 w-12 text-right">{unit}</span>
        </div>
      </div>

      {showTip && (
        <p className="text-[11px] text-slate-300 bg-[#07090E] border border-slate-800 rounded px-2.5 py-1.5 leading-snug">
          {tooltip}
        </p>
      )}

      <input
        id={rangeId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        aria-label={`${label} slider`}
        aria-valuetext={`${value} ${unit}`}
        className="lunaris-slider"
      />

      {fieldIssues.length > 0 && (
        <div role={hasError ? 'alert' : 'status'} className="space-y-0.5 pt-0.5">
          {fieldIssues.map((issue) => (
            <p
              key={`${issue.field}-${issue.severity}-${issue.message}`}
              className={`text-[11px] leading-snug ${
                issue.severity === 'error' ? 'text-rose-300' : 'text-amber-300'
              }`}
            >
              {issue.severity === 'error' ? '✖ ' : '▲ '}
              {issue.message}
            </p>
          ))}
        </div>
      )}
    </div>
  );
};
