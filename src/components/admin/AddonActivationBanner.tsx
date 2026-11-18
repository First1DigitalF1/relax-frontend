import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Clock3, Crown, Eye, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatCurrency } from '@/src/lib/formatters';
import type { AddonStatus } from '@/src/types/domain';

interface AddonActivationBannerProps {
  slug: string;
  previewActive: boolean;
  onTogglePreview: () => void;
}

export function AddonActivationBanner({
  slug,
  previewActive,
  onTogglePreview,
}: AddonActivationBannerProps) {
  const toast = useToast();
  const queryClient = useQueryClient();

  const addonQuery = useQuery({
    queryKey: ['addon-detail', slug],
    queryFn: () => api.getAddonBySlug(slug),
  });

  const statusMut = useMutation({
    mutationFn: (status: AddonStatus) => api.updateAddonStatus(slug, status),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['addon-detail', slug] });
      queryClient.invalidateQueries({ queryKey: ['marketplace-addons'] });
      if (updated.status === 'ACTIVE') {
        toast.success(`تم تفعيل إضافة "${updated.nameAr}" بنجاح`);
      } else if (updated.status === 'PENDING_ACTIVATION') {
        toast.info(`تم إرسال طلب تفعيل "${updated.nameAr}" — جاهزة لإكمال الربط`);
      } else {
        toast.info(`تم إيقاف اشتراك "${updated.nameAr}"`);
      }
    },
  });

  const addon = addonQuery.data;
  if (!addon) return null;

  if (addon.status === 'ACTIVE') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-[12px] bg-white border border-[#F3E8EC] text-[12.5px]">
        <div className="flex flex-wrap items-center gap-2 text-[#5A3F4B]">
          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
          <span className="font-semibold text-[#2B151F]">إضافة مفعّلة</span>
          <span aria-hidden="true">·</span>
          <span>{addon.categoryLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {addon.priceMonthlySar === 0 || addon.includedInPro
              ? 'مشمولة ضمن الباقة الاحترافية'
              : `${formatCurrency(addon.priceMonthlySar)} / شهرياً`}
          </span>
          {addon.activatedAt && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">منذ {addon.activatedAt}</span>
            </>
          )}
        </div>
        <Link
          to="/admin/addons"
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#CF3A69] hover:underline whitespace-nowrap shrink-0"
        >
          <span>سوق الإضافات (+38)</span>
          <ArrowRight className="w-3.5 h-3.5 rotate-180" />
        </Link>
      </div>
    );
  }

  const isPending = addon.status === 'PENDING_ACTIVATION';

  return (
    <Card className="p-5 border-[#E8D5DD] bg-gradient-to-l from-[#FFF9FA] via-white to-white">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isPending ? 'warning' : 'rose'}>
              {isPending ? 'قيد التفعيل' : 'إضافة مدفوعة'}
            </Badge>
            <span className="text-[12px] text-[#8E717D] tabular-nums">
              {addon.categoryLabel} ·{' '}
              {addon.priceMonthlySar === 0
                ? 'مشمولة في Pro'
                : `${formatCurrency(addon.priceMonthlySar)} شهرياً · تجربة 14 يوم مجاناً`}
            </span>
          </div>

          <h2 className="text-[17px] font-bold text-[#2B151F] flex items-center gap-2">
            {isPending ? (
              <Clock3 className="w-4.5 h-4.5 text-[#D97706] shrink-0" />
            ) : (
              <Crown className="w-4.5 h-4.5 text-[#CF3A69] shrink-0" />
            )}
            <span>{addon.nameAr}</span>
          </h2>

          <p className="text-[13px] text-[#5A3F4B] leading-relaxed">{addon.descriptionAr}</p>

          {isPending && addon.activationSteps && addon.activationSteps.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-[12px] text-[#5A3F4B]">
              {addon.activationSteps.map((step, idx) => (
                <span key={step} className="inline-flex items-center gap-1.5">
                  <span className="w-4.5 h-4.5 rounded-full bg-[#FEF3C7] text-[#B45309] text-[10.5px] font-bold flex items-center justify-center tabular-nums">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            iconStart={<Eye className="w-3.5 h-3.5" />}
            onClick={onTogglePreview}
          >
            {previewActive ? 'إخفاء المعاينة' : 'معاينة الشاشة الحية'}
          </Button>

          {!isPending && (
            <Button
              variant="secondary"
              size="sm"
              loading={statusMut.isPending}
              onClick={() => statusMut.mutate('PENDING_ACTIVATION')}
            >
              تقديم طلب تفعيل
            </Button>
          )}

          <Button
            size="sm"
            iconStart={<Sparkles className="w-3.5 h-3.5" />}
            loading={statusMut.isPending}
            onClick={() => statusMut.mutate('ACTIVE')}
          >
            {isPending ? 'إكمال التفعيل الفوري' : 'تفعيل مجاني 14 يوم'}
          </Button>
        </div>
      </div>
    </Card>
  );
}
