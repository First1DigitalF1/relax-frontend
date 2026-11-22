import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { DatePicker } from '@/src/components/ui/DatePicker';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { Input } from '@/src/components/ui/Input';
import { Select } from '@/src/components/ui/Select';
import { Switch } from '@/src/components/ui/Switch';
import { useToast } from '@/src/hooks/useToast';
import { staffApi, WEEKDAYS_AR, type Shift, type StaffSchedule } from '@/src/lib/realApi';

const pad = (n: number) => String(n).padStart(2, '0');
export const START_TIMES = Array.from({ length: 48 }, (_, i) => `${pad(Math.floor(i / 2))}:${i % 2 ? '30' : '00'}`);
export const END_TIMES = [...START_TIMES.slice(1), '24:00'];
const timeOptions = (list: string[]) => list.map((t) => ({ value: t, label: t }));
const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');

/** Read-only weekly shifts, upcoming exceptions, time off and holidays (admin drawer and staff self-service). */
export function ScheduleSummary({ schedule }: { schedule: StaffSchedule }) {
  const shifts = [...schedule.weeklyShifts].sort((a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime));
  return (
    <div className="space-y-3 text-[13px]">
      <div>
        <h4 className="font-bold text-[#2B151F] mb-1">الورديات الأسبوعية</h4>
        {shifts.length === 0 ? (
          <p className="text-[#8E717D]">لا توجد ورديات.</p>
        ) : (
          <ul className="space-y-0.5">
            {shifts.map((s, i) => (
              <li key={s.id ?? i}>{WEEKDAYS_AR[s.weekday]}: <span dir="ltr" className="tabular-nums">{s.startTime}–{s.endTime}</span></li>
            ))}
          </ul>
        )}
      </div>
      {schedule.exceptions.filter((e) => !e.cancelled).length > 0 && (
        <div>
          <h4 className="font-bold text-[#2B151F] mb-1">استثناءات قادمة</h4>
          <ul className="space-y-0.5">
            {schedule.exceptions.filter((e) => !e.cancelled).map((e) => (
              <li key={e.id} dir="auto">{e.date}: {e.dayOff ? 'إجازة' : `${e.startTime}–${e.endTime}`}{e.note ? ` · ${e.note}` : ''}</li>
            ))}
          </ul>
        </div>
      )}
      {schedule.timeOff.filter((t) => !t.cancelled).length > 0 && (
        <div>
          <h4 className="font-bold text-[#2B151F] mb-1">إجازات وأوقات محجوزة</h4>
          <ul className="space-y-0.5">
            {schedule.timeOff.filter((t) => !t.cancelled).map((t) => (
              <li key={t.id}>
                {t.kind === 'LEAVE' ? 'إجازة' : 'وقت محجوز'}: {t.startDate}{t.endDate !== t.startDate ? ` → ${t.endDate}` : ''}
                {t.startTime ? ` (${t.startTime}–${t.endTime})` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
      {schedule.holidays.length > 0 && (
        <div>
          <h4 className="font-bold text-[#2B151F] mb-1">إجازات رسمية</h4>
          <ul className="space-y-0.5">{schedule.holidays.map((h) => <li key={h.id}>{h.nameAr}: {h.startDate}{h.endDate !== h.startDate ? ` → ${h.endDate}` : ''}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

/** Admin: edit weekly shifts and add/cancel exceptions and time off for one staff member (existing W2 APIs). */
export function StaffScheduleSection({ staffId }: { staffId: string }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['real-staff-schedule', staffId], queryFn: () => staffApi.schedule(staffId) });
  const [shifts, setShifts] = useState<Omit<Shift, 'id'>[]>([]);
  useEffect(() => {
    if (query.data) setShifts(query.data.weeklyShifts.map(({ weekday, startTime, endTime }) => ({ weekday, startTime, endTime })));
  }, [query.data]);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['real-staff-schedule', staffId] });
  const onError = (title: string) => (e: unknown) => toast.error(title, errorText(e));

  const saveWeekly = useMutation({
    mutationFn: () => staffApi.setWeekly(staffId, shifts),
    onSuccess: async () => { toast.success('تم حفظ الورديات الأسبوعية'); await refresh(); },
    onError: onError('تعذر حفظ الورديات'),
  });

  const [exc, setExc] = useState({ date: '', dayOff: true, startTime: '10:00', endTime: '18:00', note: '' });
  const addException = useMutation({
    mutationFn: () => staffApi.addException(staffId, {
      date: exc.date, dayOff: exc.dayOff, ...(exc.dayOff ? {} : { startTime: exc.startTime, endTime: exc.endTime }), ...(exc.note.trim() ? { note: exc.note.trim() } : {}),
    }),
    onSuccess: async () => { toast.success('تمت إضافة الاستثناء'); setExc((p) => ({ ...p, date: '', note: '' })); await refresh(); },
    onError: onError('تعذر إضافة الاستثناء'),
  });
  const cancelException = useMutation({
    mutationFn: (id: string) => staffApi.cancelException(staffId, id),
    onSuccess: async () => { toast.success('تم إلغاء الاستثناء'); await refresh(); },
    onError: onError('تعذر إلغاء الاستثناء'),
  });

  const [off, setOff] = useState({ kind: 'LEAVE' as 'LEAVE' | 'BLOCKED', startDate: '', endDate: '', partial: false, startTime: '10:00', endTime: '12:00', reason: '' });
  const addTimeOff = useMutation({
    mutationFn: () => staffApi.addTimeOff(staffId, {
      kind: off.kind,
      startDate: off.startDate,
      endDate: off.partial ? off.startDate : off.endDate || off.startDate,
      ...(off.partial ? { startTime: off.startTime, endTime: off.endTime } : {}),
      ...(off.reason.trim() ? { reason: off.reason.trim() } : {}),
    }),
    onSuccess: async () => { toast.success('تمت إضافة الإجازة / الوقت المحجوز'); setOff((p) => ({ ...p, startDate: '', endDate: '', reason: '' })); await refresh(); },
    onError: onError('تعذر الإضافة'),
  });
  const cancelTimeOff = useMutation({
    mutationFn: (id: string) => staffApi.cancelTimeOff(staffId, id),
    onSuccess: async () => { toast.success('تم الإلغاء'); await refresh(); },
    onError: onError('تعذر الإلغاء'),
  });

  if (query.isLoading) return <p className="text-[13px] text-[#8E717D]">جارٍ تحميل الجدول…</p>;
  if (query.isError) return <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />;
  const schedule = query.data!;

  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <h4 className="text-[14px] font-bold text-[#2B151F]">الورديات الأسبوعية</h4>
        {shifts.map((s, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 items-end">
            <Select value={String(s.weekday)} onChange={(v) => setShifts((p) => p.map((x, j) => (j === i ? { ...x, weekday: Number(v) } : x)))}
              options={WEEKDAYS_AR.map((d, n) => ({ value: String(n), label: d }))} />
            <Select value={s.startTime} onChange={(v) => setShifts((p) => p.map((x, j) => (j === i ? { ...x, startTime: v } : x)))} options={timeOptions(START_TIMES)} />
            <Select value={s.endTime} onChange={(v) => setShifts((p) => p.map((x, j) => (j === i ? { ...x, endTime: v } : x)))} options={timeOptions(END_TIMES)} />
            <Button variant="ghost" size="sm" aria-label="حذف الوردية" iconStart={<Trash2 className="w-4 h-4" />} onClick={() => setShifts((p) => p.filter((_, j) => j !== i))} />
          </div>
        ))}
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" iconStart={<Plus className="w-4 h-4" />} onClick={() => setShifts((p) => [...p, { weekday: 0, startTime: '10:00', endTime: '18:00' }])}>إضافة وردية</Button>
          <Button variant="primary" size="sm" loading={saveWeekly.isPending} onClick={() => saveWeekly.mutate()}>حفظ الورديات</Button>
        </div>
      </section>

      <section className="space-y-2">
        <h4 className="text-[14px] font-bold text-[#2B151F]">استثناءات التاريخ</h4>
        {schedule.exceptions.map((e) => (
          <div key={e.id} className="flex items-center gap-2 text-[13px]">
            <span>{e.date}: {e.dayOff ? 'إجازة' : `${e.startTime}–${e.endTime}`}{e.note ? ` · ${e.note}` : ''}</span>
            {e.cancelled ? <Badge variant="neutral">ملغي</Badge> : (
              <Button variant="link" size="sm" loading={cancelException.isPending} onClick={() => cancelException.mutate(e.id)}>إلغاء</Button>
            )}
          </div>
        ))}
        <div className="grid gap-2 md:grid-cols-2 items-end">
          <DatePicker label="التاريخ" value={exc.date} onChange={(date) => setExc((p) => ({ ...p, date }))} />
          <Switch checked={exc.dayOff} onChange={(dayOff) => setExc((p) => ({ ...p, dayOff }))} label="يوم إجازة" />
          {!exc.dayOff && (
            <>
              <Select label="من" value={exc.startTime} onChange={(startTime) => setExc((p) => ({ ...p, startTime }))} options={timeOptions(START_TIMES)} />
              <Select label="إلى" value={exc.endTime} onChange={(endTime) => setExc((p) => ({ ...p, endTime }))} options={timeOptions(END_TIMES)} />
            </>
          )}
          <Input label="ملاحظة" optional value={exc.note} maxLength={500} onChange={(e) => setExc((p) => ({ ...p, note: e.target.value }))} />
          <Button variant="secondary" size="sm" disabled={!exc.date} loading={addException.isPending} onClick={() => addException.mutate()}>إضافة استثناء</Button>
        </div>
      </section>

      <section className="space-y-2">
        <h4 className="text-[14px] font-bold text-[#2B151F]">الإجازات والأوقات المحجوزة</h4>
        {schedule.timeOff.map((t) => (
          <div key={t.id} className="flex items-center gap-2 text-[13px]">
            <span>{t.kind === 'LEAVE' ? 'إجازة' : 'وقت محجوز'}: {t.startDate}{t.endDate !== t.startDate ? ` → ${t.endDate}` : ''}{t.startTime ? ` (${t.startTime}–${t.endTime})` : ''}</span>
            {t.cancelled ? <Badge variant="neutral">ملغي</Badge> : (
              <Button variant="link" size="sm" loading={cancelTimeOff.isPending} onClick={() => cancelTimeOff.mutate(t.id)}>إلغاء</Button>
            )}
          </div>
        ))}
        <div className="grid gap-2 md:grid-cols-2 items-end">
          <Select label="النوع" value={off.kind} onChange={(v) => setOff((p) => ({ ...p, kind: v as 'LEAVE' | 'BLOCKED' }))}
            options={[{ value: 'LEAVE', label: 'إجازة' }, { value: 'BLOCKED', label: 'وقت محجوز' }]} />
          <Switch checked={off.partial} onChange={(partial) => setOff((p) => ({ ...p, partial }))} label="جزء من يوم واحد" />
          <DatePicker label={off.partial ? 'التاريخ' : 'من تاريخ'} value={off.startDate} onChange={(startDate) => setOff((p) => ({ ...p, startDate }))} />
          {off.partial ? (
            <div className="grid grid-cols-2 gap-2">
              <Select label="من" value={off.startTime} onChange={(startTime) => setOff((p) => ({ ...p, startTime }))} options={timeOptions(START_TIMES)} />
              <Select label="إلى" value={off.endTime} onChange={(endTime) => setOff((p) => ({ ...p, endTime }))} options={timeOptions(END_TIMES)} />
            </div>
          ) : (
            <DatePicker label="إلى تاريخ" value={off.endDate} min={off.startDate || undefined} onChange={(endDate) => setOff((p) => ({ ...p, endDate }))} />
          )}
          <Input label="السبب" optional value={off.reason} maxLength={500} onChange={(e) => setOff((p) => ({ ...p, reason: e.target.value }))} />
          <Button variant="secondary" size="sm" disabled={!off.startDate} loading={addTimeOff.isPending} onClick={() => addTimeOff.mutate()}>إضافة</Button>
        </div>
      </section>
    </div>
  );
}
