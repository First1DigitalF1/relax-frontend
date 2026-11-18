import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import type { SelectOption } from '@/src/types/ui';

interface SelectBaseProps {
  label?: string;
  optional?: boolean;
  requiredMark?: boolean;
  placeholder?: string;
  options: SelectOption[];
  searchable?: boolean;
  disabled?: boolean;
  error?: string;
  className?: string;
}

interface SingleSelectProps extends SelectBaseProps {
  multiple?: false;
  value: string;
  onChange: (value: string) => void;
}

interface MultiSelectProps extends SelectBaseProps {
  multiple: true;
  value: string[];
  onChange: (value: string[]) => void;
}

export type SelectProps = SingleSelectProps | MultiSelectProps;

export function Select(props: SelectProps) {
  const {
    label,
    optional = false,
    requiredMark = false,
    placeholder = 'اختاري...',
    options,
    searchable = false,
    disabled = false,
    error,
    className,
  } = props;

  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && e.target instanceof Node && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const filtered = query.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()))
    : options;

  const isSelected = (optVal: string): boolean => {
    if (props.multiple) {
      return props.value.includes(optVal);
    }
    return props.value === optVal;
  };

  const handleSelect = (optVal: string) => {
    if (props.multiple) {
      const exists = props.value.includes(optVal);
      props.onChange(exists ? props.value.filter((v) => v !== optVal) : [...props.value, optVal]);
    } else {
      props.onChange(optVal);
      setOpen(false);
      setQuery('');
    }
  };

  const selectedLabel = props.multiple
    ? props.value.length === 0
      ? placeholder
      : `تم اختيار ${props.value.length}`
    : options.find((o) => o.value === props.value)?.label ?? placeholder;

  return (
    <div ref={rootRef} className={cn('relative w-full', className)}>
      {label && (
        <label htmlFor={id} className="flex items-center gap-1.5 mb-1.5 text-[13px] font-medium text-[#2B151F]">
          <span>{label}</span>
          {requiredMark && <span className="text-[#CF3A69]">*</span>}
          {optional && <span className="text-[12px] font-normal text-[#8E717D]">(اختياري)</span>}
        </label>
      )}

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={cn(
          'w-full h-10 px-3.5 bg-white border rounded-[8px] flex items-center justify-between gap-2 text-[14px] transition-all duration-150 cursor-pointer',
          open ? 'border-[#CF3A69] ring-2 ring-[#CF3A69]/20' : error ? 'border-[#EF4444]' : 'border-[#F3E8EC] hover:border-[#E8D5DD]',
          disabled && 'bg-[#FFF9FA] text-[#B5A0A8] cursor-not-allowed'
        )}
      >
        <span className={cn('truncate', (props.multiple ? props.value.length === 0 : !props.value) ? 'text-[#B5A0A8]' : 'text-[#2B151F]')}>
          {selectedLabel}
        </span>
        <ChevronDown
          className={cn('w-4 h-4 text-[#8E717D] shrink-0 transition-transform duration-150', open && 'rotate-180')}
          strokeWidth={1.5}
        />
      </button>

      {props.multiple && props.value.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {props.value.map((val) => {
            const labelText = options.find((o) => o.value === val)?.label ?? val;
            return (
              <span
                key={val}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#F4D4DE]/55 text-[#B02652] text-[12px] font-medium"
              >
                <span>{labelText}</span>
                <button
                  type="button"
                  aria-label={`إزالة ${labelText}`}
                  onClick={() => props.onChange(props.value.filter((v) => v !== val))}
                  className="hover:text-[#2B151F] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {open && (
        <div className="absolute z-40 mt-1.5 w-full bg-white border border-[#F3E8EC] rounded-[12px] shadow-[0_12px_32px_rgba(43,21,31,0.12)] overflow-hidden">
          {searchable && (
            <div className="p-2 border-b border-[#F3E8EC] flex items-center gap-2">
              <Search className="w-4 h-4 text-[#8E717D] shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="بحث..."
                autoFocus
                className="w-full text-[13px] text-[#2B151F] placeholder:text-[#B5A0A8] focus:outline-none"
              />
            </div>
          )}

          {props.multiple && (
            <div className="px-3 py-2 border-b border-[#F3E8EC] flex items-center justify-between text-[12px]">
              <button
                type="button"
                onClick={() => props.onChange(options.map((o) => o.value))}
                className="text-[#CF3A69] font-medium hover:underline cursor-pointer"
              >
                تحديد الكل
              </button>
              <button
                type="button"
                onClick={() => props.onChange([])}
                className="text-[#8E717D] hover:text-[#2B151F] cursor-pointer"
              >
                مسح
              </button>
            </div>
          )}

          <ul role="listbox" className="max-h-60 overflow-y-auto scrollbar-thin py-1">
            {filtered.length === 0 ? (
              <li className="px-3.5 py-3 text-center text-[13px] text-[#8E717D]">لا توجد نتائج مطابقة</li>
            ) : (
              filtered.map((opt) => {
                const active = isSelected(opt.value);
                return (
                  <li key={opt.value}>
                    <button
                      type="button"
                      disabled={opt.disabled}
                      onClick={() => handleSelect(opt.value)}
                      className={cn(
                        'w-full px-3.5 py-2 text-start text-[13px] flex items-center justify-between gap-2 transition-colors cursor-pointer',
                        active ? 'bg-[#FFF9FA] text-[#CF3A69] font-medium' : 'text-[#2B151F] hover:bg-[#FFF9FA]',
                        opt.disabled && 'opacity-40 cursor-not-allowed'
                      )}
                    >
                      <span className="truncate">{opt.label}</span>
                      {active && <Check className="w-4 h-4 text-[#CF3A69] shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}

      {error && <p className="mt-1.5 text-[12px] font-medium text-[#EF4444]">{error}</p>}
    </div>
  );
}
