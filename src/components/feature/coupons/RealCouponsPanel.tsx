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
import { useDebounce } from '@/src/hooks/useDebounce';
import { useToast } from '@/src/hooks/useToast';
import { ApiError } from '@/src/lib/http';
import { formatPrice } from '@/src/lib/pricing';
import { COUPON_CODE_PATTERN, couponsApi, normalizeCouponCode, type CouponFields, type CouponKind, type RealCoupon } from '@/src/lib/realApi';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');

export interface CouponForm {
  code: string;
  kind: CouponKind;
  value: string;
  active: boolean;
  startDate: string;
  endDate: string;
  minEligibleAmount: string;
  maxDiscountAmount: string;
  totalUsageLimit: string;
  perCustomerUsageLimit: string;
}
export const EMPTY_COUPON_FORM: CouponForm = {
  code: '', kind: 'PERCENTAGE', value: '', active: true, startDate: '', endDate: '',
  minEligibleAmount: '', maxDiscountAmount: '', totalUsageLimit: '', perCustomerUsageLimit: '',
};

const num = (v: string): number | null => (v.trim() === '' ? null : Number(v));
const str = (v: string): string | null => v || null;
const text = (v: number | null) => (v === null ? '' : String(v));

/** Form -> request body. Empty optional fields are sent as null (on edit this clears them). The server validates. */
export function couponFormToFields(f: CouponForm): CouponFields {
  return {
    kind: f.kind,
    value: Number(f.value),
    active: f.active,
    startDate: str(f.startDate),
    endDate: str(f.endDate),
    minEligibleAmount: num(f.minEligibleAmount),
    maxDiscountAmount: num(f.maxDiscountAmount),
    totalUsageLimit: num(f.totalUsageLimit),
    perCustomerUsageLimit: num(f.perCustomerUsageLimit),
  };
}

export function couponToForm(c: RealCoupon): CouponForm {
  return {
    code: c.code, kind: c.kind, value: String(c.value), active: c.active, startDate: c.startDate ?? '', endDate: c.endDate ?? '',
    minEligibleAmount: text(c.minEligibleAmount), maxDiscountAmount: text(c.maxDiscountAmount),
    totalUsageLimit: text(c.totalUsageLimit), perCustomerUsageLimit: text(c.perCustomerUsageLimit),
  };
}

/** "15٪" or "50 ر.س" for the discount itself. */
export const couponValueLabel = (c: Pick<RealCoupon, 'kind' | 'value'>) => (c.kind === 'PERCENTAGE' ? `${c.value}٪` : formatPrice(c.value));

/** Uses so far against the total limit, e.g. "3 / 100" or "3 / بلا حد". */
export const couponUsageLabel = (c: Pick<RealCoupon, 'redemptionsCount' | 'totalUsageLimit'>) =>
  `${c.redemptionsCount} / ${c.totalUsageLimit ?? 'بلا حد'}`;

const FIELD_AR: Record<string, string> = {
  code: 'الرمز', kind: 'النوع', value: 'القيمة', startDate: 'تاريخ البداية', endDate: 'تاريخ النهاية',
  minEligibleAmount: 'الحد الأدنى', maxDiscountAmount: 'أقصى خصم', totalUsageLimit: 'حد الاستخدام الكلي', perCustomerUsageLimit: 'حد الاستخدام لكل عميلة',
};
/** Arabic error for a failed save, naming the invalid fields when the server lists them. */
export function couponSaveError(e: unknown): string {
  if (e instanceof ApiError && e.code === 'VALIDATION_FAILED') {
    const fields = Object.keys(e.fieldErrors).map((f) => FIELD_AR[f] ?? f);
    return fields.length ? `تحققي من: ${fields.join('، ')}` : e.message;
  }
  return errorText(e);
}

type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

/**
 * F3: real coupons (GET / POST / PATCH /coupons): list with status and code filters, create, edit, deactivate and
 * reactivate. Coupons are never deleted. Usage counts come from the server (bookings that were not cancelled).
 */
export function RealCouponsPanel() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');
  const q = useDebounce(search.trim(), 300);
  const [editing, setEditing] = useState<RealCoupon | 'new' | null>(null);

  const filters = { active: status === 'ALL' ? undefined : status === 'ACTIVE', q: q || undefined };
  const query = useQuery({ queryKey: ['real-coupons', filters], queryFn: () => couponsApi.list(filters) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['real-coupons'] });

  const toggle = useMutation({
    mutationFn: (c: RealCoupon) => couponsApi.update(c.id, { active: !c.active }),
    onSuccess: async (c) => { toast.success(c.active ? 'تمت إعادة تفعيل الكوبون' : 'تم إيقاف الكوبون'); await refresh(); },
    onError: (e) => toast.error('تعذر تحديث الكوبون', couponSaveError(e)),
  });

  return (
    <div className="space-y-4">
      <Card padding="compact" className="grid gap-3 md:grid-cols-4 items-end">
        <Select label="الحالة" value={status} onChange={(v) => setStatus(v as StatusFilter)}
          options={[{ value: 'ALL', label: 'الكل' }, { value: 'ACTIVE', label: 'فعّالة' }, { value: 'INACTIVE', label: 'موقوفة' }]} />
        <Input label="بحث بالرمز" dir="ltr" value={search} maxLength={32} onChange={(e) => setSearch(e.target.value)} />
        <div className="md:col-span-2 flex justify-end">
          <Button variant="primary" onClick={() => setEditing('new')}>كوبون جديد</Button>
        </div>
      </Card>

      {query.isLoading ? (
        <LoadingState title="جارٍ تحميل الكوبونات" />
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : (query.data ?? []).length === 0 ? (
        <EmptyState title="لا توجد كوبونات" description={q || status !== 'ALL' ? 'لا توجد نتائج مطابقة.' : 'أنشئي أول كوبون من زر «كوبون جديد».'} />
      ) : (
        <Card variant="list" padding="none">
          <ul className="divide-y divide-[#F3E8EC]">
            {(query.data ?? []).map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span dir="ltr" className="font-mono text-[14px] font-bold text-[#2B151F]">{c.code}</span>
                    <Badge variant={c.active ? 'success' : 'neutral'}>{c.active ? 'فعّال' : 'موقوف'}</Badge>
                  </div>
                  <div className="text-[12px] text-[#5A3F4B]">
                    خصم {couponValueLabel(c)}
                    {c.maxDiscountAmount !== null ? ` · بحد أقصى ${formatPrice(c.maxDiscountAmount)}` : ''}
                    {c.minEligibleAmount !== null ? ` · لطلبات من ${formatPrice(c.minEligibleAmount)}` : ''}
                  </div>
                  <div className="text-[12px] text-[#8E717D]">
                    <span dir="ltr">{c.startDate ?? '…'} → {c.endDate ?? '…'}</span>
                    {' · '}الاستخدام: <span className="tabular-nums">{couponUsageLabel(c)}</span>
                    {c.perCustomerUsageLimit !== null ? ` · ${c.perCustomerUsageLimit} لكل عميلة` : ''}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="link" size="sm" onClick={() => setEditing(c)}>تعديل</Button>
                  <Button variant="link" size="sm" loading={toggle.isPending && toggle.variables?.id === c.id} onClick={() => toggle.mutate(c)}>
                    {c.active ? 'إيقاف' : 'إعادة تفعيل'}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <p className="px-4 py-2 text-[11px] text-[#8E717D]">الاستخدام = الحجوزات غير الملغاة التي طُبّق عليها الكوبون.</p>
        </Card>
      )}

      {editing && <CouponFormModal coupon={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </div>
  );
}

function CouponFormModal({ coupon, onClose, onSaved }: { coupon: RealCoupon | null; onClose: () => void; onSaved: () => Promise<unknown> }) {
  const toast = useToast();
  const [form, setForm] = useState<CouponForm>(coupon ? couponToForm(coupon) : EMPTY_COUPON_FORM);
  const [error, setError] = useState('');
  const set = <K extends keyof CouponForm>(key: K, value: CouponForm[K]) => setForm((p) => ({ ...p, [key]: value }));
  const code = normalizeCouponCode(form.code);
  const codeError = !coupon && form.code && !COUPON_CODE_PATTERN.test(code) ? '3 إلى 32 حرفاً: A-Z و 0-9 و - و _' : undefined;
  const valid = (coupon || COUPON_CODE_PATTERN.test(code)) && Number(form.value) > 0;

  const save = useMutation({
    mutationFn: () => (coupon ? couponsApi.update(coupon.id, couponFormToFields(form)) : couponsApi.create({ code, ...couponFormToFields(form) })),
    onSuccess: async () => { toast.success(coupon ? 'تم حفظ الكوبون' : 'تم إنشاء الكوبون'); await onSaved(); onClose(); },
    onError: (e) => setError(couponSaveError(e)),
  });

  return (
    <Modal open onClose={onClose} title={coupon ? `تعديل ${coupon.code}` : 'كوبون جديد'} size="md"
      footer={
        <div className="flex gap-2 justify-end">
          <Button variant="secondary" onClick={onClose}>إلغاء</Button>
          <Button variant="primary" disabled={!valid} loading={save.isPending} onClick={() => { setError(''); save.mutate(); }}>حفظ</Button>
        </div>
      }>
      <div className="grid gap-3 md:grid-cols-2">
        {coupon ? (
          <p className="md:col-span-2 text-[12px] text-[#8E717D]">لا يمكن تغيير رمز الكوبون بعد إنشائه.</p>
        ) : (
          <Input label="الرمز" dir="ltr" value={form.code} maxLength={32} error={codeError} onChange={(e) => set('code', e.target.value.toUpperCase())} />
        )}
        <Select label="النوع" value={form.kind} onChange={(v) => set('kind', v as CouponKind)}
          options={[{ value: 'PERCENTAGE', label: 'نسبة مئوية' }, { value: 'FIXED', label: 'مبلغ ثابت (ر.س)' }]} />
        <Input label={form.kind === 'PERCENTAGE' ? 'النسبة (1–100)' : 'المبلغ (ر.س)'} type="number" inputMode="decimal" value={form.value} onChange={(e) => set('value', e.target.value)} />
        <Input label="أقصى خصم (ر.س)" optional type="number" inputMode="decimal" value={form.maxDiscountAmount} onChange={(e) => set('maxDiscountAmount', e.target.value)} />
        <Input label="الحد الأدنى لقيمة الخدمات (ر.س)" optional type="number" inputMode="decimal" value={form.minEligibleAmount} onChange={(e) => set('minEligibleAmount', e.target.value)} />
        <DatePicker label="من تاريخ" value={form.startDate} onChange={(d) => set('startDate', d)} />
        <DatePicker label="إلى تاريخ" value={form.endDate} min={form.startDate || undefined} onChange={(d) => set('endDate', d)} />
        <Input label="حد الاستخدام الكلي" optional type="number" inputMode="numeric" value={form.totalUsageLimit} onChange={(e) => set('totalUsageLimit', e.target.value)} />
        <Input label="حد الاستخدام لكل عميلة" optional type="number" inputMode="numeric" value={form.perCustomerUsageLimit} onChange={(e) => set('perCustomerUsageLimit', e.target.value)} />
        <Switch checked={form.active} onChange={(v) => set('active', v)} label="فعّال" />
      </div>
      <p className="mt-3 text-[12px] text-[#8E717D]">الخصم يُطبّق على الخدمات والإضافات فقط، ولا يشمل رسوم التوصيل. التواريخ بتوقيت الرياض وتشمل اليومين.</p>
      {error && <p role="alert" className="mt-2 text-[13px] text-[#B4232C]">{error}</p>}
    </Modal>
  );
}
