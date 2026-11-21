import { useState } from 'react';
import { ArrowRight, Check, Clock, Sparkles, Star } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { catalogDetailState } from '@/src/components/feature/catalog/catalogState';
import { CatalogDetailSkeleton, CatalogLoadError } from '@/src/components/feature/catalog/CatalogStates';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Checkbox } from '@/src/components/ui/Checkbox';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { usePublicServices } from '@/src/hooks/useServices';
import { formatDuration } from '@/src/lib/formatters';
import { formatPrice } from '@/src/lib/pricing';
import { localizedHighlights } from '@/src/components/feature/services/highlights';
import { useCartStore } from '@/src/stores/cartStore';
import { useUiStore } from '@/src/stores/uiStore';

export function ServiceDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const servicesQuery = usePublicServices();
  const services = servicesQuery.data ?? [];
  const addService = useCartStore((s) => s.addService);
  const locale = useUiStore((s) => s.locale);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);

  const service = services.find((s) => s.slug === slug || s.id === slug);
  // S5: no "not found" while loading; an error state with retry when the request failed.
  const view = catalogDetailState(servicesQuery, Boolean(service));

  if (view === 'loading') return <CatalogDetailSkeleton />;
  if (view === 'error') {
    return (
      <div className="max-w-[1280px] mx-auto px-4 py-16">
        <CatalogLoadError kind="services" onRetry={() => void servicesQuery.refetch()} />
      </div>
    );
  }
  if (!service) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 py-16">
        <EmptyState
          title="الخدمة غير متوفرة"
          description="لم نتمكن من العثور على الخدمة المطلوبة."
          actionLabel="العودة للخدمات"
          onAction={() => navigate('/services')}
        />
      </div>
    );
  }

  const chosenAddons = service.addons.filter((a) => selectedAddonIds.includes(a.id));
  const total = service.price + chosenAddons.reduce((s, a) => s + a.price, 0);
  const totalMinutes = service.durationMinutes + chosenAddons.reduce((s, a) => s + a.durationMinutes, 0);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <button
        type="button"
        onClick={() => navigate('/services')}
        className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#5A3F4B] hover:text-[#CF3A69] cursor-pointer"
      >
        <ArrowRight className="w-4 h-4" />
        <span>العودة لجميع الخدمات</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-[20px] bg-gradient-to-br from-[#2B151F] via-[#4A2234] to-[#CF3A69] p-8 sm:p-10 text-white space-y-4">
            <div className="flex items-center gap-3 text-[13px] text-[#F4D4DE]">
              <span>{service.category}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#F4D4DE]" />
                {service.rating} ({service.reviewsCount} تقييم)
              </span>
            </div>
            <h1 className="text-[32px] font-bold">{service.nameAr}</h1>
            <p className="text-[15px] text-[#F4D4DE]/90 leading-relaxed">{service.description}</p>
          </div>

          <Card className="space-y-4">
            <h2 className="text-[18px] font-bold text-[#2B151F]">فوائد الجلسة</h2>
            <ul className="space-y-2.5">
              {localizedHighlights(service, 'BENEFIT', locale).map((b) => (
                <li key={b} className="flex items-start gap-2.5 text-[14px] text-[#5A3F4B]">
                  <Check className="w-4.5 h-4.5 text-[#10B981] shrink-0 mt-0.5" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="space-y-4">
            <h2 className="text-[18px] font-bold text-[#2B151F]">ما تشمله الزيارة المنزلية</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {localizedHighlights(service, 'INCLUDE', locale).map((inc) => (
                <div key={inc} className="p-3 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] text-[13px] font-medium text-[#2B151F] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#CF3A69] shrink-0" />
                  <span>{inc}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Sticky Purchase Module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <Card variant="feature" className="space-y-6">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#F3E8EC]">
              <div>
                <div className="text-[13px] text-[#8E717D]">السعر الإجمالي</div>
                <div className="text-[28px] font-bold text-[#CF3A69] tabular-nums">{formatPrice(total)}</div>
              </div>
              <div className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#5A3F4B] tabular-nums">
                <Clock className="w-4 h-4 text-[#CF3A69]" />
                <span>{formatDuration(totalMinutes)}</span>
              </div>
            </div>

            {service.addons.length > 0 && (
              <div className="space-y-3">
                <div className="text-[14px] font-bold text-[#2B151F]">إضافات اختيارية لتعزيز تجربتك</div>
                <div className="space-y-2.5">
                  {service.addons.map((addon) => {
                    const checked = selectedAddonIds.includes(addon.id);
                    return (
                      <div
                        key={addon.id}
                        className="p-3 rounded-[10px] border border-[#F3E8EC] bg-[#FEFCFD] flex items-center justify-between gap-3"
                      >
                        <Checkbox
                          checked={checked}
                          label={addon.nameAr}
                          onChange={(val) =>
                            setSelectedAddonIds((prev) =>
                              val ? [...prev, addon.id] : prev.filter((id) => id !== addon.id)
                            )
                          }
                        />
                        <span className="text-[13px] font-bold text-[#CF3A69] tabular-nums">
                          +{formatPrice(addon.price)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => {
                  // S7-3: book exactly the line just added (or incremented); the id is only a selector.
                  const lineId = addService(service, chosenAddons);
                  navigate(`/booking?line=${encodeURIComponent(lineId)}`);
                }}
              >
                احجزي هذه الجلسة الآن
              </Button>
              <Button
                variant="secondary"
                size="md"
                fullWidth
                onClick={() => addService(service, chosenAddons)}
              >
                إضافة إلى السلة
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
