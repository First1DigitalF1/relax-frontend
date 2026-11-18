import { useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Save, Undo2 } from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { useReorderServiceCategories, useSaveServiceCategory, useServiceCategories } from '@/src/hooks/useServices';
import { useToast } from '@/src/hooks/useToast';
import { cn } from '@/src/lib/utils';
import type { ServiceCategory } from '@/src/types/domain';
import { moveItem, sameOrder } from './categories';

/**
 * Admin list of service categories (inactive included): service counts, quick activate/deactivate,
 * up/down ordering saved explicitly, and edit through `onEdit`.
 */
export function CategoriesPanel({
  onEdit,
  onShowServices,
}: {
  onEdit: (category: ServiceCategory) => void;
  /** Opens the services tab filtered to this category (inactive categories included). */
  onShowServices: (category: ServiceCategory) => void;
}) {
  const toast = useToast();
  const { data: categories = [], isLoading, isError } = useServiceCategories();
  const save = useSaveServiceCategory();
  const reorder = useReorderServiceCategories();
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const serverIds = categories.map((c) => c.id);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const shown = (pendingOrder ?? serverIds).map((id) => byId.get(id)).filter((c): c is ServiceCategory => Boolean(c));
  const orderDirty = pendingOrder !== null && !sameOrder(pendingOrder, serverIds);

  const move = (index: number, delta: -1 | 1) => setPendingOrder(moveItem(shown.map((c) => c.id), index, delta));

  const saveOrder = async () => {
    if (!pendingOrder || reorder.isPending) return;
    try {
      await reorder.mutateAsync(pendingOrder);
      setPendingOrder(null);
      toast.success('تم حفظ ترتيب التصنيفات');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذر حفظ الترتيب');
    }
  };

  const toggleActive = async (category: ServiceCategory, active: boolean) => {
    if (togglingId) return;
    setTogglingId(category.id);
    try {
      await save.mutateAsync({ id: category.id, input: { active } });
      toast.success(active ? `تم تفعيل تصنيف ${category.nameAr}` : `تم إيقاف تصنيف ${category.nameAr}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذر تحديث التصنيف');
    } finally {
      setTogglingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-16 rounded-[12px]" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <Card>
        <EmptyState title="تعذر تحميل التصنيفات" description="حدّثي الصفحة وحاولي مرة أخرى." />
      </Card>
    );
  }
  if (categories.length === 0) {
    return (
      <Card>
        <EmptyState title="لا توجد تصنيفات بعد" description="أضيفي أول تصنيف لتنظيم الخدمات في المتجر." />
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {orderDirty && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#CF3A69]/30 bg-[#FFF9FA] px-4 py-3">
          <span className="text-[13px] text-[#2B151F]">تم تغيير ترتيب التصنيفات ولم يُحفظ بعد.</span>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              iconStart={<Undo2 className="w-4 h-4" />}
              onClick={() => setPendingOrder(null)}
              disabled={reorder.isPending}
            >
              تراجع
            </Button>
            <Button
              variant="primary"
              size="sm"
              iconStart={<Save className="w-4 h-4" />}
              loading={reorder.isPending}
              onClick={() => void saveOrder()}
            >
              حفظ الترتيب
            </Button>
          </div>
        </div>
      )}

      {shown.map((category, i) => (
        <Card key={category.id} className={cn('flex flex-wrap items-center justify-between gap-3', !category.active && 'opacity-70')}>
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-7 text-center text-[13px] font-bold text-[#8E717D] tabular-nums">{i + 1}</span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[15px] font-bold text-[#2B151F]">{category.nameAr}</span>
                {category.nameEn && (
                  <span dir="ltr" className="text-[12px] text-[#8E717D]">
                    {category.nameEn}
                  </span>
                )}
                {!category.active && <Badge variant="neutral">غير مفعّل</Badge>}
              </div>
              <div className="text-[12px] text-[#8E717D]">
                <span dir="ltr" className="tabular-nums">
                  {category.slug}
                </span>
                {category.servicesCount !== undefined && (
                  <span>
                    {' '}
                    · {category.activeServicesCount ?? 0} مفعّلة من {category.servicesCount} خدمات
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              aria-label={`تحريك ${category.nameAr} للأعلى`}
              iconStart={<ArrowUp className="w-4 h-4" />}
              onClick={() => move(i, -1)}
              disabled={i === 0 || reorder.isPending}
            />
            <Button
              variant="ghost"
              size="sm"
              aria-label={`تحريك ${category.nameAr} للأسفل`}
              iconStart={<ArrowDown className="w-4 h-4" />}
              onClick={() => move(i, 1)}
              disabled={i === shown.length - 1 || reorder.isPending}
            />
            <Switch
              size="sm"
              checked={category.active}
              onChange={(active) => void toggleActive(category, active)}
              label={category.active ? 'مفعّل' : 'موقوف'}
              disabled={togglingId !== null}
            />
            <Button
              variant="ghost"
              size="sm"
              aria-label={`عرض خدمات تصنيف ${category.nameAr}`}
              onClick={() => onShowServices(category)}
              disabled={!category.servicesCount}
            >
              الخدمات
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`تعديل تصنيف ${category.nameAr}`}
              iconStart={<Pencil className="w-4 h-4" />}
              onClick={() => onEdit(category)}
            >
              تعديل
            </Button>
          </div>
        </Card>
      ))}
      <p className="text-[11px] text-[#8E717D]">
        لا تُحذف التصنيفات، بل تُوقف. لا يمكن إيقاف تصنيف يحتوي على خدمات مفعّلة، والخدمات داخل تصنيف موقوف لا تظهر في المتجر.
      </p>
    </div>
  );
}
