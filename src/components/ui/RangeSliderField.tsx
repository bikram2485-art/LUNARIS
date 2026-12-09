import React, { useId } from 'react';

interface RangeSliderFieldProps {
  label: string;
  valueText: string;
  valueClassName?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  ariaValueText?: string;
  onChange: (val: number) => void;
}

export const RangeSliderField: React.FC<RangeSliderFieldProps> = ({
  label,
  valueText,
  valueClassName = 'text-cyan-300',
  value,
  min,
  max,
  step,
  ariaValueText,
  onChange,
}) => {
  const inputId = useId();
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <label htmlFor={inputId} className="text-slate-300">
          {label}
        </label>
        <span className={`font-mono tabular-nums ${valueClassName}`}>{valueText}</span>
      </div>
      <input
        id={inputId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={ariaValueText ?? valueText}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="lunaris-slider"
      />
    </div>
  );
};
