import { useState } from 'react';
import { ArrowDown, ArrowUp, Clock, Package, Pencil, Save, Undo2 } from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { usePackages, useReorderPackages, useSavePackage } from '@/src/hooks/useServices';
import { useToast } from '@/src/hooks/useToast';
import { formatCurrency, formatDuration } from '@/src/lib/formatters';
import { cn } from '@/src/lib/utils';
import type { SpaPackage } from '@/src/types/domain';
import { moveItem, sameList } from './packageForm';

/** Visitor visibility of a package, as the storefront applies it. */
function PackageStatusBadge({ pkg }: { pkg: SpaPackage }) {
  if (!pkg.active) return <Badge variant="neutral">غير نشطة</Badge>;
  if (pkg.hasUnavailableServices) return <Badge variant="warning">مخفية: تحتوي خدمة غير متاحة</Badge>;
  return <Badge variant="success">ظاهرة في المتجر</Badge>;
}

/**
 * Admin list of all packages (inactive included): visibility, included services and their availability,
 * quick activate/deactivate, explicit save/undo ordering, and edit through `onEdit`. Packages are never deleted.
 */
export function PackagesPanel({ onEdit }: { onEdit: (pkg: SpaPackage) => void }) {
  const toast = useToast();
  const { data: packages = [], isLoading, isError } = usePackages();
  const save = useSavePackage();
  const reorder = useReorderPackages();
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const serverIds = packages.map((p) => p.id);
  const byId = new Map(packages.map((p) => [p.id, p]));
  const shown = (pendingOrder ?? serverIds).map((id) => byId.get(id)).filter((p): p is SpaPackage => Boolean(p));
  const orderDirty = pendingOrder !== null && !sameList(pendingOrder, serverIds);

  const move = (index: number, delta: -1 | 1) => setPendingOrder(moveItem(shown.map((p) => p.id), index, delta));

  const saveOrder = async () => {
    if (!pendingOrder || reorder.isPending) return;
    try {
      await reorder.mutateAsync(pendingOrder);
      setPendingOrder(null);
      toast.success('تم حفظ ترتيب الباقات');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذر حفظ الترتيب');
    }
  };

  const toggleActive = async (pkg: SpaPackage, active: boolean) => {
    if (togglingId) return;
    setTogglingId(pkg.id);
    try {
      await save.mutateAsync({ id: pkg.id, input: { active } });
      toast.success(active ? `تم تفعيل باقة ${pkg.nameAr}` : `تم إيقاف باقة ${pkg.nameAr}`);
    } catch (err) {
      // e.g. PACKAGE_HAS_INACTIVE_SERVICES when activating a package that contains an unavailable service
      toast.error(err instanceof Error ? err.message : 'تعذر تحديث الباقة');
    } finally {
      setTogglingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-[12px]" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <Card>
        <EmptyState title="تعذر تحميل الباقات" description="حدّثي الصفحة وحاولي مرة أخرى." />
      </Card>
    );
  }
  if (packages.length === 0) {
    return (
      <Card>
        <EmptyState title="لا توجد باقات بعد" description="أضيفي أول باقة تجمع خدمتين أو أكثر بسعر خاص." />
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {orderDirty && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#CF3A69]/30 bg-[#FFF9FA] px-4 py-3">
          <span className="text-[13px] text-[#2B151F]">تم تغيير ترتيب الباقات ولم يُحفظ بعد.</span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" iconStart={<Undo2 className="w-4 h-4" />} onClick={() => setPendingOrder(null)} disabled={reorder.isPending}>
              تراجع
            </Button>
            <Button variant="primary" size="sm" iconStart={<Save className="w-4 h-4" />} loading={reorder.isPending} onClick={() => void saveOrder()}>
              حفظ الترتيب
            </Button>
          </div>
        </div>
      )}

      {shown.map((pkg, i) => (
        <Card key={pkg.id} className={cn('space-y-3', !pkg.active && 'opacity-75')}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-1 w-6 shrink-0 text-center text-[13px] font-bold text-[#8E717D] tabular-nums">{i + 1}</span>
              <span className="w-10 h-10 shrink-0 rounded-[10px] bg-[#F4D4DE]/60 text-[#CF3A69] flex items-center justify-center">
                <Package className="w-5 h-5" />
              </span>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[16px] font-bold text-[#2B151F]">{pkg.nameAr}</span>
                  {pkg.nameEn && (
                    <span dir="ltr" className="text-[12px] text-[#8E717D]">
                      {pkg.nameEn}
                    </span>
                  )}
                  <PackageStatusBadge pkg={pkg} />
                  {pkg.featured && <Badge variant="rose">مميزة</Badge>}
                  {pkg.badgeText && <Badge variant="info">{pkg.badgeText}</Badge>}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#8E717D]">
                  <span dir="ltr" className="tabular-nums">
                    {pkg.slug}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {formatDuration(pkg.durationMinutes)}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                aria-label={`تحريك ${pkg.nameAr} للأعلى`}
                iconStart={<ArrowUp className="w-4 h-4" />}
                onClick={() => move(i, -1)}
                disabled={i === 0 || reorder.isPending}
              />
              <Button
                variant="ghost"
                size="sm"
                aria-label={`تحريك ${pkg.nameAr} للأسفل`}
                iconStart={<ArrowDown className="w-4 h-4" />}
                onClick={() => move(i, 1)}
                disabled={i === shown.length - 1 || reorder.isPending}
              />
              <Switch
                size="sm"
                checked={pkg.active}
                onChange={(active) => void toggleActive(pkg, active)}
                label={pkg.active ? 'مفعّلة' : 'موقوفة'}
                disabled={togglingId !== null}
              />
              <Button
                variant="ghost"
                size="sm"
                aria-label={`تعديل باقة ${pkg.nameAr}`}
                iconStart={<Pencil className="w-4 h-4" />}
                onClick={() => onEdit(pkg)}
              >
                تعديل
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(pkg.services ?? pkg.serviceNames.map((nameAr, k) => ({ id: pkg.serviceIds[k] ?? nameAr, nameAr, active: true, categoryActive: true, available: true }))).map((s) => (
              <span
                key={s.id}
                className={cn(
                  'inline-flex items-center gap-1 rounded-[7px] border px-2.5 py-1 text-[12px]',
                  s.available ? 'border-[#F3E8EC] bg-[#FFF9FA] text-[#5A3F4B]' : 'border-[#F59E0B]/50 bg-[#FEF3C7]/40 text-[#92400E]'
                )}
              >
                {s.nameAr}
                {!s.active ? ' · موقوفة' : !s.categoryActive ? ' · تصنيفها موقوف' : ''}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-[#F3E8EC] pt-3">
            <div className="flex items-baseline gap-2">
              <span className="text-[18px] font-bold text-[#CF3A69] tabular-nums">{formatCurrency(pkg.price)}</span>
              {pkg.originalPrice !== undefined && (
                <span className="text-[12px] text-[#8E717D] line-through tabular-nums">{formatCurrency(pkg.originalPrice)}</span>
              )}
              {pkg.savings > 0 && <span className="text-[12px] font-medium text-[#10B981] tabular-nums">وفّر {formatCurrency(pkg.savings)}</span>}
            </div>
            {pkg.servicesTotalPrice !== undefined && (
              <span className="text-[12px] text-[#8E717D] tabular-nums">
                مجموع الخدمات: {formatCurrency(pkg.servicesTotalPrice)} · {formatDuration(pkg.servicesTotalDuration ?? 0)}
              </span>
            )}
          </div>
        </Card>
      ))}
      <p className="text-[11px] text-[#8E717D]">
        لا تُحذف الباقات، بل تُوقف. الباقة المفعّلة التي تحتوي خدمة غير متاحة تبقى مفعّلة لكنها لا تظهر في المتجر حتى تعود الخدمة متاحة.
      </p>
    </div>
  );
}
