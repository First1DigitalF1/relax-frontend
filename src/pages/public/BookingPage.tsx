import { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Gift, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CART_STATUS_LABELS,
  lineToConsumeAfterBooking,
  selectBookingLine,
  type BookingLineReason,
  type CartLineStatus,
} from '@/src/components/feature/cart/cartLines';
import {
  PACKAGE_BOOKING_CONTACT_LABEL,
  PACKAGE_BOOKING_CONTACT_PATH,
  PACKAGE_BOOKING_UNAVAILABLE_LABEL,
} from '@/src/components/feature/packages/packages';
import { AlertBanner } from '@/src/components/ui/AlertBanner';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { DatePicker } from '@/src/components/ui/DatePicker';
import { Input, Textarea } from '@/src/components/ui/Input';
import { RadioGroup } from '@/src/components/ui/RadioGroup';
import { Select } from '@/src/components/ui/Select';
import { Switch } from '@/src/components/ui/Switch';
import { TimePicker } from '@/src/components/ui/TimePicker';
import { useReconciledCart } from '@/src/hooks/useCart';
import { useCities } from '@/src/hooks/useCities';
import { usePublicServices } from '@/src/hooks/useServices';
import { useStaff } from '@/src/hooks/useStaff';
import { useToast } from '@/src/hooks/useToast';
import { api, ORDER_CREATION_AVAILABLE } from '@/src/lib/api';
import { playSoftChime, triggerLuxuryConfetti } from '@/src/lib/celebrations';
import { formatDuration, formatTime12h } from '@/src/lib/formatters';
import { bookingTotals } from '@/src/lib/orderTotals';
import { RealBookingFlow } from '@/src/components/feature/booking/RealBookingFlow';
import { USE_REAL_API } from '@/src/lib/http';
import { formatPrice } from '@/src/lib/pricing';
import { cn } from '@/src/lib/utils';
import { useCartStore } from '@/src/stores/cartStore';
import type { Booking, Order } from '@/src/types/domain';

const STEPS = [
  { id: 1, title: 'اختيار الجلسة' },
  { id: 2, title: 'المدينة والعنوان' },
  { id: 3, title: 'الموعد والأخصائية' },
  { id: 4, title: 'التأكيد والدفع' },
];

/** S7-3: the service + add-ons being booked, and the cart line they came from (null = not from the cart). */
interface Selection {
  serviceId: string | null;
  addonIds: string[];
  lineId: string | null;
}
interface StartChoice extends Selection {
  reason: BookingLineReason;
  unavailableStatus?: CartLineStatus;
}

function unavailableStartLabel(status: CartLineStatus | undefined): string {
  if (status === 'PACKAGE_NOT_BOOKABLE') return PACKAGE_BOOKING_UNAVAILABLE_LABEL;
  if (status === 'SERVICE_UNAVAILABLE' || status === 'ADDON_UNAVAILABLE' || status === 'INVALID') {
    return CART_STATUS_LABELS[status];
  }
  return CART_STATUS_LABELS.SERVICE_UNAVAILABLE;
}

/** P8: real-API mode books through availability + POST /bookings; mock mode keeps the existing page unchanged. */
export function BookingPage() {
  return USE_REAL_API ? <RealBookingFlow /> : <MockBookingPage />;
}

function MockBookingPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { data: services = [] } = usePublicServices();
  const { data: citiesData } = useCities();
  const { data: staff = [] } = useStaff();
  const { items: cartItems, completeServiceBooking } = useCartStore();
  // S4: packages cannot be booked yet; they stay in the cart and are listed in a notice below.
  const cartPackages = cartItems.filter((i) => i.type === 'PACKAGE');

  // Storefront: active cities, and active branches of active cities only (the API already does this for visitors;
  // this also covers mock mode and an admin browsing the storefront).
  const cities = (citiesData?.cities ?? []).filter((c) => c.active);
  const branches = (citiesData?.branches ?? []).filter((b) => b.active && cities.some((c) => c.id === b.cityId));

  const [step, setStep] = useState(1);

  // S7-3: which cart line the booking starts from. `?line=` is only a selector, matched against the current cart and
  // the current reconciliation (prices and add-ons always come from the catalog). The choice is made once, when the
  // services list is confirmed, and then frozen so later cart changes never switch the booking silently. There is no
  // default service: without a bookable line the customer chooses one.
  const [searchParams] = useSearchParams();
  const requestedLineId = searchParams.get('line');
  const reconciledCart = useReconciledCart();
  const [startChoice, setStartChoice] = useState<StartChoice | null>(null);
  if (startChoice === null && reconciledCart.servicesState === 'ready') {
    const picked = selectBookingLine(reconciledCart.lines, requestedLineId);
    setStartChoice({
      reason: picked.reason,
      unavailableStatus: picked.unavailableStatus,
      serviceId: picked.line?.item.itemId ?? null,
      addonIds: (picked.line?.item.addons ?? []).map((a) => a.id),
      lineId: picked.line?.item.id ?? null,
    });
  }
  // Once the customer changes the service or add-ons, their own selection replaces the starting one.
  const [manualSelection, setManualSelection] = useState<Selection | null>(null);
  const selection: Selection = manualSelection ?? startChoice ?? { serviceId: null, addonIds: [], lineId: null };
  const selectedServiceId = selection.serviceId;
  const selectedAddonIds = selection.addonIds;
  const [cityId, setCityId] = useState('city-riyadh');
  const [district, setDistrict] = useState('حي النرجس');
  const [street, setStreet] = useState('شارع ريحانة بنت زيد، فيلا 14');
  const [isGift, setIsGift] = useState(false);
  const [giftName, setGiftName] = useState('');
  const [giftPhone, setGiftPhone] = useState('');
  const [giftMsg, setGiftMsg] = useState('');

  const [date, setDate] = useState('2026-11-17');
  const [time, setTime] = useState('16:00');
  const [staffId, setStaffId] = useState('staff-mariam');

  const [clientName, setClientName] = useState('نورة القحطاني');
  const [clientPhone, setClientPhone] = useState('0501234567');
  const [paymentMethod, setPaymentMethod] = useState<'APPLE_PAY' | 'MADA' | 'CASH' | 'BANK_TRANSFER'>('APPLE_PAY');
  const [couponCode, setCouponCode] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [confirmedResult, setConfirmedResult] = useState<{ order: Order; booking: Booking } | null>(null);

  // Never a substitute: an id that is not in the current public list means "no service selected".
  const service = selectedServiceId === null ? undefined : services.find((s) => s.id === selectedServiceId);
  const activeCity = cities.find((c) => c.id === cityId) ?? cities[0];
  // Only a branch of the selected city; never another city's branch.
  const matchingBranch = activeCity ? branches.find((b) => b.cityId === activeCity.id) : undefined;
  const cityUnavailable = !activeCity || !matchingBranch;
  const selectedStaff = staff.find((st) => st.id === staffId) ?? staff[0];

  // S7-3: one shared calculation with the mock storefront order (lib/orderTotals): current catalog prices, coupon on
  // service + add-ons only, delivery fee added after the discount. Without a selected service nothing is priced.
  const selectedAddons = service?.addons.filter((a) => selectedAddonIds.includes(a.id)) ?? [];
  const totals = bookingTotals({
    servicePrice: service?.price ?? 0,
    addonPrices: selectedAddons.map((a) => a.price),
    deliveryFee: service ? (activeCity?.deliveryFee ?? 0) : 0,
    couponCode,
  });
  const addonsTotal = selectedAddons.reduce((sum, a) => sum + a.price, 0);
  const couponDiscount = totals.couponDiscount;
  const deliveryFee = totals.deliveryFee;
  const finalTotal = totals.total;

  const handleConfirmBooking = async () => {
    // S3 (D1): real-API mode has no order API yet. Stop before any mock client/order is created or success is shown.
    if (!ORDER_CREATION_AVAILABLE) {
      toast.error('الحجز الإلكتروني غير متاح حالياً، تواصلي معنا لإتمام الحجز');
      return;
    }
    // S7-3: book only against a confirmed catalog. While the services list is loading or its last request failed
    // (older cached data may include deactivated services), stop before any client/order is created or the cart changes.
    if (reconciledCart.servicesState !== 'ready') {
      toast.error('تعذّر التحقق من الخدمات والأسعار الحالية، يرجى المحاولة مرة أخرى');
      return;
    }
    if (!clientName.trim() || clientPhone.trim().length < 9) {
      toast.error('يرجى إدخال الاسم ورقم الجوال بشكل صحيح');
      return;
    }
    if (!service) {
      toast.error('يرجى اختيار خدمة أولاً');
      setStep(1);
      return;
    }
    if (!activeCity || !matchingBranch) {
      toast.error('الحجز غير متاح حالياً في المدينة المختارة، اختاري مدينة أخرى');
      setStep(2);
      return;
    }
    if (!selectedStaff) return;

    setSubmitting(true);
    try {
      const client = await api.createClient({
        firstName: clientName.split(' ')[0] ?? clientName,
        lastName: clientName.split(' ').slice(1).join(' ') || 'السعودية',
        phone: clientPhone,
        type: 'INDIVIDUAL',
        tags: ['جديدة'],
        isSaudi: true,
        cityId: activeCity.id,
        address: `${activeCity?.nameAr ?? 'الرياض'}، ${district}، ${street}`,
      });

      const res = await api.createOrder({
        clientId: client.id,
        branchId: matchingBranch.id,
        serviceId: service.id,
        staffId: selectedStaff.id,
        date,
        startTime: time,
        addonIds: selectedAddonIds,
        couponCode: couponCode.trim() || undefined,
        deliveryFee, // S7-3: the same fee shown in the summary is part of the order total
        isGift,
        giftDetails: isGift
          ? {
              recipientName: giftName || 'ضيفة مميزة',
              recipientPhone: giftPhone || '0500000000',
              recipientAddress: `${district}، ${street}`,
              message: giftMsg,
              sendMode: 'NOW',
            }
          : undefined,
        notes,
        recordPaymentNow: paymentMethod !== 'CASH',
        source: 'STOREFRONT',
        addressOverride: `${activeCity?.nameAr ?? 'الرياض'}، ${district}، ${street}`,
      });

      // S7-3: consume one unit of the selected cart line only, and only if what was booked is still exactly that line's
      // variant. Packages and all other lines are kept; on failure (catch below) the cart is not touched.
      const lineToConsume = lineToConsumeAfterBooking(
        useCartStore.getState().items,
        selection.lineId,
        service.id,
        selectedAddonIds
      );
      if (lineToConsume) completeServiceBooking(lineToConsume);
      setConfirmedResult(res);
      triggerLuxuryConfetti();
      playSoftChime();
    } catch {
      toast.error('تعذر إتمام الحجز حالياً، يرجى المحاولة مرة أخرى');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedResult) {
    return (
      <div className="max-w-[760px] mx-auto px-4 sm:px-6 py-16">
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.34, 1.56, 0.64, 1] }}
        >
          <Card variant="feature" padding="featured" className="text-center space-y-6">
            <div className="w-20 h-20 rounded-full bg-[#D1FAE5] text-[#10B981] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" strokeWidth={1.75} />
            </div>

            <div className="space-y-2">
              <div className="text-[13px] font-medium text-[#CF3A69]">
                رقم الحجز {confirmedResult.booking.bookingNumber}
              </div>
              <h1 className="text-[34px] font-bold text-[#2B151F]">تم الحجز بنجاح</h1>
              <p className="text-[15px] text-[#5A3F4B] max-w-[460px] mx-auto">
                أهلاً {confirmedResult.booking.clientName}، تم تأكيد موعد جلستك وسنرسل لكِ رسالة تذكير عبر واتساب قبل الموعد بساعة.
              </p>
            </div>

            <div className="p-5 rounded-[14px] bg-[#FFF9FA] border border-[#F3E8EC] text-start grid grid-cols-1 sm:grid-cols-2 gap-4 text-[14px]">
              <div>
                <div className="text-[12px] text-[#8E717D]">الجلسة المختارة</div>
                <div className="font-bold text-[#2B151F] mt-0.5">{confirmedResult.booking.serviceName}</div>
              </div>
              <div>
                <div className="text-[12px] text-[#8E717D]">الأخصائية</div>
                <div className="font-bold text-[#2B151F] mt-0.5">{confirmedResult.booking.staffName}</div>
              </div>
              <div>
                <div className="text-[12px] text-[#8E717D]">الموعد</div>
                <div className="font-bold text-[#2B151F] mt-0.5 tabular-nums">
                  {confirmedResult.booking.date} · {formatTime12h(confirmedResult.booking.startTime)}
                </div>
              </div>
              <div>
                <div className="text-[12px] text-[#8E717D]">الإجمالي</div>
                <div className="font-bold text-[#CF3A69] mt-0.5 tabular-nums">
                  {formatPrice(confirmedResult.order.total)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button variant="primary" size="lg" onClick={() => navigate('/client/bookings')}>
                متابعة حجوزاتي
              </Button>
              <Button variant="secondary" size="lg" onClick={() => navigate('/')}>
                العودة للرئيسية
              </Button>
            </div>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <h1 className="text-[32px] font-bold text-[#2B151F]">احجزي جلستك المنزلية</h1>
        <p className="text-[15px] text-[#5A3F4B] mt-1">أربع خطوات بسيطة تفصلكِ عن لحظات من الاسترخاء الملكي</p>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {STEPS.map((s) => {
          const active = s.id === step;
          const done = s.id < step;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => s.id < step && setStep(s.id)}
              className={cn(
                'p-3.5 rounded-[12px] border text-start transition-all cursor-pointer flex items-center gap-3',
                active
                  ? 'border-[#CF3A69] bg-white shadow-[0_4px_12px_rgba(207,58,105,0.1)]'
                  : done
                    ? 'border-[#10B981]/40 bg-[#D1FAE5]/20'
                    : 'border-[#F3E8EC] bg-white/60 text-[#8E717D]'
              )}
            >
              <span
                className={cn(
                  'w-7 h-7 rounded-full text-[13px] font-bold flex items-center justify-center shrink-0 tabular-nums',
                  active
                    ? 'bg-[#CF3A69] text-white'
                    : done
                      ? 'bg-[#10B981] text-white'
                      : 'bg-[#F3E8EC] text-[#5A3F4B]'
                )}
              >
                {s.id}
              </span>
              <span className="text-[13px] font-bold text-[#2B151F] truncate">{s.title}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8">
          <Card className="space-y-6">
            {!ORDER_CREATION_AVAILABLE && (
              <AlertBanner variant="warning" title="الحجز الإلكتروني غير متاح حالياً">
                نعمل على تفعيل الحجز عبر الموقع قريباً. يمكنكِ تصفح الخدمات والأسعار الآن، وللحجز تواصلي معنا عبر صفحة
                «تواصل معنا».
              </AlertBanner>
            )}
            {cartPackages.length > 0 && (
              <AlertBanner variant="info" title={PACKAGE_BOOKING_UNAVAILABLE_LABEL}>
                الباقات في سلتك ({cartPackages.map((p) => p.name).join('، ')}) لا تُضمَّن في هذا الحجز، وستبقى محفوظة في
                السلة.{' '}
                <Link to={PACKAGE_BOOKING_CONTACT_PATH} className="font-bold underline underline-offset-2">
                  {PACKAGE_BOOKING_CONTACT_LABEL}
                </Link>
              </AlertBanner>
            )}
            {step === 1 && (
              <div className="space-y-5">
                <h2 className="text-[20px] font-bold text-[#2B151F]">اختاري الخدمة والإضافات</h2>
                {startChoice?.reason === 'LINE_MISSING' && (
                  <AlertBanner variant="warning" title="لم نجد هذا العنصر في سلتك">
                    ربما حُجز أو حُذف من السلة. اختاري الخدمة التي تريدينها من القائمة.
                  </AlertBanner>
                )}
                {startChoice?.reason === 'LINE_UNAVAILABLE' && (
                  <AlertBanner variant="warning" title="العنصر المحدد من السلة غير متاح للحجز حالياً">
                    {unavailableStartLabel(startChoice.unavailableStatus)}. اختاري خدمة أخرى من القائمة، وسيبقى العنصر
                    محفوظاً في سلتك.
                  </AlertBanner>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {services.map((srv) => {
                    const active = srv.id === selectedServiceId;
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          // Clicking the selected service again deselects it; add-ons always reset with the service.
                          // The starting cart line is kept: it is consumed only if the booked variant still matches it.
                          setManualSelection({ serviceId: active ? null : srv.id, addonIds: [], lineId: selection.lineId })
                        }
                        className={cn(
                          'p-4 rounded-[12px] border text-start transition-all cursor-pointer space-y-1.5',
                          active
                            ? 'border-[#CF3A69] bg-[#FFF9FA] ring-1 ring-[#CF3A69]/30'
                            : 'border-[#F3E8EC] hover:border-[#E8D5DD]'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14px] font-bold text-[#2B151F]">{srv.nameAr}</span>
                          <span className="text-[14px] font-bold text-[#CF3A69] tabular-nums">
                            {formatPrice(srv.price)}
                          </span>
                        </div>
                        <div className="text-[12px] text-[#8E717D]">{formatDuration(srv.durationMinutes)} · {srv.category}</div>
                      </button>
                    );
                  })}
                </div>

                {service && service.addons.length > 0 && (
                  <div className="pt-4 border-t border-[#F3E8EC] space-y-3">
                    <div className="text-[14px] font-bold text-[#2B151F]">إضافات مميزة (اختياري)</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {service.addons.map((addon) => {
                        const checked = selectedAddonIds.includes(addon.id);
                        return (
                          <button
                            key={addon.id}
                            type="button"
                            aria-pressed={checked}
                            onClick={() =>
                              setManualSelection({
                                ...selection,
                                addonIds: checked
                                  ? selection.addonIds.filter((id) => id !== addon.id)
                                  : [...selection.addonIds, addon.id],
                              })
                            }
                            className={cn(
                              'p-3 rounded-[10px] border text-start flex items-center justify-between gap-2 cursor-pointer',
                              checked ? 'border-[#CF3A69] bg-[#FFF9FA]' : 'border-[#F3E8EC]'
                            )}
                          >
                            <span className="text-[13px] font-medium text-[#2B151F]">{addon.nameAr}</span>
                            <span className="text-[13px] font-bold text-[#CF3A69] tabular-nums">+{formatPrice(addon.price)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <h2 className="text-[20px] font-bold text-[#2B151F]">حدّدي مدينتك وعنوان الزيارة</h2>
                <Select
                  label="المدينة"
                  requiredMark
                  value={activeCity?.id ?? ''}
                  onChange={setCityId}
                  options={cities.map((c) => ({ value: c.id, label: c.nameAr }))}
                />
                {cityUnavailable && (
                  <AlertBanner variant="warning" title="غير متاح حالياً">
                    {activeCity
                      ? `لا يوجد فرع يخدم ${activeCity.nameAr} حالياً. اختاري مدينة أخرى لإكمال الحجز.`
                      : 'لا توجد مدن متاحة للحجز حالياً.'}
                  </AlertBanner>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="الحي"
                    requiredMark
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="مثال: حي النرجس"
                  />
                  <Input
                    label="تفاصيل الشارع والمنزل"
                    requiredMark
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="اسم الشارع، رقم الفيلا أو الشقة"
                  />
                </div>

                <div className="pt-4 border-t border-[#F3E8EC] space-y-4">
                  <Switch
                    checked={isGift}
                    onChange={setIsGift}
                    label="أرسلي هذه الجلسة كهدية"
                    description="سنرسل للمستلمة بطاقة تهنئة أنيقة باسمك"
                  />
                  {isGift && (
                    <div className="p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F4D4DE] space-y-3">
                      <div className="flex items-center gap-2 text-[13px] font-bold text-[#CF3A69]">
                        <Gift className="w-4 h-4" />
                        <span>تفاصيل الهدية</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Input label="اسم المستلمة" value={giftName} onChange={(e) => setGiftName(e.target.value)} />
                        <Input label="رقم جوال المستلمة" variant="phone" value={giftPhone} onChange={(e) => setGiftPhone(e.target.value)} />
                      </div>
                      <Textarea label="رسالة التهنئة" value={giftMsg} onChange={(e) => setGiftMsg(e.target.value)} rows={2} />
                    </div>
                  )}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <h2 className="text-[20px] font-bold text-[#2B151F]">اختاري اليوم والوقت والأخصائية</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <DatePicker label="تاريخ الجلسة" value={date} min="2026-11-16" onChange={setDate} />
                  <Select
                    label="الأخصائية المفضلة"
                    value={staffId}
                    onChange={setStaffId}
                    options={staff.map((st) => ({
                      value: st.id,
                      label: `${st.name} (${st.rating} ★)`,
                    }))}
                  />
                </div>
                <TimePicker
                  label="الوقت المتاح"
                  mode="grid"
                  value={time}
                  onChange={setTime}
                  disabledSlots={['11:00', '14:00']}
                />
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <h2 className="text-[20px] font-bold text-[#2B151F]">بيانات التواصل والدفع</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="الاسم الكامل"
                    requiredMark
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                  />
                  <Input
                    label="رقم الجوال"
                    variant="phone"
                    requiredMark
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                  />
                </div>

                <div>
                  <div className="mb-2 text-[13px] font-medium text-[#2B151F]">وسيلة الدفع المفضلة</div>
                  <RadioGroup
                    layout="horizontal"
                    value={paymentMethod}
                    onChange={(v) => {
                      if (v === 'APPLE_PAY' || v === 'MADA' || v === 'CASH' || v === 'BANK_TRANSFER') {
                        setPaymentMethod(v);
                      }
                    }}
                    options={[
                      { value: 'APPLE_PAY', label: 'Apple Pay' },
                      { value: 'MADA', label: 'بطاقة مدى / فيزا' },
                      { value: 'CASH', label: 'الدفع عند الوصول' },
                      { value: 'BANK_TRANSFER', label: 'تحويل بنكي' },
                    ]}
                  />
                </div>

                <Input
                  label="كود الخصم"
                  optional
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="جربي RELAX20 أو WELCOME50"
                />

                <Textarea
                  label="ملاحظات للأخصائية"
                  optional
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثال: رقم البوابة أو تفضيل نوع معين من الزيوت..."
                />
              </div>
            )}

            <div className="pt-4 border-t border-[#F3E8EC] flex items-center justify-between gap-3">
              <Button
                variant="secondary"
                disabled={step === 1}
                iconStart={<ArrowRight className="w-4 h-4" />}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
              >
                السابق
              </Button>

              {step < 4 ? (
                <Button
                  variant="primary"
                  iconEnd={<ArrowLeft className="w-4 h-4" />}
                  disabled={(step === 1 && !service) || (step === 2 && cityUnavailable)}
                  title={
                    step === 1 && !service
                      ? 'اختاري خدمة للمتابعة'
                      : step === 2 && cityUnavailable
                        ? 'اختاري مدينة متاحة للمتابعة'
                        : undefined
                  }
                  onClick={() => setStep((s) => Math.min(4, s + 1))}
                >
                  التالي
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="lg"
                  loading={submitting}
                  disabled={!ORDER_CREATION_AVAILABLE}
                  title={ORDER_CREATION_AVAILABLE ? undefined : 'الحجز الإلكتروني غير متاح حالياً'}
                  iconStart={<Sparkles className="w-4 h-4" />}
                  onClick={handleConfirmBooking}
                >
                  تأكيد الحجز الآن ({formatPrice(finalTotal)})
                </Button>
              )}
            </div>
          </Card>
        </div>

        {/* Summary Card */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24">
          <Card variant="feature" className="space-y-4">
            <h3 className="text-[17px] font-bold text-[#2B151F]">ملخص جلستك</h3>
            {service && (
              <div className="space-y-2.5 pb-4 border-b border-[#F3E8EC] text-[13px]">
                <div className="flex justify-between font-bold text-[#2B151F]">
                  <span>{service.nameAr}</span>
                  <span className="tabular-nums">{formatPrice(service.price)}</span>
                </div>
                {addonsTotal > 0 && (
                  <div className="flex justify-between text-[#5A3F4B]">
                    <span>إضافات ({selectedAddonIds.length})</span>
                    <span className="tabular-nums">+{formatPrice(addonsTotal)}</span>
                  </div>
                )}
                {activeCity && deliveryFee > 0 && (
                  <div className="flex justify-between text-[#5A3F4B]">
                    <span>رسوم الوصول ({activeCity.nameAr})</span>
                    <span className="tabular-nums">{formatPrice(deliveryFee)}</span>
                  </div>
                )}
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-[#10B981] font-bold">
                    <span>خصم الكوبون</span>
                    <span className="tabular-nums">-{formatPrice(couponDiscount)}</span>
                  </div>
                )}
              </div>
            )}
            {!service && (
              <div className="pb-4 border-b border-[#F3E8EC] text-[13px] space-y-1" role="status">
                <div className="font-bold text-[#2B151F]">لم تختاري خدمة بعد</div>
                <div className="text-[#8E717D]">اختاري جلسة من قائمة الخدمات لعرض تفاصيلها وسعرها.</div>
              </div>
            )}

            <div className="space-y-2 text-[13px] text-[#5A3F4B]">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#CF3A69]" />
                <span>{activeCity?.nameAr} · {district}</span>
              </div>
              <div className="tabular-nums">
                الموعد: {date} · {formatTime12h(time)}
              </div>
              {selectedStaff && <div>الأخصائية: {selectedStaff.name}</div>}
            </div>

            <div className="pt-4 border-t border-[#F3E8EC] flex items-center justify-between">
              <span className="text-[15px] font-bold text-[#2B151F]">الإجمالي شامل الضريبة</span>
              <span className="text-[22px] font-bold text-[#CF3A69] tabular-nums">
                {service ? formatPrice(finalTotal) : '—'}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[12px] text-[#8E717D] pt-1">
              <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
              <span>إمكانية تعديل أو إلغاء الموعد مجاناً قبل 12 ساعة</span>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
