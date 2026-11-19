import { useMemo, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Check, Plus, X } from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Switch } from '@/src/components/ui/Switch';
import { useSavePackage, useServiceCategories, useServices } from '@/src/hooks/useServices';
import { useToast } from '@/src/hooks/useToast';
import type { PackageInput } from '@/src/lib/api';
import { formatCurrency, formatDuration } from '@/src/lib/formatters';
import { ApiError } from '@/src/lib/http';
import { cn } from '@/src/lib/utils';
import type { SpaPackage } from '@/src/types/domain';
import {
  apiErrorToFieldErrors,
  emptyPackageForm,
  formToInput,
  formToPatch,
  moveItem,
  packageToForm,
  selectedTotals,
  serviceStatuses,
  validatePackageForm,
  type PackageFormValues,
  type ServiceStatus,
} from './packageForm';

/** Badge for a service's availability inside a package. */
function ServiceStatusBadge({ status }: { status: ServiceStatus | undefined }) {
  if (!status) return <Badge variant="danger">غير موجودة</Badge>;
  if (!status.active) return <Badge variant="neutral">خدمة موقوفة</Badge>;
  if (!status.categoryActive) return <Badge variant="warning">تصنيفها موقوف</Badge>;
  return null;
}

/**
 * Add/edit a service package. Rules come from packageForm/packageRules (backend mirror); the API stays authoritative.
 * Editing sends only changed fields, so a hidden active package (Q1) stays editable without re-checking availability.
 */
export function PackageFormModal({ pkg, onClose }: { pkg?: SpaPackage; onClose: () => void }) {
  const toast = useToast();
  const save = useSavePackage();
  const { data: services = [], isLoading: loadingServices } = useServices();
  const { data: categories = [] } = useServiceCategories();
  const [original] = useState<PackageFormValues | undefined>(() => (pkg ? packageToForm(pkg) : undefined));
  const [form, setForm] = useState<PackageFormValues>(() => original ?? emptyPackageForm());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [search, setSearch] = useState('');

  const statuses = useMemo(() => serviceStatuses(services, categories), [services, categories]);
  const totals = selectedTotals(form.serviceIds, statuses);
  const unavailableSelected = form.serviceIds.filter((id) => !statuses.get(id)?.available);

  const set = <K extends keyof PackageFormValues>(key: K, value: PackageFormValues[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };
  const toggleService = (id: string) =>
    set('serviceIds', form.serviceIds.includes(id) ? form.serviceIds.filter((x) => x !== id) : [...form.serviceIds, id]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (save.isPending) return; // no duplicate submissions
    const next = validatePackageForm(form, original, statuses);
    setErrors(next);
    if (Object.keys(next).length > 0) {
      toast.error('راجعي الحقول المحددة قبل الحفظ');
      return;
    }
    const input = original ? formToPatch(form, original) : formToInput(form);
    if (original && Object.keys(input).length === 0) {
      onClose();
      return;
    }
    try {
      const saved = await save.mutateAsync({ id: pkg?.id, input: input as PackageInput });
      toast.success(pkg ? `تم حفظ تعديلات باقة ${saved.nameAr}` : `تمت إضافة باقة ${saved.nameAr}`);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) setErrors(apiErrorToFieldErrors(err, statuses));
      toast.error(err instanceof Error ? err.message : 'تعذر حفظ الباقة');
    }
  };

  const filteredServices = services.filter(
    (s) => !search.trim() || s.nameAr.includes(search.trim()) || s.nameEn.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={pkg ? `تعديل باقة ${pkg.nameAr}` : 'إضافة باقة جديدة'}
      subtitle="الحقول بالإنجليزية اختيارية، ويُعرض النص العربي عند غيابها"
      hasUnsavedChanges={dirty}
      footer={(attemptClose) => (
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={attemptClose}>
            إلغاء
          </Button>
          <Button type="submit" form="package-form" variant="primary" loading={save.isPending}>
            {pkg ? 'حفظ التعديلات' : 'إضافة الباقة'}
          </Button>
        </div>
      )}
    >
      <form id="package-form" onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4" noValidate>
        <Input label="اسم الباقة بالعربية" requiredMark value={form.nameAr} onChange={(e) => set('nameAr', e.target.value)} error={errors.nameAr} />
        <Input label="اسم الباقة بالإنجليزية" optional dir="ltr" value={form.nameEn} onChange={(e) => set('nameEn', e.target.value)} error={errors.nameEn} />
        <Input
          label="الرابط المختصر (slug)"
          requiredMark
          dir="ltr"
          placeholder="relax-escape"
          hint="حروف إنجليزية صغيرة وأرقام وشرطات (kebab-case)"
          value={form.slug}
          onChange={(e) => set('slug', e.target.value)}
          error={errors.slug}
        />
        <Input
          label="المدة (دقيقة)"
          requiredMark
          inputMode="numeric"
          dir="ltr"
          hint={form.serviceIds.length ? `مجموع مدد الخدمات: ${formatDuration(totals.durationMinutes)} (للعلم فقط)` : 'تُحدَّد يدوياً للباقة'}
          value={form.durationMinutes}
          onChange={(e) => set('durationMinutes', e.target.value)}
          error={errors.durationMinutes}
        />
        <Input
          label="سعر الباقة (ر.س، شامل الضريبة)"
          requiredMark
          inputMode="decimal"
          dir="ltr"
          hint={form.serviceIds.length ? `مجموع أسعار الخدمات: ${formatCurrency(totals.price, false)} (للعلم فقط)` : undefined}
          value={form.price}
          onChange={(e) => set('price', e.target.value)}
          error={errors.price}
        />
        <Input
          label="السعر قبل الخصم (ر.س)"
          optional
          inputMode="decimal"
          dir="ltr"
          hint="اتركيه فارغاً لإلغاء السعر المشطوب؛ يجب أن يكون أعلى من سعر الباقة"
          value={form.originalPrice}
          onChange={(e) => set('originalPrice', e.target.value)}
          error={errors.originalPrice}
        />
        <Textarea
          label="الوصف بالعربية"
          requiredMark
          rows={3}
          value={form.descriptionAr}
          onChange={(e) => set('descriptionAr', e.target.value)}
          error={errors.descriptionAr}
        />
        <Textarea
          label="الوصف بالإنجليزية"
          optional
          rows={3}
          dir="ltr"
          value={form.descriptionEn}
          onChange={(e) => set('descriptionEn', e.target.value)}
          error={errors.descriptionEn}
        />
        <Input
          label="الشارة بالعربية"
          optional
          placeholder="الأكثر اختياراً"
          hint="عبارة قصيرة؛ لا تكتبي الأسعار هنا"
          value={form.badgeAr}
          onChange={(e) => set('badgeAr', e.target.value)}
          error={errors.badgeAr}
        />
        <Input
          label="الشارة بالإنجليزية"
          optional
          dir="ltr"
          value={form.badgeEn}
          onChange={(e) => set('badgeEn', e.target.value)}
          error={errors.badgeEn}
        />

        {/* Included services */}
        <section className="sm:col-span-2 space-y-3 rounded-[10px] border border-[#F3E8EC] bg-[#FFF9FA] p-3 sm:p-4" aria-label="الخدمات المشمولة">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[13px] font-bold text-[#2B151F]">
              الخدمات المشمولة <span className="text-[#CF3A69]">*</span>{' '}
              <span className="font-normal text-[#8E717D] tabular-nums">({form.serviceIds.length})</span>
            </div>
            {form.serviceIds.length > 0 && (
              <div className="text-[12px] text-[#8E717D] tabular-nums">
                المجموع: {formatCurrency(totals.price, false)} · {formatDuration(totals.durationMinutes)} (للعلم فقط)
              </div>
            )}
          </div>

          {form.serviceIds.length === 0 ? (
            <div className="text-[12px] text-[#8E717D]">لم تُضف خدمات بعد؛ اختاري خدمتين على الأقل من القائمة أدناه.</div>
          ) : (
            <ol className="space-y-2">
              {form.serviceIds.map((id, i) => {
                const st = statuses.get(id);
                return (
                  <li
                    key={id}
                    className={cn(
                      'flex flex-wrap items-center justify-between gap-2 rounded-[8px] border bg-white p-2',
                      st?.available ? 'border-[#F3E8EC]' : 'border-[#F59E0B]/50'
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="w-5 text-center text-[12px] font-bold text-[#8E717D] tabular-nums">{i + 1}</span>
                      <span className="truncate text-[13px] font-medium text-[#2B151F]">{st?.nameAr ?? id}</span>
                      <ServiceStatusBadge status={st} />
                    </div>
                    <div className="flex items-center gap-1">
                      {st && (
                        <span className="text-[12px] text-[#8E717D] tabular-nums">
                          {formatCurrency(st.price, false)} · {formatDuration(st.durationMinutes)}
                        </span>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`تحريك ${st?.nameAr ?? id} للأعلى`}
                        iconStart={<ArrowUp className="w-4 h-4" />}
                        onClick={() => set('serviceIds', moveItem(form.serviceIds, i, -1))}
                        disabled={i === 0}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`تحريك ${st?.nameAr ?? id} للأسفل`}
                        iconStart={<ArrowDown className="w-4 h-4" />}
                        onClick={() => set('serviceIds', moveItem(form.serviceIds, i, 1))}
                        disabled={i === form.serviceIds.length - 1}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`إزالة ${st?.nameAr ?? id} من الباقة`}
                        iconStart={<X className="w-4 h-4" />}
                        onClick={() => toggleService(id)}
                      />
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          {errors.serviceIds && (
            <p role="alert" className="text-[12px] text-[#EF4444]">
              {errors.serviceIds}
            </p>
          )}

          <div className="space-y-2 border-t border-[#F3E8EC] pt-3">
            <Input
              variant="search"
              aria-label="ابحثي عن خدمة لإضافتها"
              placeholder="ابحثي عن خدمة لإضافتها..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
            />
            {loadingServices ? (
              <div className="text-[12px] text-[#8E717D]">جاري تحميل الخدمات...</div>
            ) : (
              <div className="grid max-h-[240px] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
                {filteredServices.map((s) => {
                  const selected = form.serviceIds.includes(s.id);
                  const st = statuses.get(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleService(s.id)}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-[8px] border bg-white p-2 text-start transition-colors cursor-pointer',
                        selected ? 'border-[#CF3A69] bg-[#FFF9FA]' : 'border-[#F3E8EC] hover:border-[#E8D5DD]'
                      )}
                    >
                      <span className="min-w-0 space-y-0.5">
                        <span className="block truncate text-[13px] font-medium text-[#2B151F]">{s.nameAr}</span>
                        <span className="block text-[11px] text-[#8E717D] tabular-nums">
                          {formatCurrency(s.price, false)} · {formatDuration(s.durationMinutes)} · {s.category}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1">
                        <ServiceStatusBadge status={st} />
                        {selected ? <Check className="w-4 h-4 text-[#CF3A69]" /> : <Plus className="w-4 h-4 text-[#8E717D]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <div className="sm:col-span-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Switch checked={form.featured} onChange={(v) => set('featured', v)} label="باقة مميزة" />
          <div className="space-y-1">
            <Switch
              checked={form.active}
              onChange={(v) => set('active', v)}
              label="الباقة مفعّلة"
              description={
                unavailableSelected.length > 0
                  ? 'تحتوي خدمة غير متاحة: يمكن حفظها كمسودة موقوفة، ولا تُفعَّل قبل أن تصبح كل خدماتها متاحة'
                  : 'تظهر في المتجر عندما تكون كل خدماتها متاحة'
              }
            />
            {errors.active && (
              <p role="alert" className="text-[12px] text-[#EF4444]">
                {errors.active}
              </p>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
