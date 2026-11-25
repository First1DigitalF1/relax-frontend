import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Badge } from '@/src/components/ui/Badge';
import { Card } from '@/src/components/ui/Card';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { formatCurrencySAR } from '@/src/lib/formatters';
import { BOOKING_STATUS_AR, bookingsApi, paymentsApi, staffApi, type RealBookingStatus } from '@/src/lib/realApi';
import { filterBookings, hitsCap, riyadhDate, summarizeBookings } from './realDashboard';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
const STATUSES: RealBookingStatus[] = ['PENDING', 'CONFIRMED', 'COMPLETED', 'NO_SHOW', 'CANCELLED'];

/**
 * Batch C: real-API admin overview. Today's bookings (GET /bookings?date=today), bookings awaiting confirmation
 * (GET /bookings?status=PENDING), payments awaiting review (GET /payments?status=PENDING) and active staff
 * (GET /staff). No mock data; period revenue, trends and customer metrics are not available from existing APIs.
 */
export function RealOverviewPanel({ today = riyadhDate() }: { today?: string }) {
  const todayQ = useQuery({ queryKey: ['real-bookings', { date: today }], queryFn: () => bookingsApi.list({ date: today }) });
  const pendingQ = useQuery({ queryKey: ['real-bookings', { status: 'PENDING' }], queryFn: () => bookingsApi.list({ status: 'PENDING' }) });
  const paymentsQ = useQuery({ queryKey: ['real-payments', { status: 'PENDING' }], queryFn: () => paymentsApi.list({ status: 'PENDING' }) });
  const staffQ = useQuery({ queryKey: ['real-staff'], queryFn: staffApi.list });

  const queries = [todayQ, pendingQ, paymentsQ, staffQ];
  if (queries.some((q) => q.isLoading)) return <LoadingState title="جارٍ تحميل لوحة اليوم" />;
  const failed = queries.find((q) => q.isError);
  if (failed) return <ErrorState message={errorText(failed.error)} onRetry={() => queries.forEach((q) => void q.refetch())} />;

  const todays = todayQ.data ?? [];
  const summary = summarizeBookings(todays);
  const staffNames = new Map((staffQ.data ?? []).map((s) => [s.id, s.nameAr]));
  const pendingPayments = paymentsQ.data ?? [];
  const pendingAmount = Math.round(pendingPayments.reduce((sum, p) => sum + p.amount, 0) * 100) / 100;
  const plus = (rows: unknown[] | undefined) => (hitsCap(rows) ? '+' : '');

  const cards = [
    { label: 'حجوزات اليوم', value: `${summary.total}${plus(todays)}`, hint: 'غير الملغاة' },
    { label: 'بانتظار التأكيد', value: `${pendingQ.data?.length ?? 0}${plus(pendingQ.data)}`, hint: 'كل الحجوزات بحالة PENDING' },
    { label: 'مدفوعات بانتظار المراجعة', value: `${pendingPayments.length}${plus(pendingPayments)}`, hint: formatCurrencySAR(pendingAmount) },
    { label: 'أخصائيات فعّالات', value: String((staffQ.data ?? []).filter((s) => s.active).length), hint: `من ${staffQ.data?.length ?? 0}` },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label} padding="compact" className="space-y-1">
            <div className="text-[12px] text-[#8E717D]">{c.label}</div>
            <div className="text-[26px] font-bold text-[#2B151F] tabular-nums">{c.value}</div>
            <div className="text-[12px] text-[#5A3F4B]">{c.hint}</div>
          </Card>
        ))}
      </div>

      <Card padding="compact" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[16px] font-bold text-[#2B151F]">مواعيد اليوم <span dir="ltr" className="text-[13px] font-normal text-[#8E717D] tabular-nums">{today}</span></h2>
          <Link to="/admin/bookings" className="text-[13px] font-medium text-[#CF3A69] hover:underline">إدارة الحجوزات</Link>
        </div>
        <div className="flex flex-wrap gap-2 text-[12px]">
          {STATUSES.map((s) => (
            <Badge key={s} variant={BOOKING_STATUS_AR[s].variant}>{BOOKING_STATUS_AR[s].label}: {summary.byStatus[s]}</Badge>
          ))}
        </div>
        <div className="text-[13px] text-[#5A3F4B]">
          قيمة حجوزات اليوم: <b>{formatCurrencySAR(summary.bookedValue)}</b> · المحصّل منها: <b>{formatCurrencySAR(summary.collected)}</b>
        </div>
        {hitsCap(todays) && <p className="text-[12px] text-[#B4232C]">يعرض النظام أول {todays.length} حجزاً فقط لهذا اليوم.</p>}
        {todays.length === 0 ? (
          <p className="text-[13px] text-[#8E717D]">لا توجد حجوزات اليوم.</p>
        ) : (
          <ul className="divide-y divide-[#F3E8EC]">
            {filterBookings(todays, {}).map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[13px]">
                <span className="flex items-center gap-2">
                  <span dir="ltr" className="tabular-nums font-medium">{b.startTime}–{b.endTime}</span>
                  <span>{b.serviceNameAr}</span>
                  <span className="text-[#8E717D]">· {b.customer?.name ?? 'عميلة'} · {staffNames.get(b.staffId) ?? '—'}</span>
                </span>
                <Badge variant={BOOKING_STATUS_AR[b.status].variant}>{BOOKING_STATUS_AR[b.status].label}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
