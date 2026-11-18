import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpLeft,
  CheckCircle2,
  Clock3,
  Crown,
  ExternalLink,
  Layers,
  PackageCheck,
  Search,
  Sparkles,
  Store,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Drawer } from '@/src/components/ui/Drawer';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { Input } from '@/src/components/ui/Input';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Tabs } from '@/src/components/ui/Tabs';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatCurrency, formatNumber } from '@/src/lib/formatters';
import { cn } from '@/src/lib/utils';
import type { AddonCategory, AddonStatus, MarketplaceAddon } from '@/src/types/domain';

type StatusTab = 'ALL' | AddonStatus;

const CATEGORY_TABS: Array<{ id: 'ALL' | AddonCategory; label: string }> = [
  { id: 'ALL', label: 'جميع التصنيفات' },
  { id: 'SALES_POS', label: 'المبيعات ونقاط البيع' },
  { id: 'FINANCE', label: 'المالية والمحاسبة' },
  { id: 'OPERATIONS', label: 'المخزون والتشغيل' },
  { id: 'MARKETING', label: 'التسويق والأتمتة' },
  { id: 'INTEGRATIONS', label: 'قنوات التواصل والربط' },
];

export function AdminAddonsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusTab>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | AddonCategory>('ALL');
  const [selectedAddon, setSelectedAddon] = useState<MarketplaceAddon | null>(null);

  const addonsQuery = useQuery({
    queryKey: ['marketplace-addons'],
    queryFn: api.getMarketplaceAddons,
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AddonStatus }) =>
      api.updateAddonStatus(id, status),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['marketplace-addons'] });
      queryClient.invalidateQueries({ queryKey: ['addon-detail', updated.slug] });
      setSelectedAddon(updated);
      if (updated.status === 'ACTIVE') {
        toast.success(`تم تفعيل إضافة "${updated.nameAr}" بنجاح`);
      } else if (updated.status === 'PENDING_ACTIVATION') {
        toast.info(`تم تسجيل طلب تفعيل "${updated.nameAr}" — قيد التفعيل`);
      } else {
        toast.info(`تم إيقاف "${updated.nameAr}" وإعادتها للسوق`);
      }
    },
  });

  const addons = addonsQuery.data ?? [];

  const counts = useMemo(() => {
    const active = addons.filter((a) => a.status === 'ACTIVE').length;
    const pending = addons.filter((a) => a.status === 'PENDING_ACTIVATION').length;
    const available = addons.filter((a) => a.status === 'AVAILABLE').length;
    return { total: addons.length, active, pending, available };
  }, [addons]);

  const filteredAddons = useMemo(() => {
    const q = search.trim().toLowerCase();
    return addons.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (
        q &&
        !item.nameAr.toLowerCase().includes(q) &&
        !item.taglineAr.toLowerCase().includes(q) &&
        !item.categoryLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [addons, search, statusFilter, categoryFilter]);

  const monthlySpendSar = useMemo(
    () =>
      addons
        .filter((a) => a.status === 'ACTIVE' && !a.includedInPro)
        .reduce((sum, a) => sum + a.priceMonthlySar, 0),
    [addons]
  );

  const renderStatusBadge = (addon: MarketplaceAddon) => {
    if (addon.status === 'ACTIVE') {
      return <Badge variant="success">مفعّلة</Badge>;
    }
    if (addon.status === 'PENDING_ACTIVATION') {
      return <Badge variant="warning">قيد التفعيل</Badge>;
    }
    return <Badge variant="neutral">متاحة</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">
            سوق الإضافات والتوسعات (+{formatNumber(counts.total || 38)} إضافة)
          </h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            وسّعي قدرات نظام السبا بوحدات الكاشير السحابي، المخزون، المشتريات، الأقفال الذكية والربط المحاسبي
          </p>
        </div>

        <div className="flex items-center gap-2 text-[12.5px] text-[#5A3F4B]">
          <Crown className="w-4 h-4 text-[#CF3A69]" />
          <span className="tabular-nums">
            {formatNumber(counts.active)} مفعّلة · {formatNumber(counts.pending)} قيد التفعيل ·{' '}
            {formatNumber(counts.available)} متاحة للترقية
          </span>
        </div>
      </div>

      {/* KPI Summary Strip */}
      {addonsQuery.isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-[92px] rounded-[14px]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>إجمالي الإضافات المتوفرة</span>
              <Store className="w-4 h-4 text-[#CF3A69]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              +{formatNumber(counts.total)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">عبر 5 فئات تشغيلية وتسويقية</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>إضافات مفعّلة حالياً</span>
              <PackageCheck className="w-4 h-4 text-[#10B981]" />
            </div>
            <div className="text-[22px] font-bold text-[#059669] mt-2 tabular-nums">
              {formatNumber(counts.active)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">تعمل ومتزامنة مع متجرك</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>طلبات قيد التفعيل</span>
              <Clock3 className="w-4 h-4 text-[#D97706]" />
            </div>
            <div className="text-[22px] font-bold text-[#D97706] mt-2 tabular-nums">
              {formatNumber(counts.pending)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">بانتظار إكمال خطوات الربط</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>التكلفة الشهرية للإضافات</span>
              <Layers className="w-4 h-4 text-[#B02652]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatCurrency(monthlySpendSar)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">تُفوتر مع اشتراكك الشهري</div>
          </Card>
        </div>
      )}

      {/* Search & Filters */}
      <Card className="p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="w-full lg:max-w-sm">
            <Input
              iconStart={<Search className="w-4 h-4" />}
              placeholder="ابحثي باسم الإضافة أو الوظيفة (مثال: كاشير، مخزون، أقفال)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <Tabs
            variant="segment"
            activeId={statusFilter}
            onChange={(id) => setStatusFilter(id as StatusTab)}
            items={[
              { id: 'ALL', label: 'الكل', count: counts.total },
              { id: 'ACTIVE', label: 'المفعّلة', count: counts.active },
              { id: 'PENDING_ACTIVATION', label: 'قيد التفعيل', count: counts.pending },
              { id: 'AVAILABLE', label: 'متاحة للتفعيل', count: counts.available },
            ]}
          />
        </div>

        <Tabs
          variant="pill"
          activeId={categoryFilter}
          onChange={(id) => setCategoryFilter(id as 'ALL' | AddonCategory)}
          items={CATEGORY_TABS}
        />
      </Card>

      {/* Add-ons Grid */}
      {filteredAddons.length === 0 ? (
        <EmptyState
          title="لا توجد إضافات مطابقة"
          description="جرّبي تغيير كلمة البحث أو تصفية التصنيف لاستعراض باقي الإضافات."
          actionLabel="عرض كل الإضافات"
          onAction={() => {
            setSearch('');
            setStatusFilter('ALL');
            setCategoryFilter('ALL');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredAddons.map((addon) => (
            <Card
              key={addon.id}
              className="p-5 flex flex-col justify-between gap-4 hover:border-[#E8D5DD] transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-[11.5px] text-[#8E717D] flex items-center gap-1.5">
                    <span>{addon.categoryLabel}</span>
                    {addon.isPopular && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#CF3A69] font-medium">الأكثر طلباً</span>
                      </>
                    )}
                    {addon.isNew && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#B02652] font-medium">جديد</span>
                      </>
                    )}
                  </div>
                  {renderStatusBadge(addon)}
                </div>

                <h2 className="text-[15.5px] font-bold text-[#2B151F] leading-snug">
                  {addon.nameAr}
                </h2>
                <p className="text-[12.5px] text-[#5A3F4B] leading-relaxed line-clamp-2">
                  {addon.taglineAr}
                </p>
              </div>

              <div className="pt-3 border-t border-[#F3E8EC] flex items-center justify-between gap-3">
                <div className="text-[13px] font-bold text-[#2B151F] tabular-nums">
                  {addon.priceMonthlySar === 0 || addon.includedInPro ? (
                    <span className="text-[#059669]">مشمولة في الباقة</span>
                  ) : (
                    <span>
                      {formatCurrency(addon.priceMonthlySar)}
                      <span className="text-[11.5px] font-normal text-[#8E717D]"> / شهرياً</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {addon.route && (
                    <Link to={addon.route}>
                      <Button size="sm" variant="ghost" iconEnd={<ArrowUpLeft className="w-3.5 h-3.5" />}>
                        الشاشة
                      </Button>
                    </Link>
                  )}
                  <Button
                    size="sm"
                    variant={addon.status === 'ACTIVE' ? 'secondary' : 'primary'}
                    onClick={() => setSelectedAddon(addon)}
                  >
                    {addon.status === 'ACTIVE'
                      ? 'إدارة'
                      : addon.status === 'PENDING_ACTIVATION'
                        ? 'إكمال التفعيل'
                        : 'تفاصيل وتفعيل'}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Detail & Activation Drawer */}
      <Drawer
        open={Boolean(selectedAddon)}
        onClose={() => setSelectedAddon(null)}
        title={selectedAddon?.nameAr ?? ''}
        subtitle={selectedAddon?.categoryLabel}
        size="md"
        footer={
          selectedAddon && (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              {selectedAddon.route ? (
                <Link to={selectedAddon.route} onClick={() => setSelectedAddon(null)}>
                  <Button variant="secondary" size="sm" iconStart={<ExternalLink className="w-3.5 h-3.5" />}>
                    فتح شاشة الإضافة
                  </Button>
                </Link>
              ) : (
                <span className="text-[12px] text-[#8E717D]">إضافة متصلة تلقائياً باللوحة</span>
              )}

              <div className="flex items-center gap-2">
                {selectedAddon.status === 'ACTIVE' ? (
                  <Button
                    variant="danger"
                    size="sm"
                    loading={statusMut.isPending}
                    onClick={() => statusMut.mutate({ id: selectedAddon.id, status: 'AVAILABLE' })}
                  >
                    إلغاء التفعيل
                  </Button>
                ) : (
                  <>
                    {selectedAddon.status === 'AVAILABLE' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={statusMut.isPending}
                        onClick={() =>
                          statusMut.mutate({ id: selectedAddon.id, status: 'PENDING_ACTIVATION' })
                        }
                      >
                        وضع قيد التفعيل
                      </Button>
                    )}
                    <Button
                      size="sm"
                      iconStart={<Sparkles className="w-3.5 h-3.5" />}
                      loading={statusMut.isPending}
                      onClick={() => statusMut.mutate({ id: selectedAddon.id, status: 'ACTIVE' })}
                    >
                      {selectedAddon.status === 'PENDING_ACTIVATION'
                        ? 'اعتماد وتفعيل الإضافة'
                        : 'تفعيل فوري (تجربة 14 يوم)'}
                    </Button>
                  </>
                )}
              </div>
            </div>
          )
        }
      >
        {selectedAddon && (
          <div className="space-y-5">
            <div className="flex items-center justify-between p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC]">
              <div>
                <div className="text-[12px] text-[#8E717D]">التكلفة الشهرية</div>
                <div className="text-[20px] font-bold text-[#2B151F] mt-0.5 tabular-nums">
                  {selectedAddon.priceMonthlySar === 0 || selectedAddon.includedInPro
                    ? 'مشمولة مجاناً في باقة Pro'
                    : `${formatCurrency(selectedAddon.priceMonthlySar)} / شهرياً`}
                </div>
              </div>
              {renderStatusBadge(selectedAddon)}
            </div>

            <div className="space-y-1.5">
              <h3 className="text-[14px] font-bold text-[#2B151F]">نظرة عامة</h3>
              <p className="text-[13.5px] text-[#5A3F4B] leading-relaxed">
                {selectedAddon.descriptionAr}
              </p>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-[14px] font-bold text-[#2B151F]">أبرز المزايا المشمولة</h3>
              <ul className="space-y-2">
                {selectedAddon.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5 text-[13px] text-[#2B151F]">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            {selectedAddon.activationSteps && selectedAddon.activationSteps.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-[#F3E8EC]">
                <h3 className="text-[14px] font-bold text-[#2B151F]">خطوات التفعيل</h3>
                <ol className="space-y-2">
                  {selectedAddon.activationSteps.map((step, index) => (
                    <li
                      key={step}
                      className="flex items-center gap-2.5 text-[13px] text-[#5A3F4B]"
                    >
                      <span
                        className={cn(
                          'w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums',
                          selectedAddon.status === 'ACTIVE'
                            ? 'bg-[#D1FAE5] text-[#059669]'
                            : 'bg-[#F4D4DE] text-[#B02652]'
                        )}
                      >
                        {index + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
