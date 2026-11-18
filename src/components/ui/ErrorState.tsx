import { AlertTriangle } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { cn } from '@/src/lib/utils';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title = 'تعذر تحميل البيانات مؤقتاً',
  message = 'حدث خطأ غير متوقع أثناء جلب البيانات. يمكنك المحاولة مرة أخرى الآن.',
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center py-12 px-6', className)}>
      <div className="w-14 h-14 rounded-full bg-[#FEE2E2] text-[#EF4444] flex items-center justify-center mb-4">
        <AlertTriangle className="w-6 h-6" strokeWidth={1.75} />
      </div>
      <h3 className="text-[18px] font-bold text-[#2B151F]">{title}</h3>
      <p className="mt-2 max-w-[400px] text-[14px] text-[#5A3F4B]">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-5">
          إعادة المحاولة
        </Button>
      )}
    </div>
  );
}
