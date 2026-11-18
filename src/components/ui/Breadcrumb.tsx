import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/src/lib/utils';
import type { BreadcrumbItem } from '@/src/types/ui';

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function Breadcrumb({ items, className }: BreadcrumbProps) {
  return (
    <nav aria-label="مسار التنقل" className={cn('flex items-center gap-1.5 text-[13px] text-[#8E717D]', className)}>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <span key={`${item.label}-${index}`} className="inline-flex items-center gap-1.5">
            {index > 0 && <ChevronLeft className="w-3.5 h-3.5 text-[#B5A0A8]" />}
            {item.to && !isLast ? (
              <Link to={item.to} className="hover:text-[#CF3A69] transition-colors whitespace-nowrap">
                {item.label}
              </Link>
            ) : (
              <span className={cn('whitespace-nowrap', isLast && 'text-[#2B151F] font-medium')}>
                {item.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
