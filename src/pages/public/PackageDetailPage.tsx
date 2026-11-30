import { ArrowRight, Check, Clock } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { catalogDetailState } from '@/src/components/feature/catalog/catalogState';
import { CatalogDetailSkeleton, CatalogLoadError } from '@/src/components/feature/catalog/CatalogStates';
import { PackageBookingUnavailable } from '@/src/components/feature/packages/PackageBookingUnavailable';
import { Card } from '@/src/components/ui/Card';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { usePublicPackages } from '@/src/hooks/useServices';
import { formatDuration } from '@/src/lib/formatters';
import { formatPrice, priceDisplay } from '@/src/lib/pricing';

export function PackageDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const packagesQuery = usePublicPackages();
  const packages = packagesQuery.data ?? [];

  const pkg = packages.find((p) => p.slug === slug || p.id === slug);
  // S5: no "not found" while loading; an error state with retry when the request failed.
  const view = catalogDetailState(packagesQuery, Boolean(pkg));

  if (view === 'loading') return <CatalogDetailSkeleton />;
  if (view === 'error') {
    return (
      <div className="max-w-[1280px] mx-auto px-4 py-16">
        <CatalogLoadError kind="packages" onRetry={() => void packagesQuery.refetch()} />
      </div>
    );
  }
  if (!pkg) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 py-16">
        <EmptyState
          title="الباقة غير موجودة"
          description="لم نجد الباقة المطلوبة."
          actionLabel="تصفحي الباقات"
          onAction={() => navigate('/packages')}
        />
      </div>
    );
  }

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <button
        type="button"
        onClick={() => navigate('/packages')}
        className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#5A3F4B] hover:text-[#CF3A69] cursor-pointer"
      >
        <ArrowRight className="w-4 h-4" />
        <span>العودة للباقات</span>
      </button>

      <Card variant="feature" padding="featured" className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F3E8EC] pb-6">
          <div className="space-y-2">
            <div className="text-[13px] font-medium text-[#CF3A69]">{pkg.badgeText}</div>
            <h1 className="text-[32px] font-bold text-[#2B151F]">{pkg.nameAr}</h1>
            <p className="text-[15px] text-[#5A3F4B] max-w-[560px]">{pkg.description}</p>
          </div>
          <div className="text-end">
            <div className="text-[28px] font-bold text-[#CF3A69] tabular-nums">{formatPrice(pkg.price)}</div>
            {priceDisplay(pkg.price, pkg.originalPrice).originalPrice !== undefined && (
              <div className="text-[13px] text-[#10B981] font-medium tabular-nums">
                بدلاً من {formatPrice(pkg.originalPrice)}
              </div>
            )}
            <div className="mt-2 inline-flex items-center gap-1.5 text-[13px] text-[#8E717D]">
              <Clock className="w-4 h-4" />
              <span>{formatDuration(pkg.durationMinutes)}</span>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-[18px] font-bold text-[#2B151F]">الجلسات المشمولة في الباقة</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {pkg.serviceNames.map((name) => (
              <div key={name} className="p-4 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] flex items-center gap-2.5">
                <Check className="w-5 h-5 text-[#10B981] shrink-0" />
                <span className="text-[14px] font-bold text-[#2B151F]">{name}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-4 flex flex-wrap gap-3">
          <PackageBookingUnavailable size="lg" packageId={pkg.id} />
        </div>
      </Card>
    </div>
  );
}
