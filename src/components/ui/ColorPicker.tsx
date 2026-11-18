import { cn } from '@/src/lib/utils';

interface ColorPickerProps {
  label?: string;
  value: string;
  onChange: (hex: string) => void;
  swatches?: string[];
  className?: string;
}

const DEFAULT_SWATCHES = ['#CF3A69', '#2B151F', '#B02652', '#8E3A59', '#C9A25E', '#1F2937'];

export function ColorPicker({
  label,
  value,
  onChange,
  swatches = DEFAULT_SWATCHES,
  className,
}: ColorPickerProps) {
  return (
    <div className={cn('w-full', className)}>
      {label && <div className="mb-1.5 text-[13px] font-medium text-[#2B151F]">{label}</div>}
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="relative flex items-center gap-2 h-10 px-3 bg-white border border-[#F3E8EC] rounded-[8px] cursor-pointer">
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-6 h-6 rounded-[4px] border-0 bg-transparent cursor-pointer"
          />
          <span dir="ltr" className="text-[13px] font-medium text-[#2B151F] tabular-nums uppercase">
            {value}
          </span>
        </label>

        <div className="flex items-center gap-1.5">
          {swatches.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={`اختيار اللون ${hex}`}
              onClick={() => onChange(hex)}
              style={{ backgroundColor: hex }}
              className={cn(
                'w-7 h-7 rounded-full border-2 transition-transform cursor-pointer',
                value.toUpperCase() === hex.toUpperCase()
                  ? 'border-[#2B151F] scale-110'
                  : 'border-white shadow-sm hover:scale-105'
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
