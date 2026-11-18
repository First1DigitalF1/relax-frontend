import { useState } from 'react';
import { Clock, Package, Pencil, Plus, Sparkles, Star } from 'lucide-react';
import { CategoriesPanel } from '@/src/components/feature/services/CategoriesPanel';
import { CategoryFormModal } from '@/src/components/feature/services/CategoryFormModal';
import { ServiceFormModal } from '@/src/components/feature/services/ServiceFormModal';
import { localizedHighlights } from '@/src/components/feature/services/highlights';
import { useUiStore } from '@/src/stores/uiStore';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Tabs } from '@/src/components/ui/Tabs';
import { usePackages, useServiceCategories, useServices } from '@/src/hooks/useServices';
import { formatCurrency } from '@/src/lib/formatters';
import type { ServiceCategory, SpaService } from '@/src/types/domain';

export function AdminServicesPage() {
  const [tab, setTab] = useState('services');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [selectedService, setSelectedService] = useState<SpaService | null>(null);
  const [serviceForm, setServiceForm] = useState<{ open: boolean; service?: SpaService }>({ open: false });
  const [categoryForm, setCategoryForm] = useState<{ open: boolean; category?: ServiceCategory }>({ open: false });
  const locale = useUiStore((s) => s.locale);

  const { data: services = [], isLoading: loadingServices } = useServices();
  const { data: serviceCategories = [] } = useServiceCategories();
  const { data: packages = [], isLoading: loadingPackages } = usePackages();

  const categories = ['ALL', ...Array.from(new Set(services.map((s) => s.category)))];

  const filteredServices = services.filter((s) => {
    const matchSearch =
      !search.trim() ||
      s.nameAr.toLowerCase().includes(search.trim().toLowerCase()) ||
      s.nameEn.toLowerCase().includes(search.trim().toLowerCase());
    const matchCat = category === 'ALL' || s.category === category;
    return matchSearch && matchCat;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#2B151F]">الخدمات والباقات</h1>
          <p className="text-[13px] text-[#5A3F4B] mt-0.5">
            قائمة جلسات السبا المنزلية، الإضافات الاختيارية، والباقات المجمّعة
          </p>
        </div>
        {tab === 'services' && (
          <Button variant="primary" iconStart={<Plus className="w-4 h-4" />} onClick={() => setServiceForm({ open: true })}>
            إضافة خدمة
          </Button>
        )}
        {tab === 'categories' && (
          <Button variant="primary" iconStart={<Plus className="w-4 h-4" />} onClick={() => setCategoryForm({ open: true })}>
            إضافة تصنيف
          </Button>
        )}
      </div>

      <Tabs
        activeId={tab}
        onChange={setTab}
        items={[
          { id: 'services', label: 'الخدمات الفردية', count: services.length },
          { id: 'categories', label: 'التصنيفات', count: serviceCategories.length },
          { id: 'packages', label: 'باقات السبا', count: packages.length },
        ]}
      />

      {tab === 'categories' && (
        <CategoriesPanel
          onEdit={(c) => setCategoryForm({ open: true, category: c })}
          onShowServices={(c) => {
            setCategory(c.nameAr);
            setTab('services');
          }}
        />
      )}

      {tab === 'services' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-[8px] text-[13px] font-medium border transition-colors cursor-pointer ${
                    category === cat
                      ? 'bg-[#CF3A69] text-white border-[#CF3A69]'
                      : 'bg-white text-[#5A3F4B] border-[#F3E8EC] hover:border-[#E8D5DD]'
                  }`}
                >
                  {cat === 'ALL' ? 'جميع التصنيفات' : cat}
                </button>
              ))}
            </div>
            <Input
              variant="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
              placeholder="ابحثي عن خدمة..."
              containerClassName="w-full sm:w-72"
            />
          </div>

          {loadingServices ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-52 rounded-[12px]" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredServices.map((srv) => (
                <Card
                  key={srv.id}
                  variant="action"
                  onClick={() => setSelectedService(srv)}
                  className="flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[12px] font-medium text-[#CF3A69]">{srv.category}</span>
                      <div className="flex items-center gap-1.5">
                        {!srv.active && <Badge variant="neutral">غير نشطة</Badge>}
                        {srv.popular && <Badge variant="rose">الأكثر طلباً</Badge>}
                      </div>
                    </div>
                    <h3 className="text-[17px] font-bold text-[#2B151F]">{srv.nameAr}</h3>
                    <p className="text-[13px] text-[#5A3F4B] line-clamp-2">{srv.shortDescription}</p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-[#F3E8EC]">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="inline-flex items-center gap-1.5 text-[#8E717D] tabular-nums">
                        <Clock className="w-4 h-4 text-[#CF3A69]" />
                        {srv.durationMinutes} دقيقة
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-[#2B151F] tabular-nums">
                        <Star className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                        {srv.rating} ({srv.reviewsCount})
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-baseline gap-2">
                        <span className="text-[18px] font-bold text-[#CF3A69] tabular-nums">
                          {formatCurrency(srv.price)}
                        </span>
                        {srv.originalPrice && (
                          <span className="text-[12px] text-[#8E717D] line-through tabular-nums">
                            {formatCurrency(srv.originalPrice)}
                          </span>
                        )}
                      </div>
                      <span className="text-[12px] text-[#8E717D]">
                        {srv.addons.length} إضافات متاحة
                      </span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'packages' && (
        loadingPackages ? (
          <Skeleton className="h-56 w-full rounded-[12px]" />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {packages.map((pkg) => (
              <Card key={pkg.id} className="flex flex-col justify-between gap-4 border-[#CF3A69]/20">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-10 h-10 rounded-[10px] bg-[#F4D4DE]/60 text-[#CF3A69] flex items-center justify-center">
                      <Package className="w-5 h-5" />
                    </span>
                    <Badge variant="rose">{pkg.badgeText}</Badge>
                  </div>
                  <h3 className="text-[18px] font-bold text-[#2B151F]">{pkg.nameAr}</h3>
                  <p className="text-[13px] text-[#5A3F4B]">{pkg.description}</p>
                  <div className="space-y-1.5 pt-2">
                    <div className="text-[12px] font-bold text-[#8E717D]">تشمل الباقة:</div>
                    {pkg.serviceNames.map((name) => (
                      <div key={name} className="flex items-center gap-2 text-[13px] text-[#2B151F]">
                        <Sparkles className="w-3.5 h-3.5 text-[#CF3A69] shrink-0" />
                        <span>{name}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-[#F3E8EC] flex items-center justify-between">
                  <div>
                    <div className="text-[19px] font-bold text-[#CF3A69] tabular-nums">
                      {formatCurrency(pkg.price)}
                    </div>
                    <div className="text-[12px] text-[#10B981] font-medium tabular-nums">
                      وفّر {formatCurrency(pkg.savings)}
                    </div>
                  </div>
                  {!pkg.active ? (
                    <Badge variant="neutral">غير نشطة</Badge>
                  ) : pkg.hasUnavailableServices ? (
                    <Badge variant="warning">مخفية: تحتوي خدمة غير متاحة</Badge>
                  ) : (
                    <Badge variant="success">متاحة بالمتجر</Badge>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      {/* Service Detail Modal */}
      <Modal
        open={Boolean(selectedService)}
        onClose={() => setSelectedService(null)}
        title={selectedService?.nameAr}
        subtitle={selectedService?.nameEn}
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setSelectedService(null)}>
              إغلاق
            </Button>
            <Button
              variant="primary"
              iconStart={<Pencil className="w-4 h-4" />}
              onClick={() => {
                if (!selectedService) return;
                setServiceForm({ open: true, service: selectedService });
                setSelectedService(null);
              }}
            >
              تعديل الخدمة
            </Button>
          </div>
        }
      >
        {selectedService && (
          <div className="space-y-5">
            <p className="text-[14px] text-[#5A3F4B] leading-relaxed">{selectedService.description}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-2">
                <div className="text-[13px] font-bold text-[#2B151F]">الفوائد والمزايا</div>
                <ul className="space-y-1.5 text-[13px] text-[#5A3F4B]">
                  {localizedHighlights(selectedService, 'BENEFIT', locale).map((b) => (
                    <li key={b}>• {b}</li>
                  ))}
                </ul>
              </div>
              <div className="p-4 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-2">
                <div className="text-[13px] font-bold text-[#2B151F]">محتويات التجهيز المنزلي</div>
                <ul className="space-y-1.5 text-[13px] text-[#5A3F4B]">
                  {localizedHighlights(selectedService, 'INCLUDE', locale).map((inc) => (
                    <li key={inc}>• {inc}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div>
              <div className="text-[14px] font-bold text-[#2B151F] mb-2">الإضافات المتاحة مع الخدمة</div>
              {selectedService.addons.length === 0 ? (
                <div className="text-[13px] text-[#8E717D]">لا توجد إضافات مرتبطة بهذه الخدمة.</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {selectedService.addons.map((addon) => (
                    <div
                      key={addon.id}
                      className="p-3 rounded-[10px] border border-[#F3E8EC] flex items-center justify-between"
                    >
                      <div>
                        <div className="text-[13px] font-bold text-[#2B151F]">{addon.nameAr}</div>
                        <div className="text-[11px] text-[#8E717D]">+{addon.durationMinutes} دقيقة</div>
                      </div>
                      <span className="text-[13px] font-bold text-[#CF3A69] tabular-nums">
                        +{formatCurrency(addon.price, false)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {serviceForm.open && (
        <ServiceFormModal service={serviceForm.service} onClose={() => setServiceForm({ open: false })} />
      )}
      {categoryForm.open && (
        <CategoryFormModal category={categoryForm.category} onClose={() => setCategoryForm({ open: false })} />
      )}
    </div>
  );
}
