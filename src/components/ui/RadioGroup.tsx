import { cn } from '@/src/lib/utils';

interface RadioOption {
  value: string;
  label: string;
  description?: string;
}

interface RadioGroupProps {
  label?: string;
  options: RadioOption[];
  value: string;
  onChange: (value: string) => void;
  layout?: 'vertical' | 'horizontal' | 'segmented';
  className?: string;
}

export function RadioGroup({
  label,
  options,
  value,
  onChange,
  layout = 'vertical',
  className,
}: RadioGroupProps) {
  if (layout === 'segmented') {
    return (
      <div className={className}>
        {label && <div className="mb-1.5 text-[13px] font-medium text-[#2B151F]">{label}</div>}
        <div
          role="radiogroup"
          className="inline-flex items-center p-1 rounded-[10px] bg-[#F3E8EC]/65 border border-[#F3E8EC]"
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange(opt.value)}
                className={cn(
                  'px-3.5 py-1.5 text-[13px] font-medium rounded-[7px] whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer',
                  active
                    ? 'bg-white text-[#2B151F] shadow-[0_1px_2px_rgba(43,21,31,0.08)]'
                    : 'text-[#5A3F4B] hover:text-[#2B151F]'
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      {label && <div className="mb-1.5 text-[13px] font-medium text-[#2B151F]">{label}</div>}
      <div
        role="radiogroup"
        className={cn(
          layout === 'horizontal' ? 'flex flex-wrap items-center gap-4' : 'flex flex-col gap-2.5'
        )}
      >
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(opt.value)}
              className={cn(
                'flex items-start gap-2.5 text-start p-3 rounded-[10px] border transition-all duration-150 cursor-pointer',
                active
                  ? 'bg-[#FFF9FA] border-[#CF3A69] ring-1 ring-[#CF3A69]/30'
                  : 'bg-white border-[#F3E8EC] hover:border-[#E8D5DD]'
              )}
            >
              <span
                className={cn(
                  'mt-0.5 w-4.5 h-4.5 rounded-full border flex items-center justify-center shrink-0 transition-colors',
                  active ? 'border-[#CF3A69]' : 'border-[#B5A0A8]'
                )}
              >
                {active && <span className="w-2.5 h-2.5 rounded-full bg-[#CF3A69]" />}
              </span>
              <div>
                <div className="text-[14px] font-medium text-[#2B151F]">{opt.label}</div>
                {opt.description && <div className="text-[12px] text-[#8E717D] mt-0.5">{opt.description}</div>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
