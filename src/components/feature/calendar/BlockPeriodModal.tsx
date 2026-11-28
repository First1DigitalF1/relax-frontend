import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Button } from '@/src/components/ui/Button';
import { DatePicker } from '@/src/components/ui/DatePicker';
import { Input } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Tabs } from '@/src/components/ui/Tabs';
import { useToast } from '@/src/hooks/useToast';
import { blockedPeriodsApi, staffApi, type RealAffectedBooking } from '@/src/lib/realApi';
import { blockRequest, emptyBlockForm, END_TIMES, localDateTime, START_TIMES, type BlockForm, type BlockScope } from './blockedPeriods';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
const times = (list: string[]) => list.map((t) => ({ value: t, label: t }));

interface Props {
  open: boolean;
  onClose: () => void;
  defaultDate: string;
  branches: { id: string; nameAr: string }[];
  staff: { id: string; nameAr: string }[];
}

/**
 * "حظر فترة": stops new bookings in a time range. All branches or one branch use the blocked-periods API; one staff
 * member uses her time off (kind BLOCKED). Existing bookings are never cancelled: after a branch-wide block the
 * bookings already inside it are listed for follow-up.
 */
export function BlockPeriodModal({ open, onClose, defaultDate, branches, staff }: Props) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<BlockForm>(() => emptyBlockForm(defaultDate));
  const [error, setError] = useState<string | null>(null);
  const [affected, setAffected] = useState<RealAffectedBooking[] | null>(null);
  const set = (patch: Partial<BlockForm>) => { setForm((p) => ({ ...p, ...patch })); setError(null); };

  const close = () => { setForm(emptyBlockForm(defaultDate)); setError(null); setAffected(null); onClose(); };

  const save = useMutation({
    mutationFn: async () => {
      const r = blockRequest(form);
      if (!r.ok) throw new Error(r.error);
      if (r.request.kind === 'STAFF') {
        await staffApi.addTimeOff(r.request.staffId, r.request.body);
        return [] as RealAffectedBooking[];
      }
      return (await blockedPeriodsApi.create(r.request.body)).affectedBookings;
    },
    onSuccess: async (list) => {
      toast.success('تم حظر الفترة ولن تُقبل حجوزات جديدة فيها');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['real-blocked-periods'] }),
        queryClient.invalidateQueries({ queryKey: ['real-staff-schedule'] }),
      ]);
      if (list.length > 0) setAffected(list);
      else close();
    },
    onError: (e) => setError(errorText(e)),
  });

  if (affected) {
    return (
      <Modal open={open} onClose={close} title="تم حظر الفترة" size="md"
        footer={<Button variant="primary" size="sm" onClick={close}>تم</Button>}>
        <div className="space-y-2 text-[13px]">
          <p className="text-[#5A3F4B]">لم يُلغَ أي حجز. هذه الحجوزات القائمة تقع داخل الفترة المحظورة، تابعيها من صفحة الحجوزات:</p>
          <ul className="divide-y divide-[#F3E8EC] rounded-[8px] border border-[#F3E8EC]">
            {affected.map((b) => {
              const at = localDateTime(b.startsAt);
              return (
                <li key={b.id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <span>{b.serviceNameAr}</span>
                  <span dir="ltr" className="tabular-nums text-[#8E717D]">{at.date} {at.time}</span>
                </li>
              );
            })}
          </ul>
          <Link to="/admin/bookings" className="inline-block font-medium text-[#CF3A69] hover:underline" onClick={close}>فتح صفحة الحجوزات</Link>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={close} title="حظر فترة" subtitle="لن يتمكن أحد من الحجز داخل هذه الفترة (بتوقيت الرياض). الحجوزات القائمة لا تُلغى."
      size="md"
      footer={
        <div className="flex gap-2">
          <Button variant="primary" size="sm" loading={save.isPending} onClick={() => save.mutate()}>حظر</Button>
          <Button variant="secondary" size="sm" onClick={close}>إلغاء</Button>
        </div>
      }>
      <div className="space-y-3">
        <Tabs variant="segment" activeId={form.scope} onChange={(v) => set({ scope: v as BlockScope })}
          items={[{ id: 'ALL', label: 'كل الفروع' }, { id: 'BRANCH', label: 'فرع واحد' }, { id: 'STAFF', label: 'أخصائية واحدة' }]} />
        {form.scope === 'BRANCH' && (
          <Select label="الفرع" value={form.branchId} onChange={(branchId) => set({ branchId })}
            options={[{ value: '', label: 'اختاري الفرع' }, ...branches.map((b) => ({ value: b.id, label: b.nameAr }))]} />
        )}
        {form.scope === 'STAFF' && (
          <>
            <Select label="الأخصائية" value={form.staffId} onChange={(staffId) => set({ staffId })}
              options={[{ value: '', label: 'اختاري الأخصائية' }, ...staff.map((s) => ({ value: s.id, label: s.nameAr }))]} />
            <p className="text-[12px] text-[#8E717D]">لعدة أيام اختاري 00:00 إلى 24:00 (أيام كاملة). لا يُقبل الحظر إذا كان لديها حجز قائم داخله.</p>
          </>
        )}
        <div className="grid gap-3 grid-cols-2">
          <DatePicker label="من تاريخ" value={form.startDate} onChange={(startDate) => startDate && set({ startDate, ...(form.endDate < startDate ? { endDate: startDate } : {}) })} />
          <Select label="من الساعة" value={form.startTime} onChange={(startTime) => set({ startTime })} options={times(START_TIMES)} />
          <DatePicker label="إلى تاريخ" value={form.endDate} min={form.startDate || undefined} onChange={(endDate) => endDate && set({ endDate })} />
          <Select label="إلى الساعة" value={form.endTime} onChange={(endTime) => set({ endTime })} options={times(END_TIMES)} />
        </div>
        <Input label="السبب" optional value={form.reason} maxLength={200} onChange={(e) => set({ reason: e.target.value })} />
        {error && <p role="alert" className="text-[12px] text-[#B4232C]">{error}</p>}
      </div>
    </Modal>
  );
}
