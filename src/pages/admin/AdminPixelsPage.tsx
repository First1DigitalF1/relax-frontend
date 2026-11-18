import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  BarChart2,
  CheckCircle2,
  Code2,
  FlaskConical,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatNumber } from '@/src/lib/formatters';
import { cn } from '@/src/lib/utils';
import type { TrackingPixelConfig, TrackingPixelPlatform } from '@/src/types/domain';

const PLATFORM_META: Record<
  TrackingPixelPlatform,
  { badgeText: string; hint: string; placeholder: string; eventsCatalog: string[] }
> = {
  META: {
    badgeText: 'Meta Ads & Conversions API',
    hint: 'يتتبع زيارات المتجر وبدء الحجز وإتمام الدفع بدقة لرفع كفاءة حملات إنستغرام.',
    placeholder: '104829571203948',
    eventsCatalog: ['PageView', 'ViewContent', 'InitiateCheckout', 'Purchase'],
  },
  SNAPCHAT: {
    badgeText: 'Snap Pixel',
    hint: 'مثالي لقياس التحويلات والحجوزات القادمة من إعلانات سناب شات في السعودية.',
    placeholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
    eventsCatalog: ['PAGE_VIEW', 'VIEW_CONTENT', 'START_CHECKOUT', 'PURCHASE'],
  },
  TIKTOK: {
    badgeText: 'TikTok Events API',
    hint: 'يربط أحداث إتمام الحجز والدفع مباشرة مع مدير إعلانات تيك توك.',
    placeholder: 'CT9842AB710PQ4',
    eventsCatalog: ['ViewContent', 'AddToCart', 'InitiateCheckout', 'CompletePayment'],
  },
  GA4: {
    badgeText: 'Google Analytics 4',
    hint: 'تحليلات شاملة لمصادر الزيارات ومسار التحويل في المتجر الإلكتروني.',
    placeholder: 'G-XXXXXXXXXX',
    eventsCatalog: ['page_view', 'view_item', 'begin_checkout', 'purchase'],
  },
  GTM: {
    badgeText: 'Google Tag Manager',
    hint: 'حاوية موحدة لإدارة الوسوم والأكواد المخصصة دون تعديل الكود.',
    placeholder: 'GTM-XXXXXXX',
    eventsCatalog: ['all_events', 'custom_conversion'],
  },
};

export function AdminPixelsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [draftIds, setDraftIds] = useState<Record<string, string>>({});
  const [draftTokens, setDraftTokens] = useState<Record<string, string>>({});

  const pixelsQuery = useQuery({
    queryKey: ['tracking-pixels'],
    queryFn: api.getTrackingPixels,
  });

  const saveMut = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<Omit<TrackingPixelConfig, 'id' | 'platform' | 'nameAr'>>;
    }) => api.saveTrackingPixel(id, payload),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['tracking-pixels'] });
      toast.success(`تم حفظ إعدادات ${saved.nameAr}`);
    },
  });

  const testMut = useMutation({
    mutationFn: api.testTrackingPixel,
    onSuccess: (tested) => {
      queryClient.invalidateQueries({ queryKey: ['tracking-pixels'] });
      toast.success(`نجح فحص الاتصال وإرسال حدث اختباري لـ ${tested.nameAr}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const pixels = pixelsQuery.data ?? [];
  const activeCount = pixels.filter((p) => p.enabled && p.pixelId.trim()).length;
  const totalEventsTracked = pixels
    .filter((p) => p.enabled)
    .reduce((sum, p) => sum + p.events.length, 0);

  const toggleEvent = (pixel: TrackingPixelConfig, eventName: string) => {
    const exists = pixel.events.includes(eventName);
    const nextEvents = exists
      ? pixel.events.filter((e) => e !== eventName)
      : [...pixel.events, eventName];
    saveMut.mutate({ id: pixel.id, payload: { events: nextEvents } });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">أكواد التتبع والتحليلات (Pixels)</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            ربط بكسل المنصات الإعلانية وأحداث التحويل تلقائياً مع صفحة الحجز والدفع في متجرك
          </p>
        </div>
        <div className="flex items-center gap-2 text-[12.5px] text-[#5A3F4B]">
          <ShieldCheck className="w-4 h-4 text-[#10B981]" />
          <span>تفعيل تلقائي لأحداث الشراء والعملاء المحتملين</span>
        </div>
      </div>

      {/* KPI Strip */}
      {pixelsQuery.isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[96px] rounded-[14px]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>منصات التتبع المفعّلة</span>
              <Activity className="w-4 h-4 text-[#10B981]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatNumber(activeCount)} / {formatNumber(pixels.length)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">ترسل بيانات التحويل حياً</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>الأحداث المرصودة تلقائياً</span>
              <BarChart2 className="w-4 h-4 text-[#CF3A69]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatNumber(totalEventsTracked)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">تشمل المشاهدة وبدء الحجز والشراء</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>دعم Conversions API</span>
              <Code2 className="w-4 h-4 text-[#B02652]" />
            </div>
            <div className="text-[22px] font-bold text-[#10B981] mt-2">مدعوم (Server-Side)</div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">يتجاوز قيود حظر التتبع في iOS</div>
          </Card>
        </div>
      )}

      {/* Pixels Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {pixels.map((px) => {
          const meta = PLATFORM_META[px.platform];
          const currentId = draftIds[px.id] ?? px.pixelId;
          const currentToken = draftTokens[px.id] ?? px.capiToken ?? '';
          const isConfigured = currentId.trim().length > 0;

          return (
            <Card key={px.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11.5px] font-medium text-[#8E717D]" dir="ltr">
                      {meta.badgeText}
                    </div>
                    <h2 className="text-[16px] font-bold text-[#2B151F] mt-0.5">{px.nameAr}</h2>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Badge variant={px.enabled && isConfigured ? 'success' : 'neutral'}>
                      {px.enabled && isConfigured ? 'نشط' : 'غير مفعّل'}
                    </Badge>
                    <Switch
                      checked={px.enabled}
                      onChange={(next) => saveMut.mutate({ id: px.id, payload: { enabled: next } })}
                    />
                  </div>
                </div>

                <p className="text-[12.5px] text-[#5A3F4B] leading-relaxed">{meta.hint}</p>

                <div className="space-y-3">
                  <Input
                    label="معرّف التتبع (Pixel / Measurement ID)"
                    value={currentId}
                    onChange={(e) =>
                      setDraftIds((prev) => ({ ...prev, [px.id]: e.target.value }))
                    }
                    placeholder={meta.placeholder}
                    dir="ltr"
                  />

                  {px.platform === 'META' && (
                    <Input
                      label="رمز Conversions API (اختياري لزيادة دقة التتبع)"
                      value={currentToken}
                      onChange={(e) =>
                        setDraftTokens((prev) => ({ ...prev, [px.id]: e.target.value }))
                      }
                      placeholder="EAAK9..."
                      dir="ltr"
                    />
                  )}
                </div>

                {/* Tracked Events Selection */}
                <div className="space-y-1.5">
                  <div className="text-[12px] font-medium text-[#5A3F4B]">
                    الأحداث المُرسلة تلقائياً عند تفاعل العميلة:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {meta.eventsCatalog.map((ev) => {
                      const active = px.events.includes(ev);
                      return (
                        <button
                          key={ev}
                          type="button"
                          onClick={() => toggleEvent(px, ev)}
                          dir="ltr"
                          className={cn(
                            'px-2.5 py-1 rounded-[7px] text-[11.5px] font-mono border transition-colors cursor-pointer',
                            active
                              ? 'bg-[#FFF9FA] border-[#CF3A69] text-[#B02652] font-semibold'
                              : 'bg-white border-[#F3E8EC] text-[#8E717D]'
                          )}
                        >
                          {active ? `✓ ${ev}` : ev}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#F3E8EC] flex flex-wrap items-center justify-between gap-3">
                <div className="text-[11.5px] text-[#8E717D] tabular-nums">
                  {px.lastTestedAt ? (
                    <span className="inline-flex items-center gap-1 text-[#059669] font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>آخر فحص ناجح: {px.lastTestedAt}</span>
                    </span>
                  ) : (
                    <span>لم يتم فحص الاتصال بعد</span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    iconStart={<FlaskConical className="w-3.5 h-3.5" />}
                    loading={testMut.isPending}
                    onClick={() => testMut.mutate(px.id)}
                  >
                    فحص الحدث
                  </Button>
                  <Button
                    size="sm"
                    iconStart={<Save className="w-3.5 h-3.5" />}
                    loading={saveMut.isPending}
                    onClick={() =>
                      saveMut.mutate({
                        id: px.id,
                        payload: {
                          pixelId: currentId.trim(),
                          capiToken: px.platform === 'META' ? currentToken.trim() : undefined,
                          enabled: currentId.trim().length > 0 ? px.enabled : false,
                        },
                      })
                    }
                  >
                    حفظ
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
