"use client";

interface SpeedSliderProps {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export default function SpeedSlider({ value, onChange, disabled }: SpeedSliderProps) {
  return (
    <div className="flex items-center gap-4">
      <span className="text-sm text-zinc-400 w-14 shrink-0">Speed</span>
      <input
        type="range"
        min="0.5"
        max="2.0"
        step="0.1"
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        disabled={disabled}
        className="flex-1 accent-violet-500 disabled:opacity-50 disabled:cursor-not-allowed"
      />
      <span className="text-sm font-mono text-violet-400 w-10 text-right shrink-0">
        {value.toFixed(1)}x
      </span>
    </div>
  );
}
