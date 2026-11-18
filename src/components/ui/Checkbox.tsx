import { useId } from 'react';
import { Minus } from 'lucide-react';
import { cn } from '@/src/lib/utils';

interface CheckboxProps {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}

export function Checkbox({
  checked,
  indeterminate = false,
  onChange,
  label,
  disabled = false,
  className,
  ariaLabel,
}: CheckboxProps) {
  const id = useId();

  return (
    <label
      htmlFor={id}
      className={cn(
        'inline-flex items-center gap-2.5 select-none',
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
        className
      )}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel ?? label}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only"
      />
      <span
        className={cn(
          'w-5 h-5 rounded-[6px] border flex items-center justify-center transition-all duration-150 shrink-0',
          checked || indeterminate
            ? 'bg-[#CF3A69] border-[#CF3A69] text-white shadow-[0_2px_6px_rgba(207,58,105,0.2)]'
            : 'bg-white border-[#E8D5DD] hover:border-[#CF3A69]'
        )}
      >
        {indeterminate ? (
          <Minus className="w-3.5 h-3.5" strokeWidth={2.5} />
        ) : checked ? (
          <svg viewBox="0 0 16 16" className="w-3.5 h-3.5 fill-none stroke-current stroke-[2.2]">
            <path d="M3.5 8.5L6.5 11.5L12.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : null}
      </span>
      {label && <span className="text-[14px] text-[#2B151F]">{label}</span>}
    </label>
  );
}
