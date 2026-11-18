import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CreditCard,
  Crown,
  FileSpreadsheet,
  Plus,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatCurrency, formatNumber } from '@/src/lib/formatters';
import { cn } from '@/src/lib/utils';
import type {
  BillingPaymentMethod,
  SubscriptionInvoice,
  SubscriptionPlanId,
} from '@/src/types/domain';
import type { SelectOption } from '@/src/types/ui';

interface PlanSpec {
  id: SubscriptionPlanId;
  name: string;
  tagline: string;
  monthlyPrice: number;
  maxStaff: string;
  maxBranches: string;
  features: string[];
  recommended?: boolean;
}

const PLANS: PlanSpec[] = [
  {
    id: 'BASIC',
    name: 'الباقة الأساسية',
    tagline: 'مثالية لفرق السبا الناشئة في مدينة واحدة',
    monthlyPrice: 199,
    maxStaff: 'حتى 5 أخصائيات',
    maxBranches: 'فرع واحد',
    features: [
      'متجر حجز إلكتروني متكامل',
      'ربط Apple Pay ومدى',
      'تقويم المواعيد وتنبيهات SMS',
      'تقارير المبيعات الشهرية',
    ],
  },
  {
    id: 'PRO',
    name: 'الباقة الاحترافية (Pro)',
    tagline: 'الخيار الأفضل للسبا المنزلي المتنامي متعدد الفروع',
    monthlyPrice: 499,
    maxStaff: 'حتى 25 أخصائية',
    maxBranches: 'حتى 5 فروع',
    recommended: true,
    features: [
      'جميع مزايا الباقة الأساسية',
      'حملات وسلاسل واتساب الأعمال',
      'برنامج الولاء وبطاقة Apple Wallet',
      'أكواد التتبع Pixels والمدونة وربط النطاق',
    ],
  },
  {
    id: 'ENTERPRISE',
    name: 'باقة المؤسسات (Enterprise)',
    tagline: 'للعلامات التجارية الكبرى مع تطبيق جوال مخصص',
    monthlyPrice: 999,
    maxStaff: 'عدد غير محدود',
    maxBranches: 'فروع غير محدودة',
    features: [
      'جميع مزايا الباقة الاحترافية',
      'تطبيق جوال خاص iOS و Android بعلامتك',
      'مدير حساب مخصص وأولوية دعم SLA',
      'ربط API مخصص وتقارير مالية متقدمة',
    ],
  },
];

const CARD_BRAND_OPTIONS: SelectOption[] = [
  { value: 'MADA', label: 'بطاقة مدى (mada)' },
  { value: 'VISA', label: 'Visa' },
  { value: 'MASTERCARD', label: 'Mastercard' },
];

export function AdminBillingPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [cycleChoice, setCycleChoice] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [addCardOpen, setAddCardOpen] = useState(false);
  const [cardBrand, setCardBrand] = useState<BillingPaymentMethod['brand']>('MADA');
  const [cardLast4, setCardLast4] = useState('');
  const [cardExpiry, setCardExpiry] = useState('10/29');
  const [cardHolder, setCardHolder] = useState('');

  const [selectedInvoice, setSelectedInvoice] = useState<SubscriptionInvoice | null>(null);

  const billingQuery = useQuery({
    queryKey: ['billing-state'],
    queryFn: async () => {
      const data = await api.getBillingState();
      setCycleChoice(data.billingCycle);
      return data;
    },
  });

  const changePlanMut = useMutation({
    mutationFn: api.changeSubscriptionPlan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing-state'] });
      toast.success('تم تحديث باقة الاشتراك وإصدار الفاتورة الضريبية بنجاح');
    },
  });

  const autoRenewMut = useMutation({
    mutationFn: api.toggleBillingAutoRenew,
    onSuccess: (next) => {
      queryClient.invalidateQueries({ queryKey: ['billing-state'] });
      toast.info(next.autoRenew ? 'تم تفعيل التجديد التلقائي' : 'تم إيقاف التجديد التلقائي');
    },
  });

  const addCardMut = useMutation({
    mutationFn: api.addBillingPaymentMethod,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing-state'] });
      setAddCardOpen(false);
      setCardLast4('');
      setCardHolder('');
      toast.success('تمت إضافة البطاقة وتعيينها كوسيلة دفع افتراضية');
    },
  });

  const setDefaultCardMut = useMutation({
    mutationFn: api.setDefaultBillingPaymentMethod,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing-state'] });
      toast.success('تم تحديث وسيلة الدفع الافتراضية');
    },
  });

  const billing = billingQuery.data;
  const activePlan = PLANS.find((p) => p.id === billing?.planId) ?? PLANS[1];

  const getPlanPrice = (monthly: number) =>
    cycleChoice === 'ANNUAL' ? Math.round(monthly * 12 * 0.8) : monthly;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">الفوترة والاشتراك</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            إدارة باقة منصة ليتس ريلاكس، حدود الاستخدام، وسائل الدفع، والفواتير الضريبية
          </p>
        </div>

        {/* Monthly vs Annual Toggle */}
        <div className="inline-flex items-center p-1 rounded-[10px] bg-[#F3E8EC]/60 border border-[#F3E8EC]">
          <button
            type="button"
            onClick={() => setCycleChoice('MONTHLY')}
            className={cn(
              'px-3.5 py-1.5 rounded-[7px] text-[13px] font-medium transition-all cursor-pointer',
              cycleChoice === 'MONTHLY'
                ? 'bg-white text-[#2B151F] shadow-sm'
                : 'text-[#5A3F4B]'
            )}
          >
            دفع شهري
          </button>
          <button
            type="button"
            onClick={() => setCycleChoice('ANNUAL')}
            className={cn(
              'px-3.5 py-1.5 rounded-[7px] text-[13px] font-medium transition-all cursor-pointer',
              cycleChoice === 'ANNUAL'
                ? 'bg-white text-[#CF3A69] shadow-sm'
                : 'text-[#5A3F4B]'
            )}
          >
            دفع سنوي (خصم 20%)
          </button>
        </div>
      </div>

      {/* Current Subscription Summary & Usage */}
      {billingQuery.isLoading ? (
        <Skeleton className="h-[150px] rounded-[16px]" />
      ) : (
        <Card className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#F3E8EC]">
            <div className="flex items-start gap-3.5">
              <span className="w-11 h-11 rounded-[12px] bg-[#CF3A69] text-white flex items-center justify-center shrink-0">
                <Crown className="w-5 h-5" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[18px] font-bold text-[#2B151F]">
                    {activePlan?.name}
                  </h2>
                  <Badge variant="success">نشطة</Badge>
                </div>
                <div className="text-[12.5px] text-[#8E717D] mt-1 tabular-nums">
                  <span>تاريخ التجديد القادم: {billing?.nextRenewalDate}</span>
                  <span aria-hidden="true"> · </span>
                  <span>
                    دورة الفوترة: {billing?.billingCycle === 'ANNUAL' ? 'سنوية' : 'شهرية'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[13px] font-medium text-[#2B151F]">التجديد التلقائي</span>
              <Switch
                checked={Boolean(billing?.autoRenew)}
                onChange={(next) => autoRenewMut.mutate(next)}
              />
            </div>
          </div>

          {/* Usage Quotas */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-5">
            <div>
              <div className="flex justify-between text-[12.5px] mb-1.5 tabular-nums">
                <span className="text-[#5A3F4B]">الأخصائيات المسجلات</span>
                <strong className="text-[#2B151F]">8 / {activePlan?.id === 'BASIC' ? '5' : activePlan?.id === 'PRO' ? '25' : '∞'}</strong>
              </div>
              <div className="h-2 rounded-full bg-[#F3E8EC] overflow-hidden">
                <div className="h-full rounded-full bg-[#CF3A69] w-[32%]" />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[12.5px] mb-1.5 tabular-nums">
                <span className="text-[#5A3F4B]">الفروع النشطة</span>
                <strong className="text-[#2B151F]">4 / {activePlan?.id === 'BASIC' ? '1' : activePlan?.id === 'PRO' ? '5' : '∞'}</strong>
              </div>
              <div className="h-2 rounded-full bg-[#F3E8EC] overflow-hidden">
                <div className="h-full rounded-full bg-[#10B981] w-[80%]" />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[12.5px] mb-1.5 tabular-nums">
                <span className="text-[#5A3F4B]">رصيد محادثات الخدمة المجانية</span>
                <strong className="text-[#2B151F]">742 / 1,000</strong>
              </div>
              <div className="h-2 rounded-full bg-[#F3E8EC] overflow-hidden">
                <div className="h-full rounded-full bg-[#3B82F6] w-[74%]" />
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Plans Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {PLANS.map((plan) => {
          const isCurrent = billing?.planId === plan.id && billing.billingCycle === cycleChoice;
          const displayPrice = getPlanPrice(plan.monthlyPrice);

          return (
            <Card
              key={plan.id}
              className={cn(
                'p-6 flex flex-col justify-between gap-5',
                plan.recommended && 'border-[#CF3A69] ring-1 ring-[#CF3A69]/20'
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[16.5px] font-bold text-[#2B151F]">{plan.name}</h3>
                  {plan.recommended && <Badge variant="rose">الأكثر طلباً</Badge>}
                </div>
                <p className="text-[12.5px] text-[#8E717D] mt-1">{plan.tagline}</p>

                <div className="mt-4 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-[28px] font-bold text-[#2B151F]">
                    {formatCurrency(displayPrice)}
                  </span>
                  <span className="text-[12.5px] text-[#8E717D]">
                    / {cycleChoice === 'ANNUAL' ? 'سنوياً' : 'شهرياً'}
                  </span>
                </div>

                <div className="mt-3 text-[12px] text-[#5A3F4B] flex items-center gap-2">
                  <span>{plan.maxStaff}</span>
                  <span aria-hidden="true">·</span>
                  <span>{plan.maxBranches}</span>
                </div>

                <ul className="mt-4 pt-4 border-t border-[#F3E8EC] space-y-2.5">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-[13px] text-[#2B151F]">
                      <Check className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Button
                variant={isCurrent ? 'secondary' : 'primary'}
                disabled={isCurrent}
                loading={changePlanMut.isPending}
                onClick={() =>
                  changePlanMut.mutate({ planId: plan.id, billingCycle: cycleChoice })
                }
              >
                {isCurrent ? 'باقتك الحالية' : 'اختيار هذه الباقة'}
              </Button>
            </Card>
          );
        })}
      </div>

      {/* Payment Methods & Invoices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Saved Payment Methods */}
        <Card className="lg:col-span-5 p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#F3E8EC]">
            <div className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#CF3A69]" />
              <h2 className="text-[15.5px] font-bold text-[#2B151F]">طرق الدفع المحفوظة</h2>
            </div>
            <Button
              size="sm"
              variant="secondary"
              iconStart={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setAddCardOpen(true)}
            >
              إضافة بطاقة
            </Button>
          </div>

          <div className="space-y-3">
            {(billing?.paymentMethods ?? []).map((pm) => (
              <div
                key={pm.id}
                className={cn(
                  'p-3.5 rounded-[12px] border flex items-center justify-between gap-3',
                  pm.isDefault ? 'bg-[#FFF9FA] border-[#CF3A69]' : 'bg-white border-[#F3E8EC]'
                )}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-bold text-[#2B151F] tabular-nums" dir="ltr">
                      {pm.brand} •••• {pm.last4}
                    </span>
                    {pm.isDefault && <Badge variant="rose">الافتراضية</Badge>}
                  </div>
                  <div className="text-[12px] text-[#8E717D] mt-0.5 tabular-nums">
                    {pm.holderName} · تنتهي في {pm.expiry}
                  </div>
                </div>

                {!pm.isDefault && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDefaultCardMut.mutate(pm.id)}
                  >
                    تعيين كافتراضية
                  </Button>
                )}
              </div>
            ))}
          </div>
        </Card>

        {/* Invoices Table */}
        <Card className="lg:col-span-7 p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#F3E8EC]">
            <FileSpreadsheet className="w-5 h-5 text-[#CF3A69]" />
            <h2 className="text-[15.5px] font-bold text-[#2B151F]">سجل فواتير الاشتراك</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-start text-[13px]">
              <thead>
                <tr className="border-b border-[#F3E8EC] text-[#8E717D] text-[12px]">
                  <th className="py-2.5 px-2 text-start font-medium">رقم الفاتورة</th>
                  <th className="py-2.5 px-2 text-start font-medium">التفاصيل</th>
                  <th className="py-2.5 px-2 text-start font-medium">التاريخ</th>
                  <th className="py-2.5 px-2 text-start font-medium">الإجمالي</th>
                  <th className="py-2.5 px-2 text-start font-medium">الحالة</th>
                  <th className="py-2.5 px-2 text-end font-medium">عرض</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3E8EC]">
                {(billing?.invoices ?? []).map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#FFF9FA]">
                    <td className="py-3 px-2 font-bold text-[#CF3A69] tabular-nums" dir="ltr">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 px-2 text-[#2B151F]">{inv.description}</td>
                    <td className="py-3 px-2 text-[#8E717D] tabular-nums" dir="ltr">
                      {inv.date}
                    </td>
                    <td className="py-3 px-2 font-bold text-[#2B151F] tabular-nums">
                      {formatCurrency(inv.totalSar)}
                    </td>
                    <td className="py-3 px-2">
                      <Badge variant={inv.status === 'PAID' ? 'success' : 'warning'}>
                        {inv.status === 'PAID' ? 'مدفوعة' : 'معلقة'}
                      </Badge>
                    </td>
                    <td className="py-3 px-2 text-end">
                      <Button
                        size="sm"
                        variant="ghost"
                        iconStart={<Receipt className="w-4 h-4" />}
                        onClick={() => setSelectedInvoice(inv)}
                      >
                        الفاتورة
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Add Card Modal */}
      <Modal
        open={addCardOpen}
        onClose={() => setAddCardOpen(false)}
        title="إضافة بطاقة دفع جديدة"
        subtitle="بيانات الدفع مشفرة ومحمية وفق معايير PCI-DSS"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddCardOpen(false)}>
              إلغاء
            </Button>
            <Button
              loading={addCardMut.isPending}
              onClick={() => {
                const digits = cardLast4.replace(/\D/g, '');
                if (digits.length < 4 || !cardHolder.trim()) {
                  toast.error('يرجى إدخال آخر 4 أرقام واسم حاملة البطاقة');
                  return;
                }
                addCardMut.mutate({
                  brand: cardBrand,
                  last4: digits.slice(-4),
                  expiry: cardExpiry || '12/29',
                  holderName: cardHolder.trim(),
                });
              }}
            >
              حفظ البطاقة
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="نوع البطاقة"
            value={cardBrand}
            onChange={(val) => {
              if (val === 'MADA' || val === 'VISA' || val === 'MASTERCARD') {
                setCardBrand(val);
              }
            }}
            options={CARD_BRAND_OPTIONS}
          />
          <Input
            label="الاسم المطبوع على البطاقة"
            requiredMark
            value={cardHolder}
            onChange={(e) => setCardHolder(e.target.value)}
            placeholder="ليان السديري"
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="آخر 4 أرقام"
              requiredMark
              maxLength={4}
              value={cardLast4}
              onChange={(e) => setCardLast4(e.target.value)}
              placeholder="5512"
              dir="ltr"
            />
            <Input
              label="تاريخ الانتهاء"
              value={cardExpiry}
              onChange={(e) => setCardExpiry(e.target.value)}
              placeholder="10/29"
              dir="ltr"
            />
          </div>
        </div>
      </Modal>

      {/* Invoice Receipt Modal */}
      <Modal
        open={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        title={selectedInvoice ? `فاتورة ضريبية ${selectedInvoice.invoiceNumber}` : undefined}
        size="md"
        footer={
          <Button onClick={() => setSelectedInvoice(null)}>إغلاق</Button>
        }
      >
        {selectedInvoice && (
          <div className="space-y-4">
            <div className="p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-2 text-[13.5px]">
              <div className="flex justify-between">
                <span className="text-[#8E717D]">تاريخ الإصدار:</span>
                <strong className="tabular-nums" dir="ltr">
                  {selectedInvoice.date}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8E717D]">البيان:</span>
                <strong>{selectedInvoice.description}</strong>
              </div>
              <div className="pt-2 border-t border-[#F3E8EC] flex justify-between tabular-nums">
                <span className="text-[#5A3F4B]">المبلغ قبل الضريبة:</span>
                <span>{formatCurrency(selectedInvoice.subtotalSar)}</span>
              </div>
              <div className="flex justify-between tabular-nums">
                <span className="text-[#5A3F4B]">ضريبة القيمة المضافة (15%):</span>
                <span>{formatCurrency(selectedInvoice.vatSar)}</span>
              </div>
              <div className="pt-2 border-t border-[#F3E8EC] flex justify-between text-[15px] font-bold text-[#CF3A69] tabular-nums">
                <span>الإجمالي المدفوع:</span>
                <span>{formatCurrency(selectedInvoice.totalSar)}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[12px] text-[#059669]">
              <ShieldCheck className="w-4 h-4" />
              <span>فاتورة إلكترونية متوافقة مع متطلبات هيئة الزكاة والضريبة والجمارك</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
