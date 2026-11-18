import { useState, type FormEvent } from 'react';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Switch } from '@/src/components/ui/Switch';
import { useSaveServiceCategory } from '@/src/hooks/useServices';
import { useToast } from '@/src/hooks/useToast';
import { ApiError } from '@/src/lib/http';
import type { ServiceCategory } from '@/src/types/domain';
import { categoryConstraintMessage, categoryPatch, validateCategoryForm, type CategoryFormValues } from './categories';

/** Add/edit a service category (names, slug, active). Order is changed in the categories list. */
export function CategoryFormModal({ category, onClose }: { category?: ServiceCategory; onClose: () => void }) {
  const toast = useToast();
  const save = useSaveServiceCategory();
  const [form, setForm] = useState<CategoryFormValues>({
    slug: category?.slug ?? '',
    nameAr: category?.nameAr ?? '',
    nameEn: category?.nameEn ?? '',
    active: category?.active ?? true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);

  const set = <K extends keyof CategoryFormValues>(key: K, value: CategoryFormValues[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (save.isPending) return; // no duplicate submissions
    const next = validateCategoryForm(form);
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const input = categoryPatch(form, category);
    if (category && Object.keys(input).length === 0) {
      onClose();
      return;
    }
    try {
      const saved = await save.mutateAsync({ id: category?.id, input });
      toast.success(category ? `تم حفظ تعديلات تصنيف ${saved.nameAr}` : `تمت إضافة تصنيف ${saved.nameAr}`);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'CATEGORY_SLUG_TAKEN') setErrors({ slug: err.message });
        else if (err.code === 'CATEGORY_HAS_ACTIVE_SERVICES') setErrors({ active: err.message });
        else if (err.code === 'VALIDATION_FAILED') {
          setErrors(
            Object.fromEntries(Object.entries(err.fieldErrors).map(([f, codes]) => [f, categoryConstraintMessage(f, codes)]))
          );
        }
      }
      toast.error(err instanceof Error ? err.message : 'تعذر حفظ التصنيف');
    }
  };

  const activeCount = category?.activeServicesCount ?? 0;

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title={category ? `تعديل تصنيف ${category.nameAr}` : 'إضافة تصنيف جديد'}
      subtitle="الاسم بالإنجليزية اختياري، ويُعرض الاسم العربي عند غيابه"
      hasUnsavedChanges={dirty}
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button type="submit" form="category-form" variant="primary" loading={save.isPending}>
            {category ? 'حفظ التعديلات' : 'إضافة التصنيف'}
          </Button>
        </div>
      }
    >
      <form id="category-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="اسم التصنيف بالعربية"
          requiredMark
          value={form.nameAr}
          onChange={(e) => set('nameAr', e.target.value)}
          error={errors.nameAr}
        />
        <Input
          label="اسم التصنيف بالإنجليزية"
          optional
          dir="ltr"
          value={form.nameEn}
          onChange={(e) => set('nameEn', e.target.value)}
          error={errors.nameEn}
        />
        <Input
          label="الرابط المختصر (slug)"
          requiredMark
          dir="ltr"
          placeholder="royal-bath"
          hint="حروف إنجليزية صغيرة وأرقام وشرطات (kebab-case)"
          value={form.slug}
          onChange={(e) => set('slug', e.target.value)}
          error={errors.slug}
        />
        <div className="space-y-1">
          <Switch
            checked={form.active}
            onChange={(v) => set('active', v)}
            label="التصنيف مفعّل ويظهر في المتجر"
            description={
              category && category.active && activeCount > 0
                ? `يحتوي على ${activeCount} خدمات مفعّلة، ولا يمكن إيقافه قبل إيقافها أو نقلها`
                : undefined
            }
          />
          {errors.active && (
            <p role="alert" className="text-[12px] text-[#EF4444]">
              {errors.active}
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
}
