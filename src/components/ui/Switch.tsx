import { useId } from 'react';
import { cn } from '@/src/lib/utils';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  size = 'md',
  className,
}: SwitchProps) {
  const id = useId();

  return (
    <div className={cn('inline-flex items-center gap-3', className)}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label ?? 'تبديل'}
        disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={cn(
          'relative inline-flex items-center shrink-0 rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-[#CF3A69] focus-visible:outline-offset-2',
          size === 'sm' ? 'w-9 h-5' : 'w-11 h-6',
          checked ? 'bg-[#CF3A69]' : 'bg-[#E8D5DD]',
          disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
        )}
      >
        <span
          className={cn(
            'inline-block rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]',
            size === 'sm' ? 'w-4 h-4' : 'w-5 h-5',
            checked
              ? size === 'sm'
                ? '-translate-x-4.5'
                : '-translate-x-5.5'
              : '-translate-x-0.5'
          )}
        />
      </button>
      {(label || description) && (
        <label htmlFor={id} className={cn('select-none', !disabled && 'cursor-pointer')}>
          {label && <div className="text-[14px] font-medium text-[#2B151F]">{label}</div>}
          {description && <div className="text-[12px] text-[#8E717D]">{description}</div>}
        </label>
      )}
    </div>
  );
}
