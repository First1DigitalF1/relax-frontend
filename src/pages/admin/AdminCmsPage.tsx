import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Layers,
  MapPin,
  MessageSquareQuote,
  Monitor,
  Package,
  Pencil,
  Plus,
  Save,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { Accordion } from '@/src/components/ui/Accordion';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { ColorPicker } from '@/src/components/ui/ColorPicker';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { Tabs } from '@/src/components/ui/Tabs';
import { SEED_HOME_SECTIONS, SEED_THEME_CONFIG } from '@/src/data/cms';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { createId } from '@/src/lib/utils';
import type { HomeSection, HomeSectionType, StoreThemeConfig } from '@/src/types/domain';

const SECTION_TYPE_META: Record<
  HomeSectionType,
  { label: string; defaultTitle: string; defaultSubtitle: string }
> = {
  HERO: {
    label: 'القسم الرئيسي',
    defaultTitle: 'القسم الرئيسي',
    defaultSubtitle: 'الواجهة الافتتاحية مع العنوان الرئيسي وزر الحجز الفوري',
  },
  CATEGORIES: {
    label: 'التصنيفات',
    defaultTitle: 'تصنيفات الجلسات',
    defaultSubtitle: 'اختاري نوع الجلسة المناسبة لك من قائمة السبا المنزلي',
  },
  FEATURED_SERVICES: {
    label: 'الخدمات المميزة',
    defaultTitle: 'أكثر الجلسات طلباً',
    defaultSubtitle: 'خدماتنا المميزة الأعلى تقييماً من ضيفات ليتس ريلاكس',
  },
  PACKAGES: {
    label: 'الباقات',
    defaultTitle: 'الباقات الفاخرة',
    defaultSubtitle: 'باقات سبا متكاملة بتوفير يصل حتى 25% لكل زيارة',
  },
  REVIEWS: {
    label: 'آراء عملائنا',
    defaultTitle: 'آراء عملائنا',
    defaultSubtitle: 'تجارب حقيقية وتقييمات موثقة من عميلاتنا في المملكة',
  },
  BRANCHES: {
    label: 'المدن والفروع',
    defaultTitle: 'المدن المغطاة',
    defaultSubtitle: 'الرياض، جدة، الخبر والدمام ومكة المكرمة',
  },
  GALLERY: {
    label: 'معرض الصور',
    defaultTitle: 'لقطات من تجهيزاتنا الفاخرة',
    defaultSubtitle: 'نظرة على أجواء السبا المنزلي والتعقيم والزيوت العضوية',
  },
  BENEFITS: {
    label: 'لماذا نحن',
    defaultTitle: 'لماذا ليتس ريلاكس؟',
    defaultSubtitle: 'خصوصية تامة، تعقيم طبي معتمد، وأخصائيات محترفات',
  },
  BANNER: {
    label: 'بانر ترويجي',
    defaultTitle: 'عرض الموسم الملكي',
    defaultSubtitle: 'احجزي الآن واحصلي على ترقية مجانية لزيوت اللافندر العضوية',
  },
  FAQ: {
    label: 'الأسئلة الشائعة',
    defaultTitle: 'الأسئلة الشائعة',
    defaultSubtitle: 'كل ما يهمك معرفته حول التعقيم وتجهيزات الأخصائية',
  },
  CUSTOM: {
    label: 'قسم تعريفي مخصص',
    defaultTitle: 'عناية صُممت لراحتك',
    defaultSubtitle: 'نص تعريفي مخصص يظهر للزائرات في الصفحة الرئيسية',
  },
};

const SECTION_TYPE_OPTIONS = (Object.keys(SECTION_TYPE_META) as HomeSectionType[]).map((key) => ({
  value: key,
  label: SECTION_TYPE_META[key].label,
}));

function isHomeSectionType(val: string): val is HomeSectionType {
  return Object.prototype.hasOwnProperty.call(SECTION_TYPE_META, val);
}

export function AdminCmsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('theme');
  const [previewDevice, setPreviewDevice] = useState<'DESKTOP' | 'MOBILE'>('DESKTOP');

  const [theme, setTheme] = useState<StoreThemeConfig>(SEED_THEME_CONFIG);
  const [sections, setSections] = useState<HomeSection[]>(SEED_HOME_SECTIONS);
  const [initialized, setInitialized] = useState(false);

  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newSectionType, setNewSectionType] = useState<HomeSectionType>('GALLERY');
  const [newSectionTitle, setNewSectionTitle] = useState(SECTION_TYPE_META.GALLERY.defaultTitle);
  const [newSectionSubtitle, setNewSectionSubtitle] = useState(SECTION_TYPE_META.GALLERY.defaultSubtitle);
  const [newSectionCta, setNewSectionCta] = useState('اكتشفي المزيد');

  const [selectedSlug, setSelectedSlug] = useState('about');

  const { data, isLoading } = useQuery({
    queryKey: ['cms'],
    queryFn: () => api.getCmsContent(),
  });

  useEffect(() => {
    if (data && !initialized) {
      setTheme(data.themeConfig);
      setSections(data.homeSections);
      setInitialized(true);
    }
  }, [data, initialized]);

  const saveBuilder = useMutation({
    mutationFn: () =>
      api.saveCmsHomeBuilder({
        themeConfig: theme,
        homeSections: sections,
      }),
    onSuccess: (saved) => {
      setTheme(saved.themeConfig);
      setSections(saved.homeSections);
      void queryClient.invalidateQueries({ queryKey: ['cms'] });
      toast.success('تم حفظ أقسام الصفحة الرئيسية والمظهر ونشرها في المتجر');
    },
  });

  const toggleBanner = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => api.toggleCmsBanner(id, active),
    onSuccess: (_, vars) => {
      void queryClient.invalidateQueries({ queryKey: ['cms'] });
      toast.success(vars.active ? 'تم تفعيل البانر' : 'تم إخفاء البانر');
    },
  });

  const pages = data?.pages ?? [];
  const faqs = data?.faqs ?? [];
  const banners = data?.banners ?? [];
  const activePage = pages.find((p) => p.slug === selectedSlug) ?? pages[0];

  const visibleSections = useMemo(
    () => sections.filter((s) => s.visible),
    [sections]
  );

  const moveSection = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sections.length) return;
    setSections((prev) => {
      const next = [...prev];
      const current = next[index];
      const target = next[targetIndex];
      if (!current || !target) return prev;
      next[index] = target;
      next[targetIndex] = current;
      return next.map((sec, idx) => ({ ...sec, order: idx + 1 }));
    });
  };

  const toggleSectionVisible = (id: string) => {
    setSections((prev) =>
      prev.map((sec) => (sec.id === id ? { ...sec, visible: !sec.visible } : sec))
    );
  };

  const updateSectionField = (
    id: string,
    patch: Partial<Pick<HomeSection, 'titleAr' | 'subtitleAr' | 'ctaLabel' | 'badgeText' | 'itemsCount'>>
  ) => {
    setSections((prev) => prev.map((sec) => (sec.id === id ? { ...sec, ...patch } : sec)));
  };

  const deleteSection = (id: string) => {
    setSections((prev) =>
      prev
        .filter((sec) => sec.id !== id)
        .map((sec, idx) => ({ ...sec, order: idx + 1 }))
    );
    if (editingSectionId === id) {
      setEditingSectionId(null);
    }
    toast.info('تمت إزالة القسم — اضغطي «حفظ ونشر» لتطبيق التغيير');
  };

  const handleOpenAddSection = () => {
    const type: HomeSectionType = 'GALLERY';
    setNewSectionType(type);
    setNewSectionTitle(SECTION_TYPE_META[type].defaultTitle);
    setNewSectionSubtitle(SECTION_TYPE_META[type].defaultSubtitle);
    setNewSectionCta('اكتشفي المزيد');
    setAddModalOpen(true);
  };

  const handleAddSection = () => {
    if (!newSectionTitle.trim()) {
      toast.error('يرجى إدخال عنوان القسم');
      return;
    }
    const created: HomeSection = {
      id: createId('sec'),
      type: newSectionType,
      titleAr: newSectionTitle.trim(),
      subtitleAr: newSectionSubtitle.trim(),
      ctaLabel: newSectionCta.trim() || undefined,
      visible: true,
      order: sections.length + 1,
      itemsCount: 4,
    };
    setSections((prev) => [...prev, created]);
    setAddModalOpen(false);
    toast.success(`تمت إضافة قسم «${created.titleAr}» إلى الصفحة الرئيسية`);
  };

  const renderPreviewSection = (sec: HomeSection) => {
    const accent = theme.primaryHex;
    switch (sec.type) {
      case 'HERO':
        return (
          <div className="p-5 text-center space-y-2.5 bg-gradient-to-b from-[#FFF9FA] to-white border-b border-[#F3E8EC]">
            <div
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[8px] text-[11px] font-bold"
              style={{ backgroundColor: `${accent}18`, color: accent }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{sec.badgeText || 'سبا منزلي فاخر للسيدات'}</span>
            </div>
            <h4 className="text-[18px] font-bold text-[#2B151F] leading-snug">{theme.heroHeadline}</h4>
            <p className="text-[11px] text-[#5A3F4B] leading-relaxed max-w-md mx-auto">
              {theme.heroSubtext}
            </p>
            <div className="pt-1">
              <span
                className="inline-block px-4 py-1.5 rounded-[8px] text-[11px] font-bold text-white"
                style={{ backgroundColor: accent }}
              >
                {sec.ctaLabel || 'استكشفي الجلسات'}
              </span>
            </div>
          </div>
        );

      case 'CATEGORIES':
        return (
          <div className="p-4 space-y-2.5 border-b border-[#F3E8EC]">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13px] font-bold text-[#2B151F]">{sec.titleAr}</div>
                <div className="text-[10px] text-[#8E717D]">{sec.subtitleAr}</div>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {['المساج العلاجي', 'الحمام المغربي', 'العناية بالبشرة', 'الأظافر'].map((cat) => (
                <div
                  key={cat}
                  className="p-2 rounded-[9px] bg-[#FFF9FA] border border-[#F3E8EC] text-center"
                >
                  <div
                    className="w-6 h-6 rounded-[6px] mx-auto mb-1 flex items-center justify-center text-white"
                    style={{ backgroundColor: accent }}
                  >
                    <Sparkles className="w-3 h-3" />
                  </div>
                  <div className="text-[10px] font-bold text-[#2B151F] truncate">{cat}</div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'FEATURED_SERVICES':
        return (
          <div className="p-4 space-y-2.5 border-b border-[#F3E8EC]">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13px] font-bold text-[#2B151F]">{sec.titleAr}</div>
                <div className="text-[10px] text-[#8E717D]">{sec.subtitleAr}</div>
              </div>
              {sec.ctaLabel && (
                <span className="text-[10px] font-bold" style={{ color: accent }}>
                  {sec.ctaLabel}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { name: 'مساج سويدي ملكي', price: '320 ر.س', dur: '60 د' },
                { name: 'حمام مغربي بالأعشاب', price: '420 ر.س', dur: '90 د' },
              ].map((item) => (
                <div
                  key={item.name}
                  className="p-2.5 rounded-[10px] bg-white border border-[#F3E8EC] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#2B151F] truncate">{item.name}</div>
                    <div className="text-[10px] text-[#8E717D]">{item.dur}</div>
                  </div>
                  <span className="text-[11px] font-bold shrink-0" style={{ color: accent }}>
                    {item.price}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );

      case 'PACKAGES':
        return (
          <div className="p-4 space-y-2.5 bg-[#FFF9FA]/60 border-b border-[#F3E8EC]">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13px] font-bold text-[#2B151F]">{sec.titleAr}</div>
                <div className="text-[10px] text-[#8E717D]">{sec.subtitleAr}</div>
              </div>
              <Package className="w-4 h-4" style={{ color: accent }} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {['باقة هروب الاسترخاء', 'باقة العروس الملكية'].map((pkg) => (
                <div key={pkg} className="p-2.5 rounded-[10px] bg-white border border-[#F3E8EC]">
                  <div className="text-[11px] font-bold text-[#2B151F]">{pkg}</div>
                  <div className="text-[10px] mt-1 font-bold" style={{ color: accent }}>
                    وفّري حتى 120 ر.س
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'REVIEWS':
        return (
          <div className="p-4 space-y-2.5 border-b border-[#F3E8EC]">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[13px] font-bold text-[#2B151F]">{sec.titleAr}</div>
                <div className="text-[10px] text-[#8E717D]">{sec.subtitleAr}</div>
              </div>
              <MessageSquareQuote className="w-4 h-4" style={{ color: accent }} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { name: 'نورة القحطاني', text: 'تجربة راقية وتعقيم ممتاز والالتزام بالموعد فاق التوقعات.' },
                { name: 'سارة الدوسري', text: 'الحمام المغربي وصل بكل التجهيزات كأنني في منتجع 5 نجوم.' },
              ].map((rev) => (
                <div key={rev.name} className="p-2.5 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC]">
                  <div className="flex items-center gap-0.5 mb-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="w-2.5 h-2.5 text-[#F59E0B] fill-[#F59E0B]" />
                    ))}
                  </div>
                  <p className="text-[10px] text-[#5A3F4B] line-clamp-2">{rev.text}</p>
                  <div className="text-[10px] font-bold text-[#2B151F] mt-1">{rev.name}</div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'BRANCHES':
        return (
          <div className="p-4 space-y-2 border-b border-[#F3E8EC]">
            <div className="text-[13px] font-bold text-[#2B151F]">{sec.titleAr}</div>
            <div className="flex flex-wrap gap-1.5">
              {['الرياض', 'جدة', 'الخبر', 'مكة المكرمة'].map((city) => (
                <span
                  key={city}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[7px] bg-[#FFF9FA] border border-[#F3E8EC] text-[10px] font-bold text-[#2B151F]"
                >
                  <MapPin className="w-3 h-3" style={{ color: accent }} />
                  {city}
                </span>
              ))}
            </div>
          </div>
        );

      case 'GALLERY':
        return (
          <div className="p-4 space-y-2 border-b border-[#F3E8EC]">
            <div className="flex items-center justify-between">
              <div className="text-[13px] font-bold text-[#2B151F]">{sec.titleAr}</div>
              <ImageIcon className="w-4 h-4" style={{ color: accent }} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {['أجواء المساج', 'الحمام المغربي', 'عدة التعقيم'].map((cap) => (
                <div
                  key={cap}
                  className="h-14 rounded-[8px] bg-[#FFF0F5] border border-[#F3E8EC] flex items-center justify-center text-[10px] font-bold text-[#5A3F4B]"
                >
                  {cap}
                </div>
              ))}
            </div>
          </div>
        );

      default:
        return (
          <div className="p-4 border-b border-[#F3E8EC] flex items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-bold text-[#2B151F]">{sec.titleAr}</div>
              <div className="text-[10px] text-[#8E717D]">{sec.subtitleAr}</div>
            </div>
            {sec.ctaLabel && (
              <span
                className="px-2.5 py-1 rounded-[7px] text-[10px] font-bold text-white shrink-0"
                style={{ backgroundColor: accent }}
              >
                {sec.ctaLabel}
              </span>
            )}
          </div>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#2B151F]">مصمم المظهر والصفحات</h1>
          <p className="text-[13px] text-[#5A3F4B] mt-0.5">
            بناء وترتيب أقسام الصفحة الرئيسية، تخصيص الهوية البصرية، البانرات، والصفحات التعريفية
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            iconStart={<Eye className="w-4 h-4" />}
            onClick={() => window.open('/', '_self')}
          >
            معاينة المتجر الحي
          </Button>
          {tab === 'theme' && (
            <Button
              variant="primary"
              loading={saveBuilder.isPending}
              iconStart={<Save className="w-4 h-4" />}
              onClick={() => void saveBuilder.mutateAsync()}
            >
              حفظ ونشر المظهر
            </Button>
          )}
        </div>
      </div>

      <Tabs
        activeId={tab}
        onChange={setTab}
        items={[
          { id: 'theme', label: 'محرر الصفحة الرئيسية والمظهر', count: sections.length },
          { id: 'banners', label: 'البانرات الإعلانية', count: banners.length },
          { id: 'pages', label: 'الصفحات التعريفية', count: pages.length },
          { id: 'faqs', label: 'الأسئلة الشائعة', count: faqs.length },
        ]}
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-[12px]" />
      ) : tab === 'theme' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Identity + Home Section Builder */}
          <div className="lg:col-span-5 space-y-5">
            <Card className="space-y-4">
              <h3 className="text-[16px] font-bold text-[#2B151F]">إعدادات الهوية والواجهة</h3>
              <ColorPicker
                label="اللون الرئيسي للعلامة"
                value={theme.primaryHex}
                onChange={(hex) => setTheme((prev) => ({ ...prev, primaryHex: hex }))}
              />
              <Input
                label="عنوان الواجهة الرئيسي"
                value={theme.heroHeadline}
                onChange={(e) => setTheme((prev) => ({ ...prev, heroHeadline: e.target.value }))}
              />
              <Textarea
                label="النص التعريفي أسفل العنوان"
                rows={2}
                value={theme.heroSubtext}
                onChange={(e) => setTheme((prev) => ({ ...prev, heroSubtext: e.target.value }))}
              />
              <div className="p-3 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-2.5">
                <Switch
                  size="sm"
                  checked={theme.showAnnouncementBar}
                  onChange={(checked) =>
                    setTheme((prev) => ({ ...prev, showAnnouncementBar: checked }))
                  }
                  label="شريط الإعلانات العلوي"
                />
                {theme.showAnnouncementBar && (
                  <Input
                    value={theme.announcementText}
                    onChange={(e) =>
                      setTheme((prev) => ({ ...prev, announcementText: e.target.value }))
                    }
                    placeholder="نص العرض العلوي..."
                  />
                )}
              </div>
            </Card>

            {/* Full Home Sections Editor */}
            <Card className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-[16px] font-bold text-[#2B151F] flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#CF3A69]" />
                    <span>أقسام الصفحة الرئيسية</span>
                  </h3>
                  <p className="text-[12px] text-[#8E717D] mt-0.5 tabular-nums">
                    {visibleSections.length} أقسام ظاهرة من أصل {sections.length}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  iconStart={<Plus className="w-3.5 h-3.5" />}
                  onClick={handleOpenAddSection}
                >
                  إضافة قسم
                </Button>
              </div>

              <div className="space-y-2.5">
                {sections.map((sec, idx) => {
                  const isEditing = editingSectionId === sec.id;
                  return (
                    <div
                      key={sec.id}
                      className={`rounded-[10px] border p-3 transition-all ${
                        sec.visible
                          ? 'bg-white border-[#F3E8EC]'
                          : 'bg-[#FFF9FA]/60 border-dashed border-[#E8D5DD] opacity-80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 h-6 rounded-[6px] bg-[#FFF9FA] border border-[#F3E8EC] text-[11px] font-bold text-[#CF3A69] flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[13px] font-bold text-[#2B151F] truncate">
                                {sec.titleAr}
                              </span>
                              <Badge variant="neutral">
                                {SECTION_TYPE_META[sec.type].label}
                              </Badge>
                            </div>
                            <p className="text-[11px] text-[#8E717D] truncate">{sec.subtitleAr}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            aria-label="تحريك لأعلى"
                            onClick={() => moveSection(idx, -1)}
                            className="p-1.5 rounded-[6px] text-[#5A3F4B] hover:bg-[#FFF9FA] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sections.length - 1}
                            aria-label="تحريك لأسفل"
                            onClick={() => moveSection(idx, 1)}
                            className="p-1.5 rounded-[6px] text-[#5A3F4B] hover:bg-[#FFF9FA] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={sec.visible ? 'إخفاء القسم' : 'إظهار القسم'}
                            onClick={() => toggleSectionVisible(sec.id)}
                            className={`p-1.5 rounded-[6px] cursor-pointer ${
                              sec.visible
                                ? 'text-[#10B981] hover:bg-[#D1FAE5]/40'
                                : 'text-[#8E717D] hover:bg-[#F3E8EC]'
                            }`}
                          >
                            {sec.visible ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label="تعديل القسم"
                            onClick={() => setEditingSectionId(isEditing ? null : sec.id)}
                            className={`p-1.5 rounded-[6px] cursor-pointer ${
                              isEditing
                                ? 'bg-[#FFF0F5] text-[#CF3A69]'
                                : 'text-[#5A3F4B] hover:bg-[#FFF9FA]'
                            }`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {sec.type !== 'HERO' && (
                            <button
                              type="button"
                              aria-label="حذف القسم"
                              onClick={() => deleteSection(sec.id)}
                              className="p-1.5 rounded-[6px] text-[#8E717D] hover:text-[#EF4444] hover:bg-[#FEE2E2]/40 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isEditing && (
                        <div className="mt-3 pt-3 border-t border-[#F3E8EC] space-y-2.5">
                          <Input
                            label="عنوان القسم"
                            value={sec.titleAr}
                            onChange={(e) =>
                              updateSectionField(sec.id, { titleAr: e.target.value })
                            }
                          />
                          <Input
                            label="الوصف المختصر"
                            value={sec.subtitleAr}
                            onChange={(e) =>
                              updateSectionField(sec.id, { subtitleAr: e.target.value })
                            }
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              label="نص الزر (اختياري)"
                              value={sec.ctaLabel ?? ''}
                              onChange={(e) =>
                                updateSectionField(sec.id, { ctaLabel: e.target.value })
                              }
                            />
                            <Input
                              variant="number"
                              label="عدد العناصر"
                              min={1}
                              max={12}
                              value={String(sec.itemsCount ?? 4)}
                              onChange={(e) =>
                                updateSectionField(sec.id, {
                                  itemsCount: Math.max(1, Number(e.target.value) || 4),
                                })
                              }
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <Button
                variant="primary"
                fullWidth
                loading={saveBuilder.isPending}
                iconStart={<CheckCircle2 className="w-4 h-4" />}
                onClick={() => void saveBuilder.mutateAsync()}
              >
                نشر تعديلات الصفحة الرئيسية
              </Button>
            </Card>
          </div>

          {/* Right Column: Dynamic Multi-Section Storefront Preview */}
          <Card className="lg:col-span-7 space-y-4 lg:sticky lg:top-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[15px] font-bold text-[#2B151F]">معاينة فورية للمتجر</span>
                <p className="text-[12px] text-[#8E717D]">
                  تعكس الترتيب الحالي والأقسام المفعلة مباشرة
                </p>
              </div>
              <Tabs
                variant="segment"
                activeId={previewDevice}
                onChange={(v) => setPreviewDevice(v === 'MOBILE' ? 'MOBILE' : 'DESKTOP')}
                items={[
                  { id: 'DESKTOP', label: 'سطح المكتب', icon: <Monitor className="w-3.5 h-3.5" /> },
                  { id: 'MOBILE', label: 'الجوال', icon: <Smartphone className="w-3.5 h-3.5" /> },
                ]}
              />
            </div>

            <div className="flex justify-center bg-[#FFF9FA] border border-[#F3E8EC] rounded-[12px] p-4 max-h-[760px] overflow-y-auto">
              <div
                className={`bg-white rounded-[16px] border border-[#F3E8EC] shadow-sm overflow-hidden transition-all duration-200 ${
                  previewDevice === 'MOBILE' ? 'w-[340px]' : 'w-full'
                }`}
              >
                {theme.showAnnouncementBar && theme.announcementText.trim() && (
                  <div
                    className="px-3 py-1.5 text-center text-[11px] font-bold text-white"
                    style={{ backgroundColor: theme.primaryHex }}
                  >
                    {theme.announcementText}
                  </div>
                )}

                <div className="px-4 py-3 border-b border-[#F3E8EC] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-7 h-7 rounded-[7px] flex items-center justify-center text-white"
                      style={{ backgroundColor: theme.primaryHex }}
                    >
                      <Crown className="w-4 h-4" />
                    </span>
                    <span className="text-[14px] font-bold text-[#2B151F]">ليتس ريلاكس</span>
                  </div>
                  <span
                    className="px-2.5 py-1 rounded-[7px] text-[11px] font-bold text-white"
                    style={{ backgroundColor: theme.primaryHex }}
                  >
                    احجزي الآن
                  </span>
                </div>

                {visibleSections.length === 0 ? (
                  <div className="p-10 text-center text-[13px] text-[#8E717D]">
                    جميع أقسام الصفحة الرئيسية مخفية حالياً. فعّلي قسماً واحداً على الأقل للمعاينة.
                  </div>
                ) : (
                  <div>
                    {visibleSections.map((sec) => (
                      <div key={sec.id}>{renderPreviewSection(sec)}</div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      ) : tab === 'banners' ? (
        <div className="space-y-3">
          {banners.map((banner) => (
            <Card key={banner.id} className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[16px] font-bold text-[#2B151F]">{banner.title}</span>
                  <Badge variant={banner.active ? 'success' : 'neutral'}>
                    {banner.active ? 'ظاهر بالمتجر' : 'مخفي'}
                  </Badge>
                </div>
                <p className="text-[13px] text-[#5A3F4B]">{banner.subtitle}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[12px] text-[#8E717D]">الترتيب #{banner.order}</span>
                <Switch
                  checked={banner.active}
                  onChange={(next) => void toggleBanner.mutateAsync({ id: banner.id, active: next })}
                />
              </div>
            </Card>
          ))}
        </div>
      ) : tab === 'pages' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card padding="compact" className="lg:col-span-4 space-y-1">
            {pages.map((pg) => (
              <button
                key={pg.slug}
                type="button"
                onClick={() => setSelectedSlug(pg.slug)}
                className={`w-full px-3.5 py-2.5 rounded-[9px] text-start flex items-center justify-between transition-colors cursor-pointer ${
                  activePage?.slug === pg.slug
                    ? 'bg-[#F4D4DE]/50 text-[#CF3A69] font-bold'
                    : 'text-[#2B151F] hover:bg-[#FFF9FA]'
                }`}
              >
                <span className="inline-flex items-center gap-2 text-[14px]">
                  <FileText className="w-4 h-4" />
                  {pg.titleAr}
                </span>
                <span className="text-[11px] text-[#8E717D] tabular-nums">{pg.updatedAt}</span>
              </button>
            ))}
          </Card>

          {activePage && (
            <Card className="lg:col-span-8 space-y-4">
              <div className="flex items-center justify-between border-b border-[#F3E8EC] pb-3">
                <div>
                  <h3 className="text-[18px] font-bold text-[#2B151F]">{activePage.titleAr}</h3>
                  <p className="text-[13px] text-[#8E717D]">{activePage.subtitleAr}</p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => toast.success(`تم حفظ تحديثات صفحة «${activePage.titleAr}»`)}
                >
                  حفظ التغييرات
                </Button>
              </div>
              <div className="space-y-4">
                {activePage.sections.map((sec, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-1.5"
                  >
                    <div className="text-[14px] font-bold text-[#2B151F]">{sec.heading}</div>
                    <p className="text-[13px] text-[#5A3F4B] leading-relaxed">{sec.body}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      ) : (
        <Card>
          <Accordion
            items={faqs.map((f) => ({
              id: f.id,
              title: `${f.question} — (${f.category})`,
              content: f.answer,
            }))}
          />
        </Card>
      )}

      {/* Add Home Section Modal */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="إضافة قسم جديد للصفحة الرئيسية"
        subtitle="اختاري نوع القسم وحددي عنوانه ليظهر فوراً في المعاينة"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              variant="primary"
              iconStart={<Plus className="w-4 h-4" />}
              onClick={handleAddSection}
            >
              إضافة القسم
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Select
            label="نوع القسم"
            value={newSectionType}
            onChange={(val) => {
              if (!isHomeSectionType(val)) return;
              setNewSectionType(val);
              setNewSectionTitle(SECTION_TYPE_META[val].defaultTitle);
              setNewSectionSubtitle(SECTION_TYPE_META[val].defaultSubtitle);
            }}
            options={SECTION_TYPE_OPTIONS}
          />
          <Input
            label="عنوان القسم الظاهر"
            requiredMark
            value={newSectionTitle}
            onChange={(e) => setNewSectionTitle(e.target.value)}
          />
          <Textarea
            label="النص الفرعي"
            rows={2}
            value={newSectionSubtitle}
            onChange={(e) => setNewSectionSubtitle(e.target.value)}
          />
          <Input
            label="نص زر الإجراء (اختياري)"
            value={newSectionCta}
            onChange={(e) => setNewSectionCta(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
