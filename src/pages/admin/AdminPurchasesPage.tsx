import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CheckCircle2, ClipboardList, Plus, Truck } from 'lucide-react';
import { AddonActivationBanner } from '@/src/components/admin/AddonActivationBanner';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Tabs } from '@/src/components/ui/Tabs';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatCurrency, formatNumber } from '@/src/lib/formatters';
import type { PurchaseOrderStatus } from '@/src/types/domain';

const PO_STATUS_LABEL: Record<PurchaseOrderStatus, { label: string; variant: 'neutral' | 'warning' | 'success' | 'danger' }> = {
  DRAFT: { label: 'مسودة', variant: 'neutral' },
  ORDERED: { label: 'تم الطلب', variant: 'warning' },
  RECEIVED: { label: 'تم الاستلام', variant: 'success' },
  CANCELLED: { label: 'ملغى', variant: 'danger' },
};

export function AdminPurchasesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [previewActive, setPreviewActive] = useState(true);
  const [tab, setTab] = useState<'ORDERS' | 'SUPPLIERS'>('ORDERS');
  const [poModalOpen, setPoModalOpen] = useState(false);

  const [supplierId, setSupplierId] = useState('sup-1');
  const [branchName, setBranchName] = useState('فرع الرياض — الملقا');
  const [itemsSummary, setItemsSummary] = useState('');
  const [itemsCount, setItemsCount] = useState('25');
  const [totalSar, setTotalSar] = useState('2400');
  const [expectedDate, setExpectedDate] = useState('2026-11-25');

  const hubQuery = useQuery({
    queryKey: ['purchases-hub'],
    queryFn: api.getPurchasesHub,
  });

  const createPoMut = useMutation({
    mutationFn: api.createPurchaseOrder,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['purchases-hub'] });
      toast.success(`تم إصدار أمر الشراء ${created.poNumber}`);
      setPoModalOpen(false);
      setItemsSummary('');
    },
  });

  const updatePoMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: PurchaseOrderStatus }) =>
      api.updatePurchaseOrderStatus(id, status),
    onSuccess: (po) => {
      queryClient.invalidateQueries({ queryKey: ['purchases-hub'] });
      toast.success(`تم تحديث حالة ${po.poNumber} إلى ${PO_STATUS_LABEL[po.status].label}`);
    },
  });

  const data = hubQuery.data;
  const orders = data?.purchaseOrders ?? [];
  const suppliers = data?.suppliers ?? [];
  const totalBalanceDue = suppliers.reduce((sum, s) => sum + s.balanceDueSar, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">المشتريات والموردين</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            إصدار أوامر الشراء الرسمية ومتابعة الشحنات الواردة ومستحقات الموردين
          </p>
        </div>
        <Button iconStart={<Plus className="w-4 h-4" />} onClick={() => setPoModalOpen(true)}>
          أمر شراء جديد
        </Button>
      </div>

      <AddonActivationBanner
        slug="purchases"
        previewActive={previewActive}
        onTogglePreview={() => setPreviewActive((v) => !v)}
      />

      {previewActive && (
        <>
          {hubQuery.isLoading ? (
            <Skeleton className="h-[340px] rounded-[14px]" />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>أوامر الشراء</span>
                    <ClipboardList className="w-4 h-4 text-[#CF3A69]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
                    {formatNumber(orders.length)}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">
                    {formatNumber(orders.filter((o) => o.status === 'ORDERED').length)} قيد التوريد حالياً
                  </div>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>الموردون المعتمدون</span>
                    <Building2 className="w-4 h-4 text-[#B02652]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
                    {formatNumber(suppliers.length)}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">في الرياض وجدة والخبر</div>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>ذمم الموردين المستحقة</span>
                    <Truck className="w-4 h-4 text-[#D97706]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
                    {formatCurrency(totalBalanceDue)}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">إجمالي الفواتير الآجلة</div>
                </Card>
              </div>

              <Tabs
                variant="underline"
                activeId={tab}
                onChange={(id) => setTab(id as 'ORDERS' | 'SUPPLIERS')}
                items={[
                  { id: 'ORDERS', label: 'أوامر الشراء', count: orders.length },
                  { id: 'SUPPLIERS', label: 'دليل الموردين', count: suppliers.length },
                ]}
              />

              {tab === 'ORDERS' ? (
                <Card className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-start border-collapse">
                      <thead>
                        <tr className="border-b border-[#F3E8EC] bg-[#FFF9FA] text-[12px] text-[#8E717D]">
                          <th className="py-3 px-4 font-medium text-start">رقم الأمر والمورد</th>
                          <th className="py-3 px-4 font-medium text-start">تفاصيل التوريد</th>
                          <th className="py-3 px-4 font-medium text-start">الفرع والموعد</th>
                          <th className="py-3 px-4 font-medium text-start">الإجمالي</th>
                          <th className="py-3 px-4 font-medium text-start">الحالة</th>
                          <th className="py-3 px-4 font-medium text-end">الإجراء</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3E8EC] text-[13px]">
                        {orders.map((po) => {
                          const meta = PO_STATUS_LABEL[po.status];
                          return (
                            <tr key={po.id} className="hover:bg-[#FFF9FA]/60">
                              <td className="py-3 px-4">
                                <div className="font-bold text-[#2B151F] tabular-nums">{po.poNumber}</div>
                                <div className="text-[12px] text-[#5A3F4B]">{po.supplierName}</div>
                              </td>
                              <td className="py-3 px-4 text-[#5A3F4B] max-w-xs">
                                <div className="truncate">{po.itemsSummary}</div>
                                <div className="text-[11.5px] text-[#8E717D] tabular-nums">
                                  {formatNumber(po.itemsCount)} وحدة
                                </div>
                              </td>
                              <td className="py-3 px-4 text-[#5A3F4B] tabular-nums">
                                <div>{po.branchName}</div>
                                <div className="text-[11.5px] text-[#8E717D]">
                                  التسليم المتوقع: {po.expectedDate}
                                </div>
                              </td>
                              <td className="py-3 px-4 font-bold text-[#2B151F] tabular-nums">
                                {formatCurrency(po.totalSar)}
                              </td>
                              <td className="py-3 px-4">
                                <Badge variant={meta.variant}>{meta.label}</Badge>
                              </td>
                              <td className="py-3 px-4 text-end">
                                {po.status !== 'RECEIVED' && po.status !== 'CANCELLED' && (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    iconStart={<CheckCircle2 className="w-3.5 h-3.5" />}
                                    onClick={() =>
                                      updatePoMut.mutate({ id: po.id, status: 'RECEIVED' })
                                    }
                                  >
                                    تأكيد الاستلام
                                  </Button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {suppliers.map((sup) => (
                    <Card key={sup.id} className="p-5 space-y-3">
                      <div>
                        <div className="text-[11.5px] text-[#8E717D]">{sup.city} · {sup.category}</div>
                        <h3 className="text-[15.5px] font-bold text-[#2B151F] mt-0.5">{sup.nameAr}</h3>
                      </div>
                      <div className="text-[12.5px] text-[#5A3F4B] space-y-1 tabular-nums">
                        <div>المسؤول: {sup.contactName}</div>
                        <div dir="ltr" className="text-end">{sup.phone}</div>
                        <div dir="ltr" className="text-end text-[#8E717D]">{sup.email}</div>
                      </div>
                      <div className="pt-3 border-t border-[#F3E8EC] flex items-center justify-between text-[12.5px] tabular-nums">
                        <span className="text-[#8E717D]">{formatNumber(sup.totalOrders)} طلبات</span>
                        <span className="font-bold text-[#2B151F]">
                          مستحق: {formatCurrency(sup.balanceDueSar)}
                        </span>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      <Modal
        open={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        title="إصدار أمر شراء جديد"
        size="md"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => setPoModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              loading={createPoMut.isPending}
              onClick={() => {
                if (!itemsSummary.trim()) {
                  toast.error('يرجى وصف الأصناف المطلوبة في أمر الشراء');
                  return;
                }
                createPoMut.mutate({
                  supplierId,
                  branchName,
                  itemsSummary,
                  itemsCount: Number(itemsCount) || 10,
                  totalSar: Number(totalSar) || 0,
                  expectedDate,
                });
              }}
            >
              اعتماد وإرسال للمورد
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Select
            label="المورد المعتمد"
            value={supplierId}
            onChange={setSupplierId}
            options={suppliers.map((s) => ({ value: s.id, label: s.nameAr }))}
          />
          <Select
            label="فرع الاستلام"
            value={branchName}
            onChange={setBranchName}
            options={(data?.branches ?? []).map((b) => ({
              value: b.nameAr,
              label: b.nameAr,
            }))}
          />
          <Input
            label="وصف الأصناف والكميات"
            requiredMark
            value={itemsSummary}
            onChange={(e) => setItemsSummary(e.target.value)}
            placeholder="مثال: 40 عبوة مقشر الورد الطائفي + 20 شمعة لافندر"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="عدد الوحدات"
              type="number"
              value={itemsCount}
              onChange={(e) => setItemsCount(e.target.value)}
              dir="ltr"
            />
            <Input
              label="الإجمالي (ر.س)"
              type="number"
              value={totalSar}
              onChange={(e) => setTotalSar(e.target.value)}
              dir="ltr"
            />
            <Input
              label="تاريخ الاستلام المتوقع"
              type="date"
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
              dir="ltr"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
