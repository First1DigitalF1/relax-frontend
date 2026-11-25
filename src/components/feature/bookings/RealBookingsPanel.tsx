import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, RefreshCw } from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { DatePicker } from '@/src/components/ui/DatePicker';
import { Drawer } from '@/src/components/ui/Drawer';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { Textarea } from '@/src/components/ui/Input';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Tabs } from '@/src/components/ui/Tabs';
import { useCities } from '@/src/hooks/useCities';
import { useToast } from '@/src/hooks/useToast';
import { USE_REAL_API } from '@/src/lib/http';
import { formatPrice } from '@/src/lib/pricing';
import {
  BOOKING_NEXT_STATUSES,
  BOOKING_PAYMENT_STATUS_AR,
  BOOKING_STATUS_AR,
  PAYMENT_METHOD_AR,
  PAYMENT_STATUS_AR,
  bookingsApi,
  isInternalPaymentMethod,
  paymentsApi,
  staffApi,
  type RealBooking,
  type RealBookingStatus,
  type RealPayment,
  type RealPaymentStatus,
} from '@/src/lib/realApi';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
const shortId = (v: string) => v.slice(-6).toUpperCase();
const fmtDateTime = (iso: string) =>
  new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

const ACTION_LABEL: Record<RealBookingStatus, string> = {
  PENDING: '',
  CONFIRMED: 'تأكيد الحجز',
  COMPLETED: 'تم التنفيذ',
  NO_SHOW: 'لم تحضر العميلة',
  CANCELLED: 'إلغاء الحجز',
};

/**
 * P6 (real API only): admin bookings from GET /bookings with status changes, and manual payment review
 * (GET /payments, confirm / reject). Mock mode keeps the existing bookings screen.
 */
export function RealBookingsPanel() {
  const [tab, setTab] = useState<'bookings' | 'payments'>('bookings');
  return (
    <div className="space-y-5">
      <Tabs
        items={[
          { id: 'bookings', label: 'الحجوزات' },
          { id: 'payments', label: 'المدفوعات اليدوية' },
        ]}
        activeId={tab}
        onChange={(id) => setTab(id as 'bookings' | 'payments')}
      />
      {tab === 'bookings' ? <BookingsTab /> : <PaymentsTab />}
    </div>
  );
}

function useNames() {
  const { data: cities } = useCities();
  const { data: staff } = useQuery({ queryKey: ['real-staff'], queryFn: staffApi.list });
  return useMemo(() => {
    const branches = new Map((cities?.branches ?? []).map((b) => [b.id, b.nameAr]));
    const staffNames = new Map((staff ?? []).map((s) => [s.id, s.nameAr]));
    return {
      branchOptions: (cities?.branches ?? []).map((b) => ({ value: b.id, label: b.nameAr })),
      branch: (id: string) => branches.get(id) ?? id,
      staff: (id: string) => staffNames.get(id) ?? shortId(id),
    };
  }, [cities, staff]);
}

// ───────────── Bookings ─────────────

function BookingsTab() {
  const [status, setStatus] = useState<'ALL' | RealBookingStatus>('ALL');
  const [date, setDate] = useState('');
  const [branchId, setBranchId] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const names = useNames();
  const filters = { status: status === 'ALL' ? undefined : status, date: date || undefined, branchId: branchId === 'ALL' ? undefined : branchId };
  const query = useQuery({ queryKey: ['real-bookings', filters], queryFn: () => bookingsApi.list(filters) });
  const selected = query.data?.find((b) => b.id === selectedId) ?? null;

  return (
    <div className="space-y-4">
      <Card padding="compact" className="grid gap-3 md:grid-cols-4 items-end">
        <Select
          label="الحالة"
          value={status}
          onChange={(v) => setStatus(v as 'ALL' | RealBookingStatus)}
          options={[{ value: 'ALL', label: 'كل الحالات' }, ...Object.entries(BOOKING_STATUS_AR).map(([value, m]) => ({ value, label: m.label }))]}
        />
        <DatePicker label="التاريخ" value={date} onChange={setDate} />
        <Select label="الفرع" value={branchId} onChange={setBranchId} options={[{ value: 'ALL', label: 'كل الفروع' }, ...names.branchOptions]} />
        <div className="flex gap-2">
          {date && <Button variant="ghost" size="sm" onClick={() => setDate('')}>مسح التاريخ</Button>}
          <Button variant="secondary" size="sm" iconStart={<RefreshCw className="w-4 h-4" />} onClick={() => void query.refetch()}>تحديث</Button>
        </div>
      </Card>

      {query.isLoading ? (
        <LoadingState title="جارٍ تحميل الحجوزات" />
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : (query.data ?? []).length === 0 ? (
        <EmptyState title="لا توجد حجوزات" description="لا توجد حجوزات تطابق هذه التصفية." />
      ) : (
        <Card variant="list" padding="none">
          {query.data!.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setSelectedId(b.id)}
              className="w-full text-start px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 hover:bg-[#FDF7F9]"
            >
              <span className="font-bold text-[#2B151F] tabular-nums" dir="ltr">{b.date} · {b.startTime}–{b.endTime}</span>
              <span className="text-[#2B151F]">{b.serviceNameAr}</span>
              <span className="text-[13px] text-[#8E717D]">{names.branch(b.branchId)} · {names.staff(b.staffId)}</span>
              <span className="text-[13px] text-[#5A3F4B]">{b.customer?.name || `#${shortId(b.customerId)}`}</span>
              <span className="ms-auto flex items-center gap-2">
                <Badge variant={BOOKING_STATUS_AR[b.status].variant}>{BOOKING_STATUS_AR[b.status].label}</Badge>
                <Badge variant={BOOKING_PAYMENT_STATUS_AR[b.paymentStatus].variant}>{BOOKING_PAYMENT_STATUS_AR[b.paymentStatus].label}</Badge>
                <span className="font-bold tabular-nums">{formatPrice(b.pricing.totalPayable)}</span>
              </span>
            </button>
          ))}
        </Card>
      )}

      <BookingDrawer booking={selected} names={names} onClose={() => setSelectedId(null)} />
    </div>
  );
}

function BookingDrawer({ booking, names, onClose }: { booking: RealBooking | null; names: ReturnType<typeof useNames>; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const change = useMutation({
    mutationFn: ({ status, reason: r }: { status: RealBookingStatus; reason?: string }) => bookingsApi.updateStatus(booking!.id, status, r),
    onSuccess: async (b) => {
      toast.success(`تم تحديث حالة الحجز إلى: ${BOOKING_STATUS_AR[b.status].label}`);
      setCancelOpen(false);
      setReason('');
      await queryClient.invalidateQueries({ queryKey: ['real-bookings'] });
    },
    onError: (e) => toast.error('تعذر تحديث الحجز', errorText(e)),
  });

  if (!booking) return <Drawer open={false} onClose={onClose}>{null}</Drawer>;
  const next = BOOKING_NEXT_STATUSES[booking.status];
  return (
    <Drawer open onClose={onClose} size="lg" title={`حجز #${shortId(booking.id)}`} subtitle={`${booking.serviceNameAr} · ${names.branch(booking.branchId)}`}>
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          <Badge variant={BOOKING_STATUS_AR[booking.status].variant}>{BOOKING_STATUS_AR[booking.status].label}</Badge>
          <Badge variant={BOOKING_PAYMENT_STATUS_AR[booking.paymentStatus].variant}>
            {BOOKING_PAYMENT_STATUS_AR[booking.paymentStatus].label} · {formatPrice(booking.paidAmount)}
          </Badge>
          <CopyPaymentLinkButton booking={booking} />
        </div>
        <dl className="grid grid-cols-2 gap-3 text-[13px]">
          <Info label="الموعد" value={`${booking.date} · ${booking.startTime}–${booking.endTime}`} ltr />
          <Info label="المدة" value={`${booking.durationMinutes} دقيقة`} />
          <Info label="الأخصائية" value={names.staff(booking.staffId)} />
          <CustomerInfo booking={booking} />
          {booking.customerNotes && <Info label="ملاحظات العميلة" value={booking.customerNotes} wide />}
          {booking.cancelledAt && (
            <Info
              label="الإلغاء"
              value={`${fmtDateTime(booking.cancelledAt)}${booking.cancellationFeePercent ? ` · رسوم ${booking.cancellationFeePercent}%` : ''}${booking.cancellationReason ? ` · ${booking.cancellationReason}` : ''}`}
              wide
            />
          )}
        </dl>

        <Card padding="compact" className="space-y-1.5 text-[13px]">
          {booking.addons.map((a) => <Row key={a.id} label={`+ ${a.nameAr}`} value={formatPrice(a.price)} />)}
          <Row label="الخدمات والإضافات" value={formatPrice(booking.pricing.discountableAmount)} />
          {booking.pricing.discountAmount > 0 && <Row label="الخصم" value={`− ${formatPrice(booking.pricing.discountAmount)}`} />}
          <Row label="رسوم التوصيل" value={formatPrice(booking.pricing.deliveryFee)} />
          <Row label={`منها ضريبة القيمة المضافة (${Math.round(booking.pricing.vatRate * 100)}%)`} value={formatPrice(booking.pricing.vatAmount)} />
          <Row label="الإجمالي" value={formatPrice(booking.pricing.totalPayable)} bold />
        </Card>

        {next.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {next.filter((s) => s !== 'CANCELLED').map((s) => (
              <Button key={s} size="sm" variant="primary" loading={change.isPending} onClick={() => change.mutate({ status: s })}>
                {ACTION_LABEL[s]}
              </Button>
            ))}
            {next.includes('CANCELLED') && (
              <Button size="sm" variant="danger" onClick={() => setCancelOpen(true)}>{ACTION_LABEL.CANCELLED}</Button>
            )}
          </div>
        )}

        <BookingPayments bookingId={booking.id} />
      </div>

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        size="sm"
        title="إلغاء الحجز"
        subtitle="الإلغاء من الإدارة بدون رسوم على العميلة"
        footer={
          <div className="flex gap-2 justify-end">
            <Button variant="secondary" onClick={() => setCancelOpen(false)}>تراجع</Button>
            <Button variant="danger" loading={change.isPending} onClick={() => change.mutate({ status: 'CANCELLED', reason: reason.trim() || undefined })}>
              تأكيد الإلغاء
            </Button>
          </div>
        }
      >
        <Textarea label="سبب الإلغاء" optional value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </Drawer>
  );
}

/** Manual payment only: the link opens the customer's bookings page (login required); no gateway, no public payment URL. */
export function paymentLinkUrl(origin: string, bookingId: string): string {
  return `${origin}/client/bookings?booking=${encodeURIComponent(bookingId)}`;
}

/** Copies the link; if the clipboard is unavailable or refused, shows it in a prompt for manual copying. */
export async function copyPaymentLink(
  bookingId: string,
  deps: {
    origin: string;
    clipboard?: { writeText: (text: string) => Promise<void> };
    prompt: (message: string, value: string) => unknown;
    onCopied: () => void;
  },
): Promise<'copied' | 'prompted'> {
  const url = paymentLinkUrl(deps.origin, bookingId);
  try {
    if (!deps.clipboard) throw new Error('clipboard unavailable');
    await deps.clipboard.writeText(url);
    deps.onCopied();
    return 'copied';
  } catch {
    deps.prompt('انسخي الرابط يدوياً', url);
    return 'prompted';
  }
}

/** Real API mode only; hidden once the booking is fully paid. */
export function CopyPaymentLinkButton({ booking }: { booking: RealBooking }) {
  const toast = useToast();
  if (!USE_REAL_API || booking.paidAmount >= booking.pricing.totalPayable) return null;
  return (
    <Button
      variant="link"
      size="sm"
      iconStart={<Copy className="w-3.5 h-3.5" />}
      onClick={() =>
        void copyPaymentLink(booking.id, {
          origin: window.location.origin,
          clipboard: navigator.clipboard,
          prompt: (message, value) => window.prompt(message, value),
          onCopied: () => toast.success('تم نسخ رابط الدفع. أرسليه للعميلة.'),
        })
      }
    >
      نسخ رابط الدفع
    </Button>
  );
}

function BookingPayments({ bookingId }: { bookingId: string }) {
  const query = useQuery({ queryKey: ['real-payments', { bookingId }], queryFn: () => paymentsApi.list({ bookingId }) });
  return (
    <div className="space-y-2">
      <h3 className="text-[14px] font-bold text-[#2B151F]">المدفوعات</h3>
      {query.isLoading ? (
        <p className="text-[13px] text-[#8E717D]">جارٍ التحميل…</p>
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : (query.data ?? []).length === 0 ? (
        <p className="text-[13px] text-[#8E717D]">لم تسجل العميلة أي دفعة بعد.</p>
      ) : (
        query.data!.map((p) => <PaymentRow key={p.id} payment={p} />)
      )}
    </div>
  );
}

// ───────────── Payments ─────────────

function PaymentsTab() {
  const [status, setStatus] = useState<'ALL' | RealPaymentStatus>('PENDING');
  const filters = { status: status === 'ALL' ? undefined : status };
  const query = useQuery({ queryKey: ['real-payments', filters], queryFn: () => paymentsApi.list(filters) });
  return (
    <div className="space-y-4">
      <Card padding="compact" className="flex flex-wrap items-end gap-3">
        <Select
          label="حالة الدفعة"
          value={status}
          onChange={(v) => setStatus(v as 'ALL' | RealPaymentStatus)}
          options={[{ value: 'ALL', label: 'الكل' }, ...Object.entries(PAYMENT_STATUS_AR).map(([value, m]) => ({ value, label: m.label }))]}
          className="min-w-[200px]"
        />
        <Button variant="secondary" size="sm" iconStart={<RefreshCw className="w-4 h-4" />} onClick={() => void query.refetch()}>تحديث</Button>
      </Card>
      {query.isLoading ? (
        <LoadingState title="جارٍ تحميل المدفوعات" />
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : (query.data ?? []).length === 0 ? (
        <EmptyState title="لا توجد مدفوعات" description="لا توجد مدفوعات تطابق هذه التصفية." />
      ) : (
        <div className="space-y-2">{query.data!.map((p) => <PaymentRow key={p.id} payment={p} showBooking />)}</div>
      )}
    </div>
  );
}

export function PaymentRow({ payment, showBooking = false }: { payment: RealPayment; showBooking?: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState('');
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['real-payments'] });
    await queryClient.invalidateQueries({ queryKey: ['real-bookings'] });
  };
  const confirm = useMutation({
    mutationFn: () => paymentsApi.confirm(payment.id),
    onSuccess: async () => { toast.success('تم تأكيد الدفعة'); await refresh(); },
    onError: (e) => toast.error('تعذر تأكيد الدفعة', errorText(e)),
  });
  const reject = useMutation({
    mutationFn: () => paymentsApi.reject(payment.id, reason.trim()),
    onSuccess: async () => { toast.success('تم رفض الدفعة'); setRejectOpen(false); setReason(''); await refresh(); },
    onError: (e) => toast.error('تعذر رفض الدفعة', errorText(e)),
  });
  const reasonValid = reason.trim().length >= 3;

  return (
    <Card padding="compact" className="flex flex-wrap items-center gap-3 text-[13px]">
      <span className="font-bold tabular-nums">{formatPrice(payment.amount)}</span>
      <span>{PAYMENT_METHOD_AR[payment.method]}</span>
      {payment.reference && <span className="text-[#5A3F4B]" dir="ltr">{payment.reference}</span>}
      {showBooking && <span className="text-[#5A3F4B]">{payment.customer?.name || `#${shortId(payment.customerId)}`}</span>}
      {showBooking && <span className="text-[#8E717D]">حجز #{shortId(payment.bookingId)} · مدفوع {formatPrice(payment.bookingPaidAmount)} من {formatPrice(payment.bookingTotal)}</span>}
      <span className="text-[#8E717D]">{fmtDateTime(payment.submittedAt)}</span>
      <Badge variant={PAYMENT_STATUS_AR[payment.status].variant}>{PAYMENT_STATUS_AR[payment.status].label}</Badge>
      {payment.rejectionReason && <span className="text-[#991B1B]">{payment.rejectionReason}</span>}
      {/* F6: wallet / points payments are confirmed by the server at once and are never reviewed here. */}
      {isInternalPaymentMethod(payment.method) && <span className="text-[#1F7A4D]">تأكيد تلقائي من الرصيد</span>}
      {payment.status === 'PENDING' && !isInternalPaymentMethod(payment.method) && (
        <span className="ms-auto flex items-center gap-2">
          {/* Batch 3a: payments of cancelled / no-show bookings cannot be confirmed (the backend refuses them too). */}
          {payment.bookingStatus === 'CANCELLED' || payment.bookingStatus === 'NO_SHOW'
            ? <span className="text-[#991B1B]">الحجز {BOOKING_STATUS_AR[payment.bookingStatus].label} — لا يمكن تأكيد الدفعة</span>
            : <Button size="sm" variant="primary" loading={confirm.isPending} onClick={() => confirm.mutate()}>تأكيد الاستلام</Button>}
          <Button size="sm" variant="secondary" onClick={() => setRejectOpen(true)}>رفض</Button>
        </span>
      )}
      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        size="sm"
        title="رفض الدفعة"
        footer={
          <div className="flex gap-2 justify-end">
            <Button variant="secondary" onClick={() => setRejectOpen(false)}>تراجع</Button>
            <Button variant="danger" disabled={!reasonValid} loading={reject.isPending} onClick={() => reject.mutate()}>تأكيد الرفض</Button>
          </div>
        }
      >
        <Textarea
          label="سبب الرفض"
          requiredMark
          value={reason}
          maxLength={500}
          onChange={(e) => setReason(e.target.value)}
          error={reason && !reasonValid ? 'اكتبي سبباً واضحاً (3 أحرف على الأقل)' : undefined}
        />
      </Modal>
    </Card>
  );
}

/** Admin-only customer identity: name, email and phone (contact links), or the short id if the account is gone. */
export function CustomerInfo({ booking }: { booking: RealBooking }) {
  const c = booking.customer;
  return (
    <div className="col-span-2">
      <dt className="text-[#8E717D]">العميلة</dt>
      <dd className="font-bold text-[#2B151F]">{c?.name || `#${shortId(booking.customerId)}`}</dd>
      {c && (
        <dd className="flex flex-wrap gap-x-3 text-[#5A3F4B]">
          {c.email ? <a href={`mailto:${c.email}`} dir="ltr" className="underline">{c.email}</a> : <span>بدون بريد</span>}
          {c.phone ? <a href={`tel:${c.phone}`} dir="ltr" className="underline">{c.phone}</a> : <span>بدون جوال</span>}
        </dd>
      )}
    </div>
  );
}

function Info({ label, value, ltr = false, wide = false }: { label: string; value: string; ltr?: boolean; wide?: boolean }) {
  return (
    <div className={wide ? 'col-span-2' : undefined}>
      <dt className="text-[#8E717D]">{label}</dt>
      <dd className="font-bold text-[#2B151F]" dir={ltr ? 'ltr' : undefined}>{value}</dd>
    </div>
  );
}

function Row({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? 'font-bold text-[#2B151F] pt-1 border-t border-[#F3E8EC]' : 'text-[#5A3F4B]'}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
