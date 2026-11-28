import { useState } from 'react';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { DatePicker } from '@/src/components/ui/DatePicker';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { Select } from '@/src/components/ui/Select';
import { Switch } from '@/src/components/ui/Switch';
import { BlockPeriodModal } from '@/src/components/feature/calendar/BlockPeriodModal';
import { periodOnDate, timeOffOnDate } from '@/src/components/feature/calendar/blockedPeriods';
import { useToast } from '@/src/hooks/useToast';
import { Tabs } from '@/src/components/ui/Tabs';
import { useCities } from '@/src/hooks/useCities';
import { BOOKING_STATUS_AR, blockedPeriodsApi, bookingsApi, staffApi, WEEKDAYS_AR, type RealBlockedPeriod, type RealBooking, type TimeOff } from '@/src/lib/realApi';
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
 * stay on the Bookings page. Blocked periods (all branches or one branch) are drawn on the days they cover and can be
 * added or lifted here; with one staff member selected, her time off is drawn too. Holidays are not drawn here.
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

  const blockedQ = useQuery({
    queryKey: ['real-blocked-periods', { from: dates[0], to: dates[dates.length - 1], branchId }],
    queryFn: () => blockedPeriodsApi.list({ from: dates[0], to: dates[dates.length - 1], ...(branchId ? { branchId } : {}) }),
  });
  const scheduleQ = useQuery({ queryKey: ['real-staff-schedule', staffId], queryFn: () => staffApi.schedule(staffId), enabled: !!staffId });
  const [blockOpen, setBlockOpen] = useState(false);
  const toast = useToast();
  const queryClient = useQueryClient();
  const lift = useMutation({
    mutationFn: (p: RealBlockedPeriod) => blockedPeriodsApi.cancel(p.id),
    onSuccess: async () => { toast.success('تم إلغاء الحظر وأصبحت المواعيد متاحة'); await queryClient.invalidateQueries({ queryKey: ['real-blocked-periods'] }); },
    onError: (e) => toast.error('تعذر إلغاء الحظر', errorText(e)),
  });
  const liftStaff = useMutation({
    mutationFn: (t: TimeOff) => staffApi.cancelTimeOff(staffId, t.id),
    onSuccess: async () => { toast.success('تم إلغاء حظر الأخصائية'); await queryClient.invalidateQueries({ queryKey: ['real-staff-schedule'] }); },
    onError: (e) => toast.error('تعذر إلغاء الحظر', errorText(e)),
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
        <Button variant="primary" size="sm" className="ms-auto" onClick={() => setBlockOpen(true)}>حظر فترة</Button>
      </Card>

      <BlockPeriodModal open={blockOpen} onClose={() => setBlockOpen(false)} defaultDate={date}
        branches={catalog?.branches ?? []} staff={(staffQ.data ?? []).filter((s) => s.active)} />

      {blockedQ.isError && <p className="text-[12px] text-[#B4232C]">تعذر تحميل فترات الحظر: {errorText(blockedQ.error)}</p>}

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
              blocked={blockedQ.data ?? []} onLift={(p) => lift.mutate(p)} lifting={lift.isPending ? lift.variables?.id : undefined}
              staffTimeOff={staffId ? scheduleQ.data?.timeOff ?? [] : []} onLiftStaff={(t) => liftStaff.mutate(t)}
              staffName={staffNames.get(staffId)}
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

interface DayColumnProps {
  date: string;
  bookings: RealBooking[];
  staffNames: Map<string, string>;
  blocked?: RealBlockedPeriod[];
  onLift?: (p: RealBlockedPeriod) => void;
  lifting?: string;
  staffTimeOff?: TimeOff[];
  onLiftStaff?: (t: TimeOff) => void;
  staffName?: string;
}

function DayColumn({ date, bookings, staffNames, blocked = [], onLift, lifting, staffTimeOff = [], onLiftStaff, staffName }: DayColumnProps) {
  const weekday = WEEKDAYS_AR[new Date(`${date}T00:00:00Z`).getUTCDay()];
  const periods = blocked.flatMap((p) => { const w = periodOnDate(p, date); return w ? [{ p, w }] : []; });
  const offs = staffTimeOff.flatMap((t) => { const w = timeOffOnDate(t, date); return w ? [{ t, w }] : []; });
  return (
    <Card padding="compact" className="space-y-2 min-w-0">
      <h3 className="text-[14px] font-bold text-[#2B151F]">{weekday} <span dir="ltr" className="text-[12px] font-normal text-[#8E717D] tabular-nums">{date}</span></h3>
      {periods.map(({ p, w }) => (
        <div key={p.id} className="rounded-[8px] border border-dashed border-[#B4232C]/40 bg-[#FDF1F2] p-2 text-[12px] space-y-0.5">
          <div className="flex items-center justify-between gap-1">
            <span className="font-bold text-[#B4232C]">محظور: لا حجوزات جديدة</span>
            <span dir="ltr" className="tabular-nums">{w.fullDay ? 'اليوم كاملاً' : `${w.start}–${w.end}`}</span>
          </div>
          <div className="text-[#5A3F4B]">{p.branchName ?? 'كل الفروع'}{p.reason ? ` · ${p.reason}` : ''}</div>
          {onLift && <Button variant="link" size="sm" loading={lifting === p.id} onClick={() => onLift(p)}>إلغاء الحظر</Button>}
        </div>
      ))}
      {offs.map(({ t, w }) => (
        <div key={t.id} className="rounded-[8px] border border-dashed border-[#8E717D]/50 bg-[#F8F3F5] p-2 text-[12px] space-y-0.5">
          <div className="flex items-center justify-between gap-1">
            <span className="font-bold text-[#5A3F4B]">{t.kind === 'LEAVE' ? 'إجازة' : 'وقت محظور'}: {staffName ?? 'الأخصائية'}</span>
            <span dir="ltr" className="tabular-nums">{w.fullDay ? 'اليوم كاملاً' : `${w.start}–${w.end}`}</span>
          </div>
          {t.reason && <div className="text-[#5A3F4B]">{t.reason}</div>}
          {onLiftStaff && t.kind === 'BLOCKED' && <Button variant="link" size="sm" onClick={() => onLiftStaff(t)}>إلغاء الحظر</Button>}
        </div>
      ))}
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
