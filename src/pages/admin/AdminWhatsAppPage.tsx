import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BadgeCheck,
  Calculator,
  CalendarClock,
  Check,
  CheckCheck,
  Copy,
  CreditCard,
  Link2,
  MessageCircle,
  PhoneCall,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Trash2,
  Unlink,
  Users,
} from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { RadioGroup } from '@/src/components/ui/RadioGroup';
import { Select } from '@/src/components/ui/Select';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Tabs } from '@/src/components/ui/Tabs';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatCurrency, formatNumber } from '@/src/lib/formatters';
import { cn } from '@/src/lib/utils';
import type {
  WhatsAppAudienceSegment,
  WhatsAppCampaign,
  WhatsAppCampaignStatus,
  WhatsAppMessageCategory,
} from '@/src/types/domain';
import type { SelectOption } from '@/src/types/ui';

const SEGMENT_LABELS: Record<WhatsAppAudienceSegment, string> = {
  ALL: 'جميع العميلات',
  CHAMPIONS: 'أبطال (أعلى إنفاق وتكرار)',
  LOYAL: 'أوفياء (4 زيارات فأكثر)',
  POTENTIAL: 'مؤهلات للولاء',
  NEW: 'عميلات جدد',
  AT_RISK: 'محتملون الفقد (+45 يوماً)',
  DORMANT: 'بحاجة لتنشيط',
};

const SEGMENT_MULTIPLIER: Record<WhatsAppAudienceSegment, number> = {
  ALL: 420,
  CHAMPIONS: 185,
  LOYAL: 110,
  POTENTIAL: 72,
  NEW: 48,
  AT_RISK: 94,
  DORMANT: 56,
};

const CAMPAIGN_STATUS_META: Record<
  WhatsAppCampaignStatus,
  { label: string; variant: 'success' | 'info' | 'neutral' }
> = {
  SENT: { label: 'تم الإرسال', variant: 'success' },
  SCHEDULED: { label: 'مجدولة', variant: 'info' },
  DRAFT: { label: 'مسودة', variant: 'neutral' },
};

const CAMPAIGN_PRESETS: Array<{
  id: string;
  label: string;
  templateName: string;
  category: WhatsAppMessageCategory;
  body: string;
}> = [
  {
    id: 'seasonal',
    label: 'عرض موسمي وخصم 20%',
    templateName: 'seasonal_relax_20',
    category: 'MARKETING',
    body: 'أهلاً {{client_name}} 🌸 خصصنا لكِ عرض الدلال المنزلي بخصم 20% على جلسات المساج والحمام المغربي. استخدمي الكود {{discount_code}} عند الحجز عبر {{store_link}}',
  },
  {
    id: 'winback',
    label: 'استرجاع العميلات المنقطعات',
    templateName: 'winback_vip_care',
    category: 'MARKETING',
    body: 'اشتقنا لكِ في ليتس ريلاكس {{client_name}} ✨ استعيدي هدوءكِ بجلسة سبا فندقية في منزلك مع خصم خاص {{discount_code}}. احجزي موعدك خلال ثوانٍ: {{store_link}}',
  },
  {
    id: 'vip_package',
    label: 'إطلاق باقة VIP فاخرة',
    templateName: 'vip_luxury_package',
    category: 'MARKETING',
    body: 'مساء الفخامة {{client_name}} 👑 متاح الآن حجز باقة هروب الاسترخاء لمدة ساعتين مع زيوت الأركان الدافئة وتوفير 79 ر.س عبر {{store_link}}',
  },
  {
    id: 'reminder_utility',
    label: 'تنبيه خدمة وتحديث المواعيد',
    templateName: 'service_schedule_notice',
    category: 'UTILITY',
    body: 'مرحباً {{client_name}}، تم تمديد ساعات الحجز المسائي في فرعك حتى 11:30 مساءً لخدمتك براحة تامة. اطلعي على المواعيد المتاحة: {{store_link}}',
  },
];

const SEGMENT_KEYS: WhatsAppAudienceSegment[] = [
  'ALL',
  'CHAMPIONS',
  'LOYAL',
  'POTENTIAL',
  'NEW',
  'AT_RISK',
  'DORMANT',
];

const CATEGORY_OPTIONS: SelectOption[] = [
  { value: 'MARKETING', label: 'تسويق وعروض (0.18 ر.س / محادثة)' },
  { value: 'UTILITY', label: 'معاملات وتنبيهات (0.07 ر.س / محادثة)' },
  { value: 'AUTHENTICATION', label: 'تحقق OTP (0.06 ر.س / محادثة)' },
  { value: 'SERVICE', label: 'خدمة عميلات (مجاني أول 1,000 شهرياً)' },
];

export function AdminWhatsAppPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'campaigns' | 'connection' | 'pricing'>('campaigns');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | WhatsAppCampaignStatus>('ALL');

  // Create campaign modal state
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [campaignTitle, setCampaignTitle] = useState('');
  const [campaignPreset, setCampaignPreset] = useState('seasonal');
  const [campaignSegment, setCampaignSegment] = useState<WhatsAppAudienceSegment>('ALL');
  const [campaignCategory, setCampaignCategory] = useState<WhatsAppMessageCategory>('MARKETING');
  const [campaignTemplateName, setCampaignTemplateName] = useState('seasonal_relax_20');
  const [campaignMessage, setCampaignMessage] = useState(CAMPAIGN_PRESETS[0]?.body ?? '');
  const [sendMode, setSendMode] = useState<'SEND_NOW' | 'SCHEDULE' | 'DRAFT'>('SEND_NOW');
  const [scheduledAt, setScheduledAt] = useState('2026-11-22 15:00');
  const [previewClientName] = useState('نورة القحطاني');

  // WABA connection & verification state
  const [editingPhone, setEditingPhone] = useState('');
  const [editingDisplayName, setEditingDisplayName] = useState('');
  const [editingWabaId, setEditingWabaId] = useState('');
  const [editingBudget, setEditingBudget] = useState('');
  const [connectionInitialized, setConnectionInitialized] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [webhookCopied, setWebhookCopied] = useState(false);

  // Test message sender state
  const [testPhone, setTestPhone] = useState('0501234567');
  const [testMessage, setTestMessage] = useState(
    'أهلاً نورة 🌸 هذه رسالة اختبار من ربط واتساب الأعمال لمنصة ليتس ريلاكس.'
  );
  const [lastTestReceipt, setLastTestReceipt] = useState<{
    deliveredAt: string;
    messageId: string;
  } | null>(null);

  // Meta Pricing Interactive Calculator state
  const [calcCategory, setCalcCategory] = useState<WhatsAppMessageCategory>('MARKETING');
  const [calcRecipients, setCalcRecipients] = useState(250);

  const hubQuery = useQuery({
    queryKey: ['whatsapp-hub'],
    queryFn: async () => {
      const data = await api.getWhatsAppHub();
      if (!connectionInitialized) {
        setEditingPhone(data.config.phoneNumber);
        setEditingDisplayName(data.config.displayName);
        setEditingWabaId(data.config.wabaId);
        setEditingBudget(String(data.config.monthlyBudgetSar));
        setConnectionInitialized(true);
      }
      return data;
    },
  });

  const createCampaignMut = useMutation({
    mutationFn: api.createWhatsAppCampaign,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['whatsapp-hub'] });
      setCampaignModalOpen(false);
      setCampaignTitle('');
      toast.success(
        created.status === 'SENT'
          ? 'تم إرسال الحملة عبر واتساب بنجاح'
          : created.status === 'SCHEDULED'
            ? 'تمت جدولة الحملة بنجاح'
            : 'تم حفظ الحملة كمسودة'
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const sendNowMut = useMutation({
    mutationFn: api.sendWhatsAppCampaignNow,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whatsapp-hub'] });
      toast.success('تم إطلاق الحملة وإرسال الرسائل للعميلات');
    },
  });

  const deleteCampaignMut = useMutation({
    mutationFn: api.deleteWhatsAppCampaign,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whatsapp-hub'] });
      toast.info('تم حذف الحملة');
    },
  });

  const updateConfigMut = useMutation({
    mutationFn: api.updateWhatsAppConfig,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whatsapp-hub'] });
      setOtpSent(false);
      setOtpCode('');
      toast.success('تم تحديث إعدادات ربط واتساب الأعمال');
    },
  });

  const testMsgMut = useMutation({
    mutationFn: api.sendWhatsAppTestMessage,
    onSuccess: (res) => {
      setLastTestReceipt(res);
      toast.success(`وصلت الرسالة التجريبية الساعة ${res.deliveredAt}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const data = hubQuery.data;
  const config = data?.config;
  const campaigns = data?.campaigns ?? [];
  const pricing = data?.pricing ?? [];

  const segmentOptions: SelectOption[] = useMemo(() => {
    return SEGMENT_KEYS.map((seg) => {
      const liveCount = data?.segmentCounts[seg] ?? 0;
      const reachCount = Math.max(liveCount, SEGMENT_MULTIPLIER[seg]);
      return {
        value: seg,
        label: `${SEGMENT_LABELS[seg]} (${formatNumber(reachCount)} عميلة)`,
      };
    });
  }, [data]);

  const selectedRecipientsCount = useMemo(() => {
    const live = data?.segmentCounts[campaignSegment] ?? 0;
    return Math.max(live, SEGMENT_MULTIPLIER[campaignSegment]);
  }, [data, campaignSegment]);

  const estimatedCampaignCost = useMemo(() => {
    const rate = pricing.find((p) => p.category === campaignCategory)?.sarPerConversation ?? 0.18;
    return Math.round(selectedRecipientsCount * rate * 100) / 100;
  }, [pricing, campaignCategory, selectedRecipientsCount]);

  const filteredCampaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.segmentLabel.toLowerCase().includes(q) ||
        c.messageBody.toLowerCase().includes(q)
      );
    });
  }, [campaigns, search, statusFilter]);

  const stats = useMemo(() => {
    const sent = campaigns.filter((c) => c.status === 'SENT');
    const totalSentMessages = sent.reduce((sum, c) => sum + c.recipientsCount, 0);
    const totalRead = sent.reduce((sum, c) => sum + c.readCount, 0);
    const totalDelivered = sent.reduce((sum, c) => sum + c.deliveredCount, 0);
    const readRate = totalDelivered > 0 ? Math.round((totalRead / totalDelivered) * 100) : 0;
    const totalConversions = sent.reduce((sum, c) => sum + c.convertedBookings, 0);
    return { totalSentMessages, readRate, totalConversions };
  }, [campaigns]);

  const renderedPreview = useMemo(() => {
    return campaignMessage
      .replaceAll('{{client_name}}', previewClientName)
      .replaceAll('{{discount_code}}', 'RELAX20')
      .replaceAll('{{store_link}}', 'letsrelax.sa/book');
  }, [campaignMessage, previewClientName]);

  const calcResult = useMemo(() => {
    const rate = pricing.find((p) => p.category === calcCategory);
    const unitSar = rate?.sarPerConversation ?? 0;
    const unitUsd = rate?.usdPerConversation ?? 0;
    const billableCount =
      calcCategory === 'SERVICE'
        ? Math.max(0, calcRecipients - (config?.freeServiceConversationsRemaining ?? 1000))
        : calcRecipients;
    const effectiveSarRate = calcCategory === 'SERVICE' ? 0.05 : unitSar;
    const effectiveUsdRate = calcCategory === 'SERVICE' ? 0.013 : unitUsd;
    const totalSar = Math.round(billableCount * effectiveSarRate * 100) / 100;
    const totalUsd = Math.round(billableCount * effectiveUsdRate * 100) / 100;
    return { billableCount, totalSar, totalUsd, unitSar };
  }, [pricing, calcCategory, calcRecipients, config]);

  const applyPreset = (presetId: string) => {
    setCampaignPreset(presetId);
    const found = CAMPAIGN_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setCampaignMessage(found.body);
      setCampaignTemplateName(found.templateName);
      setCampaignCategory(found.category);
    }
  };

  const insertToken = (token: string) => {
    setCampaignMessage((prev) => `${prev}${prev.endsWith(' ') || prev === '' ? '' : ' '}${token}`);
  };

  const handleSegmentChange = (val: string) => {
    const matched = SEGMENT_KEYS.find((k) => k === val);
    if (matched) setCampaignSegment(matched);
  };

  const handleCategoryChange = (val: string) => {
    if (val === 'MARKETING' || val === 'UTILITY' || val === 'AUTHENTICATION' || val === 'SERVICE') {
      setCampaignCategory(val);
    }
  };

  const handleTabChange = (id: string) => {
    if (id === 'campaigns' || id === 'connection' || id === 'pricing') {
      setActiveTab(id);
    }
  };

  const handleCopyWebhook = async () => {
    if (!config?.webhookUrl) return;
    try {
      await navigator.clipboard.writeText(config.webhookUrl);
      setWebhookCopied(true);
      toast.success('تم نسخ رابط Webhook بنجاح');
      window.setTimeout(() => setWebhookCopied(false), 1800);
    } catch {
      toast.info('تعذر النسخ التلقائي — يرجى النسخ يدوياً');
    }
  };

  const handleVerifyAndSaveConnection = () => {
    if (!editingPhone.trim() || !editingDisplayName.trim()) {
      toast.error('يرجى إدخال رقم الواتساب واسم العرض التجاري');
      return;
    }
    const parsedBudget = Number(editingBudget);
    updateConfigMut.mutate({
      connected: true,
      verifiedBusiness: true,
      phoneNumber: editingPhone.trim(),
      displayName: editingDisplayName.trim(),
      wabaId: editingWabaId.trim() || 'WABA-96648201947',
      monthlyBudgetSar: Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : 1200,
    });
  };

  const budgetPercent = config && config.monthlyBudgetSar > 0
    ? Math.min(100, Math.round((config.monthlySpentSar / config.monthlyBudgetSar) * 100))
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">حملات وربط واتساب الأعمال</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            إدارة ربط رقم واتساب الأعمال الرسمي (Meta Cloud API)، تسعيرة المحادثات، وإطلاق الحملات الترويجية
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            iconStart={<Calculator className="w-4 h-4" />}
            onClick={() => setActiveTab('pricing')}
          >
            تسعير رسائل Meta
          </Button>
          <Button
            iconStart={<Plus className="w-4 h-4" />}
            onClick={() => setCampaignModalOpen(true)}
          >
            حملة واتساب جديدة
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      {hubQuery.isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-[104px] rounded-[14px]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-[#8E717D]">حالة ربط واتساب الأعمال</span>
              <Badge variant={config?.connected ? 'success' : 'danger'}>
                {config?.connected ? 'متصل وموثق' : 'غير متصل'}
              </Badge>
            </div>
            <div className="text-[18px] font-bold text-[#2B151F] mt-2 tabular-nums" dir="ltr">
              {config?.phoneNumber ?? '+966 55 800 4422'}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1 truncate">
              {config?.displayName} · جودة {config?.qualityRating === 'GREEN' ? 'ممتازة (أخضر)' : 'متوسطة'}
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-[#8E717D]">رسائل الحملات المرسلة</span>
              <Send className="w-4 h-4 text-[#CF3A69]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatNumber(stats.totalSentMessages)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1 tabular-nums">
              أثمر عن {formatNumber(stats.totalConversions)} حجزاً مؤكداً
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-[#8E717D]">معدل فتح وقراءة الرسائل</span>
              <CheckCheck className="w-4 h-4 text-[#10B981]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {stats.readRate}%
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1 tabular-nums">
              {formatNumber(config?.freeServiceConversationsRemaining ?? 0)} محادثة خدمة مجانية متبقية
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-[#8E717D]">إنفاق Meta الشهري</span>
              <CreditCard className="w-4 h-4 text-[#B02652]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatCurrency(config?.monthlySpentSar ?? 0)}
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-[#F3E8EC] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#CF3A69] transition-all duration-300"
                style={{ width: `${budgetPercent}%` }}
              />
            </div>
            <div className="text-[11px] text-[#8E717D] mt-1 tabular-nums">
              {budgetPercent}% من الميزانية ({formatCurrency(config?.monthlyBudgetSar ?? 1200)})
            </div>
          </Card>
        </div>
      )}

      {/* Main Tabs */}
      <Tabs
        activeId={activeTab}
        onChange={handleTabChange}
        items={[
          {
            id: 'campaigns',
            label: 'حملات واتساب الترويجية',
            icon: <MessageCircle className="w-4 h-4" />,
            count: campaigns.length,
          },
          {
            id: 'connection',
            label: 'ربط رقم واتساب الأعمال',
            icon: <Link2 className="w-4 h-4" />,
          },
          {
            id: 'pricing',
            label: 'تسعير رسائل Meta والحاسبة',
            icon: <Calculator className="w-4 h-4" />,
          },
        ]}
      />

      {/* TAB 1: Campaigns */}
      {activeTab === 'campaigns' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'ALL', label: 'الكل' },
                  { id: 'SENT', label: 'المرسلة' },
                  { id: 'SCHEDULED', label: 'المجدولة' },
                  { id: 'DRAFT', label: 'المسودات' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={cn(
                    'px-3.5 py-1.5 rounded-[8px] text-[13px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                    statusFilter === item.id
                      ? 'bg-[#CF3A69] text-white border-[#CF3A69]'
                      : 'bg-white text-[#5A3F4B] border-[#F3E8EC] hover:border-[#E8D5DD]'
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="w-full sm:w-[280px]">
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث باسم الحملة أو نص الرسالة..."
                iconStart={<Search className="w-4 h-4" />}
              />
            </div>
          </div>

          {filteredCampaigns.length === 0 ? (
            <Card className="p-10 text-center">
              <MessageCircle className="w-9 h-9 text-[#CF3A69] mx-auto mb-3 opacity-80" />
              <h3 className="text-[16px] font-bold text-[#2B151F]">لا توجد حملات مطابقة</h3>
              <p className="text-[13px] text-[#8E717D] mt-1">
                أنشئي حملة واتساب ترويجية جديدة لاستهداف شرائح عميلاتك وزيادة الحجوزات.
              </p>
              <div className="mt-4">
                <Button iconStart={<Plus className="w-4 h-4" />} onClick={() => setCampaignModalOpen(true)}>
                  إنشاء حملة جديدة
                </Button>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredCampaigns.map((camp: WhatsAppCampaign) => {
                const statusMeta = CAMPAIGN_STATUS_META[camp.status];
                const readPct =
                  camp.deliveredCount > 0
                    ? Math.round((camp.readCount / camp.deliveredCount) * 100)
                    : 0;
                return (
                  <Card key={camp.id} className="p-5 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-[15.5px] font-bold text-[#2B151F] truncate">
                            {camp.title}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#8E717D] mt-1">
                            <span>الشريحة: {camp.segmentLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{formatNumber(camp.recipientsCount)} مستلمة</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              التكلفة: {formatCurrency(camp.estimatedCostSar)}
                            </span>
                          </div>
                        </div>
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      </div>

                      <div className="mt-3 p-3.5 rounded-[10px] bg-[#E7F8EE]/60 border border-[#C6EBD5] text-[13px] text-[#1F3A2B] leading-relaxed">
                        {camp.messageBody}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#F3E8EC] flex flex-wrap items-center justify-between gap-3">
                      {camp.status === 'SENT' ? (
                        <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#5A3F4B] tabular-nums">
                          <span>
                            الاستلام: <strong className="text-[#2B151F]">{formatNumber(camp.deliveredCount)}</strong>
                          </span>
                          <span>
                            القراءة: <strong className="text-[#10B981]">{readPct}%</strong>
                          </span>
                          <span>
                            الحجوزات: <strong className="text-[#CF3A69]">{formatNumber(camp.convertedBookings)}</strong>
                          </span>
                          <span className="text-[#8E717D]">{camp.sentAt}</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-[12px] text-[#8E717D]">
                          <CalendarClock className="w-3.5 h-3.5 text-[#CF3A69]" />
                          <span>
                            {camp.status === 'SCHEDULED'
                              ? `مجدولة للإرسال: ${camp.scheduledAt ?? 'قريباً'}`
                              : `مسودة محفوظة بتاريخ ${camp.createdAt}`}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        {camp.status !== 'SENT' && (
                          <Button
                            size="sm"
                            iconStart={<Send className="w-3.5 h-3.5" />}
                            loading={sendNowMut.isPending}
                            onClick={() => sendNowMut.mutate(camp.id)}
                          >
                            إرسال الآن
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`حذف ${camp.title}`}
                          iconStart={<Trash2 className="w-3.5 h-3.5 text-[#EF4444]" />}
                          onClick={() => deleteCampaignMut.mutate(camp.id)}
                        />
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: WhatsApp Business Connection */}
      {activeTab === 'connection' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Connection Form & Verification */}
          <Card className="lg:col-span-7 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F3E8EC]">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    'w-11 h-11 rounded-[12px] flex items-center justify-center',
                    config?.connected ? 'bg-[#D1FAE5] text-[#059669]' : 'bg-[#FEE2E2] text-[#DC2626]'
                  )}
                >
                  <PhoneCall className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-[16px] font-bold text-[#2B151F]">
                    إعدادات ربط واتساب الأعمال (WhatsApp Business API)
                  </h2>
                  <p className="text-[12.5px] text-[#8E717D]">
                    ربط مباشر مع منصة Meta السحابية لإرسال الحملات والتنبيهات الآلية باسم متجرك
                  </p>
                </div>
              </div>
              <Badge variant={config?.connected ? 'success' : 'danger'}>
                {config?.connected ? 'مربوط ونشط' : 'مفصول'}
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="رقم واتساب الأعمال الرسمي"
                value={editingPhone}
                onChange={(e) => setEditingPhone(e.target.value)}
                placeholder="+966 55 800 4422"
                dir="ltr"
              />
              <Input
                label="اسم العرض المعتمد لدى العميلات"
                value={editingDisplayName}
                onChange={(e) => setEditingDisplayName(e.target.value)}
                placeholder="Let's Relax Home Spa"
              />
              <Input
                label="معرّف حساب واتساب الأعمال (WABA ID)"
                value={editingWabaId}
                onChange={(e) => setEditingWabaId(e.target.value)}
                dir="ltr"
              />
              <Input
                label="حد الميزانية الشهرية للتنبيهات والحملات (ر.س)"
                type="number"
                value={editingBudget}
                onChange={(e) => setEditingBudget(e.target.value)}
                dir="ltr"
              />
            </div>

            {/* Meta Verification & Quality Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC]">
              <div>
                <div className="text-[11.5px] text-[#8E717D]">توثيق النشاط التجاري</div>
                <div className="flex items-center gap-1.5 mt-1 text-[13.5px] font-bold text-[#2B151F]">
                  <BadgeCheck className="w-4 h-4 text-[#059669]" />
                  <span>{config?.verifiedBusiness ? 'موثق لدى Meta' : 'قيد المراجعة'}</span>
                </div>
              </div>
              <div>
                <div className="text-[11.5px] text-[#8E717D]">تقييم جودة الرقم</div>
                <div className="flex items-center gap-1.5 mt-1 text-[13.5px] font-bold text-[#059669]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>مرتفع (أخضر)</span>
                </div>
              </div>
              <div>
                <div className="text-[11.5px] text-[#8E717D]">حد الإرسال اليومي</div>
                <div className="mt-1 text-[13.5px] font-bold text-[#2B151F] tabular-nums">
                  {config?.dailyLimitTier ?? '1,000 محادثة / يوم'}
                </div>
              </div>
            </div>

            {/* Webhook Endpoint */}
            <div className="space-y-1.5">
              <div className="text-[13px] font-medium text-[#2B151F]">رابط الاستقبال (Webhook URL)</div>
              <div className="flex items-center gap-2">
                <div
                  dir="ltr"
                  className="flex-1 h-10 px-3 rounded-[8px] border border-[#F3E8EC] bg-[#FFF9FA] flex items-center text-[13px] text-[#5A3F4B] font-mono truncate"
                >
                  {config?.webhookUrl}
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  iconStart={webhookCopied ? <Check className="w-4 h-4 text-[#10B981]" /> : <Copy className="w-4 h-4" />}
                  onClick={handleCopyWebhook}
                >
                  {webhookCopied ? 'تم النسخ' : 'نسخ'}
                </Button>
              </div>
            </div>

            {/* OTP Re-verification flow if disconnected or requested */}
            {otpSent && (
              <div className="p-4 rounded-[12px] bg-[#FEF3C7]/45 border border-[#F59E0B]/30 space-y-3">
                <div className="text-[13px] font-bold text-[#2B151F]">
                  تم إرسال رمز تحقق تجريبي إلى {editingPhone} (استخدمي الرمز 482910 للتفعيل)
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Input
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="أدخلي رمز التحقق المكون من 6 أرقام"
                    className="max-w-[220px]"
                    dir="ltr"
                  />
                  <Button
                    size="sm"
                    loading={updateConfigMut.isPending}
                    onClick={() => {
                      if (otpCode.trim().length < 4) {
                        toast.error('أدخلي رمز تحقق مكوناً من 4 أرقام على الأقل');
                        return;
                      }
                      handleVerifyAndSaveConnection();
                    }}
                  >
                    تأكيد وتفعيل الرقم
                  </Button>
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-[#F3E8EC] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {config?.connected ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    iconStart={<Unlink className="w-4 h-4 text-[#EF4444]" />}
                    onClick={() => updateConfigMut.mutate({ connected: false })}
                  >
                    فصل الربط مؤقتاً
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    iconStart={<RefreshCw className="w-4 h-4" />}
                    onClick={() => setOtpSent(true)}
                  >
                    إرسال رمز تحقق للربط
                  </Button>
                )}
              </div>

              <Button
                loading={updateConfigMut.isPending}
                onClick={handleVerifyAndSaveConnection}
              >
                حفظ إعدادات الربط
              </Button>
            </div>
          </Card>

          {/* Right column: Test Message Sender */}
          <Card className="lg:col-span-5 p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#F3E8EC]">
              <Smartphone className="w-5 h-5 text-[#CF3A69]" />
              <div>
                <h2 className="text-[15.5px] font-bold text-[#2B151F]">اختبار إرسال رسالة فورية</h2>
                <p className="text-[12px] text-[#8E717D]">
                  تأكدي من جاهزية القوالب وجودة التسليم إلى جوالكِ مباشرة
                </p>
              </div>
            </div>

            <Input
              label="رقم الجوال المستلم للاختبار"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              placeholder="0501234567"
              dir="ltr"
            />

            <Textarea
              label="نص الرسالة التجريبية"
              rows={4}
              value={testMessage}
              onChange={(e) => setTestMessage(e.target.value)}
            />

            <Button
              className="w-full"
              iconStart={<Send className="w-4 h-4" />}
              loading={testMsgMut.isPending}
              disabled={!config?.connected}
              onClick={() => testMsgMut.mutate({ recipientPhone: testPhone, message: testMessage })}
            >
              إرسال رسالة اختبار الآن
            </Button>

            {lastTestReceipt && (
              <div className="p-3.5 rounded-[10px] bg-[#D1FAE5]/45 border border-[#10B981]/30 text-[12.5px] text-[#065F46] space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCheck className="w-4 h-4" />
                  <span>تم التسليم بنجاح الساعة {lastTestReceipt.deliveredAt}</span>
                </div>
                <div className="font-mono text-[11px] opacity-80" dir="ltr">
                  Message ID: {lastTestReceipt.messageId}
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 3: Meta Messaging Pricing & Calculator */}
      {activeTab === 'pricing' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {pricing.map((rate) => (
              <Card key={rate.category} className="p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[15px] font-bold text-[#2B151F]">{rate.titleAr}</h3>
                    <Badge variant={rate.sarPerConversation === 0 ? 'success' : 'rose'}>
                      {rate.sarPerConversation === 0
                        ? 'مجاني (1,000/شهر)'
                        : `${rate.sarPerConversation} ر.س`}
                    </Badge>
                  </div>
                  <p className="text-[12.5px] text-[#5A3F4B] mt-2 leading-relaxed">
                    {rate.descriptionAr}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#F3E8EC] space-y-2">
                  <div className="flex items-center justify-between text-[12px] tabular-nums">
                    <span className="text-[#8E717D]">تعرفة Meta بالدولار</span>
                    <span className="font-semibold text-[#2B151F]" dir="ltr">
                      ${rate.usdPerConversation.toFixed(3)} / conv
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#8E717D] leading-relaxed">{rate.windowNote}</p>
                </div>
              </Card>
            ))}
          </div>

          {/* Interactive Meta Cost Calculator */}
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F3E8EC]">
              <div>
                <h2 className="text-[16px] font-bold text-[#2B151F]">
                  حاسبة تكلفة رسائل Meta التقديرية (المملكة العربية السعودية)
                </h2>
                <p className="text-[12.5px] text-[#8E717D] mt-0.5">
                  احسبي التكلفة المتوقعة قبل إطلاق الحملة بناءً على نوع القالب وعدد العميلات المستهدفات
                </p>
              </div>
              <Badge variant="info">سعر الصرف المرجعي: 3.75 ر.س</Badge>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-5 items-center">
              <div className="lg:col-span-7 space-y-4">
                <Select
                  label="فئة المحادثة لدى Meta"
                  value={calcCategory}
                  onChange={(val) => {
                    if (
                      val === 'MARKETING' ||
                      val === 'UTILITY' ||
                      val === 'AUTHENTICATION' ||
                      val === 'SERVICE'
                    ) {
                      setCalcCategory(val);
                    }
                  }}
                  options={CATEGORY_OPTIONS}
                />

                <div>
                  <div className="flex items-center justify-between text-[13px] font-medium text-[#2B151F] mb-2">
                    <span>عدد العميلات المستهدفات</span>
                    <span className="text-[#CF3A69] font-bold tabular-nums">
                      {formatNumber(calcRecipients)} عميلة
                    </span>
                  </div>
                  <input
                    type="range"
                    min={25}
                    max={2500}
                    step={25}
                    value={calcRecipients}
                    onChange={(e) => setCalcRecipients(Number(e.target.value))}
                    className="w-full accent-[#CF3A69] cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-[11px] text-[#8E717D] mt-1 tabular-nums">
                    <span>25</span>
                    <span>500</span>
                    <span>1,500</span>
                    <span>2,500</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 p-5 rounded-[14px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-3">
                <div className="text-[12.5px] text-[#8E717D]">التكلفة التقديرية الإجمالية</div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[28px] font-bold text-[#CF3A69] tabular-nums">
                    {formatCurrency(calcResult.totalSar)}
                  </span>
                  <span className="text-[13px] text-[#5A3F4B] tabular-nums" dir="ltr">
                    ≈ ${calcResult.totalUsd.toFixed(2)} USD
                  </span>
                </div>
                <div className="pt-2 border-t border-[#F3E8EC] space-y-1 text-[12px] text-[#5A3F4B] tabular-nums">
                  <div className="flex justify-between">
                    <span>المحادثات الخاضعة للرسوم:</span>
                    <strong>{formatNumber(calcResult.billableCount)} محادثة</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>سعر المحادثة الواحدة:</span>
                    <strong>
                      {calcCategory === 'SERVICE' && calcResult.billableCount === 0
                        ? 'ضمن الرصيد المجاني'
                        : `${calcResult.unitSar} ر.س`}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Modal: Create New WhatsApp Campaign */}
      <Modal
        open={campaignModalOpen}
        onClose={() => setCampaignModalOpen(false)}
        title="إنشاء حملة واتساب ترويجية جديدة"
        subtitle="صمّمي الرسالة، حددي شريحة العميلات، وراجعي تكلفة Meta التقديرية قبل الإرسال"
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCampaignModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              loading={createCampaignMut.isPending}
              iconStart={<Send className="w-4 h-4" />}
              onClick={() => {
                if (!campaignTitle.trim() || !campaignMessage.trim()) {
                  toast.error('يرجى كتابة عنوان الحملة ونص الرسالة');
                  return;
                }
                createCampaignMut.mutate({
                  title: campaignTitle,
                  segment: campaignSegment,
                  segmentLabel: SEGMENT_LABELS[campaignSegment],
                  templateName: campaignTemplateName,
                  messageBody: campaignMessage,
                  category: campaignCategory,
                  recipientsCount: selectedRecipientsCount,
                  mode: sendMode,
                  scheduledAt: sendMode === 'SCHEDULE' ? scheduledAt : undefined,
                });
              }}
            >
              {sendMode === 'SEND_NOW'
                ? 'إرسال الحملة الآن'
                : sendMode === 'SCHEDULE'
                  ? 'جدولة الحملة'
                  : 'حفظ كمسودة'}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Form Left */}
          <div className="lg:col-span-7 space-y-4">
            <Input
              label="اسم الحملة الداخلي"
              requiredMark
              value={campaignTitle}
              onChange={(e) => setCampaignTitle(e.target.value)}
              placeholder="مثال: عرض الويكند لعميلات الرياض"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Select
                label="الشريحة المستهدفة"
                value={campaignSegment}
                onChange={handleSegmentChange}
                options={segmentOptions}
              />
              <Select
                label="قالب رسالة جاهز"
                value={campaignPreset}
                onChange={applyPreset}
                options={CAMPAIGN_PRESETS.map((p) => ({ value: p.id, label: p.label }))}
              />
            </div>

            <Select
              label="تصنيف الرسالة في Meta"
              value={campaignCategory}
              onChange={handleCategoryChange}
              options={CATEGORY_OPTIONS}
            />

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <span className="text-[13px] font-medium text-[#2B151F]">نص الرسالة</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { token: '{{client_name}}', label: '+ اسم العميلة' },
                    { token: '{{discount_code}}', label: '+ كود الخصم' },
                    { token: '{{store_link}}', label: '+ رابط الحجز' },
                  ].map((item) => (
                    <button
                      key={item.token}
                      type="button"
                      onClick={() => insertToken(item.token)}
                      className="px-2 py-0.5 rounded-[6px] bg-[#FFF9FA] border border-[#F3E8EC] text-[11px] font-medium text-[#B02652] hover:border-[#CF3A69] cursor-pointer"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
              <Textarea
                rows={4}
                value={campaignMessage}
                onChange={(e) => setCampaignMessage(e.target.value)}
              />
            </div>

            <RadioGroup
              label="توقيت الإرسال"
              value={sendMode}
              onChange={(val) => {
                if (val === 'SEND_NOW' || val === 'SCHEDULE' || val === 'DRAFT') {
                  setSendMode(val);
                }
              }}
              layout="horizontal"
              options={[
                { value: 'SEND_NOW', label: 'إرسال فوري' },
                { value: 'SCHEDULE', label: 'جدولة لوقت محدد' },
                { value: 'DRAFT', label: 'حفظ كمسودة' },
              ]}
            />

            {sendMode === 'SCHEDULE' && (
              <Input
                label="تاريخ ووقت الإرسال"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                dir="ltr"
              />
            )}
          </div>

          {/* Live iPhone WhatsApp Preview Right */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-[18px] border border-[#E8D5DD] bg-[#EFEAE2] overflow-hidden shadow-sm">
              {/* WhatsApp Header */}
              <div className="px-4 py-3 bg-[#075E54] text-white flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-[#CF3A69] flex items-center justify-center text-[12px] font-bold">
                    LR
                  </span>
                  <div>
                    <div className="flex items-center gap-1 text-[13px] font-bold">
                      <span>{config?.displayName ?? "Let's Relax"}</span>
                      <BadgeCheck className="w-3.5 h-3.5 text-[#34B7F1]" />
                    </div>
                    <div className="text-[10.5px] text-white/80">حساب أعمال موثق</div>
                  </div>
                </div>
                <span className="text-[11px] text-white/75">معاينة</span>
              </div>

              {/* Chat Canvas */}
              <div className="p-4 min-h-[210px] flex flex-col justify-end gap-2">
                <div className="self-start max-w-[92%] rounded-[12px] rounded-tr-none bg-white p-3.5 shadow-sm border border-black/5">
                  <p className="text-[13px] text-[#111B21] leading-relaxed whitespace-pre-line">
                    {renderedPreview || 'اكتبي نص الرسالة لمعاينته هنا...'}
                  </p>
                  <div className="mt-2 pt-2 border-t border-black/5 flex items-center justify-between text-[11px] text-[#00A884] font-medium">
                    <span>احجزي جلستك الآن</span>
                    <span className="text-[10px] text-[#667781] tabular-nums">16:30</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Cost & Audience Summary */}
            <div className="p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-2 text-[12.5px]">
              <div className="flex items-center justify-between">
                <span className="text-[#5A3F4B] flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#CF3A69]" />
                  <span>العدد التقديري للمستلمات:</span>
                </span>
                <strong className="text-[#2B151F] tabular-nums">
                  {formatNumber(selectedRecipientsCount)} عميلة
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#5A3F4B]">التكلفة التقديرية عبر Meta:</span>
                <strong className="text-[#CF3A69] tabular-nums">
                  {formatCurrency(estimatedCampaignCost)}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
