import { cn } from '@/src/lib/utils';
import type { TabItem } from '@/src/types/ui';

interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  variant?: 'underline' | 'pill' | 'segment';
  className?: string;
}

export function Tabs({
  items,
  activeId,
  onChange,
  variant = 'underline',
  className,
}: TabsProps) {
  if (variant === 'segment') {
    return (
      <div
        role="tablist"
        className={cn('inline-flex items-center p-1 rounded-[10px] bg-[#F3E8EC]/60 border border-[#F3E8EC]', className)}
      >
        {items.map((tab) => {
          const active = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.id)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-medium rounded-[7px] whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer',
                active
                  ? 'bg-white text-[#2B151F] shadow-[0_1px_2px_rgba(43,21,31,0.08)]'
                  : 'text-[#5A3F4B] hover:text-[#2B151F]'
              )}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className="text-[11px] text-[#8E717D] tabular-nums">({tab.count})</span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === 'pill') {
    return (
      <div role="tablist" className={cn('flex flex-wrap items-center gap-2', className)}>
        {items.map((tab) => {
          const active = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.id)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[13px] font-medium rounded-[8px] border whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer',
                active
                  ? 'bg-[#CF3A69] text-white border-[#CF3A69] shadow-[0_4px_12px_rgba(207,58,105,0.2)]'
                  : 'bg-white text-[#5A3F4B] border-[#F3E8EC] hover:border-[#E8D5DD] hover:text-[#2B151F]'
              )}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span className={cn('text-[11px] tabular-nums', active ? 'text-white/90' : 'text-[#8E717D]')}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div role="tablist" className={cn('flex items-center gap-6 border-b border-[#F3E8EC] overflow-x-auto scrollbar-thin', className)}>
      {items.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              'relative inline-flex items-center gap-2 pb-3 pt-1 text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer',
              active ? 'text-[#CF3A69]' : 'text-[#5A3F4B] hover:text-[#2B151F]'
            )}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className="text-[12px] text-[#8E717D] tabular-nums">{tab.count}</span>
            )}
            {active && (
              <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#CF3A69]" />
            )}
          </button>
        );
      })}
    </div>
  );
}
