import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { Switch } from '@/src/components/ui/Switch';
import { cn } from '@/src/lib/utils';
import type { ServiceHighlightKind } from '@/src/types/domain';
import type { HighlightDraft } from './syncHighlights';

const TITLES: Record<ServiceHighlightKind, { title: string; add: string; placeholderAr: string; placeholderEn: string }> = {
  BENEFIT: {
    title: 'الفوائد والمزايا',
    add: 'إضافة فائدة',
    placeholderAr: 'مثال: تنشيط الدورة الدموية',
    placeholderEn: 'e.g. Boosts circulation',
  },
  INCLUDE: {
    title: 'محتويات التجهيز المنزلي',
    add: 'إضافة عنصر',
    placeholderAr: 'مثال: مناشف معقمة',
    placeholderEn: 'e.g. Sterilised towels',
  },
};

interface HighlightsEditorProps {
  kind: ServiceHighlightKind;
  /** All drafts of every kind; only `kind` rows are shown. */
  drafts: HighlightDraft[];
  onChange: (drafts: HighlightDraft[]) => void;
  /** Keyed `<draft key>.textAr` / `<draft key>.textEn`. */
  errors: Record<string, string>;
  disabled?: boolean;
}

/**
 * Benefits or includes of a service: add, edit Ar/En text, reorder, deactivate.
 * Saved items are never deleted (only deactivated); unsaved new rows can be removed.
 */
export function HighlightsEditor({ kind, drafts, onChange, errors, disabled }: HighlightsEditorProps) {
  const t = TITLES[kind];
  const rows = drafts.filter((d) => d.kind === kind);

  const update = (key: string, patch: Partial<HighlightDraft>) =>
    onChange(drafts.map((d) => (d.key === key ? { ...d, ...patch } : d)));

  /** Swap a row with its neighbour of the same kind, keeping other kinds in place. */
  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    const reordered = [...rows];
    [reordered[index], reordered[target]] = [reordered[target]!, reordered[index]!];
    onChange([...drafts.filter((d) => d.kind !== kind), ...reordered]);
  };

  const add = () =>
    onChange([...drafts, { key: `new-${kind}-${Date.now()}`, kind, textAr: '', textEn: '', active: true }]);

  const remove = (key: string) => onChange(drafts.filter((d) => d.key !== key));

  return (
    <section className="space-y-3 rounded-[10px] border border-[#F3E8EC] bg-[#FFF9FA] p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[13px] font-bold text-[#2B151F]">
          {t.title} <span className="font-normal text-[#8E717D] tabular-nums">({rows.filter((r) => r.active).length})</span>
        </div>
        <Button variant="ghost" size="sm" iconStart={<Plus className="w-4 h-4" />} onClick={add} disabled={disabled}>
          {t.add}
        </Button>
      </div>

      {rows.length === 0 && <div className="text-[12px] text-[#8E717D]">لا توجد عناصر بعد.</div>}

      {rows.map((row, i) => (
        <div
          key={row.key}
          className={cn(
            'grid grid-cols-1 sm:grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_auto] items-start gap-2 rounded-[8px] bg-white p-2 border border-[#F3E8EC]',
            !row.active && 'opacity-60'
          )}
        >
          <div className="flex sm:flex-col items-center gap-1 pt-2 text-[12px] font-bold text-[#8E717D] tabular-nums">
            <span>{i + 1}</span>
            {!row.active && <Badge variant="neutral">غير مفعّل</Badge>}
          </div>
          <Input
            aria-label={`${t.title} بالعربية ${i + 1}`}
            placeholder={t.placeholderAr}
            value={row.textAr}
            onChange={(e) => update(row.key, { textAr: e.target.value })}
            error={errors[`${row.key}.textAr`]}
            disabled={disabled}
          />
          <Input
            aria-label={`${t.title} بالإنجليزية ${i + 1} (اختياري)`}
            placeholder={`${t.placeholderEn} (optional)`}
            dir="ltr"
            value={row.textEn}
            onChange={(e) => update(row.key, { textEn: e.target.value })}
            error={errors[`${row.key}.textEn`]}
            disabled={disabled}
          />
          <div className="flex items-center gap-1 pt-1">
            <Button
              variant="ghost"
              size="sm"
              aria-label="تحريك للأعلى"
              iconStart={<ArrowUp className="w-4 h-4" />}
              onClick={() => move(i, -1)}
              disabled={disabled || i === 0}
            />
            <Button
              variant="ghost"
              size="sm"
              aria-label="تحريك للأسفل"
              iconStart={<ArrowDown className="w-4 h-4" />}
              onClick={() => move(i, 1)}
              disabled={disabled || i === rows.length - 1}
            />
            {row.id ? (
              <Switch
                size="sm"
                checked={row.active}
                onChange={(active) => update(row.key, { active })}
                label={row.active ? 'مفعّل' : 'موقوف'}
                disabled={disabled}
              />
            ) : (
              <Button
                variant="ghost"
                size="sm"
                aria-label="إزالة العنصر غير المحفوظ"
                iconStart={<Trash2 className="w-4 h-4" />}
                onClick={() => remove(row.key)}
                disabled={disabled}
              />
            )}
          </div>
        </div>
      ))}
      <p className="text-[11px] text-[#8E717D]">
        العناصر المحفوظة لا تُحذف، بل تُوقف لتختفي من المتجر. النص الإنجليزي اختياري ويُعرض العربي عند غيابه.
      </p>
    </section>
  );
}
