import { Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { catalogListState } from '@/src/components/feature/catalog/catalogState';
import { CatalogGridSkeleton, CatalogLoadError } from '@/src/components/feature/catalog/CatalogStates';
import { PackageBookingUnavailable } from '@/src/components/feature/packages/PackageBookingUnavailable';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { usePublicPackages } from '@/src/hooks/useServices';
import { formatDuration } from '@/src/lib/formatters';
import { formatPrice, priceDisplay } from '@/src/lib/pricing';

export function PackagesPage() {
  const navigate = useNavigate();
  const packagesQuery = usePublicPackages();
  const packages = packagesQuery.data ?? [];
  const view = catalogListState(packagesQuery); // S5

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <h1 className="text-[32px] font-bold text-[#2B151F]">باقات الاسترخاء الفاخرة</h1>
        <p className="text-[15px] text-[#5A3F4B] mt-1">جلسات مدمجة تمنحكِ أقصى درجات الاستشفاء والتوفير</p>
      </div>

      {view === 'loading' ? (
        <CatalogGridSkeleton count={3} columns="md:grid-cols-3" />
      ) : view === 'error' ? (
        <CatalogLoadError kind="packages" onRetry={() => void packagesQuery.refetch()} />
      ) : packages.length === 0 ? (
        <EmptyState
          title="لا توجد باقات متاحة حالياً"
          description="يمكنكِ استعراض خدماتنا الفردية وحجزها، وسنضيف باقات جديدة قريباً."
          actionLabel="تصفحي الخدمات"
          onAction={() => navigate('/services')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {packages.map((pkg) => (
            <Card key={pkg.id} variant="feature" className="flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="text-[12px] font-medium text-[#CF3A69]">
                  {pkg.badgeText} · {formatDuration(pkg.durationMinutes)}
                </div>
                <h2 className="text-[22px] font-bold text-[#2B151F]">{pkg.nameAr}</h2>
                <p className="text-[14px] text-[#5A3F4B] leading-relaxed">{pkg.description}</p>
                <ul className="space-y-2 pt-3 border-t border-[#F3E8EC]">
                  {pkg.serviceNames.map((name) => (
                    <li key={name} className="flex items-center gap-2 text-[13px] text-[#2B151F]">
                      <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                      <span>{name}</span>
                    </li>
                  ))}
                </ul>
              </div>
  
              <div className="pt-4 border-t border-[#F3E8EC] space-y-3">
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-[24px] font-bold text-[#2B151F] tabular-nums">{formatPrice(pkg.price)}</span>
                    {priceDisplay(pkg.price, pkg.originalPrice).originalPrice !== undefined && (
                      <span className="ms-2 text-[13px] text-[#B5A0A8] line-through tabular-nums">
                        {formatPrice(pkg.originalPrice)}
                      </span>
                    )}
                  </div>
                  {priceDisplay(pkg.price, pkg.originalPrice).discountAmount > 0 && (
                    <span className="text-[12px] font-bold text-[#10B981]">
                      توفير {formatPrice(priceDisplay(pkg.price, pkg.originalPrice).discountAmount)}
                    </span>
                  )}
                </div>
                {/* Grid, not flex: Button is `shrink-0` + `w-full`, so two of them in a flex row each claim 100% width
                    and the second overflows the card (and the page, in RTL). Two equal grid columns keep both inside. */}
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="secondary" size="sm" fullWidth onClick={() => navigate(`/packages/${pkg.slug}`)}>
                    التفاصيل
                  </Button>
                  <PackageBookingUnavailable fullWidth packageId={pkg.id} />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
