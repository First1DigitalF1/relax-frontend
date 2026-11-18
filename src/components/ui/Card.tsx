import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/src/lib/utils';

export type CardVariant = 'default' | 'feature' | 'action' | 'list' | 'stat';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: 'none' | 'compact' | 'default' | 'featured';
  children: ReactNode;
}

const variantStyles: Record<CardVariant, string> = {
  default: 'bg-white border border-[#F3E8EC] shadow-[0_1px_2px_rgba(43,21,31,0.04)]',
  feature: 'bg-white border border-[#F3E8EC] shadow-[0_4px_12px_rgba(43,21,31,0.06)]',
  action:
    'bg-white border border-[#F3E8EC] shadow-[0_1px_2px_rgba(43,21,31,0.04)] hover:border-[#E8D5DD] hover:shadow-[0_4px_12px_rgba(43,21,31,0.06)] hover:-translate-y-[2px] transition-all duration-150 cursor-pointer',
  list: 'bg-white border border-[#F3E8EC] divide-y divide-[#F3E8EC]',
  stat: 'bg-white border border-[#F3E8EC] shadow-[0_1px_2px_rgba(43,21,31,0.04)]',
};

const paddingStyles = {
  none: 'p-0',
  compact: 'p-4',
  default: 'p-6',
  featured: 'p-8',
};

export function Card({
  variant = 'default',
  padding = 'default',
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-[12px]',
        variantStyles[variant],
        variant !== 'list' && paddingStyles[padding],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
