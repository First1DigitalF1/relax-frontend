import { useState } from 'react';
import { Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { Input } from '@/src/components/ui/Input';
import { catalogListState } from '@/src/components/feature/catalog/catalogState';
import { CatalogGridSkeleton, CatalogLoadError } from '@/src/components/feature/catalog/CatalogStates';
import { Tabs } from '@/src/components/ui/Tabs';
import { usePublicServices } from '@/src/hooks/useServices';
import { formatDuration } from '@/src/lib/formatters';
import { formatPrice } from '@/src/lib/pricing';
import { useCartStore } from '@/src/stores/cartStore';

export function ServicesPage() {
  const navigate = useNavigate();
  const servicesQuery = usePublicServices();
  const services = servicesQuery.data ?? [];
  const view = catalogListState(servicesQuery); // S5
  const addService = useCartStore((s) => s.addService);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');

  const categories = ['ALL', ...Array.from(new Set(services.map((s) => s.category)))];

  const filtered = services.filter((s) => {
    const matchesCat = category === 'ALL' || s.category === category;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      s.nameAr.toLowerCase().includes(q) ||
      s.shortDescription.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-bold text-[#2B151F]">خدمات السبا المنزلي</h1>
          <p className="text-[15px] text-[#5A3F4B] mt-1">جلسات علاجية واسترخائية مصممة لراحتك في منزلك</p>
        </div>
        <div className="w-full sm:w-72">
          <Input
            variant="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onClear={() => setSearch('')}
            placeholder="ابحثي عن جلسة..."
          />
        </div>
      </div>

      <Tabs
        variant="pill"
        activeId={category}
        onChange={setCategory}
        items={categories.map((c) => ({
          id: c,
          label: c === 'ALL' ? 'جميع الخدمات' : c,
          count: c === 'ALL' ? services.length : services.filter((s) => s.category === c).length,
        }))}
      />

      {view === 'loading' ? (
        <CatalogGridSkeleton />
      ) : view === 'error' ? (
        <CatalogLoadError kind="services" onRetry={() => void servicesQuery.refetch()} />
      ) : services.length === 0 ? (
        <EmptyState
          title="لا توجد خدمات متاحة حالياً"
          description="نعمل على تجهيز خدماتنا، يمكنكِ التواصل معنا للاستفسار."
          actionLabel="تواصلي معنا"
          onAction={() => navigate('/contact')}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={`لم نجد خدمات مطابقة لـ «${search}»`}
          description="جرّبي البحث بكلمة أخرى أو استعراض جميع الأقسام."
          actionLabel="عرض كل الخدمات"
          onAction={() => {
            setSearch('');
            setCategory('ALL');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((srv) => (
            <Card key={srv.id} variant="action" className="flex flex-col justify-between gap-5">
              <div className="space-y-3" onClick={() => navigate(`/services/${srv.slug}`)}>
                <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                  <span>{srv.category} · {formatDuration(srv.durationMinutes)}</span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#2B151F] tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                    {srv.rating} ({srv.reviewsCount})
                  </span>
                </div>
                <h2 className="text-[19px] font-bold text-[#2B151F]">{srv.nameAr}</h2>
                <p className="text-[13px] text-[#5A3F4B] leading-relaxed">{srv.shortDescription}</p>
              </div>

              <div className="pt-4 border-t border-[#F3E8EC] flex items-center justify-between">
                <div className="text-[18px] font-bold text-[#CF3A69] tabular-nums">
                  {formatPrice(srv.price)}
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={() => navigate(`/services/${srv.slug}`)}>
                    التفاصيل
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => addService(srv)}>
                    أضيفي للسلة
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
