import type { ReactNode } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { Card } from '@/src/components/ui/Card';
import { cn } from '@/src/lib/utils';

interface StatCardProps {
  label: string;
  value: string;
  trend?: number;
  trendLabel?: string;
  icon?: ReactNode;
  className?: string;
}

export function StatCard({
  label,
  value,
  trend,
  trendLabel = 'عن أمس',
  icon,
  className,
}: StatCardProps) {
  const isPositive = trend !== undefined && trend >= 0;

  return (
    <Card variant="stat" padding="compact" className={cn('flex flex-col justify-between gap-3', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-[#5A3F4B]">{label}</span>
        {icon && (
          <span className="w-8 h-8 rounded-[8px] bg-[#FFF9FA] border border-[#F3E8EC] text-[#CF3A69] flex items-center justify-center shrink-0">
            {icon}
          </span>
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <span className="text-[24px] font-bold text-[#2B151F] tabular-nums leading-none">
          {value}
        </span>
        {trend !== undefined && (
          <span
            className={cn(
              'inline-flex items-center gap-1 text-[12px] font-medium tabular-nums',
              isPositive ? 'text-[#10B981]' : 'text-[#EF4444]'
            )}
          >
            {isPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
            <span>{Math.abs(trend)}%</span>
            <span className="text-[#8E717D] font-normal">{trendLabel}</span>
          </span>
        )}
      </div>
    </Card>
  );
}
