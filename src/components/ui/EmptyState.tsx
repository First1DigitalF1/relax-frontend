import type { ReactNode } from 'react';
import { Button } from '@/src/components/ui/Button';
import { cn } from '@/src/lib/utils';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
  illustration?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
  illustration,
  className,
}: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center py-12 px-6', className)}>
      {illustration ?? (
        <div className="mb-5 w-20 h-20 rounded-full bg-[#FFF9FA] border border-[#F3E8EC] flex items-center justify-center">
          <svg viewBox="0 0 64 64" className="w-11 h-11 text-[#CF3A69]" fill="none">
            <circle cx="32" cy="32" r="24" stroke="#F4D4DE" strokeWidth="2" strokeDasharray="4 4" />
            <path
              d="M32 16C35 22 41 25 46 32C41 39 35 42 32 48C29 42 23 39 18 32C23 25 29 22 32 16Z"
              fill="#F4D4DE"
              fillOpacity="0.45"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="32" r="4" fill="currentColor" />
          </svg>
        </div>
      )}
      <h3 className="text-[20px] font-bold text-[#2B151F]">{title}</h3>
      <p className="mt-2 max-w-[420px] text-[14px] text-[#8E717D] leading-relaxed">{description}</p>
      {(actionLabel || secondaryLabel) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <Button variant="primary" size="md" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
          {secondaryLabel && onSecondaryAction && (
            <Button variant="secondary" size="md" onClick={onSecondaryAction}>
              {secondaryLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
