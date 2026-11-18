import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/src/lib/utils';

export interface AccordionItemData {
  id: string;
  title: string;
  content: string;
  badge?: string;
}

interface AccordionProps {
  items: AccordionItemData[];
  className?: string;
}

export function Accordion({ items, className }: AccordionProps) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  return (
    <div className={cn('divide-y divide-[#F3E8EC] bg-white border border-[#F3E8EC] rounded-[12px]', className)}>
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id}>
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenId(isOpen ? null : item.id)}
              className="w-full px-5 py-4 flex items-center justify-between gap-4 text-start hover:bg-[#FFF9FA]/60 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-[15px] font-bold text-[#2B151F]">{item.title}</span>
                {item.badge && (
                  <span className="text-[12px] text-[#8E717D] font-normal">· {item.badge}</span>
                )}
              </div>
              <ChevronDown
                className={cn(
                  'w-4.5 h-4.5 text-[#8E717D] shrink-0 transition-transform duration-200',
                  isOpen && 'rotate-180 text-[#CF3A69]'
                )}
                strokeWidth={1.75}
              />
            </button>
            {isOpen && (
              <div className="px-5 pb-4 text-[14px] text-[#5A3F4B] leading-relaxed">
                {item.content}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
