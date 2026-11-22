import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { END_TIMES, START_TIMES } from '@/src/components/feature/staff/StaffScheduleSection';
import { Button } from '@/src/components/ui/Button';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { useToast } from '@/src/hooks/useToast';
import { branchHoursApi, WEEKDAYS_AR, type Shift } from '@/src/lib/realApi';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
const options = (list: string[]) => list.map((t) => ({ value: t, label: t }));

/**
 * P6 (real API only): structured opening hours of a branch (GET/PUT /branches/:id/hours, P3). Used by availability.
 * No ranges = no branch-level limit (staff shifts still apply).
 */
export function BranchHoursModal({ branchId, branchName, onClose }: { branchId: string; branchName: string; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['branch-hours', branchId], queryFn: () => branchHoursApi.get(branchId) });
  const [hours, setHours] = useState<Omit<Shift, 'id'>[]>([]);
  useEffect(() => { if (query.data) setHours(query.data); }, [query.data]);
  const save = useMutation({
    mutationFn: () => branchHoursApi.set(branchId, hours),
    onSuccess: async () => {
      toast.success('تم حفظ ساعات العمل');
      await queryClient.invalidateQueries({ queryKey: ['branch-hours', branchId] });
      onClose();
    },
    onError: (e) => toast.error('تعذر حفظ ساعات العمل', errorText(e)),
  });
  const update = (i: number, patch: Partial<Omit<Shift, 'id'>>) => setHours((p) => p.map((h, j) => (j === i ? { ...h, ...patch } : h)));

  return (
    <Modal open onClose={onClose} size="md" title={`ساعات عمل ${branchName}`} subtitle="عدة فترات لليوم الواحد ممكنة. بدون فترات = لا قيد على مستوى الفرع"
      footer={<div className="flex gap-2 justify-end"><Button variant="secondary" onClick={onClose}>إلغاء</Button>
        <Button variant="primary" disabled={!query.data} loading={save.isPending} onClick={() => save.mutate()}>حفظ</Button></div>}>
      {query.isLoading ? <p className="text-[13px] text-[#8E717D]">جارٍ التحميل…</p>
        : query.isError ? <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
          : (
            <div className="space-y-2">
              {hours.length === 0 && <p className="text-[13px] text-[#8E717D]">لا توجد ساعات محددة لهذا الفرع.</p>}
              {hours.map((h, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 items-end">
                  <Select value={String(h.weekday)} onChange={(v) => update(i, { weekday: Number(v) })} options={WEEKDAYS_AR.map((d, n) => ({ value: String(n), label: d }))} />
                  <Select value={h.startTime} onChange={(startTime) => update(i, { startTime })} options={options(START_TIMES)} />
                  <Select value={h.endTime} onChange={(endTime) => update(i, { endTime })} options={options(END_TIMES)} />
                  <Button variant="ghost" size="sm" aria-label="حذف الفترة" iconStart={<Trash2 className="w-4 h-4" />} onClick={() => setHours((p) => p.filter((_, j) => j !== i))} />
                </div>
              ))}
              <Button variant="secondary" size="sm" iconStart={<Plus className="w-4 h-4" />} onClick={() => setHours((p) => [...p, { weekday: 0, startTime: '10:00', endTime: '22:00' }])}>إضافة فترة</Button>
            </div>
          )}
    </Modal>
  );
}
