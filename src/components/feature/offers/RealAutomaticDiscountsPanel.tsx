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
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Switch } from '@/src/components/ui/Switch';
import { useToast } from '@/src/hooks/useToast';
import { ApiError } from '@/src/lib/http';
import { automaticDiscountsApi, type AutomaticDiscountFields, type CouponKind, type RealAutomaticDiscount } from '@/src/lib/realApi';
import { offerConditions } from './offerText';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');

export interface AutomaticDiscountForm {
  nameAr: string;
  kind: CouponKind;
  value: string;
  active: boolean;
  startDate: string;
  endDate: string;
  minEligibleAmount: string;
  maxDiscountAmount: string;
}
export const EMPTY_AUTOMATIC_DISCOUNT_FORM: AutomaticDiscountForm = {
  nameAr: '', kind: 'PERCENTAGE', value: '', active: true, startDate: '', endDate: '', minEligibleAmount: '', maxDiscountAmount: '',
};

const num = (v: string): number | null => (v.trim() === '' ? null : Number(v));
const text = (v: number | null) => (v === null ? '' : String(v));

/** Form -> request body; empty optional fields are null (on edit this clears them). The server validates. */
export function automaticDiscountFormToFields(f: AutomaticDiscountForm): AutomaticDiscountFields {
  return {
    nameAr: f.nameAr.trim(),
    kind: f.kind,
    value: Number(f.value),
    active: f.active,
    startDate: f.startDate || null,
    endDate: f.endDate || null,
    minEligibleAmount: num(f.minEligibleAmount),
    maxDiscountAmount: num(f.maxDiscountAmount),
  };
}

export function automaticDiscountToForm(d: RealAutomaticDiscount): AutomaticDiscountForm {
  return {
    nameAr: d.nameAr, kind: d.kind, value: String(d.value), active: d.active, startDate: d.startDate ?? '', endDate: d.endDate ?? '',
    minEligibleAmount: text(d.minEligibleAmount), maxDiscountAmount: text(d.maxDiscountAmount),
  };
}

/** "من 2026-12-01 إلى 2026-12-31", "حتى …", "من …" or "بدون تاريخ انتهاء" (Riyadh dates, inclusive). */
export function offerPeriodLabel(d: Pick<RealAutomaticDiscount, 'startDate' | 'endDate'>): string {
  if (d.startDate && d.endDate) return `من ${d.startDate} إلى ${d.endDate}`;
  if (d.endDate) return `حتى ${d.endDate}`;
  if (d.startDate) return `من ${d.startDate}`;
  return 'بدون تاريخ انتهاء';
}

const FIELD_AR: Record<string, string> = {
  nameAr: 'الاسم', kind: 'النوع', value: 'القيمة', startDate: 'تاريخ البداية', endDate: 'تاريخ النهاية',
  minEligibleAmount: 'الحد الأدنى', maxDiscountAmount: 'أقصى خصم',
};
export function automaticDiscountSaveError(e: unknown): string {
  if (e instanceof ApiError && e.code === 'VALIDATION_FAILED') {
    const fields = Object.keys(e.fieldErrors).map((f) => FIELD_AR[f] ?? f);
    return fields.length ? `تحققي من: ${fields.join('، ')}` : e.message;
  }
  return errorText(e);
}

type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

/**
 * F4: real automatic discounts (GET / POST / PATCH /automatic-discounts): offers applied without a code. One discount
 * per booking: the server applies the larger of the coupon and the offers (a coupon wins a tie). Never deleted.
 */
export function RealAutomaticDiscountsPanel() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [editing, setEditing] = useState<RealAutomaticDiscount | 'new' | null>(null);
  const filters = { active: status === 'ALL' ? undefined : status === 'ACTIVE' };
  const query = useQuery({ queryKey: ['real-automatic-discounts', filters], queryFn: () => automaticDiscountsApi.list(filters) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['real-automatic-discounts'] });

  const toggle = useMutation({
    mutationFn: (d: RealAutomaticDiscount) => automaticDiscountsApi.update(d.id, { active: !d.active }),
    onSuccess: async (d) => { toast.success(d.active ? 'تم تفعيل العرض' : 'تم إيقاف العرض'); await refresh(); },
    onError: (e) => toast.error('تعذر تحديث العرض', automaticDiscountSaveError(e)),
  });

  return (
    <div className="space-y-4">
      <Card padding="compact" className="grid gap-3 md:grid-cols-4 items-end">
        <Select label="الحالة" value={status} onChange={(v) => setStatus(v as StatusFilter)}
          options={[{ value: 'ALL', label: 'الكل' }, { value: 'ACTIVE', label: 'فعّالة' }, { value: 'INACTIVE', label: 'موقوفة' }]} />
        <p className="md:col-span-2 text-[12px] text-[#8E717D]">
          يُطبّق العرض تلقائياً دون رمز. لكل حجز خصم واحد فقط: يُطبّق الأكبر بين العرض ورمز الخصم (ورمز الخصم عند التساوي).
        </p>
        <div className="flex justify-end">
          <Button variant="primary" onClick={() => setEditing('new')}>عرض جديد</Button>
        </div>
      </Card>

      {query.isLoading ? (
        <LoadingState title="جارٍ تحميل العروض" />
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : (query.data ?? []).length === 0 ? (
        <EmptyState title="لا توجد عروض تلقائية" description={status !== 'ALL' ? 'لا توجد نتائج مطابقة.' : 'أنشئي أول عرض من زر «عرض جديد».'} />
      ) : (
        <Card variant="list" padding="none">
          <ul className="divide-y divide-[#F3E8EC]">
            {(query.data ?? []).map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-bold text-[#2B151F]">{d.nameAr}</span>
                    <Badge variant={d.active ? 'success' : 'neutral'}>{d.active ? 'فعّال' : 'موقوف'}</Badge>
                  </div>
                  <div className="text-[12px] text-[#5A3F4B]">{offerConditions(d).join(' · ')}</div>
                  <div className="text-[12px] text-[#8E717D]" dir="auto">{offerPeriodLabel(d)}</div>
                </div>
                <div className="flex gap-2">
                  <Button variant="link" size="sm" onClick={() => setEditing(d)}>تعديل</Button>
                  <Button variant="link" size="sm" loading={toggle.isPending && toggle.variables?.id === d.id} onClick={() => toggle.mutate(d)}>
                    {d.active ? 'إيقاف' : 'تفعيل'}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {editing && (
        <AutomaticDiscountFormModal discount={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />
      )}
    </div>
  );
}

function AutomaticDiscountFormModal({ discount, onClose, onSaved }: { discount: RealAutomaticDiscount | null; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const toast = useToast();
  const [form, setForm] = useState<AutomaticDiscountForm>(discount ? automaticDiscountToForm(discount) : EMPTY_AUTOMATIC_DISCOUNT_FORM);
  const [error, setError] = useState('');
  const set = <K extends keyof AutomaticDiscountForm>(key: K, value: AutomaticDiscountForm[K]) => setForm((p) => ({ ...p, [key]: value }));
  const valid = form.nameAr.trim().length > 0 && Number(form.value) > 0;

  const save = useMutation({
    mutationFn: () => {
      const fields = automaticDiscountFormToFields(form);
      return discount ? automaticDiscountsApi.update(discount.id, fields) : automaticDiscountsApi.create(fields);
    },
    onSuccess: async () => { toast.success(discount ? 'تم حفظ العرض' : 'تم إنشاء العرض'); await onSaved(); onClose(); },
    onError: (e) => setError(automaticDiscountSaveError(e)),
  });

  return (
    <Modal open onClose={onClose} title={discount ? `تعديل ${discount.nameAr}` : 'عرض تلقائي جديد'} size="md"
      footer={
        <div className="flex gap-2 justify-end">
          <Button variant="secondary" onClick={onClose}>إلغاء</Button>
          <Button variant="primary" disabled={!valid} loading={save.isPending} onClick={() => { setError(''); save.mutate(); }}>حفظ</Button>
        </div>
      }>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="md:col-span-2">
          <Input label="اسم العرض (يظهر للعميلات)" value={form.nameAr} maxLength={100} onChange={(e) => set('nameAr', e.target.value)} />
        </div>
        <Select label="النوع" value={form.kind} onChange={(v) => set('kind', v as CouponKind)}
          options={[{ value: 'PERCENTAGE', label: 'نسبة مئوية' }, { value: 'FIXED', label: 'مبلغ ثابت (ر.س)' }]} />
        <Input label={form.kind === 'PERCENTAGE' ? 'النسبة (1–100)' : 'المبلغ (ر.س)'} type="number" inputMode="decimal" value={form.value} onChange={(e) => set('value', e.target.value)} />
        <Input label="أقصى خصم (ر.س)" optional type="number" inputMode="decimal" value={form.maxDiscountAmount} onChange={(e) => set('maxDiscountAmount', e.target.value)} />
        <Input label="الحد الأدنى لقيمة الخدمات (ر.س)" optional type="number" inputMode="decimal" value={form.minEligibleAmount} onChange={(e) => set('minEligibleAmount', e.target.value)} />
        <DatePicker label="من تاريخ" value={form.startDate} onChange={(d) => set('startDate', d)} />
        <DatePicker label="إلى تاريخ" value={form.endDate} min={form.startDate || undefined} onChange={(d) => set('endDate', d)} />
        <Switch checked={form.active} onChange={(v) => set('active', v)} label="فعّال" />
      </div>
      <p className="mt-3 text-[12px] text-[#8E717D]">الخصم يُطبّق على الخدمات والإضافات فقط، ولا يشمل رسوم التوصيل. التواريخ بتوقيت الرياض وتشمل اليومين.</p>
      {error && <p role="alert" className="mt-2 text-[13px] text-[#B4232C]">{error}</p>}
    </Modal>
  );
}
