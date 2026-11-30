import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck2 } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '@/src/components/ui/AlertBanner';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Checkbox } from '@/src/components/ui/Checkbox';
import { DatePicker } from '@/src/components/ui/DatePicker';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Select } from '@/src/components/ui/Select';
import { useCities } from '@/src/hooks/useCities';
import type { Branch, City } from '@/src/types/domain';
import { usePublicPackages, usePublicServices } from '@/src/hooks/useServices';
import { useToast } from '@/src/hooks/useToast';
import { ApiError } from '@/src/lib/http';
import { formatPrice } from '@/src/lib/pricing';
import {
  availabilityApi,
  COUPON_CODE_PATTERN,
  customerBookingsApi,
  normalizeCouponCode,
  offersApi,
  type BookingQuote,
  type BookingRequest,
  type CustomerBooking,
} from '@/src/lib/realApi';
import { couponRejectionMessage } from './couponMessages';
import { offerConditions } from '@/src/components/feature/offers/offerText';
import type { PublicOffer } from '@/src/lib/realApi';
import { cn } from '@/src/lib/utils';
import { useAuthStore } from '@/src/stores/authStore';
import { useCartStore } from '@/src/stores/cartStore';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
/** Today's date in Asia/Riyadh (the booking calendar is in business time, not the browser's timezone). */
export const riyadhToday = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

/**
 * P8 (real API only): customer booking. Service + add-ons + branch + date -> real slots from GET /availability/slots
 * -> POST /bookings. Catalog prices are shown for orientation only; the total (delivery fee, VAT) is the one the
 * server returns with the booking. Requires a signed-in, email-verified customer (the backend enforces it too).
 */
type CityLike = Pick<City, 'id' | 'active'>;
type BranchLike = Pick<Branch, 'id' | 'active' | 'cityId'>;

/**
 * Booking location choices: cities that are active and have at least one active branch; branches of the chosen city
 * only. A single bookable city is pre-selected. The booking request still sends only branchId (city comes from it).
 */
export function bookingLocations<C extends CityLike, B extends BranchLike>(data: { cities: C[]; branches: B[] } | undefined, cityId: string) {
  const activeCityIds = new Set((data?.cities ?? []).filter((c) => c.active).map((c) => c.id));
  const bookableBranches = (data?.branches ?? []).filter((b) => b.active && activeCityIds.has(b.cityId));
  const cityOptions = (data?.cities ?? []).filter((c) => bookableBranches.some((b) => b.cityId === c.id));
  const selectedCityId = cityOptions.some((c) => c.id === cityId) ? cityId : cityOptions.length === 1 ? cityOptions[0]!.id : '';
  return { cityOptions, selectedCityId, branches: bookableBranches.filter((b) => b.cityId === selectedCityId) };
}

/**
 * F3/F4: the server's price preview (every amount comes from POST /bookings/quote): the applied coupon, the automatic
 * offer the server applied, or no discount at all.
 */
export function CouponQuoteSummary({ pricing, code }: { pricing: BookingQuote['pricing']; code: string }) {
  const title = pricing.discountSource === 'COUPON'
    ? <>تم تطبيق رمز الخصم <span dir="ltr">{pricing.couponCode ?? code}</span></>
    : pricing.discountSource === 'AUTOMATIC' ? <>تم تطبيق العرض تلقائياً</> : <>السعر النهائي</>;
  return (
    <div className="rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] p-3 text-[13px] space-y-1" aria-label="السعر النهائي">
      <p className="font-bold text-[#1F7A4D]">{title}</p>
      <p>الخدمات والإضافات: {formatPrice(pricing.discountableAmount)}</p>
      {pricing.discountAmount > 0 && <p>الخصم: −{formatPrice(pricing.discountAmount)}</p>}
      <p>رسوم التوصيل: {formatPrice(pricing.deliveryFee)}</p>
      <p className="font-bold text-[#2B151F]">الإجمالي: {formatPrice(pricing.totalPayable)} (شامل الضريبة {formatPrice(pricing.vatAmount)})</p>
    </div>
  );
}

/** F4: automatic offers valid today (public GET /offers), with their conditions. The server applies them. */
export function CurrentOffers({ offers }: { offers: PublicOffer[] }) {
  if (offers.length === 0) return null;
  return (
    <Card className="space-y-2" aria-label="العروض الحالية">
      <h2 className="text-[16px] font-bold text-[#2B151F]">العروض الحالية</h2>
      <ul className="space-y-2">
        {offers.map((o, i) => (
          <li key={i} className="text-[13px] text-[#5A3F4B]">
            <span className="font-bold text-[#CF3A69]">{o.nameAr}</span>: {offerConditions(o).join('، ')}
            {o.endDate ? <> · حتى <span dir="ltr">{o.endDate}</span></> : null}
          </li>
        ))}
      </ul>
      <p className="text-[12px] text-[#8E717D]">
        يُطبّق العرض تلقائياً عند الحجز دون رمز. لكل حجز خصم واحد: يُطبّق الأكبر بين العرض ورمز الخصم، ولا يُجمعان.
      </p>
    </Card>
  );
}

/** Retry key for one booking intent (crypto UUID when available). */
export function newRequestId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`.padEnd(12, '0');
}

export function RealBookingFlow() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const session = useAuthStore((s) => s.session);
  const signedIn = user?.role === 'CLIENT' && session;
  const cartItems = useCartStore((s) => s.items);
  const servicesQuery = usePublicServices();
  const { data: cities } = useCities();

  // Optional start from a cart line (?line=), like the existing booking page; the customer can change everything.
  const startLine = cartItems.find((i) => i.id === params.get('line') && i.type === 'SERVICE');
  // Slice 2: one picker for services and packages ("srv:<id>" / "pkg:<id>"); ?package=<id> preselects a package.
  const startPackage = params.get('package');
  const [offerKey, setOfferKey] = useState(startPackage ? `pkg:${startPackage}` : startLine ? `srv:${startLine.itemId}` : '');
  const serviceId = offerKey.startsWith('srv:') ? offerKey.slice(4) : '';
  const packageId = offerKey.startsWith('pkg:') ? offerKey.slice(4) : '';
  const packagesQuery = usePublicPackages();
  const [addonIds, setAddonIds] = useState<string[]>(startLine?.addons.map((a) => a.id) ?? []);
  const [cityId, setCityId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [date, setDate] = useState(riyadhToday());
  const [startTime, setStartTime] = useState('');
  const [notes, setNotes] = useState('');
  const [booked, setBooked] = useState<CustomerBooking | null>(null);
  // F3: coupon. `couponInput` is what is typed; `couponCode` is the applied (normalized) code sent to the server.
  const [couponInput, setCouponInput] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponFormatError, setCouponFormatError] = useState('');

  const services = servicesQuery.data ?? [];
  const service = services.find((s) => s.id === serviceId);
  const pkg = (packagesQuery.data ?? []).find((p) => p.id === packageId);
  const offerChosen = Boolean(serviceId || packageId);
  const { cityOptions, selectedCityId, branches } = useMemo(() => bookingLocations(cities, cityId), [cities, cityId]);
  const cityName = (id: string | undefined) => (cities?.cities ?? []).find((c) => c.id === id)?.nameAr ?? '';
  const branchById = (id: string) => (cities?.branches ?? []).find((b) => b.id === id);
  const validAddonIds = addonIds.filter((id) => service?.addons.some((a) => a.id === id));

  const slotsKey = packageId
    ? { packageId, branchId, date, addonIds: [] as string[] }
    : { serviceId, branchId, date, addonIds: [...validAddonIds].sort() };
  const slots = useQuery({
    queryKey: ['availability', slotsKey],
    queryFn: () => availabilityApi.slots(slotsKey),
    enabled: Boolean(offerChosen && branchId && date),
    retry: false,
  });

  const request: BookingRequest = {
    ...(packageId ? { packageId } : { serviceId }), branchId, date, startTime,
    ...(!packageId && validAddonIds.length ? { addonIds: [...validAddonIds].sort() } : {}),
    ...(!packageId && couponCode ? { couponCode } : {}),
  };
  // Slice 2: one retry key per booking intent; a retry of the same details (lost response) gets the same booking.
  const intent = JSON.stringify(request);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const requestId = useMemo(() => newRequestId(), [intent]);
  // F3: server price preview, only while a coupon is applied (the no-coupon flow is unchanged). The key holds every
  // detail that affects the price, so changing the service, add-ons, branch, date, time or code asks again.
  const offers = useQuery({ queryKey: ['public-offers'], queryFn: offersApi.list, retry: false });
  const hasOffers = (offers.data ?? []).length > 0;
  const quote = useQuery({
    queryKey: ['booking-quote', request],
    queryFn: () => customerBookingsApi.quote(request),
    // F4: also when offers exist, so the automatically discounted server price is shown before booking.
    enabled: signedIn && !packageId && Boolean((couponCode || hasOffers) && serviceId && branchId && date && startTime),
    retry: false,
    staleTime: 0,
  });
  const applyCoupon = () => {
    const code = normalizeCouponCode(couponInput);
    if (!COUPON_CODE_PATTERN.test(code)) {
      setCouponFormatError('رمز الخصم يتكون من 3 إلى 32 حرفاً إنجليزياً أو رقماً.');
      return;
    }
    setCouponFormatError('');
    setCouponInput(code);
    setCouponCode(code);
  };
  const removeCoupon = () => { setCouponCode(''); setCouponInput(''); setCouponFormatError(''); };

  const create = useMutation({
    mutationFn: () => customerBookingsApi.create({ ...request, requestId, ...(notes.trim() ? { notes: notes.trim() } : {}) }),
    onSuccess: async (b) => {
      setBooked(b);
      toast.success('تم استلام حجزك');
      await queryClient.invalidateQueries({ queryKey: ['customer-bookings'] });
      await queryClient.invalidateQueries({ queryKey: ['availability'] });
    },
    onError: async (e) => {
      if (e instanceof ApiError && e.code === 'BOOKING_SLOT_UNAVAILABLE') {
        toast.error('هذا الموعد لم يعد متاحاً', 'اختاري موعداً آخر من القائمة المحدّثة');
        setStartTime('');
        await queryClient.invalidateQueries({ queryKey: ['availability'] });
        return;
      }
      const couponMessage = couponRejectionMessage(e);
      if (couponMessage) {
        // e.g. the last use was taken after the preview: show the reason and refresh the preview.
        toast.error('تعذر تطبيق رمز الخصم', couponMessage);
        await queryClient.invalidateQueries({ queryKey: ['booking-quote'] });
        return;
      }
      toast.error('تعذر إتمام الحجز', errorText(e));
    },
  });

  if (booked) {
    return (
      <div className="max-w-[640px] mx-auto px-4 py-12">
        <Card variant="feature" className="space-y-4 text-center">
          <CalendarCheck2 className="w-10 h-10 mx-auto text-[#CF3A69]" />
          <h1 className="text-[22px] font-bold text-[#2B151F]">تم استلام حجزك</h1>
          <p className="text-[14px] text-[#5A3F4B]">{booked.serviceNameAr} · <span dir="ltr">{booked.date} {booked.startTime}</span></p>
          <p className="text-[14px] text-[#5A3F4B]">{cityName(branchById(booked.branchId)?.cityId)} · {branchById(booked.branchId)?.nameAr ?? ''}</p>
          {booked.pricing.discountAmount > 0 && (
            <p className="text-[14px] text-[#2B151F]">
              {booked.pricing.discountSource === 'AUTOMATIC' ? 'خصم العرض' : 'الخصم'}
              {booked.pricing.couponCode ? <> (<span dir="ltr">{booked.pricing.couponCode}</span>)</> : null}: <strong>−{formatPrice(booked.pricing.discountAmount)}</strong>
            </p>
          )}
          <p className="text-[14px] text-[#2B151F]">الإجمالي: <strong>{formatPrice(booked.pricing.totalPayable)}</strong> (شامل التوصيل والضريبة)</p>
          <p className="text-[13px] text-[#8E717D]">الحجز بانتظار التأكيد. يمكنك تسجيل طلب الدفع النقدي من صفحة حجوزاتي.</p>
          <div className="flex gap-2 justify-center">
            <Link to="/client/bookings"><Button variant="primary">حجوزاتي</Button></Link>
            <Link to="/"><Button variant="secondary">الرئيسية</Button></Link>
          </div>
        </Card>
      </div>
    );
  }

  const catalogEstimate = pkg ? pkg.price : service ? service.price + service.addons.filter((a) => validAddonIds.includes(a.id)).reduce((s, a) => s + a.price, 0) : 0;
  // With a coupon applied, booking waits for a successful server preview (a refused coupon must be fixed or removed).
  const couponReady = Boolean(packageId) || !couponCode || quote.isSuccess;
  const canSubmit = signedIn && Boolean(offerChosen && branchId && date && startTime) && couponReady && !create.isPending;
  const couponError = couponFormatError || (quote.isError ? couponRejectionMessage(quote.error) ?? errorText(quote.error) : '');

  return (
    <div className="max-w-[880px] mx-auto px-4 py-10 space-y-6">
      <h1 className="text-[26px] font-bold text-[#2B151F]">احجزي جلستك</h1>
      <CurrentOffers offers={offers.data ?? []} />
      {!signedIn && (
        <AlertBanner variant="info" title="سجّلي الدخول لإتمام الحجز">
          يمكنك استعراض المواعيد الآن. <Link to="/client/login?next=/booking" className="font-bold underline">تسجيل الدخول</Link> أو{' '}
          <Link to="/client/register" className="font-bold underline">إنشاء حساب</Link>.
        </AlertBanner>
      )}

      {servicesQuery.isError ? (
        <ErrorState message={errorText(servicesQuery.error)} onRetry={() => void servicesQuery.refetch()} />
      ) : (
        <Card className="space-y-4">
          <Select label="الخدمة أو الباقة" value={offerKey} placeholder="اختاري الخدمة أو الباقة"
            onChange={(v) => { setOfferKey(v); setAddonIds([]); setStartTime(''); if (v.startsWith('pkg:')) removeCoupon(); }}
            options={[
              ...services.map((s) => ({ value: `srv:${s.id}`, label: `${s.nameAr} · ${formatPrice(s.price)}` })),
              ...(packagesQuery.data ?? []).map((p) => ({ value: `pkg:${p.id}`, label: `باقة: ${p.nameAr} · ${formatPrice(p.price)}` })),
            ]} />
          {pkg && (
            <p className="text-[13px] text-[#5A3F4B]">
              زيارة واحدة تشمل: {pkg.serviceNames.join('، ')} · {pkg.durationMinutes} دقيقة. سعر الباقة مخفّض أصلاً، لذلك لا تُجمع مع رموز الخصم أو العروض.
            </p>
          )}
          {service && service.addons.length > 0 && (
            <div className="space-y-2">
              <div className="text-[13px] font-bold text-[#2B151F]">إضافات اختيارية</div>
              {service.addons.map((a) => (
                <Checkbox key={a.id} checked={validAddonIds.includes(a.id)} label={`${a.nameAr} (+${formatPrice(a.price)}، +${a.durationMinutes} دقيقة)`}
                  onChange={(on) => { setAddonIds((p) => (on ? [...p, a.id] : p.filter((x) => x !== a.id))); setStartTime(''); }} />
              ))}
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-3">
            <Select label="المدينة" value={selectedCityId} placeholder="اختاري المدينة"
              onChange={(v) => { setCityId(v); setBranchId(''); setStartTime(''); }}
              options={cityOptions.map((c) => ({ value: c.id, label: c.nameAr }))} />
            <Select label="الفرع" value={branchId} placeholder={selectedCityId ? 'اختاري الفرع' : 'اختاري المدينة أولاً'}
              onChange={(v) => { setBranchId(v); setStartTime(''); }}
              options={branches.map((b) => ({ value: b.id, label: b.nameAr }))} />
            <DatePicker label="التاريخ" value={date} min={riyadhToday()} onChange={(d) => { setDate(d); setStartTime(''); }} />
          </div>
        </Card>
      )}

      {offerChosen && branchId && date && (
        <Card className="space-y-3">
          <h2 className="text-[16px] font-bold text-[#2B151F]">المواعيد المتاحة</h2>
          {slots.isLoading ? <p className="text-[13px] text-[#8E717D]">جارٍ تحميل المواعيد…</p>
            : slots.isError ? <ErrorState message={errorText(slots.error)} onRetry={() => void slots.refetch()} />
              : slots.data!.status === 'HOLIDAY' ? <p className="text-[13px] text-[#5A3F4B]">الفرع مغلق في هذا اليوم (إجازة). اختاري تاريخاً آخر.</p>
                : slots.data!.slots.length === 0 ? <p className="text-[13px] text-[#5A3F4B]">لا توجد مواعيد متاحة في هذا اليوم. جرّبي تاريخاً آخر.</p>
                  : (
                    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="المواعيد المتاحة">
                      {slots.data!.slots.map((s) => (
                        <button key={s.startTime} type="button" role="radio" aria-checked={startTime === s.startTime} dir="ltr"
                          onClick={() => setStartTime(s.startTime)}
                          className={cn('px-3 h-9 rounded-[8px] border text-[13px] tabular-nums',
                            startTime === s.startTime ? 'bg-[#CF3A69] text-white border-[#CF3A69]' : 'bg-white border-[#E8D5DD] text-[#2B151F] hover:border-[#CF3A69]')}>
                          {s.startTime}
                        </button>
                      ))}
                    </div>
                  )}
          {slots.data && <p className="text-[12px] text-[#8E717D]">مدة الجلسة {slots.data.durationMinutes} دقيقة · بتوقيت الرياض</p>}
        </Card>
      )}

      <Card className="space-y-3">
        <Textarea label="ملاحظات للحجز" optional maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
        <div className="space-y-2">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Input label="رمز الخصم" optional dir="ltr" value={couponInput} maxLength={32} disabled={!signedIn || Boolean(couponCode) || Boolean(packageId)}
                placeholder={signedIn ? 'مثال: WELCOME10' : 'سجّلي الدخول لاستخدام رمز الخصم'}
                onChange={(e) => { setCouponInput(e.target.value); setCouponFormatError(''); }} />
            </div>
            {couponCode
              ? <Button variant="secondary" onClick={removeCoupon}>إزالة</Button>
              : <Button variant="secondary" disabled={!signedIn || !couponInput.trim() || Boolean(packageId)} onClick={applyCoupon}>تطبيق</Button>}
          </div>
          {couponError && <p role="alert" className="text-[13px] text-[#B4232C]">{couponError}</p>}
          {couponCode && !startTime && !couponError && <p className="text-[13px] text-[#8E717D]">اختاري الموعد لعرض السعر بعد الخصم.</p>}
          {quote.isFetching && <p className="text-[13px] text-[#8E717D]">جارٍ حساب السعر…</p>}
          {quote.isSuccess && !quote.isFetching && <CouponQuoteSummary pricing={quote.data.pricing} code={couponCode} />}
        </div>
        {(service || pkg) && (
          <p className="text-[13px] text-[#5A3F4B]">
            {pkg ? 'سعر الباقة' : 'سعر الخدمة والإضافات'} حسب الكتالوج: <strong>{formatPrice(catalogEstimate)}</strong>. يُحسب الإجمالي النهائي (رسوم التوصيل والضريبة) على الخادم عند تأكيد الحجز.
          </p>
        )}
        <Button variant="primary" size="lg" fullWidth disabled={!canSubmit} loading={create.isPending} onClick={() => create.mutate()}>تأكيد الحجز</Button>
      </Card>
    </div>
  );
}
