import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Drawer } from '@/src/components/ui/Drawer';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { Input, Textarea } from '@/src/components/ui/Input';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { CustomerReviewSection } from '@/src/components/feature/reviews/CustomerReviewSection';
import { useToast } from '@/src/hooks/useToast';
import { formatPrice } from '@/src/lib/pricing';
import {
  BOOKING_PAYMENT_STATUS_AR,
  BOOKING_STATUS_AR,
  PAYABLE_STATUSES,
  PAYMENT_METHOD_AR,
  PAYMENT_STATUS_AR,
  customerBookingsApi,
  customerPaymentsApi,
  isInternalPaymentMethod,
  loyaltyApi,
  MIN_REDEEM_POINTS,
  POINT_VALUE_SAR_LABEL,
  walletApi,
  type CustomerBooking,
  type RealPaymentMethod,
} from '@/src/lib/realApi';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
const fmt = (iso: string) => new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
const MONEY = /^\d+(\.\d{1,2})?$/;

/** The customer cancellation policy enforced by the backend (P4); the actual fee is the one the backend records. */
export const CANCELLATION_POLICY_AR = [
  'الإلغاء قبل 12 ساعة أو أكثر من الموعد: بدون رسوم.',
  'الإلغاء قبل 3 إلى 12 ساعة: رسوم 50% من قيمة الحجز.',
  'الإلغاء قبل أقل من 3 ساعات: رسوم 100%.',
  'لا يمكن الإلغاء بعد بدء الموعد.',
];

/** P8 (real API only): the signed-in customer's bookings (GET /me/bookings), cancellation and manual payments. */
export function RealCustomerBookings({ compact = false }: { compact?: boolean }) {
  const toast = useToast();
  const query = useQuery({ queryKey: ['customer-bookings'], queryFn: customerBookingsApi.list });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Payment link from the admin (/client/bookings?booking=<id>): open that booking if it is one of this customer's.
  const [searchParams, setSearchParams] = useSearchParams();
  const linked = compact ? null : linkedBooking(searchParams.get('booking'), query.data);
  useEffect(() => {
    if (!linked) return;
    if (linked.found) setSelectedId(linked.id);
    else toast.error('لم يتم العثور على الحجز.');
    setSearchParams((p) => { p.delete('booking'); return p; }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked?.id, linked?.found]);
  const selected = query.data?.find((b) => b.id === (selectedId ?? (linked?.found ? linked.id : null))) ?? null;
  const list = compact ? (query.data ?? []).filter((b) => b.status === 'PENDING' || b.status === 'CONFIRMED').slice(0, 3) : query.data ?? [];

  if (query.isLoading) return <LoadingState title="جارٍ تحميل حجوزاتك" />;
  if (query.isError) return <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />;
  if (list.length === 0) {
    return compact
      ? <p className="text-[13px] text-[#8E717D]">لا توجد حجوزات قادمة.</p>
      : <EmptyState title="لا توجد حجوزات بعد" description="احجزي جلستك الأولى من صفحة الحجز." />;
  }
  return (
    <>
      <Card variant="list" padding="none">
        {list.map((b) => (
          <button key={b.id} type="button" onClick={() => setSelectedId(b.id)}
            className="w-full text-start px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 hover:bg-[#FDF7F9]">
            <span className="font-bold text-[#2B151F]">{b.serviceNameAr}</span>
            <span className="text-[13px] text-[#5A3F4B] tabular-nums" dir="ltr">{b.date} · {b.startTime}</span>
            <span className="ms-auto flex flex-wrap gap-2">
              <Badge variant={BOOKING_STATUS_AR[b.status].variant}>{BOOKING_STATUS_AR[b.status].label}</Badge>
              <Badge variant={BOOKING_PAYMENT_STATUS_AR[b.paymentStatus].variant}>{BOOKING_PAYMENT_STATUS_AR[b.paymentStatus].label}</Badge>
              <span className="font-bold tabular-nums">{formatPrice(b.pricing.totalPayable)}</span>
            </span>
          </button>
        ))}
      </Card>
      {compact && <Link to="/client/bookings" className="text-[13px] text-[#CF3A69] font-bold">كل الحجوزات</Link>}
      <BookingDetails booking={selected} onClose={() => setSelectedId(null)} />
    </>
  );
}

/**
 * ?booking=<id> against the customer's own bookings (GET /me/bookings returns only theirs). null while there is no
 * param or the list has not loaded yet.
 */
export function linkedBooking(param: string | null, bookings: CustomerBooking[] | undefined): { id: string; found: boolean } | null {
  const id = param?.trim();
  if (!id || !bookings) return null;
  return { id, found: bookings.some((b) => b.id === id) };
}

function BookingDetails({ booking, onClose }: { booking: CustomerBooking | null; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const cancel = useMutation({
    mutationFn: () => customerBookingsApi.cancel(booking!.id, reason.trim() || undefined),
    onSuccess: async (b) => {
      setCancelOpen(false);
      setReason('');
      toast.success('تم إلغاء الحجز', b.cancellationFeePercent ? `رسوم الإلغاء حسب السياسة: ${b.cancellationFeePercent}%` : 'بدون رسوم إلغاء');
      await queryClient.invalidateQueries({ queryKey: ['customer-bookings'] });
      await queryClient.invalidateQueries({ queryKey: ['customer-notifications'] });
    },
    onError: (e) => toast.error('تعذر إلغاء الحجز', errorText(e)),
  });

  if (!booking) return <Drawer open={false} onClose={onClose}>{null}</Drawer>;
  const cancellable = (booking.status === 'PENDING' || booking.status === 'CONFIRMED') && new Date(booking.startsAt).getTime() > Date.now();
  return (
    <Drawer open onClose={onClose} size="md" title={booking.serviceNameAr} subtitle={`${booking.date} · ${booking.startTime}–${booking.endTime}`}>
      <div className="space-y-5 text-[13px]">
        <div className="flex flex-wrap gap-2">
          <Badge variant={BOOKING_STATUS_AR[booking.status].variant}>{BOOKING_STATUS_AR[booking.status].label}</Badge>
          <Badge variant={BOOKING_PAYMENT_STATUS_AR[booking.paymentStatus].variant}>
            الدفع: {BOOKING_PAYMENT_STATUS_AR[booking.paymentStatus].label} · {formatPrice(booking.paidAmount)}
          </Badge>
        </div>
        <Card padding="compact" className="space-y-1.5">
          {booking.addons.map((a) => <Line key={a.id} label={`+ ${a.nameAr}`} value={formatPrice(a.price)} />)}
          <Line label="الخدمة والإضافات" value={formatPrice(booking.pricing.discountableAmount)} />
          {booking.pricing.discountAmount > 0 && <Line label="الخصم" value={`− ${formatPrice(booking.pricing.discountAmount)}`} />}
          <Line label="رسوم التوصيل" value={formatPrice(booking.pricing.deliveryFee)} />
          <Line label={`منها ضريبة القيمة المضافة (${Math.round(booking.pricing.vatRate * 100)}%)`} value={formatPrice(booking.pricing.vatAmount)} />
          <Line label="الإجمالي" value={formatPrice(booking.pricing.totalPayable)} bold />
        </Card>
        {booking.cancelledAt && (
          <p className="text-[#5A3F4B]">أُلغي في {fmt(booking.cancelledAt)} · رسوم الإلغاء: {booking.cancellationFeePercent ?? 0}%</p>
        )}
        {cancellable && <Button variant="danger" size="sm" onClick={() => setCancelOpen(true)}>إلغاء الحجز</Button>}
        <CustomerPayments booking={booking} />
        <CustomerReviewSection booking={booking} />
      </div>
      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} size="sm" title="إلغاء الحجز"
        footer={<div className="flex gap-2 justify-end"><Button variant="secondary" onClick={() => setCancelOpen(false)}>تراجع</Button>
          <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>تأكيد الإلغاء</Button></div>}>
        <div className="space-y-3 text-[13px]">
          <ul className="list-disc ps-5 space-y-1 text-[#5A3F4B]">{CANCELLATION_POLICY_AR.map((l) => <li key={l}>{l}</li>)}</ul>
          <p className="text-[#8E717D]">تُحتسب الرسوم عند الإلغاء حسب وقت الطلب.</p>
          <Textarea label="سبب الإلغاء" optional maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      </Modal>
    </Drawer>
  );
}

/** F6: whole points, at least the approved minimum (the server checks again and computes the SAR value). */
export function pointsInputError(value: string): string | null {
  const v = value.trim();
  if (!/^\d+$/.test(v)) return 'أدخلي عدداً صحيحاً من النقاط.';
  if (Number(v) < MIN_REDEEM_POINTS) return `الحد الأدنى للدفع بالنقاط ${MIN_REDEEM_POINTS} نقطة.`;
  return null;
}

/**
 * The request body for POST /me/bookings/:id/payments. LOYALTY_POINTS sends whole points only: no SAR amount is
 * computed or sent by the client (the server converts points and is authoritative for every amount).
 */
export function paymentRequestBody(method: RealPaymentMethod, amount: string, points: string, reference: string) {
  if (method === 'LOYALTY_POINTS') return { method, points: Number(points.trim()) } as const;
  return { method, amount: Number(amount), ...(method === 'BANK_TRANSFER' ? { reference: reference.trim() } : {}) } as const;
}

/**
 * Methods the customer can choose. Beta: manual payments are cash and bank transfer (approved decision); F6 adds the
 * wallet and points. A pending manual record blocks another manual one, but wallet/points stay available (same rule as
 * the server).
 */
export function availablePaymentMethods(hasPendingManual: boolean): RealPaymentMethod[] {
  return hasPendingManual ? ['WALLET', 'LOYALTY_POINTS'] : ['CASH', 'BANK_TRANSFER', 'WALLET', 'LOYALTY_POINTS'];
}

/** Same rule as the server (SubmitPaymentDto + payments.service): required for a bank transfer, 4–100 safe characters. */
export function transferReferenceError(value: string): string | null {
  const v = value.trim();
  if (v.length < 4) return '4 أحرف على الأقل';
  if (!/^[\p{L}\p{N} ._\-/#]+$/u.test(v)) return 'استخدمي الأحرف والأرقام فقط (ويُسمح بـ . _ - / #)';
  return null;
}

export function CustomerPayments({ booking }: { booking: CustomerBooking }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['customer-payments', booking.id], queryFn: () => customerPaymentsApi.list(booking.id) });
  const pendingTotal = (query.data ?? []).filter((p) => p.status === 'PENDING').reduce((s, p) => s + p.amount, 0);
  // Display only (the server re-checks every amount): total - confirmed (booking.paidAmount) - pending.
  const outstanding = Math.max(0, Math.round((booking.pricing.totalPayable - booking.paidAmount - pendingTotal) * 100) / 100);
  const hasPending = pendingTotal > 0;
  // Beta: cash and bank transfer are the manual methods (approved decision); F6 adds the wallet and loyalty points. A
  // pending manual record blocks another manual one, but wallet/points payments are still allowed (the server applies the same rule).
  const methods = availablePaymentMethods(hasPending);
  const [chosen, setMethod] = useState<RealPaymentMethod>('CASH');
  const method = methods.includes(chosen) ? chosen : methods[0]!;
  const [amount, setAmount] = useState(String(outstanding));
  const [points, setPoints] = useState('');
  const [reference, setReference] = useState('');
  const wallet = useQuery({ queryKey: ['my-wallet'], queryFn: walletApi.mine, enabled: method === 'WALLET' });
  const loyalty = useQuery({ queryKey: ['my-loyalty'], queryFn: loyaltyApi.mine, enabled: method === 'LOYALTY_POINTS' });
  const submit = useMutation({
    mutationFn: () => customerPaymentsApi.submit(booking.id, paymentRequestBody(method, amount, points, reference)),
    onSuccess: async (p) => {
      if (isInternalPaymentMethod(p.method)) {
        toast.success('تم الدفع وتأكيده فوراً', `${PAYMENT_METHOD_AR[p.method]}: ${formatPrice(p.amount)}`);
      } else {
        toast.success('تم إرسال الدفعة للمراجعة');
      }
      setReference('');
      setPoints('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['customer-payments', booking.id] }),
        queryClient.invalidateQueries({ queryKey: ['customer-bookings'] }),
        queryClient.invalidateQueries({ queryKey: ['my-wallet'] }),
        queryClient.invalidateQueries({ queryKey: ['my-loyalty'] }),
      ]);
    },
    onError: (e) => toast.error('تعذر إتمام الدفع', errorText(e)),
  });
  const canPay = PAYABLE_STATUSES.includes(booking.status) && booking.paymentStatus !== 'PAID' && outstanding > 0;
  const amountValid = MONEY.test(amount.trim()) && Number(amount) > 0;
  const refError = method === 'BANK_TRANSFER' ? transferReferenceError(reference) : null;
  const refValid = refError === null;
  const pointsError = points ? pointsInputError(points) : null;
  const inputValid = method === 'LOYALTY_POINTS' ? points !== '' && !pointsError : amountValid && refValid;

  return (
    <div className="space-y-3">
      <h3 className="text-[14px] font-bold text-[#2B151F]">المدفوعات</h3>
      {query.isLoading ? <p className="text-[#8E717D]">جارٍ التحميل…</p>
        : query.isError ? <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
          : (query.data ?? []).length === 0 ? <p className="text-[#8E717D]">لم تسجلي أي دفعة بعد.</p>
            : (query.data ?? []).map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-2">
                <span className="font-bold tabular-nums">{formatPrice(p.amount)}</span>
                <span>{PAYMENT_METHOD_AR[p.method]}</span>
                {p.reference && <span dir="ltr">{p.reference}</span>}
                <Badge variant={PAYMENT_STATUS_AR[p.status].variant}>{PAYMENT_STATUS_AR[p.status].label}</Badge>
                {isInternalPaymentMethod(p.method) && p.status === 'CONFIRMED' && <span className="text-[#1F7A4D]">تأكيد فوري</span>}
                {p.rejectionReason && <span className="text-[#991B1B]">السبب: {p.rejectionReason}</span>}
              </div>
            ))}
      {hasPending && <p className="text-[#5A3F4B]">دفعتك النقدية بانتظار مراجعة الإدارة. يمكنك دفع الباقي من المحفظة أو بالنقاط.</p>}
      {canPay && (
        <Card padding="compact" className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <Select label="طريقة الدفع" value={method} onChange={(v) => setMethod(v as RealPaymentMethod)}
              options={methods.map((m) => ({ value: m, label: PAYMENT_METHOD_AR[m] }))} />
            {method === 'LOYALTY_POINTS' ? (
              <Input label="عدد النقاط" variant="number" inputMode="numeric" value={points}
                hint={`المتبقي: ${formatPrice(outstanding)}`} error={pointsError ?? undefined} onChange={(e) => setPoints(e.target.value)} />
            ) : (
              <Input label="المبلغ (ر.س)" variant="number" value={amount} hint={`المتبقي: ${formatPrice(outstanding)}`}
                error={amount && !amountValid ? 'أدخلي مبلغاً صحيحاً بحد أقصى منزلتين عشريتين' : undefined} onChange={(e) => setAmount(e.target.value)} />
            )}
          </div>
          {method === 'BANK_TRANSFER' && (
            <Input label="رقم مرجع التحويل" value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)}
              error={reference && refError ? refError : undefined} />
          )}
          {method === 'WALLET' && (
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#5A3F4B]">
              <span>رصيد المحفظة: {wallet.data ? <strong>{formatPrice(wallet.data.balance)}</strong> : wallet.isError ? 'تعذر التحميل' : '…'}</span>
              {wallet.data && wallet.data.balance > 0 && (
                <Button variant="link" size="sm" onClick={() => setAmount(String(Math.min(wallet.data!.balance, outstanding)))}>استخدام الرصيد المتاح</Button>
              )}
            </div>
          )}
          {method === 'LOYALTY_POINTS' && (
            <p className="text-[12px] text-[#5A3F4B]">
              رصيد النقاط: {loyalty.data ? <strong>{loyalty.data.balance}</strong> : loyalty.isError ? 'تعذر التحميل' : '…'} نقطة.
              قيمة النقطة {POINT_VALUE_SAR_LABEL} ر.س، والحد الأدنى {MIN_REDEEM_POINTS} نقطة. يحسب النظام قيمة النقاط بالريال عند الدفع.
            </p>
          )}
          <p className="text-[12px] text-[#8E717D]">
            {method === 'CASH' ? 'ادفعي نقداً للأخصائية وقت الجلسة؛ تؤكد الإدارة الاستلام.'
              : method === 'BANK_TRANSFER' ? 'بعد التحويل أدخلي رقم المرجع؛ تؤكد الإدارة الاستلام.'
                : 'تُخصم من رصيدك وتُؤكَّد الدفعة فوراً دون مراجعة الإدارة. يمكن الدمج مع طرق دفع أخرى.'}
          </p>
          <Button variant="primary" size="sm" disabled={!inputValid} loading={submit.isPending} onClick={() => submit.mutate()}>
            {isInternalPaymentMethod(method) ? 'ادفعي الآن' : 'إرسال الدفعة'}
          </Button>
        </Card>
      )}
    </div>
  );
}

function Line({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? 'font-bold text-[#2B151F] pt-1 border-t border-[#F3E8EC]' : 'text-[#5A3F4B]'}`}>
      <span>{label}</span><span className="tabular-nums">{value}</span>
    </div>
  );
}
