import { useEffect, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AddonsEditor } from '@/src/components/feature/services/AddonsEditor';
import {
  addonConstraintMessage,
  toAddonDrafts,
  validateAddonDrafts,
  type AddonDraft,
} from '@/src/components/feature/services/addons';
import { syncServiceAddons, type AddonRowError } from '@/src/components/feature/services/syncAddons';
import { HighlightsEditor } from '@/src/components/feature/services/HighlightsEditor';
import { serviceHighlights } from '@/src/components/feature/services/highlights';
import { SERVICE_ORIGINAL_PRICE_MSG, serviceOriginalPriceError } from '@/src/components/feature/services/servicePricing';
import {
  HIGHLIGHT_KINDS,
  syncServiceHighlights,
  toDrafts,
  type HighlightDraft,
} from '@/src/components/feature/services/syncHighlights';
import { Button } from '@/src/components/ui/Button';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Switch } from '@/src/components/ui/Switch';
import { useSaveService, useServiceAddonsAdmin, useServiceCategories } from '@/src/hooks/useServices';
import { useToast } from '@/src/hooks/useToast';
import type { ServiceInput } from '@/src/lib/api';
import { ApiError } from '@/src/lib/http';
import type { ServiceAddonAdmin, ServiceHighlight, SpaService } from '@/src/types/domain';

type FieldErrors = Record<string, string>;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;
const MONEY = /^\d+(\.\d{1,2})?$/;
const INTEGER = /^-?\d+$/;
const REQUIRED = 'هذا الحقل مطلوب';
const MONEY_MSG = 'أدخلي مبلغاً صحيحاً بحد أقصى منزلتين عشريتين';
const SLUG_MSG = 'حروف إنجليزية صغيرة وأرقام وشرطات فقط، مثال: royal-moroccan-bath';
const DURATION_MSG = 'المدة بالدقائق بين 5 و 600';
const COLOR_MSG = 'لون بصيغة #RRGGBB، مثال: #CF3A69';

/** Maps API constraint codes (VALIDATION_FAILED details) to Arabic field messages. */
function constraintMessage(field: string, codes: string[]): string {
  if (field === 'slug' && codes.includes('matches')) return SLUG_MSG;
  if (field === 'accentColor') return COLOR_MSG;
  if (field === 'durationMinutes') return DURATION_MSG;
  if (codes.some((c) => c === 'minLength' || c === 'isNotEmpty' || c === 'isString')) return REQUIRED;
  if (codes.includes('maxLength')) return 'النص أطول من المسموح';
  if (codes.includes('maxDecimalPlaces') || codes.includes('isNumber')) return MONEY_MSG;
  if (codes.includes('min')) return 'لا يمكن أن تكون القيمة سالبة';
  if (codes.includes('max')) return 'القيمة أكبر من المسموح';
  if (codes.includes('isInt')) return 'أدخلي رقماً صحيحاً';
  return 'قيمة غير صالحة';
}

function serverFieldErrors(err: unknown): FieldErrors {
  if (!(err instanceof ApiError)) return {};
  if (err.code === 'SERVICE_SLUG_TAKEN') return { slug: err.message };
  if (err.code === 'SERVICE_ORIGINAL_PRICE_INVALID') return { originalPrice: SERVICE_ORIGINAL_PRICE_MSG };
  if (err.code === 'CATEGORY_NOT_FOUND' || err.code === 'CATEGORY_INACTIVE') return { categoryId: err.message };
  if (err.code !== 'VALIDATION_FAILED') return {};
  return Object.fromEntries(Object.entries(err.fieldErrors).map(([f, codes]) => [f, constraintMessage(f, codes)]));
}

/** Add/edit a service's own fields + category. Add-ons and benefits/includes are managed in later slices. */
export function ServiceFormModal({ service, onClose }: { service?: SpaService; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const saveService = useSaveService();
  const { data: categories = [] } = useServiceCategories();
  const [form, setForm] = useState({
    nameAr: service?.nameAr ?? '',
    nameEn: service?.nameEn ?? '',
    slug: service?.slug ?? '',
    categoryId: service?.categoryId ?? service?.category ?? '',
    price: service ? String(service.price) : '',
    originalPrice: service?.originalPrice !== undefined && service?.originalPrice !== null ? String(service.originalPrice) : '',
    durationMinutes: service ? String(service.durationMinutes) : '60',
    sortOrder: service?.sortOrder !== undefined ? String(service.sortOrder) : '',
    shortDescriptionAr: service?.shortDescription ?? '',
    shortDescriptionEn: service?.shortDescriptionEn ?? '',
    descriptionAr: service?.description ?? '',
    descriptionEn: service?.descriptionEn ?? '',
    accentColor: service?.accentColor ?? '#CF3A69',
    popular: service?.popular ?? false,
    active: service?.active ?? true,
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dirty, setDirty] = useState(false);
  // Benefits/includes: the server snapshot (for change detection) and the editable rows.
  const [originalHighlights] = useState<ServiceHighlight[]>(() => (service ? serviceHighlights(service) : []));
  const [highlightDrafts, setHighlightDrafts] = useState<HighlightDraft[]>(() => toDrafts(originalHighlights));
  // Set after a new service is created, so a retry (e.g. after a highlight error) updates it instead of creating twice.
  const [savedServiceId, setSavedServiceId] = useState<string | undefined>(service?.id);
  const [saving, setSaving] = useState(false);

  const changeHighlights = (next: HighlightDraft[]) => {
    setHighlightDrafts(next);
    setDirty(true);
  };

  // Add-ons: loaded from the admin endpoint (inactive included) when editing; empty for a new service.
  const addonsQuery = useServiceAddonsAdmin(service?.id);
  const [originalAddons, setOriginalAddons] = useState<ServiceAddonAdmin[]>([]);
  const [addonDrafts, setAddonDrafts] = useState<AddonDraft[]>([]);
  const [addonsReady, setAddonsReady] = useState(!service);
  useEffect(() => {
    if (addonsReady || !addonsQuery.data) return;
    setOriginalAddons(addonsQuery.data);
    setAddonDrafts(toAddonDrafts(addonsQuery.data));
    setAddonsReady(true);
  }, [addonsQuery.data, addonsReady]);

  const changeAddons = (next: AddonDraft[]) => {
    setAddonDrafts(next);
    setDirty(true);
  };

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return; // no duplicate submissions
    const next: FieldErrors = {};
    const slug = form.slug.trim();
    const duration = form.durationMinutes.trim();
    if (!form.nameAr.trim()) next.nameAr = REQUIRED;
    if (!SLUG.test(slug)) next.slug = slug ? SLUG_MSG : REQUIRED;
    if (!form.categoryId) next.categoryId = 'اختاري التصنيف';
    if (!MONEY.test(form.price.trim())) next.price = form.price.trim() ? MONEY_MSG : REQUIRED;
    if (form.originalPrice.trim() && !MONEY.test(form.originalPrice.trim())) next.originalPrice = MONEY_MSG;
    if (!next.price && form.originalPrice.trim() && !next.originalPrice) {
      const originalPriceError = serviceOriginalPriceError(Number(form.price.trim()), Number(form.originalPrice.trim()));
      if (originalPriceError) next.originalPrice = originalPriceError;
    }
    if (!INTEGER.test(duration) || Number(duration) < 5 || Number(duration) > 600) next.durationMinutes = DURATION_MSG;
    if (form.sortOrder.trim() && !INTEGER.test(form.sortOrder.trim())) next.sortOrder = 'أدخلي رقماً صحيحاً';
    if (!form.shortDescriptionAr.trim()) next.shortDescriptionAr = REQUIRED;
    if (!form.descriptionAr.trim()) next.descriptionAr = REQUIRED;
    if (!HEX_COLOR.test(form.accentColor.trim())) next.accentColor = COLOR_MSG;
    for (const d of highlightDrafts) {
      if (!d.textAr.trim()) next[`${d.key}.textAr`] = REQUIRED;
      else if (d.textAr.trim().length > 300) next[`${d.key}.textAr`] = 'النص أطول من المسموح (300 حرف)';
      if (d.textEn.trim().length > 300) next[`${d.key}.textEn`] = 'النص أطول من المسموح (300 حرف)';
    }
    const addonErrors = validateAddonDrafts(addonDrafts);
    Object.assign(next, addonErrors);
    setErrors(next);
    if (Object.keys(next).length > 0) {
      if (Object.keys(next).some((k) => k.includes('.text'))) toast.error('راجعي الفوائد ومحتويات التجهيز: النص العربي مطلوب');
      if (Object.keys(addonErrors).length > 0) toast.error('راجعي بيانات الإضافات قبل الحفظ');
      return;
    }

    const optional = (v: string) => v.trim() || null;
    const input: ServiceInput = {
      slug,
      categoryId: form.categoryId,
      nameAr: form.nameAr.trim(),
      nameEn: optional(form.nameEn),
      shortDescriptionAr: form.shortDescriptionAr.trim(),
      shortDescriptionEn: optional(form.shortDescriptionEn),
      descriptionAr: form.descriptionAr.trim(),
      descriptionEn: optional(form.descriptionEn),
      price: Number(form.price.trim()),
      // Empty = remove the strike-through price.
      originalPrice: form.originalPrice.trim() ? Number(form.originalPrice.trim()) : null,
      durationMinutes: Number(duration),
      popular: form.popular,
      active: form.active,
      accentColor: form.accentColor.trim(),
      ...(form.sortOrder.trim() ? { sortOrder: Number(form.sortOrder.trim()) } : {}),
    };
    setSaving(true);
    let serviceSaved = false;
    try {
      const saved = await saveService.mutateAsync({ id: savedServiceId, input });
      serviceSaved = true;
      setSavedServiceId(saved.id);
      await syncServiceHighlights(saved.id, highlightDrafts, originalHighlights, (key, id) =>
        setHighlightDrafts((prev) => prev.map((d) => (d.key === key ? { ...d, id } : d)))
      );
      // Only when the existing add-ons were loaded; otherwise we could overwrite data the admin never saw.
      if (addonsReady) {
        await syncServiceAddons(saved.id, addonDrafts, originalAddons, (key, id) =>
          setAddonDrafts((prev) => prev.map((d) => (d.key === key ? { ...d, id } : d)))
        );
      }
      await queryClient.invalidateQueries({ queryKey: ['services'] });
      await queryClient.invalidateQueries({ queryKey: ['service-addons'] });
      toast.success(service ? `تم حفظ تعديلات خدمة ${saved.nameAr}` : `تمت إضافة خدمة ${saved.nameAr}`);
      onClose();
    } catch (err) {
      const rowKey = (err as AddonRowError).rowKey;
      if (rowKey && err instanceof ApiError && err.code === 'VALIDATION_FAILED') {
        // API field errors from one add-on row -> show them on that row.
        setErrors(
          Object.fromEntries(
            Object.entries(err.fieldErrors).map(([field, codes]) => [`${rowKey}.${field}`, addonConstraintMessage(field, codes)])
          )
        );
      } else {
        setErrors(serverFieldErrors(err));
      }
      const message = err instanceof Error ? err.message : 'تعذر حفظ الخدمة';
      if (serviceSaved) {
        // Service fields were saved; only part of the lists failed. Saving again retries the rest without duplicates.
        void queryClient.invalidateQueries({ queryKey: ['services'] });
        void queryClient.invalidateQueries({ queryKey: ['service-addons'] });
        toast.error('تم حفظ بيانات الخدمة، لكن تعذر حفظ بعض الفوائد أو محتويات التجهيز أو الإضافات', message);
      } else {
        toast.error(message);
      }
    } finally {
      setSaving(false);
    }
  };

  const swatchValid = HEX_COLOR.test(form.accentColor.trim());

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={service ? `تعديل خدمة ${service.nameAr}` : 'إضافة خدمة جديدة'}
      subtitle="الحقول بالإنجليزية اختيارية ويُعرض العربي عند غيابها"
      hasUnsavedChanges={dirty}
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button type="submit" form="service-form" variant="primary" loading={saving}>
            {service ? 'حفظ التعديلات' : 'إضافة الخدمة'}
          </Button>
        </div>
      }
    >
      <form id="service-form" onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4" noValidate>
        <Input label="اسم الخدمة بالعربية" requiredMark value={form.nameAr} onChange={(e) => set('nameAr', e.target.value)} error={errors.nameAr} />
        <Input label="اسم الخدمة بالإنجليزية" optional dir="ltr" value={form.nameEn} onChange={(e) => set('nameEn', e.target.value)} error={errors.nameEn} />
        <Input
          label="الرابط المختصر (slug)"
          requiredMark
          dir="ltr"
          placeholder="royal-moroccan-bath"
          hint="حروف إنجليزية صغيرة وأرقام وشرطات (kebab-case)"
          value={form.slug}
          onChange={(e) => set('slug', e.target.value)}
          error={errors.slug}
        />
        <Select
          label="التصنيف"
          requiredMark
          placeholder="اختاري التصنيف"
          value={form.categoryId}
          onChange={(v) => set('categoryId', v)}
          options={categories.map((c) => ({ value: c.id, label: c.nameAr, hint: c.active ? undefined : 'غير مفعّل' }))}
          error={errors.categoryId}
        />
        <Input
          label="السعر (ر.س، شامل الضريبة)"
          requiredMark
          inputMode="decimal"
          dir="ltr"
          value={form.price}
          onChange={(e) => set('price', e.target.value)}
          error={errors.price}
        />
        <Input
          label="السعر قبل الخصم (ر.س)"
          optional
          inputMode="decimal"
          dir="ltr"
          hint="اتركيه فارغاً لإلغاء السعر المشطوب"
          value={form.originalPrice}
          onChange={(e) => set('originalPrice', e.target.value)}
          error={errors.originalPrice}
        />
        <Input
          label="المدة (دقيقة)"
          requiredMark
          inputMode="numeric"
          dir="ltr"
          value={form.durationMinutes}
          onChange={(e) => set('durationMinutes', e.target.value)}
          error={errors.durationMinutes}
        />
        <Input
          label="ترتيب العرض"
          optional
          inputMode="numeric"
          dir="ltr"
          hint="الأصغر يظهر أولاً"
          value={form.sortOrder}
          onChange={(e) => set('sortOrder', e.target.value)}
          error={errors.sortOrder}
        />
        <Input
          label="الوصف المختصر بالعربية"
          requiredMark
          value={form.shortDescriptionAr}
          onChange={(e) => set('shortDescriptionAr', e.target.value)}
          error={errors.shortDescriptionAr}
        />
        <Input
          label="الوصف المختصر بالإنجليزية"
          optional
          dir="ltr"
          value={form.shortDescriptionEn}
          onChange={(e) => set('shortDescriptionEn', e.target.value)}
          error={errors.shortDescriptionEn}
        />
        <Textarea
          label="الوصف الكامل بالعربية"
          requiredMark
          rows={4}
          value={form.descriptionAr}
          onChange={(e) => set('descriptionAr', e.target.value)}
          error={errors.descriptionAr}
        />
        <Textarea
          label="الوصف الكامل بالإنجليزية"
          optional
          rows={4}
          dir="ltr"
          value={form.descriptionEn}
          onChange={(e) => set('descriptionEn', e.target.value)}
          error={errors.descriptionEn}
        />
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="mt-[30px] w-10 h-10 shrink-0 rounded-[8px] border border-[#F3E8EC]"
            style={{ backgroundColor: swatchValid ? form.accentColor.trim() : 'transparent' }}
          />
          <Input
            containerClassName="flex-1"
            label="لون التمييز"
            dir="ltr"
            placeholder="#CF3A69"
            value={form.accentColor}
            onChange={(e) => set('accentColor', e.target.value)}
            error={errors.accentColor}
          />
        </div>
        <div className="flex flex-col justify-end gap-3 pb-1">
          <Switch checked={form.popular} onChange={(v) => set('popular', v)} label="الأكثر طلباً" />
          <Switch checked={form.active} onChange={(v) => set('active', v)} label="الخدمة مفعّلة ومعروضة في المتجر" />
        </div>
        <div className="sm:col-span-2 grid grid-cols-1 gap-4">
          {HIGHLIGHT_KINDS.map((kind) => (
            <HighlightsEditor
              key={kind}
              kind={kind}
              drafts={highlightDrafts}
              onChange={changeHighlights}
              errors={errors}
              disabled={saving}
            />
          ))}
          <AddonsEditor
            drafts={addonDrafts}
            onChange={changeAddons}
            errors={errors}
            disabled={saving}
            loading={Boolean(service) && !addonsReady && !addonsQuery.isError}
            loadError={addonsQuery.isError && !addonsReady ? 'تعذر تحميل الإضافات، أغلقي النافذة وحاولي مرة أخرى' : undefined}
          />
        </div>
      </form>
    </Modal>
  );
}
