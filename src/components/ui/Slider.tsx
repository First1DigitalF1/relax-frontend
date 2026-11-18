import { cn } from '@/src/lib/utils';

interface SliderProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  unit?: string;
  onChange: (value: number) => void;
  className?: string;
}

export function Slider({
  value,
  min = 0,
  max = 100,
  step = 1,
  label,
  unit = '',
  onChange,
  className,
}: SliderProps) {
  return (
    <div className={cn('w-full', className)}>
      {label && (
        <div className="flex items-center justify-between mb-1.5 text-[13px]">
          <span className="font-medium text-[#2B151F]">{label}</span>
          <span className="font-bold text-[#CF3A69] tabular-nums">
            {value} {unit}
          </span>
        </div>
      )}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#CF3A69] cursor-pointer"
      />
    </div>
  );
}
