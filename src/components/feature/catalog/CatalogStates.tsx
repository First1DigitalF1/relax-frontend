import { EmptyState } from '@/src/components/ui/EmptyState';
import { Skeleton } from '@/src/components/ui/Skeleton';

export const CATALOG_RETRY_LABEL = 'إعادة المحاولة';

/** S5: failed services/packages request (no data to show). The retry action refetches the same query. */
export function CatalogLoadError({ kind, onRetry }: { kind: 'services' | 'packages'; onRetry: () => void }) {
  return (
    <EmptyState
      title={kind === 'services' ? 'تعذّر تحميل الخدمات' : 'تعذّر تحميل الباقات'}
      description="حدث خطأ أثناء تحميل البيانات. تحققي من اتصالك بالإنترنت ثم أعيدي المحاولة."
      actionLabel={CATALOG_RETRY_LABEL}
      onAction={onRetry}
    />
  );
}

/** S5: placeholder for a service/package detail page while its data loads. */
export function CatalogDetailSkeleton() {
  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6" aria-busy="true" aria-label="جارٍ التحميل">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-24 w-full" rounded="lg" />
      <Skeleton className="h-64 w-full" rounded="lg" />
    </div>
  );
}

/** S5: placeholder grid for a services/packages list while it loads. */
export function CatalogGridSkeleton({ count = 6, columns = 'md:grid-cols-2 lg:grid-cols-3' }: { count?: number; columns?: string }) {
  return (
    <div className={`grid grid-cols-1 ${columns} gap-6`} aria-busy="true" aria-label="جارٍ التحميل">
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className="h-64" rounded="lg" />
      ))}
    </div>
  );
}
