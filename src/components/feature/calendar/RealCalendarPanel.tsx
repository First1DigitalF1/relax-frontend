import { useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { DatePicker } from '@/src/components/ui/DatePicker';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { Select } from '@/src/components/ui/Select';
import { Switch } from '@/src/components/ui/Switch';
import { Tabs } from '@/src/components/ui/Tabs';
import { useCities } from '@/src/hooks/useCities';
import { BOOKING_STATUS_AR, bookingsApi, staffApi, WEEKDAYS_AR, type RealBooking } from '@/src/lib/realApi';
import { addDays, filterBookings, hitsCap, riyadhDate, weekDates } from '@/src/components/feature/dashboard/realDashboard';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
type View = 'DAY' | 'WEEK';

/** Dates the calendar needs for a view: one day, or the Sunday-to-Saturday week containing it. */
export function calendarDates(view: View, date: string): string[] {
  return view === 'DAY' ? [date] : weekDates(date);
}

/**
 * Batch C: read-only calendar of real bookings. One GET /bookings?date=… per visible day (the endpoint has no date
 * range), with the branch filter the endpoint supports; the staff filter is applied in the browser. Status changes
 * stay on the Bookings page. Staff time off and holidays are not drawn here.
 */
export function RealCalendarPanel({ initialDate = riyadhDate(), initialView = 'DAY' }: { initialDate?: string; initialView?: View }) {
  const [view, setView] = useState<View>(initialView);
  const [date, setDate] = useState(initialDate);
  const [branchId, setBranchId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [hideCancelled, setHideCancelled] = useState(true);

  const { data: catalog } = useCities();
  const staffQ = useQuery({ queryKey: ['real-staff'], queryFn: staffApi.list });
  const staffNames = new Map((staffQ.data ?? []).map((s) => [s.id, s.nameAr]));
  const dates = calendarDates(view, date);
  const days = useQueries({
    queries: dates.map((d) => {
      const filters = { date: d, ...(branchId ? { branchId } : {}) };
      return { queryKey: ['real-bookings', filters], queryFn: () => bookingsApi.list(filters) };
    }),
  });

  const step = view === 'DAY' ? 1 : 7;
  const failed = days.find((q) => q.isError);
  const capped = dates.filter((_, i) => hitsCap(days[i]?.data));

  return (
    <div className="space-y-4">
      <Card padding="compact" className="flex flex-wrap items-end gap-3">
        <Tabs variant="segment" activeId={view} onChange={(v) => setView(v as View)} items={[{ id: 'DAY', label: 'يوم' }, { id: 'WEEK', label: 'أسبوع' }]} />
        <div className="flex items-end gap-1">
          <Button variant="secondary" size="sm" onClick={() => setDate((d) => addDays(d, -step))}>السابق</Button>
          <Button variant="secondary" size="sm" onClick={() => setDate(riyadhDate())}>اليوم</Button>
          <Button variant="secondary" size="sm" onClick={() => setDate((d) => addDays(d, step))}>التالي</Button>
        </div>
        <DatePicker label="التاريخ" value={date} onChange={(d) => d && setDate(d)} />
        <Select label="الفرع" value={branchId} onChange={setBranchId}
          options={[{ value: '', label: 'كل الفروع' }, ...(catalog?.branches ?? []).map((b) => ({ value: b.id, label: b.nameAr }))]} />
        <Select label="الأخصائية" value={staffId} onChange={setStaffId}
          options={[{ value: '', label: 'كل الأخصائيات' }, ...(staffQ.data ?? []).map((s) => ({ value: s.id, label: s.nameAr }))]} />
        <Switch checked={hideCancelled} onChange={setHideCancelled} label="إخفاء الملغاة" />
      </Card>

      {capped.length > 0 && (
        <p className="text-[12px] text-[#B4232C]">يعرض النظام أول 200 حجز فقط في: <span dir="ltr">{capped.join(', ')}</span></p>
      )}

      {days.some((q) => q.isLoading) ? (
        <LoadingState title="جارٍ تحميل التقويم" />
      ) : failed ? (
        <ErrorState message={errorText(failed.error)} onRetry={() => days.forEach((q) => void q.refetch())} />
      ) : (
        <div className={view === 'DAY' ? '' : 'grid gap-3 md:grid-cols-7'}>
          {dates.map((d, i) => (
            <DayColumn key={d} date={d} staffNames={staffNames}
              bookings={filterBookings(days[i]?.data ?? [], { staffId: staffId || undefined, hideCancelled })} />
          ))}
        </div>
      )}

      <Link to="/admin/bookings" className="inline-block text-[13px] font-medium text-[#CF3A69] hover:underline">
        تغيير حالة الحجوزات من صفحة الحجوزات
      </Link>
    </div>
  );
}

function DayColumn({ date, bookings, staffNames }: { date: string; bookings: RealBooking[]; staffNames: Map<string, string> }) {
  const weekday = WEEKDAYS_AR[new Date(`${date}T00:00:00Z`).getUTCDay()];
  return (
    <Card padding="compact" className="space-y-2 min-w-0">
      <h3 className="text-[14px] font-bold text-[#2B151F]">{weekday} <span dir="ltr" className="text-[12px] font-normal text-[#8E717D] tabular-nums">{date}</span></h3>
      {bookings.length === 0 ? (
        <p className="text-[12px] text-[#8E717D]">لا توجد حجوزات</p>
      ) : (
        <ul className="space-y-1.5">
          {bookings.map((b) => (
            <li key={b.id} className="rounded-[8px] border border-[#F3E8EC] p-2 text-[12px] space-y-0.5">
              <div className="flex items-center justify-between gap-1">
                <span dir="ltr" className="tabular-nums font-bold">{b.startTime}–{b.endTime}</span>
                <Badge variant={BOOKING_STATUS_AR[b.status].variant}>{BOOKING_STATUS_AR[b.status].label}</Badge>
              </div>
              <div className="text-[#2B151F]">{b.serviceNameAr}</div>
              <div className="text-[#8E717D]">{b.customer?.name ?? 'عميلة'} · {staffNames.get(b.staffId) ?? '—'}</div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
