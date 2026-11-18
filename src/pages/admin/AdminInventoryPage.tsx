import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Boxes, Minus, PackagePlus, Plus, Search, Warehouse } from 'lucide-react';
import { AddonActivationBanner } from '@/src/components/admin/AddonActivationBanner';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { Input } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Tabs } from '@/src/components/ui/Tabs';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatCurrency, formatNumber } from '@/src/lib/formatters';
import type { InventoryItem } from '@/src/types/domain';

export function AdminInventoryPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [previewActive, setPreviewActive] = useState(true);
  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<'ALL' | 'LOW_STOCK'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [sku, setSku] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [category, setCategory] = useState<InventoryItem['category']>('زيوت عطرية');
  const [branchName, setBranchName] = useState('فرع الرياض — الملقا');
  const [stockQty, setStockQty] = useState('20');
  const [minThreshold, setMinThreshold] = useState('8');
  const [unitCostSar, setUnitCostSar] = useState('50');
  const [retailPriceSar, setRetailPriceSar] = useState('140');
  const [unitLabel, setUnitLabel] = useState('عبوة');

  const invQuery = useQuery({
    queryKey: ['inventory-items'],
    queryFn: api.getInventoryItems,
  });

  const adjustMut = useMutation({
    mutationFn: ({ id, delta }: { id: string; delta: number }) =>
      api.adjustInventoryStock(id, delta),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['inventory-items'] });
      toast.success(`تم تحديث رصيد "${updated.nameAr}" إلى ${updated.stockQty}`);
    },
  });

  const createMut = useMutation({
    mutationFn: api.createInventoryItem,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['inventory-items'] });
      toast.success(`تمت إضافة الصنف "${created.nameAr}" للمخزون`);
      setModalOpen(false);
      setSku('');
      setNameAr('');
    },
  });

  const items = invQuery.data ?? [];
  const lowStockCount = items.filter((i) => i.stockQty <= i.minThreshold).length;
  const totalValueSar = items.reduce((sum, i) => sum + i.stockQty * i.unitCostSar, 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filterTab === 'LOW_STOCK' && item.stockQty > item.minThreshold) return false;
      if (
        q &&
        !item.nameAr.toLowerCase().includes(q) &&
        !item.sku.toLowerCase().includes(q) &&
        !item.branchName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, search, filterTab]);

  const handleCreate = () => {
    if (!nameAr.trim() || !sku.trim()) {
      toast.error('يرجى إدخال اسم الصنف ورمز SKU');
      return;
    }
    createMut.mutate({
      sku: sku.trim().toUpperCase(),
      nameAr: nameAr.trim(),
      category,
      branchName,
      stockQty: Math.max(0, Number(stockQty) || 0),
      minThreshold: Math.max(1, Number(minThreshold) || 5),
      unitCostSar: Math.max(0, Number(unitCostSar) || 0),
      retailPriceSar: Math.max(0, Number(retailPriceSar) || 0),
      unitLabel: unitLabel.trim() || 'قطعة',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">إدارة المخزون والمستلزمات</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            متابعة أرصدة الزيوت العطرية ومستحضرات السبا وتنبيهات الحد الأدنى لكل فرع
          </p>
        </div>
        <Button iconStart={<PackagePlus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>
          إضافة صنف جديد
        </Button>
      </div>

      <AddonActivationBanner
        slug="inventory"
        previewActive={previewActive}
        onTogglePreview={() => setPreviewActive((v) => !v)}
      />

      {previewActive && (
        <>
          {invQuery.isLoading ? (
            <Skeleton className="h-[340px] rounded-[14px]" />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>الأصناف المسجلة</span>
                    <Boxes className="w-4 h-4 text-[#CF3A69]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
                    {formatNumber(items.length)}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">عبر مستودعات الفروع</div>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>أصناف قاربت على النفاد</span>
                    <AlertTriangle className="w-4 h-4 text-[#D97706]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#D97706] mt-2 tabular-nums">
                    {formatNumber(lowStockCount)}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">تحتاج إعادة توريد عاجلة</div>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>قيمة المخزون بالتكلفة</span>
                    <Warehouse className="w-4 h-4 text-[#10B981]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
                    {formatCurrency(totalValueSar)}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">تقييم الجرد الحالي</div>
                </Card>
              </div>

              <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="w-full sm:max-w-xs">
                  <Input
                    iconStart={<Search className="w-4 h-4" />}
                    placeholder="بحث بالاسم أو SKU أو الفرع..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <Tabs
                  variant="segment"
                  activeId={filterTab}
                  onChange={(id) => setFilterTab(id as 'ALL' | 'LOW_STOCK')}
                  items={[
                    { id: 'ALL', label: 'جميع الأصناف', count: items.length },
                    { id: 'LOW_STOCK', label: 'تنبيهات النفاد', count: lowStockCount },
                  ]}
                />
              </Card>

              {filtered.length === 0 ? (
                <EmptyState
                  title="لا توجد أصناف مطابقة"
                  description="جرّبي تعديل البحث أو إضافة صنف مخزني جديد."
                />
              ) : (
                <Card className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-start border-collapse">
                      <thead>
                        <tr className="border-b border-[#F3E8EC] bg-[#FFF9FA] text-[12px] text-[#8E717D]">
                          <th className="py-3 px-4 font-medium text-start">الصنف وSKU</th>
                          <th className="py-3 px-4 font-medium text-start">التصنيف والفرع</th>
                          <th className="py-3 px-4 font-medium text-start">الرصيد المتاح</th>
                          <th className="py-3 px-4 font-medium text-start">التكلفة / البيع</th>
                          <th className="py-3 px-4 font-medium text-start">الحالة</th>
                          <th className="py-3 px-4 font-medium text-end">تعديل الجرد</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3E8EC] text-[13px]">
                        {filtered.map((item) => {
                          const isLow = item.stockQty <= item.minThreshold;
                          return (
                            <tr key={item.id} className="hover:bg-[#FFF9FA]/60">
                              <td className="py-3 px-4">
                                <div className="font-semibold text-[#2B151F]">{item.nameAr}</div>
                                <div className="text-[11.5px] text-[#8E717D] font-mono" dir="ltr">
                                  {item.sku}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-[#5A3F4B]">
                                <div>{item.category}</div>
                                <div className="text-[11.5px] text-[#8E717D]">{item.branchName}</div>
                              </td>
                              <td className="py-3 px-4 tabular-nums">
                                <span className="font-bold text-[#2B151F]">
                                  {formatNumber(item.stockQty)}
                                </span>{' '}
                                <span className="text-[#8E717D]">{item.unitLabel}</span>
                                <div className="text-[11px] text-[#8E717D]">
                                  الحد الأدنى: {formatNumber(item.minThreshold)}
                                </div>
                              </td>
                              <td className="py-3 px-4 tabular-nums text-[#5A3F4B]">
                                <div>تكلفة: {formatCurrency(item.unitCostSar)}</div>
                                <div className="text-[11.5px] text-[#8E717D]">
                                  {item.retailPriceSar > 0
                                    ? `بيع: ${formatCurrency(item.retailPriceSar)}`
                                    : 'استخدام تشغيلي'}
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <Badge variant={isLow ? 'warning' : 'success'}>
                                  {isLow ? 'مخزون منخفض' : 'متوفر'}
                                </Badge>
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center justify-end gap-1.5">
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    iconStart={<Minus className="w-3.5 h-3.5" />}
                                    onClick={() => adjustMut.mutate({ id: item.id, delta: -1 })}
                                  >
                                    صرف
                                  </Button>
                                  <Button
                                    size="sm"
                                    iconStart={<Plus className="w-3.5 h-3.5" />}
                                    onClick={() => adjustMut.mutate({ id: item.id, delta: 5 })}
                                  >
                                    توريد (+5)
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}
            </>
          )}
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="إضافة صنف مخزني جديد"
        size="md"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              إلغاء
            </Button>
            <Button loading={createMut.isPending} onClick={handleCreate}>
              حفظ الصنف
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="اسم الصنف"
            requiredMark
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            placeholder="مثال: زيت الخزامى المهدئ"
          />
          <Input
            label="رمز SKU"
            requiredMark
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            placeholder="OIL-LAV-200"
            dir="ltr"
          />
          <Select
            label="التصنيف"
            value={category}
            onChange={(v) => setCategory(v as InventoryItem['category'])}
            options={[
              { value: 'زيوت عطرية', label: 'زيوت عطرية' },
              { value: 'مستحضرات عناية', label: 'مستحضرات عناية' },
              { value: 'مناشف ومستلزمات', label: 'مناشف ومستلزمات' },
              { value: 'أدوات ضيافة', label: 'أدوات ضيافة' },
            ]}
          />
          <Select
            label="الفرع"
            value={branchName}
            onChange={setBranchName}
            options={[
              { value: 'فرع الرياض — الملقا', label: 'فرع الرياض — الملقا' },
              { value: 'فرع الرياض — النرجس', label: 'فرع الرياض — النرجس' },
              { value: 'فرع جدة — الروضة', label: 'فرع جدة — الروضة' },
              { value: 'فرع الخبر — العليا', label: 'فرع الخبر — العليا' },
            ]}
          />
          <Input
            label="الكمية الافتتاحية"
            type="number"
            value={stockQty}
            onChange={(e) => setStockQty(e.target.value)}
            dir="ltr"
          />
          <Input
            label="حد التنبيه الأدنى"
            type="number"
            value={minThreshold}
            onChange={(e) => setMinThreshold(e.target.value)}
            dir="ltr"
          />
          <Input
            label="تكلفة الوحدة (ر.س)"
            type="number"
            value={unitCostSar}
            onChange={(e) => setUnitCostSar(e.target.value)}
            dir="ltr"
          />
          <Input
            label="سعر البيع للتجزئة (ر.س)"
            type="number"
            value={retailPriceSar}
            onChange={(e) => setRetailPriceSar(e.target.value)}
            dir="ltr"
          />
          <Input
            label="وحدة القياس"
            value={unitLabel}
            onChange={(e) => setUnitLabel(e.target.value)}
            placeholder="عبوة / طقم / قطعة"
          />
        </div>
      </Modal>
    </div>
  );
}
