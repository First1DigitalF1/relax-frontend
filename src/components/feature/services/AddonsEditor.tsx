import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { cn } from '@/src/lib/utils';
import { newAddonDraft, type AddonDraft } from './addons';

interface AddonsEditorProps {
  drafts: AddonDraft[];
  onChange: (drafts: AddonDraft[]) => void;
  /** Keyed `<draft key>.<field>`. */
  errors: Record<string, string>;
  disabled?: boolean;
  /** Existing add-ons are still loading (edit mode). */
  loading?: boolean;
  /** Existing add-ons could not be loaded; editing is disabled to avoid overwriting unseen data. */
  loadError?: string;
}

/**
 * Optional add-ons of a service: add, edit (Ar/En name and description, price, extra minutes), reorder, deactivate.
 * Saved add-ons are never deleted (only deactivated); unsaved new rows can be removed.
 */
export function AddonsEditor({ drafts, onChange, errors, disabled, loading, loadError }: AddonsEditorProps) {
  const locked = disabled || loading || Boolean(loadError);
  const update = (key: string, patch: Partial<AddonDraft>) =>
    onChange(drafts.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= drafts.length) return;
    const next = [...drafts];
    [next[index], next[target]] = [next[target]!, next[index]!];
    onChange(next);
  };

  return (
    <section className="space-y-3 rounded-[10px] border border-[#F3E8EC] bg-[#FFF9FA] p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[13px] font-bold text-[#2B151F]">
          الإضافات الاختيارية{' '}
          <span className="font-normal text-[#8E717D] tabular-nums">({drafts.filter((d) => d.active).length})</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          iconStart={<Plus className="w-4 h-4" />}
          onClick={() => onChange([...drafts, newAddonDraft()])}
          disabled={locked}
        >
          إضافة خيار
        </Button>
      </div>

      {loading && (
        <div className="space-y-2" aria-busy="true">
          <Skeleton className="h-24 rounded-[8px]" />
          <Skeleton className="h-24 rounded-[8px]" />
        </div>
      )}
      {loadError && <p role="alert" className="text-[12px] text-[#EF4444]">{loadError}</p>}
      {!loading && !loadError && drafts.length === 0 && (
        <div className="text-[12px] text-[#8E717D]">لا توجد إضافات لهذه الخدمة.</div>
      )}

      {!loading &&
        !loadError &&
        drafts.map((row, i) => (
          <div
            key={row.key}
            className={cn('rounded-[8px] bg-white p-3 border border-[#F3E8EC] space-y-2', !row.active && 'opacity-60')}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12px] font-bold text-[#8E717D] tabular-nums">
                <span>{i + 1}</span>
                {!row.active && <Badge variant="neutral">غير مفعّلة</Badge>}
                {!row.id && <Badge variant="info">جديدة</Badge>}
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="تحريك الإضافة للأعلى"
                  iconStart={<ArrowUp className="w-4 h-4" />}
                  onClick={() => move(i, -1)}
                  disabled={locked || i === 0}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="تحريك الإضافة للأسفل"
                  iconStart={<ArrowDown className="w-4 h-4" />}
                  onClick={() => move(i, 1)}
                  disabled={locked || i === drafts.length - 1}
                />
                {row.id ? (
                  <Switch
                    size="sm"
                    checked={row.active}
                    onChange={(active) => update(row.key, { active })}
                    label={row.active ? 'مفعّلة' : 'موقوفة'}
                    disabled={locked}
                  />
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="إزالة الإضافة غير المحفوظة"
                    iconStart={<Trash2 className="w-4 h-4" />}
                    onClick={() => onChange(drafts.filter((d) => d.key !== row.key))}
                    disabled={locked}
                  />
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Input
                label="اسم الإضافة بالعربية"
                requiredMark
                value={row.nameAr}
                onChange={(e) => update(row.key, { nameAr: e.target.value })}
                error={errors[`${row.key}.nameAr`]}
                disabled={locked}
              />
              <Input
                label="اسم الإضافة بالإنجليزية"
                optional
                dir="ltr"
                value={row.nameEn}
                onChange={(e) => update(row.key, { nameEn: e.target.value })}
                error={errors[`${row.key}.nameEn`]}
                disabled={locked}
              />
              <Input
                label="الوصف بالعربية"
                requiredMark
                value={row.descriptionAr}
                onChange={(e) => update(row.key, { descriptionAr: e.target.value })}
                error={errors[`${row.key}.descriptionAr`]}
                disabled={locked}
              />
              <Input
                label="الوصف بالإنجليزية"
                optional
                dir="ltr"
                value={row.descriptionEn}
                onChange={(e) => update(row.key, { descriptionEn: e.target.value })}
                error={errors[`${row.key}.descriptionEn`]}
                disabled={locked}
              />
              <Input
                label="السعر (ر.س، شامل الضريبة)"
                requiredMark
                inputMode="decimal"
                dir="ltr"
                value={row.price}
                onChange={(e) => update(row.key, { price: e.target.value })}
                error={errors[`${row.key}.price`]}
                disabled={locked}
              />
              <Input
                label="الدقائق الإضافية"
                requiredMark
                inputMode="numeric"
                dir="ltr"
                value={row.durationMinutes}
                onChange={(e) => update(row.key, { durationMinutes: e.target.value })}
                error={errors[`${row.key}.durationMinutes`]}
                disabled={locked}
              />
            </div>
          </div>
        ))}
      <p className="text-[11px] text-[#8E717D]">
        الإضافات المحفوظة لا تُحذف، بل تُوقف لتختفي من المتجر والحجز. تظهر في المتجر الإضافات المفعّلة فقط.
      </p>
    </section>
  );
}
