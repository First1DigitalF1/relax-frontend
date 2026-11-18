import type { ReactNode } from 'react';
import { cn } from '@/src/lib/utils';
import type { BadgeVariant } from '@/src/types/ui';

interface BadgeProps {
  variant?: BadgeVariant;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

const badgeStyles: Record<BadgeVariant, string> = {
  neutral: 'bg-[#F3E8EC]/70 text-[#5A3F4B] border-[#E8D5DD]',
  rose: 'bg-[#F4D4DE]/60 text-[#B02652] border-[#F4D4DE]',
  success: 'bg-[#D1FAE5] text-[#065F46] border-[#A7F3D0]',
  warning: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
  danger: 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]',
  info: 'bg-[#DBEAFE] text-[#1E40AF] border-[#BFDBFE]',
};

export function Badge({ variant = 'neutral', icon, children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-medium rounded-[6px] border whitespace-nowrap shrink-0',
        badgeStyles[variant],
        className
      )}
    >
      {icon && <span className="shrink-0 inline-flex">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}
