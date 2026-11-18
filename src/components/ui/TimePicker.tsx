import { useId } from 'react';
import { Clock } from 'lucide-react';
import { TIME_SLOTS } from '@/src/lib/constants';
import { formatTime12h } from '@/src/lib/formatters';
import { cn } from '@/src/lib/utils';

interface TimePickerProps {
  label?: string;
  value: string;
  onChange: (time: string) => void;
  slots?: string[];
  mode?: 'select' | 'grid';
  disabledSlots?: string[];
  className?: string;
}

export function TimePicker({
  label,
  value,
  onChange,
  slots = TIME_SLOTS,
  mode = 'select',
  disabledSlots = [],
  className,
}: TimePickerProps) {
  const id = useId();

  if (mode === 'grid') {
    return (
      <div className={cn('w-full', className)}>
        {label && <div className="mb-2 text-[13px] font-medium text-[#2B151F]">{label}</div>}
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {slots.map((slot) => {
            const active = slot === value;
            const disabled = disabledSlots.includes(slot);
            return (
              <button
                key={slot}
                type="button"
                disabled={disabled}
                onClick={() => onChange(slot)}
                className={cn(
                  'h-10 px-3 rounded-[8px] border text-[13px] font-medium tabular-nums transition-all duration-150 cursor-pointer',
                  active
                    ? 'bg-[#CF3A69] text-white border-[#CF3A69] shadow-[0_4px_12px_rgba(207,58,105,0.2)]'
                    : 'bg-white text-[#2B151F] border-[#F3E8EC] hover:border-[#CF3A69] hover:bg-[#FFF9FA]',
                  disabled && 'opacity-40 line-through cursor-not-allowed bg-[#FFF9FA]'
                )}
              >
                {formatTime12h(slot)}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label htmlFor={id} className="block mb-1.5 text-[13px] font-medium text-[#2B151F]">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <Clock className="pointer-events-none absolute start-3 w-4 h-4 text-[#8E717D]" strokeWidth={1.5} />
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full h-10 ps-10 pe-3 bg-white border border-[#F3E8EC] hover:border-[#E8D5DD] rounded-[8px] text-[14px] text-[#2B151F] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#CF3A69]/20 focus:border-[#CF3A69] cursor-pointer"
        >
          {slots.map((slot) => (
            <option key={slot} value={slot} disabled={disabledSlots.includes(slot)}>
              {formatTime12h(slot)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
