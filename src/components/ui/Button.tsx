import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import type { ButtonSize, ButtonVariant, ButtonVisualState } from '@/src/types/ui';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  state?: ButtonVisualState;
  loading?: boolean;
  iconStart?: ReactNode;
  iconEnd?: ReactNode;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#CF3A69] text-white border border-transparent shadow-[0_8px_24px_rgba(207,58,105,0.15)] hover:bg-[#B02652] hover:-translate-y-[1px] hover:shadow-[0_10px_28px_rgba(207,58,105,0.24)] active:translate-y-0 active:scale-[0.98]',
  secondary:
    'bg-white text-[#2B151F] border border-[#F3E8EC] shadow-[0_1px_2px_rgba(43,21,31,0.04)] hover:bg-[#FFF9FA] hover:border-[#E8D5DD] hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.98]',
  ghost:
    'bg-transparent text-[#5A3F4B] border border-transparent hover:bg-[#F4D4DE]/35 hover:text-[#2B151F] active:scale-[0.98]',
  danger:
    'bg-[#EF4444] text-white border border-transparent shadow-[0_4px_12px_rgba(239,68,68,0.18)] hover:bg-[#DC2626] hover:-translate-y-[1px] active:scale-[0.98]',
  link: 'bg-transparent text-[#CF3A69] border border-transparent hover:text-[#B02652] hover:underline px-1',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-[13px] rounded-[8px] gap-1.5',
  md: 'h-10 px-5 text-[14px] rounded-[8px] gap-2',
  lg: 'h-12 px-6 text-[15px] rounded-[10px] gap-2.5',
};

export function Button({
  variant = 'primary',
  size = 'md',
  state,
  loading = false,
  disabled = false,
  iconStart,
  iconEnd,
  fullWidth = false,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  const isLoading = loading || state === 'loading';
  const isDisabled = disabled || isLoading || state === 'disabled';

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      className={cn(
        'inline-flex items-center justify-center font-medium whitespace-nowrap shrink-0 select-none transition-all duration-150 ease-[cubic-bezier(0.4,0,0.2,1)] focus-visible:outline-2 focus-visible:outline-[#CF3A69] focus-visible:outline-offset-2 cursor-pointer',
        variantClasses[variant],
        variant !== 'link' ? sizeClasses[size] : 'text-[14px]',
        state === 'hover' && variant === 'primary' && 'bg-[#B02652]',
        state === 'active' && 'scale-[0.98]',
        state === 'focus' && 'outline-2 outline-[#CF3A69] outline-offset-2',
        isDisabled && 'opacity-50 pointer-events-none cursor-not-allowed shadow-none',
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" strokeWidth={1.75} />
      ) : (
        iconStart && <span className="shrink-0 inline-flex">{iconStart}</span>
      )}
      {children}
      {!isLoading && iconEnd && <span className="shrink-0 inline-flex">{iconEnd}</span>}
    </button>
  );
}
