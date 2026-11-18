import { useId } from 'react';
import { Calendar } from 'lucide-react';
import { cn } from '@/src/lib/utils';

interface DatePickerProps {
  label?: string;
  value: string;
  onChange: (date: string) => void;
  min?: string;
  max?: string;
  error?: string;
  className?: string;
}

export function DatePicker({
  label,
  value,
  onChange,
  min,
  max,
  error,
  className,
}: DatePickerProps) {
  const id = useId();
  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label htmlFor={id} className="block mb-1.5 text-[13px] font-medium text-[#2B151F]">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <Calendar className="pointer-events-none absolute start-3 w-4 h-4 text-[#8E717D]" strokeWidth={1.5} />
        <input
          id={id}
          type="date"
          value={value}
          min={min}
          max={max}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            'w-full h-10 ps-10 pe-3 bg-white border rounded-[8px] text-[14px] text-[#2B151F] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#CF3A69]/20 focus:border-[#CF3A69] transition-all',
            error ? 'border-[#EF4444]' : 'border-[#F3E8EC] hover:border-[#E8D5DD]'
          )}
        />
      </div>
      {error && <p className="mt-1.5 text-[12px] font-medium text-[#EF4444]">{error}</p>}
    </div>
  );
}
