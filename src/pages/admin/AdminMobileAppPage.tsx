import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BellRing,
  Check,
  Copy,
  Download,
  QrCode,
  Save,
  Send,
  Smartphone,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { ColorPicker } from '@/src/components/ui/ColorPicker';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatNumber } from '@/src/lib/formatters';
import type { MobileAppConfig } from '@/src/types/domain';
import type { SelectOption } from '@/src/types/ui';

const PUSH_AUDIENCE_OPTIONS: SelectOption[] = [
  { value: 'ALL', label: 'جميع مستخدمات التطبيق' },
  { value: 'VIP', label: 'عضوات VIP والأبطال فقط' },
  { value: 'RIYADH_JEDDAH', label: 'عميلات الرياض وجدة' },
];

export function AdminMobileAppPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<Omit<MobileAppConfig, 'pushHistory'> | null>(null);
  const [pushModalOpen, setPushModalOpen] = useState(false);
  const [pushTitle, setPushTitle] = useState('');
  const [pushBody, setPushBody] = useState('');
  const [pushTarget, setPushTarget] = useState<'ALL' | 'VIP' | 'RIYADH_JEDDAH'>('ALL');
  const [copiedLink, setCopiedLink] = useState<'ios' | 'android' | null>(null);

  const appQuery = useQuery({
    queryKey: ['mobile-app-config'],
    queryFn: api.getMobileAppConfig,
  });

  useEffect(() => {
    if (appQuery.data && !form) {
      const { pushHistory: _ignored, ...rest } = appQuery.data;
      setForm(rest);
    }
  }, [appQuery.data, form]);

  const updateMut = useMutation({
    mutationFn: api.updateMobileAppConfig,
    onSuccess: (saved) => {
      const { pushHistory: _ignored, ...rest } = saved;
      setForm(rest);
      queryClient.invalidateQueries({ queryKey: ['mobile-app-config'] });
      toast.success('تم حفظ إعدادات تطبيق الجوال وتحديث المعاينة');
    },
  });

  const pushMut = useMutation({
    mutationFn: api.sendMobilePushBroadcast,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['mobile-app-config'] });
      setPushModalOpen(false);
      setPushTitle('');
      setPushBody('');
      toast.success('تم إرسال الإشعار الفوري (Push Notification) إلى أجهزة العميلات');
    },
  });

  const handleCopy = async (kind: 'ios' | 'android', url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(kind);
      toast.success('تم نسخ رابط المتجر بنجاح');
      window.setTimeout(() => setCopiedLink(null), 1600);
    } catch {
      toast.info('تعذر النسخ التلقائي');
    }
  };

  const config = appQuery.data;
  const activeForm = form;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">تطبيق الجوال (iOS و Android)</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            إدارة تطبيق العميلات بعلامتك التجارية، روابط المتاجر، خصائص الحجز السريع، والإشعارات الفورية
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            iconStart={<BellRing className="w-4 h-4" />}
            onClick={() => setPushModalOpen(true)}
          >
            إرسال إشعار Push
          </Button>
          {activeForm && (
            <Button
              iconStart={<Save className="w-4 h-4" />}
              loading={updateMut.isPending}
              onClick={() => updateMut.mutate(activeForm)}
            >
              حفظ إعدادات التطبيق
            </Button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      {appQuery.isLoading || !config ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-[98px] rounded-[14px]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>إجمالي التحميلات</span>
              <Download className="w-4 h-4 text-[#CF3A69]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatNumber(config.totalDownloads)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">App Store + Google Play</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>المستخدمات النشطات شهرياً</span>
              <Users className="w-4 h-4 text-[#10B981]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatNumber(config.monthlyActiveUsers)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">معدل عودة 68% شهرياً</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>تقييم التطبيق في المتاجر</span>
              <Star className="w-4 h-4 text-[#F59E0B]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {config.appRating} / 5
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">من 940 مراجعة موثقة</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>حالة الإصدارات</span>
              <Smartphone className="w-4 h-4 text-[#B02652]" />
            </div>
            <div className="mt-2 flex items-center gap-2 text-[13px] font-bold text-[#2B151F] tabular-nums" dir="ltr">
              <Badge variant="success">iOS {config.iosVersion}</Badge>
              <Badge variant="success">Android {config.androidVersion}</Badge>
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1.5">منشور ومتاح للعميلات</div>
          </Card>
        </div>
      )}

      {/* Main Content Split */}
      {activeForm && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 cols: Settings + Store Links + Push History */}
          <div className="lg:col-span-7 space-y-5">
            <Card className="p-6 space-y-4">
              <h2 className="text-[16px] font-bold text-[#2B151F]">هوية التطبيق وإعدادات المتاجر</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="اسم التطبيق (عربي)"
                  value={activeForm.appNameAr}
                  onChange={(e) => setForm({ ...activeForm, appNameAr: e.target.value })}
                />
                <Input
                  label="اسم التطبيق (إنجليزي)"
                  value={activeForm.appNameEn}
                  onChange={(e) => setForm({ ...activeForm, appNameEn: e.target.value })}
                  dir="ltr"
                />
                <Input
                  label="معرّف الحزمة (Bundle ID)"
                  value={activeForm.bundleId}
                  onChange={(e) => setForm({ ...activeForm, bundleId: e.target.value })}
                  dir="ltr"
                />
                <ColorPicker
                  label="اللون الرئيسي للتطبيق"
                  value={activeForm.primaryColor}
                  onChange={(hex) => setForm({ ...activeForm, primaryColor: hex })}
                />
              </div>

              <Input
                label="نص البنر الترحيبي داخل التطبيق"
                value={activeForm.welcomeBannerText}
                onChange={(e) => setForm({ ...activeForm, welcomeBannerText: e.target.value })}
              />

              {/* Store Links */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#F3E8EC]">
                <div className="space-y-1.5">
                  <div className="text-[12.5px] font-medium text-[#2B151F]">رابط Apple App Store</div>
                  <div className="flex items-center gap-1.5">
                    <Input
                      value={activeForm.iosStoreUrl}
                      onChange={(e) => setForm({ ...activeForm, iosStoreUrl: e.target.value })}
                      dir="ltr"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      iconStart={
                        copiedLink === 'ios' ? (
                          <Check className="w-3.5 h-3.5 text-[#10B981]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )
                      }
                      onClick={() => handleCopy('ios', activeForm.iosStoreUrl)}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="text-[12.5px] font-medium text-[#2B151F]">رابط Google Play</div>
                  <div className="flex items-center gap-1.5">
                    <Input
                      value={activeForm.androidStoreUrl}
                      onChange={(e) => setForm({ ...activeForm, androidStoreUrl: e.target.value })}
                      dir="ltr"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      iconStart={
                        copiedLink === 'android' ? (
                          <Check className="w-3.5 h-3.5 text-[#10B981]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )
                      }
                      onClick={() => handleCopy('android', activeForm.androidStoreUrl)}
                    />
                  </div>
                </div>
              </div>
            </Card>

            {/* Feature Switches */}
            <Card className="p-6 space-y-4">
              <h2 className="text-[16px] font-bold text-[#2B151F]">خصائص وتجربة المستخدم في التطبيق</h2>
              <div className="divide-y divide-[#F3E8EC]">
                {(
                  [
                    {
                      key: 'enableApplePayExpress',
                      title: 'الدفع السريع عبر Apple Pay ومدى',
                      desc: 'إتمام حجز الجلسة بضغطة زر واحدة دون إعادة إدخال البطاقة.',
                    },
                    {
                      key: 'enableLiveStaffTracking',
                      title: 'التتبع الحي لمسار الأخصائية',
                      desc: 'خريطة مباشرة توضح وقت وصول الأخصائية لمنزل العميلة.',
                    },
                    {
                      key: 'enableBiometricLogin',
                      title: 'الدخول ببصمة الوجه Face ID',
                      desc: 'تسجيل دخول فوري وآمن لحساب العميلة وسجل جلساتها.',
                    },
                    {
                      key: 'enablePushOffers',
                      title: 'إشعارات العروض الحصرية لمستخدمات التطبيق',
                      desc: 'إرسال تنبيهات فورية للعروض الموسمية وكوبونات العودة.',
                    },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="py-3.5 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-[14px] font-semibold text-[#2B151F]">{item.title}</div>
                      <div className="text-[12px] text-[#8E717D] mt-0.5">{item.desc}</div>
                    </div>
                    <Switch
                      checked={activeForm[item.key]}
                      onChange={(val) => setForm({ ...activeForm, [item.key]: val })}
                    />
                  </div>
                ))}
              </div>
            </Card>

            {/* Push Broadcast History */}
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-bold text-[#2B151F]">سجل الإشعارات الفورية (Push)</h2>
                <Button
                  size="sm"
                  variant="secondary"
                  iconStart={<Send className="w-3.5 h-3.5" />}
                  onClick={() => setPushModalOpen(true)}
                >
                  إشعار جديد
                </Button>
              </div>
              <div className="divide-y divide-[#F3E8EC]">
                {(config?.pushHistory ?? []).map((item) => (
                  <div key={item.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-bold text-[#2B151F]">{item.title}</span>
                      <span className="text-[11.5px] text-[#8E717D] tabular-nums">{item.sentAt}</span>
                    </div>
                    <p className="text-[12.5px] text-[#5A3F4B]">{item.body}</p>
                    <div className="text-[11.5px] text-[#8E717D] tabular-nums">
                      أُرسل إلى {formatNumber(item.sentCount)} جهاز · نسبة الفتح {item.openRatePercent}%
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Right 5 cols: Live iPhone Preview & QR Download */}
          <div className="lg:col-span-5 space-y-5">
            <Card className="p-6 flex flex-col items-center gap-5">
              <div className="text-center">
                <h2 className="text-[15.5px] font-bold text-[#2B151F]">معاينة حية لشاشة التطبيق</h2>
                <p className="text-[12px] text-[#8E717D]">تظهر التعديلات فورياً كما تراها العميلة</p>
              </div>

              {/* Phone Frame */}
              <div className="w-[280px] rounded-[34px] border-[6px] border-[#2B151F] bg-[#FFF9FA] overflow-hidden shadow-[0_20px_48px_rgba(43,21,31,0.16)]">
                {/* Status Notch */}
                <div className="h-6 bg-[#2B151F] flex items-center justify-center">
                  <span className="w-16 h-2.5 rounded-full bg-black/50" />
                </div>

                {/* App Header */}
                <div
                  className="p-4 text-white space-y-2"
                  style={{ backgroundColor: activeForm.primaryColor }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-bold">{activeForm.appNameAr}</span>
                    <Sparkles className="w-4 h-4 text-white/90" />
                  </div>
                  <p className="text-[11.5px] text-white/90 leading-relaxed">
                    {activeForm.welcomeBannerText}
                  </p>
                </div>

                {/* App Body Mock */}
                <div className="p-3.5 space-y-3">
                  <div className="p-3 rounded-[12px] bg-white border border-[#F3E8EC] space-y-1.5">
                    <div className="text-[12px] font-bold text-[#2B151F]">أقرب موعد متاح اليوم</div>
                    <div className="text-[11px] text-[#8E717D]">الساعة 4:00 عصراً · الرياض</div>
                    <div
                      className="mt-1 py-1.5 rounded-[7px] text-center text-[11.5px] font-bold text-white"
                      style={{ backgroundColor: activeForm.primaryColor }}
                    >
                      احجزي جلستك الآن
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="p-2.5 rounded-[10px] bg-white border border-[#F3E8EC]">
                      <div className="text-[11.5px] font-bold text-[#2B151F]">مساج سويدي</div>
                      <div className="text-[10.5px] text-[#8E717D] mt-0.5">299 ر.س</div>
                    </div>
                    <div className="p-2.5 rounded-[10px] bg-white border border-[#F3E8EC]">
                      <div className="text-[11.5px] font-bold text-[#2B151F]">حمام مغربي</div>
                      <div className="text-[10.5px] text-[#8E717D] mt-0.5">349 ر.س</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* QR Code Smart Download Card */}
              <div className="w-full p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] flex items-center gap-3.5">
                <span className="w-12 h-12 rounded-[10px] bg-white border border-[#F3E8EC] flex items-center justify-center shrink-0">
                  <QrCode className="w-7 h-7 text-[#2B151F]" />
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-[#2B151F]">
                    رمز QR الموحد لتحميل التطبيق
                  </div>
                  <p className="text-[11.5px] text-[#8E717D] mt-0.5">
                    يوجه العميلة تلقائياً إلى App Store أو Google Play حسب نوع جوالها
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Push Notification Modal */}
      <Modal
        open={pushModalOpen}
        onClose={() => setPushModalOpen(false)}
        title="إرسال إشعار فوري لمستخدمات التطبيق"
        subtitle="يصل التنبيه مباشرة لشاشة قفل الجوال لزيادة الحجوزات الفورية"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPushModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              loading={pushMut.isPending}
              iconStart={<Send className="w-4 h-4" />}
              onClick={() => {
                if (!pushTitle.trim() || !pushBody.trim()) {
                  toast.error('يرجى كتابة عنوان ونص الإشعار');
                  return;
                }
                pushMut.mutate({
                  title: pushTitle,
                  body: pushBody,
                  targetAudience: pushTarget,
                });
              }}
            >
              إرسال الإشعار الآن
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="الفئة المستهدفة"
            value={pushTarget}
            onChange={(val) => {
              if (val === 'ALL' || val === 'VIP' || val === 'RIYADH_JEDDAH') {
                setPushTarget(val);
              }
            }}
            options={PUSH_AUDIENCE_OPTIONS}
          />
          <Input
            label="عنوان الإشعار"
            requiredMark
            value={pushTitle}
            onChange={(e) => setPushTitle(e.target.value)}
            placeholder="مثال: جلسة دلال مسائية بخصم 20%"
          />
          <Textarea
            label="نص الرسالة"
            requiredMark
            rows={3}
            value={pushBody}
            onChange={(e) => setPushBody(e.target.value)}
            placeholder="اكتبي عرضاً قصيراً ومشجعاً للحجز..."
          />
        </div>
      </Modal>
    </div>
  );
}
