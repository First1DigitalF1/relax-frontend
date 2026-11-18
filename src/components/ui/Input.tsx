import { useId, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Search, X } from 'lucide-react';
import { cn } from '@/src/lib/utils';

interface BaseFieldProps {
  label?: string;
  optional?: boolean;
  requiredMark?: boolean;
  hint?: string;
  error?: string;
  containerClassName?: string;
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement>, BaseFieldProps {
  variant?: 'text' | 'email' | 'phone' | 'password' | 'search' | 'number';
  iconStart?: ReactNode;
  loading?: boolean;
  onClear?: () => void;
}

export function Input({
  label,
  optional = false,
  requiredMark = false,
  hint,
  error,
  variant = 'text',
  iconStart,
  loading = false,
  onClear,
  className,
  containerClassName,
  value,
  disabled,
  id: providedId,
  ...props
}: InputProps) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const errorId = `${id}-error`;
  const [showPassword, setShowPassword] = useState(false);

  const inputType =
    variant === 'password'
      ? showPassword
        ? 'text'
        : 'password'
      : variant === 'phone'
        ? 'tel'
        : variant === 'search'
          ? 'search'
          : variant;

  const hasValue =
    typeof value === 'string'
      ? value.length > 0
      : typeof value === 'number'
        ? true
        : Array.isArray(value)
          ? value.length > 0
          : false;

  return (
    <div className={cn('w-full', containerClassName)}>
      {label && (
        <label htmlFor={id} className="flex items-center gap-1.5 mb-1.5 text-[13px] font-medium text-[#2B151F]">
          <span>{label}</span>
          {requiredMark && <span className="text-[#CF3A69]">*</span>}
          {optional && <span className="text-[12px] font-normal text-[#8E717D]">(اختياري)</span>}
        </label>
      )}

      <div className="relative flex items-center">
        {variant === 'search' && (
          <span className="pointer-events-none absolute start-3 text-[#8E717D] flex items-center">
            {loading ? <Loader2 className="w-4 h-4 animate-spin text-[#CF3A69]" /> : <Search className="w-4 h-4" strokeWidth={1.5} />}
          </span>
        )}
        {variant !== 'search' && iconStart && (
          <span className="pointer-events-none absolute start-3 text-[#8E717D] flex items-center">
            {iconStart}
          </span>
        )}

        <input
          id={id}
          type={inputType}
          value={value}
          disabled={disabled}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : undefined}
          dir={variant === 'phone' || variant === 'email' ? 'ltr' : undefined}
          className={cn(
            'w-full h-10 bg-white text-[14px] text-[#2B151F] placeholder:text-[#B5A0A8] border rounded-[8px] transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#CF3A69]/20 focus:border-[#CF3A69]',
            error ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20' : 'border-[#F3E8EC] hover:border-[#E8D5DD]',
            disabled && 'bg-[#FFF9FA] text-[#B5A0A8] cursor-not-allowed',
            variant === 'search' || iconStart ? 'ps-10' : 'ps-3.5',
            variant === 'phone' ? 'pe-20 text-left tabular-nums' : variant === 'password' || (variant === 'search' && hasValue) ? 'pe-10' : 'pe-3.5',
            className
          )}
          {...props}
        />

        {variant === 'phone' && (
          <span className="pointer-events-none absolute end-2.5 flex items-center gap-1.5 px-2 py-0.5 rounded-[6px] bg-[#FFF9FA] border border-[#F3E8EC] text-[12px] font-medium text-[#5A3F4B] tabular-nums" dir="ltr">
            <span>🇸🇦</span>
            <span>+966</span>
          </span>
        )}

        {variant === 'password' && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
            onClick={() => setShowPassword((v) => !v)}
            className="absolute end-3 text-[#8E717D] hover:text-[#2B151F] transition-colors cursor-pointer"
          >
            {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
          </button>
        )}

        {variant === 'search' && hasValue && onClear && (
          <button
            type="button"
            aria-label="مسح البحث"
            onClick={onClear}
            className="absolute end-3 text-[#8E717D] hover:text-[#2B151F] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {error && (
        <p id={errorId} className="mt-1.5 flex items-center gap-1 text-[12px] font-medium text-[#EF4444]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
      {!error && hint && <p className="mt-1.5 text-[12px] text-[#8E717D]">{hint}</p>}
    </div>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, BaseFieldProps {}

export function Textarea({
  label,
  optional = false,
  requiredMark = false,
  hint,
  error,
  className,
  containerClassName,
  id: providedId,
  rows = 3,
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const errorId = `${id}-error`;

  return (
    <div className={cn('w-full', containerClassName)}>
      {label && (
        <label htmlFor={id} className="flex items-center gap-1.5 mb-1.5 text-[13px] font-medium text-[#2B151F]">
          <span>{label}</span>
          {requiredMark && <span className="text-[#CF3A69]">*</span>}
          {optional && <span className="text-[12px] font-normal text-[#8E717D]">(اختياري)</span>}
        </label>
      )}
      <textarea
        id={id}
        rows={rows}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          'w-full px-3.5 py-2.5 bg-white text-[14px] text-[#2B151F] placeholder:text-[#B5A0A8] border rounded-[8px] transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#CF3A69]/20 focus:border-[#CF3A69] resize-y',
          error ? 'border-[#EF4444]' : 'border-[#F3E8EC] hover:border-[#E8D5DD]',
          className
        )}
        {...props}
      />
      {error && (
        <p id={errorId} className="mt-1.5 flex items-center gap-1 text-[12px] font-medium text-[#EF4444]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
      {!error && hint && <p className="mt-1.5 text-[12px] text-[#8E717D]">{hint}</p>}
    </div>
  );
}
