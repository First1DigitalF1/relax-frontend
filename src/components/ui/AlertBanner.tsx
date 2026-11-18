import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { cn } from '@/src/lib/utils';

interface AlertBannerProps {
  variant?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const styles = {
  info: 'bg-[#DBEAFE]/60 border-[#BFDBFE] text-[#1E3A8A]',
  success: 'bg-[#D1FAE5]/70 border-[#A7F3D0] text-[#065F46]',
  warning: 'bg-[#FEF3C7]/75 border-[#FDE68A] text-[#92400E]',
  danger: 'bg-[#FEE2E2]/75 border-[#FECACA] text-[#991B1B]',
};

const icons = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertCircle,
};

export function AlertBanner({
  variant = 'info',
  title,
  children,
  action,
  onDismiss,
  className,
}: AlertBannerProps) {
  const Icon = icons[variant];
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-[10px] border text-[13px]',
        styles[variant],
        className
      )}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className="w-4.5 h-4.5 shrink-0 mt-0.5" strokeWidth={1.75} />
        <div className="min-w-0">
          {title && <span className="font-bold me-1.5">{title}:</span>}
          <span>{children}</span>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {action}
        {onDismiss && (
          <button
            type="button"
            aria-label="إغلاق التنبيه"
            onClick={onDismiss}
            className="p-1 rounded-[6px] hover:bg-black/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
