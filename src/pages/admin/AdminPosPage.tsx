import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  CreditCard,
  Minus,
  Plus,
  Printer,
  Receipt,
  Search,
  ShoppingBag,
  Smartphone,
  Trash2,
} from 'lucide-react';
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
import { cn } from '@/src/lib/utils';
import type { PaymentMethod, PosOrderReceipt, PosReceiptLine } from '@/src/types/domain';

interface CartRow {
  key: string;
  name: string;
  unitPrice: number;
  quantity: number;
}

export function AdminPosPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [previewActive, setPreviewActive] = useState(true);
  const [catalogTab, setCatalogTab] = useState<'SERVICES' | 'PRODUCTS'>('SERVICES');
  const [search, setSearch] = useState('');
  const [branchId, setBranchId] = useState('br-malqa');
  const [clientName, setClientName] = useState('نورة القحطاني');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('MADA');
  const [discountSar, setDiscountSar] = useState('0');
  const [cart, setCart] = useState<CartRow[]>([
    { key: 'srv-swedish', name: 'مساج سويدي ملكي 90 دقيقة', unitPrice: 385, quantity: 1 },
  ]);
  const [activeReceipt, setActiveReceipt] = useState<PosOrderReceipt | null>(null);

  const posQuery = useQuery({
    queryKey: ['pos-terminal'],
    queryFn: api.getPosTerminalData,
  });

  const checkoutMut = useMutation({
    mutationFn: api.checkoutPosOrder,
    onSuccess: (receipt) => {
      queryClient.invalidateQueries({ queryKey: ['pos-terminal'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-items'] });
      setCart([]);
      setDiscountSar('0');
      setActiveReceipt(receipt);
      toast.success(`تم إصدار الفاتورة ${receipt.receiptNumber} بنجاح`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const data = posQuery.data;

  const filteredServices = useMemo(() => {
    const list = data?.services ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) => s.nameAr.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)
    );
  }, [data?.services, search]);

  const filteredProducts = useMemo(() => {
    const list = data?.products ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) => p.nameAr.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
    );
  }, [data?.products, search]);

  const addToCart = (key: string, name: string, unitPrice: number) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { key, name, unitPrice, quantity: 1 }];
    });
  };

  const updateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.key === key ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0)
    );
  };

  const grossTotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const parsedDiscount = Math.min(grossTotal, Math.max(0, Number(discountSar) || 0));
  const netTotal = Math.max(0, grossTotal - parsedDiscount);
  const vatIncluded = Math.round(netTotal * 0.15 * 100) / 100;

  const handleCheckout = () => {
    if (cart.length === 0) {
      toast.error('أضيفي خدمة أو منتجاً واحداً على الأقل لإتمام البيع');
      return;
    }
    const items: PosReceiptLine[] = cart.map((c, idx) => ({
      id: `line-${idx}-${c.key}`,
      name: c.name,
      quantity: c.quantity,
      unitPrice: c.unitPrice,
      total: c.unitPrice * c.quantity,
    }));
    checkoutMut.mutate({
      branchId,
      clientName,
      paymentMethod,
      discountSar: parsedDiscount,
      items,
    });
  };

  const receipts = data?.receipts ?? [];
  const todayShiftTotal = receipts.reduce((sum, r) => sum + r.totalSar, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">POS نظام الكاشير السحابي</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            نقطة بيع فورية للخدمات والمنتجات في الفروع مع فواتير ضريبية وإدارة الصندوق
          </p>
        </div>
        <div className="text-[12.5px] text-[#5A3F4B] tabular-nums">
          إجمالي الوردية الحالية: <strong className="text-[#2B151F]">{formatCurrency(todayShiftTotal)}</strong> ·{' '}
          {formatNumber(receipts.length)} فواتير
        </div>
      </div>

      <AddonActivationBanner
        slug="pos"
        previewActive={previewActive}
        onTogglePreview={() => setPreviewActive((v) => !v)}
      />

      {previewActive && (
        <>
          {posQuery.isLoading ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <Skeleton className="lg:col-span-7 h-[460px] rounded-[14px]" />
              <Skeleton className="lg:col-span-5 h-[460px] rounded-[14px]" />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Catalog Area */}
              <div className="lg:col-span-7 space-y-4">
                <Card className="p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Tabs
                      variant="segment"
                      activeId={catalogTab}
                      onChange={(id) => setCatalogTab(id as 'SERVICES' | 'PRODUCTS')}
                      items={[
                        { id: 'SERVICES', label: 'جلسات السبا', count: data?.services.length },
                        { id: 'PRODUCTS', label: 'منتجات التجزئة', count: data?.products.length },
                      ]}
                    />
                    <div className="w-full sm:w-64">
                      <Input
                        iconStart={<Search className="w-4 h-4" />}
                        placeholder="بحث سريع بالاسم أو الرمز..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>
                  </div>

                  {catalogTab === 'SERVICES' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {filteredServices.map((srv) => (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => addToCart(srv.id, srv.nameAr, srv.price)}
                          className="p-3.5 rounded-[12px] border border-[#F3E8EC] bg-white hover:border-[#CF3A69] hover:bg-[#FFF9FA] text-start transition-colors cursor-pointer flex flex-col justify-between gap-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[13.5px] font-bold text-[#2B151F] leading-snug">
                              {srv.nameAr}
                            </span>
                            <span className="w-6 h-6 rounded-[7px] bg-[#F4D4DE]/60 text-[#CF3A69] flex items-center justify-center shrink-0">
                              <Plus className="w-3.5 h-3.5" />
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[12px] text-[#8E717D] tabular-nums">
                            <span>
                              {srv.category} · {srv.durationMinutes} د
                            </span>
                            <span className="font-bold text-[#2B151F]">{formatCurrency(srv.price)}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {filteredProducts.map((prod) => (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => addToCart(prod.id, prod.nameAr, prod.priceSar)}
                          className="p-3.5 rounded-[12px] border border-[#F3E8EC] bg-white hover:border-[#CF3A69] hover:bg-[#FFF9FA] text-start transition-colors cursor-pointer flex flex-col justify-between gap-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[13.5px] font-bold text-[#2B151F] leading-snug">
                              {prod.nameAr}
                            </span>
                            <span className="w-6 h-6 rounded-[7px] bg-[#F4D4DE]/60 text-[#CF3A69] flex items-center justify-center shrink-0">
                              <Plus className="w-3.5 h-3.5" />
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[12px] text-[#8E717D] tabular-nums">
                            <span>
                              {prod.sku} · متبقي {formatNumber(prod.stockQty)}
                            </span>
                            <span className="font-bold text-[#2B151F]">
                              {formatCurrency(prod.priceSar)}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </Card>

                {/* Recent POS Shift Receipts */}
                <Card className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[15px] font-bold text-[#2B151F]">أحدث فواتير الكاشير اليوم</h2>
                    <span className="text-[12px] text-[#8E717D] tabular-nums">
                      {formatNumber(receipts.length)} معاملات
                    </span>
                  </div>
                  <div className="divide-y divide-[#F3E8EC]">
                    {receipts.slice(0, 4).map((r) => (
                      <div
                        key={r.id}
                        className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-[13px]"
                      >
                        <div>
                          <div className="font-semibold text-[#2B151F] tabular-nums">
                            {r.receiptNumber} · {r.clientName}
                          </div>
                          <div className="text-[11.5px] text-[#8E717D] tabular-nums">
                            {r.branchName} · {r.createdAt}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <Badge variant="neutral">{r.paymentMethod}</Badge>
                          <span className="font-bold text-[#2B151F] tabular-nums">
                            {formatCurrency(r.totalSar)}
                          </span>
                          <Button
                            size="sm"
                            variant="ghost"
                            iconStart={<Receipt className="w-3.5 h-3.5" />}
                            onClick={() => setActiveReceipt(r)}
                          >
                            عرض
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              {/* Active POS Basket */}
              <Card className="lg:col-span-5 p-5 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#F3E8EC]">
                  <h2 className="text-[16px] font-bold text-[#2B151F] flex items-center gap-2">
                    <ShoppingBag className="w-4.5 h-4.5 text-[#CF3A69]" />
                    <span>سلة الفاتورة الحالية</span>
                  </h2>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCart([])}
                      className="text-[12px] text-[#EF4444] hover:underline cursor-pointer"
                    >
                      تفريغ السلة
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Select
                    label="الفرع"
                    value={branchId}
                    onChange={setBranchId}
                    options={(data?.branches ?? []).map((b) => ({
                      value: b.id,
                      label: b.nameAr,
                    }))}
                  />
                  <Input
                    label="اسم العميلة"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="عميلة زيارة مباشرة"
                  />
                </div>

                {/* Basket lines */}
                <div className="min-h-[150px] max-h-[260px] overflow-y-auto scrollbar-thin divide-y divide-[#F3E8EC] border-y border-[#F3E8EC]">
                  {cart.length === 0 ? (
                    <div className="py-10 text-center text-[13px] text-[#8E717D]">
                      اختاري خدمة أو منتجاً من القائمة لإضافته للفاتورة
                    </div>
                  ) : (
                    cart.map((row) => (
                      <div key={row.key} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[#2B151F] truncate">
                            {row.name}
                          </div>
                          <div className="text-[11.5px] text-[#8E717D] tabular-nums">
                            {formatCurrency(row.unitPrice)} × {row.quantity}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            aria-label="إنقاص"
                            onClick={() => updateQty(row.key, -1)}
                            className="w-7 h-7 rounded-[7px] border border-[#F3E8EC] flex items-center justify-center text-[#5A3F4B] hover:bg-[#FFF9FA] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center text-[13px] font-bold tabular-nums">
                            {row.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="زيادة"
                            onClick={() => updateQty(row.key, 1)}
                            className="w-7 h-7 rounded-[7px] border border-[#F3E8EC] flex items-center justify-center text-[#5A3F4B] hover:bg-[#FFF9FA] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="حذف"
                            onClick={() => setCart((p) => p.filter((i) => i.key !== row.key))}
                            className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[#8E717D] hover:text-[#EF4444] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Discount & Payment Method */}
                <div className="space-y-3">
                  <Input
                    label="خصم إضافي (ر.س)"
                    type="number"
                    value={discountSar}
                    onChange={(e) => setDiscountSar(e.target.value)}
                    dir="ltr"
                  />

                  <div className="space-y-1.5">
                    <div className="text-[12.5px] font-medium text-[#2B151F]">وسيلة الدفع</div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'MADA', label: 'مدى / شبكة', icon: CreditCard },
                          { id: 'APPLE_PAY', label: 'Apple Pay', icon: Smartphone },
                          { id: 'CASH', label: 'نقداً', icon: Banknote },
                        ] as const
                      ).map((pm) => {
                        const Icon = pm.icon;
                        const active = paymentMethod === pm.id;
                        return (
                          <button
                            key={pm.id}
                            type="button"
                            onClick={() => setPaymentMethod(pm.id)}
                            className={cn(
                              'py-2 px-2.5 rounded-[9px] border text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
                              active
                                ? 'bg-[#FFF9FA] border-[#CF3A69] text-[#B02652]'
                                : 'bg-white border-[#F3E8EC] text-[#5A3F4B]'
                            )}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{pm.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Totals */}
                <div className="p-3.5 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-1.5 text-[13px] tabular-nums">
                  <div className="flex justify-between text-[#5A3F4B]">
                    <span>المجموع الفرعي</span>
                    <span>{formatCurrency(grossTotal)}</span>
                  </div>
                  {parsedDiscount > 0 && (
                    <div className="flex justify-between text-[#059669]">
                      <span>الخصم</span>
                      <span>-{formatCurrency(parsedDiscount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#8E717D] text-[12px]">
                    <span>شامل ضريبة القيمة المضافة (15%)</span>
                    <span>{formatCurrency(vatIncluded)}</span>
                  </div>
                  <div className="pt-2 border-t border-[#F3E8EC] flex justify-between text-[16px] font-bold text-[#2B151F]">
                    <span>الإجمالي المستحق</span>
                    <span>{formatCurrency(netTotal)}</span>
                  </div>
                </div>

                <Button
                  className="w-full"
                  size="lg"
                  loading={checkoutMut.isPending}
                  onClick={handleCheckout}
                >
                  إتمام الدفع وإصدار الفاتورة ({formatCurrency(netTotal)})
                </Button>
              </Card>
            </div>
          )}
        </>
      )}

      {/* ZATCA Receipt Preview Modal */}
      <Modal
        open={Boolean(activeReceipt)}
        onClose={() => setActiveReceipt(null)}
        title={`فاتورة ضريبية مبسطة ${activeReceipt?.receiptNumber ?? ''}`}
        size="sm"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => setActiveReceipt(null)}>
              إغلاق
            </Button>
            <Button
              iconStart={<Printer className="w-4 h-4" />}
              onClick={() => {
                toast.success('تم إرسال الفاتورة لطابعة الكاشير الحرارية');
                setActiveReceipt(null);
              }}
            >
              طباعة الإيصال
            </Button>
          </div>
        }
      >
        {activeReceipt && (
          <div className="space-y-4 text-[13px]">
            <div className="text-center pb-3 border-b border-dashed border-[#E8D5DD]">
              <div className="font-bold text-[15px] text-[#2B151F]">ليتس ريلاكس للسبا المنزلي</div>
              <div className="text-[12px] text-[#8E717D]">{activeReceipt.branchName}</div>
              <div className="text-[11.5px] text-[#8E717D] mt-1 tabular-nums">
                {activeReceipt.receiptNumber} · {activeReceipt.createdAt}
              </div>
            </div>

            <div className="space-y-2">
              {activeReceipt.items.map((it) => (
                <div key={it.id} className="flex justify-between gap-2 tabular-nums">
                  <span>
                    {it.name} × {it.quantity}
                  </span>
                  <span className="font-medium">{formatCurrency(it.total)}</span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-dashed border-[#E8D5DD] space-y-1 tabular-nums">
              <div className="flex justify-between text-[#5A3F4B]">
                <span>غير شامل الضريبة</span>
                <span>{formatCurrency(activeReceipt.subtotalSar)}</span>
              </div>
              <div className="flex justify-between text-[#5A3F4B]">
                <span>ضريبة القيمة المضافة (15%)</span>
                <span>{formatCurrency(activeReceipt.vatSar)}</span>
              </div>
              <div className="flex justify-between font-bold text-[15px] text-[#2B151F] pt-1">
                <span>الإجمالي المدفوع ({activeReceipt.paymentMethod})</span>
                <span>{formatCurrency(activeReceipt.totalSar)}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
