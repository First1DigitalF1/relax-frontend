import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Crown,
  Percent,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tag,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { ColorPicker } from '@/src/components/ui/ColorPicker';
import { FileUpload } from '@/src/components/ui/FileUpload';
import { Input } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { RadioGroup } from '@/src/components/ui/RadioGroup';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { Tabs } from '@/src/components/ui/Tabs';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatCurrency, formatNumber } from '@/src/lib/formatters';
import { USE_REAL_API } from '@/src/lib/http';
import { RealCouponsPanel } from '@/src/components/feature/coupons/RealCouponsPanel';
import { RealAutomaticDiscountsPanel } from '@/src/components/feature/offers/RealAutomaticDiscountsPanel';
import { LoyaltySettingsCard } from '@/src/components/feature/loyalty/LoyaltyViews';
import { RealGiftCardsPanel } from '@/src/components/feature/giftcards/RealGiftCardsPanel';

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => `${c}${c}`)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);
  return [
    Number.isNaN(r) ? 0 : r,
    Number.isNaN(g) ? 0 : g,
    Number.isNaN(b) ? 0 : b,
  ];
}

function channelLuminance(c8: number): number {
  const srgb = c8 / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function getRelativeLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex);
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

function getWcagContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

function getWcagGrade(ratio: number): {
  label: string;
  variant: 'success' | 'info' | 'warning' | 'danger';
  passesAA: boolean;
} {
  if (ratio >= 7) {
    return { label: 'AAA ممتاز', variant: 'success', passesAA: true };
  }
  if (ratio >= 4.5) {
    return { label: 'AA متوافق', variant: 'success', passesAA: true };
  }
  if (ratio >= 3) {
    return { label: 'AA نص كبير فقط', variant: 'warning', passesAA: false };
  }
  return { label: 'تباين ضعيف', variant: 'danger', passesAA: false };
}

/**
 * F3/F4: in real-API mode only coupons (GET/POST/PATCH /coupons) and automatic offers (/automatic-discounts) are real;
 * loyalty and the other marketing tools are not shown. Mock mode keeps the existing screen unchanged.
 */
export function AdminMarketingPage() {
  if (USE_REAL_API) {
    return (
      <div className="space-y-6 pb-20">
        <div>
          <h1 className="text-[28px] font-bold text-[#2B151F]">الكوبونات والعروض والولاء</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">استبدال النقاط والمحفظة وباقي أدوات التسويق غير متاحة في نسخة Beta حاليًا.</p>
        </div>
        <section className="space-y-3">
          <h2 className="text-[18px] font-bold text-[#2B151F]">العروض التلقائية</h2>
          <RealAutomaticDiscountsPanel />
        </section>
        <section className="space-y-3">
          <h2 className="text-[18px] font-bold text-[#2B151F]">رموز الخصم (الكوبونات)</h2>
          <RealCouponsPanel />
        </section>
        <section className="space-y-3">
          <h2 className="text-[18px] font-bold text-[#2B151F]">نقاط الولاء</h2>
          <LoyaltySettingsCard />
        </section>
        <section className="space-y-3">
          <h2 className="text-[18px] font-bold text-[#2B151F]">بطاقات الهدايا</h2>
          <RealGiftCardsPanel />
        </section>
      </div>
    );
  }
  return <MockAdminMarketingPage />;
}

function MockAdminMarketingPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('promotions');

  // Coupon modal state
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE');
  const [couponValue, setCouponValue] = useState('15');
  const [couponMaxUsage, setCouponMaxUsage] = useState('200');
  const [couponEndDate, setCouponEndDate] = useState('2026-12-31');

  // Loyalty program rules modal state
  const [programModalOpen, setProgramModalOpen] = useState(false);
  const [pointsPerSarInput, setPointsPerSarInput] = useState('1');
  const [pointValueInput, setPointValueInput] = useState('0.1');
  const [minRedeemInput, setMinRedeemInput] = useState('50');

  // Wallet card designer state
  const [cardPlatform, setCardPlatform] = useState<'APPLE' | 'GOOGLE'>('APPLE');
  const [cardBg, setCardBg] = useState('#2B151F');
  const [cardTextHex, setCardTextHex] = useState('#FFFFFF');
  const [cardAccent, setCardAccent] = useState('#F4D4DE');
  const [cardTitle, setCardTitle] = useState('عضوية ليتس ريلاكس الملكية');
  const [cardLogoName, setCardLogoName] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['marketing'],
    queryFn: () => api.getMarketingData(),
  });

  const { data: settingsData } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.getSettings(),
  });

  const createCoupon = useMutation({
    mutationFn: () =>
      api.createCoupon({
        code: couponCode.trim().toUpperCase(),
        type: couponType,
        value: Number(couponValue) || 10,
        maxUsage: Number(couponMaxUsage) || undefined,
        active: true,
        startDate: '2026-11-01',
        endDate: couponEndDate,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['marketing'] });
      toast.success(`تم إنشاء كود الخصم ${created.code}`);
      setCouponModalOpen(false);
      setCouponCode('');
    },
  });

  const toggleCoupon = useMutation({
    mutationFn: (id: string) => api.toggleCoupon(id),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['marketing'] });
      toast.success(updated.active ? `تم تفعيل الكود ${updated.code}` : `تم إيقاف الكود ${updated.code}`);
    },
  });

  const updateLoyaltyProgram = useMutation({
    mutationFn: (payload: {
      loyaltyPointsPerSar: number;
      loyaltyPointValue: number;
      loyaltyMinRedeem: number;
    }) => api.updateSettings(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
      setProgramModalOpen(false);
      toast.success('تم تحديث قواعد برنامج الولاء بنجاح');
    },
  });

  const promotions = data?.promotions ?? [];
  const coupons = data?.coupons ?? [];
  const loyaltyLog = data?.loyaltyLog ?? [];

  const pointsPerSar = settingsData?.loyaltyPointsPerSar ?? 1;
  const pointValue = settingsData?.loyaltyPointValue ?? 0.1;
  const minRedeem = settingsData?.loyaltyMinRedeem ?? 50;

  const openEditProgramModal = () => {
    setPointsPerSarInput(String(pointsPerSar));
    setPointValueInput(String(pointValue));
    setMinRedeemInput(String(minRedeem));
    setProgramModalOpen(true);
  };

  const handleSaveProgramRules = () => {
    const pps = Math.max(0.1, Number(pointsPerSarInput) || 1);
    const pv = Math.max(0.01, Number(pointValueInput) || 0.1);
    const minR = Math.max(10, Math.round(Number(minRedeemInput) || 50));
    void updateLoyaltyProgram.mutateAsync({
      loyaltyPointsPerSar: pps,
      loyaltyPointValue: pv,
      loyaltyMinRedeem: minR,
    });
  };

  // WCAG Contrast Calculations
  const textContrast = useMemo(
    () => getWcagContrastRatio(cardTextHex, cardBg),
    [cardTextHex, cardBg]
  );
  const accentContrast = useMemo(
    () => getWcagContrastRatio(cardAccent, cardBg),
    [cardAccent, cardBg]
  );
  const textGrade = getWcagGrade(textContrast);
  const accentGrade = getWcagGrade(accentContrast);

  const handleAutoFixContrast = () => {
    const bgLum = getRelativeLuminance(cardBg);
    if (bgLum > 0.35) {
      setCardTextHex('#2B151F');
      setCardAccent('#B02652');
    } else {
      setCardTextHex('#FFFFFF');
      setCardAccent('#F4D4DE');
    }
    toast.success('تم ضبط ألوان النص والتمييز لتحقيق معيار WCAG AA/AAA');
  };

  const previewSampleOrderSar = 500;
  const previewEarnedPoints = Math.round(previewSampleOrderSar * (Number(pointsPerSarInput) || 1));
  const previewRewardSar = Math.round(previewEarnedPoints * (Number(pointValueInput) || 0.1) * 100) / 100;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#2B151F]">التسويق والولاء</h1>
          <p className="text-[13px] text-[#5A3F4B] mt-0.5">
            الحملات الترويجية، أكواد الخصم، تعديل قواعد برنامج الولاء وتصميم بطاقة المحفظة بفحص WCAG
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {tab === 'loyalty' && (
            <Button
              variant="secondary"
              size="md"
              iconStart={<SlidersHorizontal className="w-4 h-4" />}
              onClick={openEditProgramModal}
            >
              تعديل البرنامج
            </Button>
          )}
          <Button
            variant="primary"
            size="md"
            iconStart={<Plus className="w-4 h-4" />}
            onClick={() => setCouponModalOpen(true)}
          >
            كود خصم جديد
          </Button>
        </div>
      </div>

      <Tabs
        activeId={tab}
        onChange={setTab}
        items={[
          { id: 'promotions', label: 'العروض الترويجية', count: promotions.length },
          { id: 'coupons', label: 'أكواد الخصم', count: coupons.length },
          { id: 'loyalty', label: 'برنامج الولاء', count: loyaltyLog.length },
          { id: 'wallet', label: 'مصمم بطاقة المحفظة' },
        ]}
      />

      {isLoading ? (
        <Skeleton className="h-56 w-full rounded-[12px]" />
      ) : tab === 'promotions' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {promotions.map((promo) => (
            <Card key={promo.id} className="flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-[7px] bg-[#F4D4DE]/65 text-[#B02652] text-[12px] font-bold">
                    {promo.discountLabel}
                  </span>
                  <Badge
                    variant={
                      promo.status === 'ACTIVE' ? 'success' : promo.status === 'SCHEDULED' ? 'info' : 'neutral'
                    }
                  >
                    {promo.status === 'ACTIVE' ? 'نشط' : promo.status === 'SCHEDULED' ? 'مجدول' : 'منتهي'}
                  </Badge>
                </div>
                <h3 className="text-[17px] font-bold text-[#2B151F]">{promo.title}</h3>
                <p className="text-[13px] text-[#5A3F4B]">{promo.description}</p>
              </div>

              <div className="pt-3 border-t border-[#F3E8EC] flex items-center justify-between text-[12px] text-[#8E717D] tabular-nums">
                <span>
                  {promo.startDate} — {promo.endDate}
                </span>
                <span className="font-bold text-[#2B151F]">{formatNumber(promo.redemptions)} استخدام</span>
              </div>
            </Card>
          ))}
        </div>
      ) : tab === 'coupons' ? (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead className="bg-[#FFF9FA] border-b border-[#F3E8EC]">
                <tr>
                  <th className="px-4 py-3 text-[12px] font-bold text-[#5A3F4B] text-start">الكود</th>
                  <th className="px-4 py-3 text-[12px] font-bold text-[#5A3F4B] text-start">الخصم</th>
                  <th className="px-4 py-3 text-[12px] font-bold text-[#5A3F4B] text-start">الاستخدام</th>
                  <th className="px-4 py-3 text-[12px] font-bold text-[#5A3F4B] text-start">الصلاحية</th>
                  <th className="px-4 py-3 text-[12px] font-bold text-[#5A3F4B] text-start">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3E8EC]">
                {coupons.map((cpn) => (
                  <tr key={cpn.id} className="hover:bg-[#FFF9FA]/60">
                    <td className="px-4 py-3.5">
                      <span
                        dir="ltr"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] bg-[#FFF9FA] border border-[#F3E8EC] font-bold text-[13px] text-[#CF3A69] tabular-nums"
                      >
                        <Tag className="w-3.5 h-3.5" />
                        {cpn.code}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-bold text-[#2B151F] tabular-nums">
                      {cpn.type === 'PERCENTAGE' ? `${cpn.value}%` : formatCurrency(cpn.value)}
                    </td>
                    <td className="px-4 py-3.5 text-[13px] text-[#5A3F4B] tabular-nums">
                      {formatNumber(cpn.usageCount)} {cpn.maxUsage ? `/ ${formatNumber(cpn.maxUsage)}` : ''}
                    </td>
                    <td className="px-4 py-3.5 text-[12px] text-[#8E717D] tabular-nums">
                      حتى {cpn.endDate}
                    </td>
                    <td className="px-4 py-3.5">
                      <Switch
                        size="sm"
                        checked={cpn.active}
                        onChange={() => void toggleCoupon.mutateAsync(cpn.id)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : tab === 'loyalty' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC]">
            <div>
              <h3 className="text-[15px] font-bold text-[#2B151F]">قواعد برنامج الولاء والمكافآت الحالية</h3>
              <p className="text-[12px] text-[#8E717D] mt-0.5">
                تُطبق هذه القواعد تلقائياً على جميع طلبات العميلات المكتملة واستبدال النقاط
              </p>
            </div>
            <Button
              variant="primary"
              size="sm"
              iconStart={<SlidersHorizontal className="w-3.5 h-3.5" />}
              onClick={openEditProgramModal}
            >
              تعديل البرنامج
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-[10px] bg-[#F4D4DE]/60 text-[#CF3A69] flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[12px] text-[#8E717D]">معدل الكسب</div>
                <div className="text-[16px] font-bold text-[#2B151F] tabular-nums">
                  {formatNumber(pointsPerSar)} نقطة لكل 1 ر.س
                </div>
              </div>
            </Card>
            <Card className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-[10px] bg-[#D1FAE5]/70 text-[#10B981] flex items-center justify-center shrink-0">
                <Percent className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[12px] text-[#8E717D]">قيمة النقطة عند الاستبدال</div>
                <div className="text-[16px] font-bold text-[#2B151F] tabular-nums">
                  {pointValue.toFixed(2)} ر.س لكل نقطة
                </div>
              </div>
            </Card>
            <Card className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-[10px] bg-[#DBEAFE]/70 text-[#3B82F6] flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[12px] text-[#8E717D]">الحد الأدنى للاستبدال</div>
                <div className="text-[16px] font-bold text-[#2B151F] tabular-nums">
                  {formatNumber(minRedeem)} نقطة
                </div>
              </div>
            </Card>
          </div>

          <Card padding="none" className="overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#F3E8EC] bg-[#FEFCFD] font-bold text-[15px] text-[#2B151F]">
              سجل حركات النقاط الأخير
            </div>
            <div className="divide-y divide-[#F3E8EC]">
              {loyaltyLog.map((item) => (
                <div key={item.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-bold text-[14px] text-[#2B151F]">{item.clientName}</div>
                    <div className="text-[12px] text-[#8E717D]">
                      {item.description} · {item.createdAt}
                    </div>
                  </div>
                  <Badge variant={item.type === 'EARNED' ? 'success' : item.type === 'REDEEMED' ? 'rose' : 'neutral'}>
                    {item.type === 'EARNED' ? `+${item.points}` : `-${item.points}`} نقطة
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Card className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-[17px] font-bold text-[#2B151F]">تخصيص بطاقة الولاء الرقمية</h3>
              <Tabs
                variant="segment"
                activeId={cardPlatform}
                onChange={(v) => setCardPlatform(v === 'GOOGLE' ? 'GOOGLE' : 'APPLE')}
                items={[
                  { id: 'APPLE', label: 'Apple Wallet', icon: <Smartphone className="w-3.5 h-3.5" /> },
                  { id: 'GOOGLE', label: 'Google Wallet', icon: <Wallet className="w-3.5 h-3.5" /> },
                ]}
              />
            </div>

            <Input
              label="عنوان البطاقة"
              value={cardTitle}
              onChange={(e) => setCardTitle(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <ColorPicker label="لون خلفية البطاقة" value={cardBg} onChange={setCardBg} />
              <ColorPicker
                label="لون النص الأساسي"
                value={cardTextHex}
                onChange={setCardTextHex}
                swatches={['#FFFFFF', '#FFF9FA', '#2B151F', '#111827', '#F4D4DE']}
              />
              <ColorPicker
                label="لون التمييز والأيقونات"
                value={cardAccent}
                onChange={setCardAccent}
                swatches={['#F4D4DE', '#CF3A69', '#E5B869', '#FFFFFF', '#B02652']}
              />
            </div>

            {/* WCAG 2.1 Color Contrast Checker Panel */}
            <div className="p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#CF3A69]" />
                  <span className="text-[14px] font-bold text-[#2B151F]">
                    فحص تباين الألوان (WCAG 2.1)
                  </span>
                </div>
                {(!textGrade.passesAA || !accentGrade.passesAA) && (
                  <Button
                    size="sm"
                    variant="secondary"
                    iconStart={<Sparkles className="w-3.5 h-3.5" />}
                    onClick={handleAutoFixContrast}
                  >
                    ضبط تلقائي متوافق
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-[10px] bg-white border border-[#F3E8EC] flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-[#8E717D]">تباين النص مع الخلفية</div>
                    <div dir="ltr" className="text-[16px] font-bold text-[#2B151F] tabular-nums mt-0.5">
                      {textContrast} : 1
                    </div>
                  </div>
                  <Badge variant={textGrade.variant}>{textGrade.label}</Badge>
                </div>

                <div className="p-3 rounded-[10px] bg-white border border-[#F3E8EC] flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-[#8E717D]">تباين التمييز مع الخلفية</div>
                    <div dir="ltr" className="text-[16px] font-bold text-[#2B151F] tabular-nums mt-0.5">
                      {accentContrast} : 1
                    </div>
                  </div>
                  <Badge variant={accentGrade.variant}>{accentGrade.label}</Badge>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[12px]">
                {textGrade.passesAA && accentGrade.passesAA ? (
                  <span className="inline-flex items-center gap-1.5 text-[#065F46] font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>البطاقة متوافقة مع معايير القراءة والوضوح في شاشات الجوال.</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#92400E] font-medium">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>النسبة أقل من 4.5:1 — يُنصح باستخدام زر الضبط التلقائي لرفع وضوح النص.</span>
                  </span>
                )}
              </div>
            </div>

            <FileUpload
              label="شعار البطاقة (اختياري)"
              value={cardLogoName}
              onFileSelect={setCardLogoName}
            />

            <div className="flex justify-end">
              <Button
                variant="primary"
                onClick={() => toast.success('تم حفظ تصميم بطاقة الولاء وإتاحته للعميلات')}
              >
                حفظ التصميم
              </Button>
            </div>
          </Card>

          {/* Live Wallet Card Preview */}
          <div className="lg:col-span-5 flex flex-col items-center gap-3">
            <div
              className="w-full max-w-[350px] rounded-[22px] p-6 shadow-[0_24px_48px_rgba(43,21,31,0.22)] transition-colors duration-200 space-y-6"
              style={{ backgroundColor: cardBg, color: cardTextHex }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-10 h-10 rounded-[10px] flex items-center justify-center"
                    style={{ backgroundColor: cardAccent, color: cardBg }}
                  >
                    <Crown className="w-5 h-5" />
                  </span>
                  <div>
                    <div className="text-[14px] font-bold">{cardTitle}</div>
                    <div className="text-[11px] opacity-80">
                      {cardPlatform === 'APPLE' ? 'Apple Wallet Pass' : 'Google Wallet Pass'}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-[6px] border border-current/25">
                  VIP
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-current/15">
                <div>
                  <div className="text-[11px] opacity-75">العميلة</div>
                  <div className="text-[15px] font-bold mt-0.5">نورة العتيبي</div>
                </div>
                <div className="text-end">
                  <div className="text-[11px] opacity-75">رصيد النقاط</div>
                  <div className="text-[20px] font-bold tabular-nums" style={{ color: cardAccent }}>
                    480 نقطة
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-[12px] p-3 flex items-center justify-between text-[#2B151F]">
                <div className="text-[11px] font-medium text-[#5A3F4B]">
                  امسحي الرمز عند استلام الجلسة
                  <div className="font-bold text-[#2B151F] mt-0.5 tabular-nums">LR-VIP-8492</div>
                </div>
                <div className="w-12 h-12 rounded-[8px] bg-[#2B151F] grid grid-cols-3 gap-0.5 p-1.5">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <span
                      key={idx}
                      className={idx % 2 === 0 ? 'bg-white rounded-[1px]' : 'bg-transparent'}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="text-[12px] text-[#8E717D] text-center">
              نسبة تباين النص الحالية:{' '}
              <strong className="text-[#2B151F] tabular-nums" dir="ltr">
                {textContrast}:1
              </strong>{' '}
              ({textGrade.label})
            </div>
          </div>
        </div>
      )}

      {/* Edit Loyalty Program Rules Modal */}
      <Modal
        open={programModalOpen}
        onClose={() => setProgramModalOpen(false)}
        title="تعديل برنامج الولاء"
        subtitle="تحديث قواعد احتساب النقاط وقيمتها عند الاستبدال لجميع العميلات"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setProgramModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              variant="primary"
              loading={updateLoyaltyProgram.isPending}
              onClick={handleSaveProgramRules}
            >
              حفظ قواعد البرنامج
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            variant="number"
            label="معدل كسب النقاط (لكل 1 ر.س إنفاق)"
            min={0.1}
            step="0.5"
            value={pointsPerSarInput}
            onChange={(e) => setPointsPerSarInput(e.target.value)}
            hint="مثال: 1 يعني أن كل 1 ر.س يمنح العميلة نقطة واحدة"
          />
          <Input
            variant="number"
            label="قيمة النقطة الواحدة عند الاستبدال (بالريال)"
            min={0.01}
            step="0.05"
            value={pointValueInput}
            onChange={(e) => setPointValueInput(e.target.value)}
            hint="مثال: 0.10 ر.س تعني أن 100 نقطة تساوي خصم 10 ر.س"
          />
          <Input
            variant="number"
            label="الحد الأدنى للاستبدال (نقطة)"
            min={10}
            step="10"
            value={minRedeemInput}
            onChange={(e) => setMinRedeemInput(e.target.value)}
          />

          <div className="p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-1">
            <div className="text-[12px] font-bold text-[#CF3A69]">معاينة احتساب المكافأة</div>
            <p className="text-[13px] text-[#2B151F] leading-relaxed tabular-nums">
              عند طلب جلسة بقيمة <strong>{formatCurrency(previewSampleOrderSar)}</strong>، تكسب العميلة{' '}
              <strong>{formatNumber(previewEarnedPoints)} نقطة</strong> بقيمة خصم{' '}
              <strong>{formatCurrency(previewRewardSar)}</strong>.
            </p>
          </div>
        </div>
      </Modal>

      {/* Create Coupon Modal */}
      <Modal
        open={couponModalOpen}
        onClose={() => setCouponModalOpen(false)}
        title="إنشاء كود خصم جديد"
        size="sm"
        hasUnsavedChanges={Boolean(couponCode)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCouponModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              variant="primary"
              loading={createCoupon.isPending}
              onClick={() => {
                if (!couponCode.trim()) {
                  toast.error('يرجى إدخال رمز الكوبون');
                  return;
                }
                void createCoupon.mutateAsync();
              }}
            >
              إنشاء الكود
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="رمز الكوبون"
            requiredMark
            dir="ltr"
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
            placeholder="RELAX25"
          />
          <RadioGroup
            label="نوع الخصم"
            value={couponType}
            onChange={(val) => setCouponType(val === 'FIXED' ? 'FIXED' : 'PERCENTAGE')}
            options={[
              { value: 'PERCENTAGE', label: 'نسبة مئوية (%)' },
              { value: 'FIXED', label: 'مبلغ ثابت (ر.س)' },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              variant="number"
              label={couponType === 'PERCENTAGE' ? 'نسبة الخصم %' : 'قيمة الخصم (ر.س)'}
              value={couponValue}
              onChange={(e) => setCouponValue(e.target.value)}
            />
            <Input
              variant="number"
              label="الحد الأقصى للاستخدام"
              value={couponMaxUsage}
              onChange={(e) => setCouponMaxUsage(e.target.value)}
            />
          </div>
          <Input
            type="date"
            label="تاريخ الانتهاء"
            value={couponEndDate}
            onChange={(e) => setCouponEndDate(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
