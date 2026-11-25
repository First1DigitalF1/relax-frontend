import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { DatePicker } from '@/src/components/ui/DatePicker';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { Input } from '@/src/components/ui/Input';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { Select } from '@/src/components/ui/Select';
import { Switch } from '@/src/components/ui/Switch';
import { useCities } from '@/src/hooks/useCities';
import { useToast } from '@/src/hooks/useToast';
import { holidaysApi, type RealHoliday, type RealHolidayInput } from '@/src/lib/realApi';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
const EMPTY_FORM = { nameAr: '', nameEn: '', startDate: '', endDate: '', branchId: '' };
type HolidayForm = typeof EMPTY_FORM;

/** Request body for POST / PATCH /holidays: empty branch = all branches (null), empty English name = null. */
export function holidayInput(form: HolidayForm): RealHolidayInput {
  return {
    nameAr: form.nameAr.trim(),
    nameEn: form.nameEn.trim() || null,
    startDate: form.startDate,
    endDate: form.endDate || form.startDate,
    branchId: form.branchId || null,
  };
}

/**
 * Batch B: official holidays through the real W2 API (GET / POST / PATCH /holidays). Full-day closures only; there
 * is no delete endpoint, so a holiday is deactivated (and can be reactivated). No mock data in this panel.
 */
export function RealHolidaysPanel() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [includeInactive, setIncludeInactive] = useState(false);
  const [form, setForm] = useState<HolidayForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);

  const query = useQuery({ queryKey: ['real-holidays', includeInactive], queryFn: () => holidaysApi.list(includeInactive) });
  const { data: catalog } = useCities();
  const branchOptions = [
    { value: '', label: 'كل الفروع' },
    ...(catalog?.branches ?? []).map((b) => ({ value: b.id, label: b.nameAr })),
  ];

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['real-holidays'] });
  const resetForm = () => { setForm(EMPTY_FORM); setEditingId(null); };

  const save = useMutation({
    mutationFn: () => (editingId ? holidaysApi.update(editingId, holidayInput(form)) : holidaysApi.create(holidayInput(form))),
    onSuccess: async () => { toast.success(editingId ? 'تم تعديل الإجازة' : 'تمت إضافة الإجازة'); resetForm(); await refresh(); },
    onError: (e) => toast.error('تعذر حفظ الإجازة', errorText(e)),
  });
  const setActive = useMutation({
    mutationFn: (h: RealHoliday) => holidaysApi.update(h.id, { active: !h.active }),
    onSuccess: async (h) => { toast.success(h.active ? 'تمت إعادة تفعيل الإجازة' : 'تم إيقاف الإجازة'); await refresh(); },
    onError: (e) => toast.error('تعذر تحديث الإجازة', errorText(e)),
  });

  const edit = (h: RealHoliday) => {
    setEditingId(h.id);
    setForm({ nameAr: h.nameAr, nameEn: h.nameEn ?? '', startDate: h.startDate, endDate: h.endDate, branchId: h.branchId ?? '' });
  };

  return (
    <div className="space-y-4">
      <Card padding="compact" className="space-y-3">
        <h2 className="text-[16px] font-bold text-[#2B151F]">{editingId ? 'تعديل الإجازة' : 'إضافة إجازة رسمية'}</h2>
        <p className="text-[12px] text-[#8E717D]">إغلاق كامل للأيام المحددة (بتوقيت الرياض) لفرع واحد أو لكل الفروع.</p>
        <div className="grid gap-3 md:grid-cols-5 items-end">
          <Input label="الاسم بالعربية" value={form.nameAr} maxLength={150} onChange={(e) => setForm((p) => ({ ...p, nameAr: e.target.value }))} />
          <Input label="الاسم بالإنجليزية" optional value={form.nameEn} maxLength={150} onChange={(e) => setForm((p) => ({ ...p, nameEn: e.target.value }))} />
          <DatePicker label="من تاريخ" value={form.startDate} onChange={(startDate) => setForm((p) => ({ ...p, startDate }))} />
          <DatePicker label="إلى تاريخ" value={form.endDate} min={form.startDate || undefined} onChange={(endDate) => setForm((p) => ({ ...p, endDate }))} />
          <Select label="الفرع" value={form.branchId} onChange={(branchId) => setForm((p) => ({ ...p, branchId }))} options={branchOptions} />
        </div>
        <div className="flex gap-2">
          <Button variant="primary" size="sm" disabled={!form.nameAr.trim() || !form.startDate} loading={save.isPending} onClick={() => save.mutate()}>
            {editingId ? 'حفظ التعديل' : 'إضافة'}
          </Button>
          {editingId && <Button variant="secondary" size="sm" onClick={resetForm}>إلغاء التعديل</Button>}
        </div>
      </Card>

      <Switch checked={includeInactive} onChange={setIncludeInactive} label="عرض الإجازات الموقوفة" />

      {query.isLoading ? (
        <LoadingState title="جارٍ تحميل الإجازات" />
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : (query.data ?? []).length === 0 ? (
        <EmptyState title="لا توجد إجازات رسمية" description="أضيفي إجازة من النموذج أعلاه." />
      ) : (
        <Card variant="list" padding="none">
          <ul className="divide-y divide-[#F3E8EC]">
            {(query.data ?? []).map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-bold text-[#2B151F]">{h.nameAr}</span>
                    <Badge variant={h.active ? 'success' : 'neutral'}>{h.active ? 'فعّالة' : 'موقوفة'}</Badge>
                  </div>
                  <div className="text-[12px] text-[#5A3F4B]">
                    <span dir="ltr" className="tabular-nums">{h.startDate}{h.endDate !== h.startDate ? ` → ${h.endDate}` : ''}</span>
                    {' · '}{h.branchName ?? 'كل الفروع'}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="link" size="sm" onClick={() => edit(h)}>تعديل</Button>
                  <Button variant="link" size="sm" loading={setActive.isPending && setActive.variables?.id === h.id} onClick={() => setActive.mutate(h)}>
                    {h.active ? 'إيقاف' : 'إعادة تفعيل'}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
