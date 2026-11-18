import { useState } from 'react';
import { Check, Copy, FileText, Image as ImageIcon, LayoutTemplate, Sparkles, Tag } from 'lucide-react';
import { AddonActivationBanner } from '@/src/components/admin/AddonActivationBanner';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Select } from '@/src/components/ui/Select';
import { Tabs } from '@/src/components/ui/Tabs';
import { useToast } from '@/src/hooks/useToast';
import { cn } from '@/src/lib/utils';

interface StudioTemplatePreset {
  id: string;
  category: 'SERVICE_COPY' | 'CAMPAIGN' | 'SEASONAL_PACK';
  titleAr: string;
  tone: string;
  outputTitle: string;
  outputBody: string;
  suggestedPriceNote: string;
}

const STUDIO_PRESETS: StudioTemplatePreset[] = [
  {
    id: 'st-1',
    category: 'SERVICE_COPY',
    titleAr: 'وصف جلسة المساج الملكي بالأحجار الدافئة',
    tone: 'فاخرة وهادئة',
    outputTitle: 'طقوس الدفء الملكي بالأحجار البركانية (90 دقيقة)',
    outputBody:
      'انغمسي في تجربة استرخاء منزلية متكاملة تجمع بين حرارة الأحجار البركانية الطبيعية وزيوت الأرغان واللافندر الدافئة لإزالة التوتر العضلي واستعادة توازن الطاقة في أجواء هادئة.',
    suggestedPriceNote: 'السعر المقترح للجلسة المنزلية: 440 ر.س · هامش إضافي مع زيت الأرغان +65 ر.س',
  },
  {
    id: 'st-2',
    category: 'SERVICE_COPY',
    titleAr: 'وصف باقة الحمام المغربي الملكي للعرائس',
    tone: 'أنثوية راقية',
    outputTitle: 'حمام العروس المغربي بالتبريمة والورد الطائفي',
    outputBody:
      'طقس متوارث للعناية الفائقة بالبشرة باستخدام الصابون البلدي الأصيل، التبريمة المغربية بالأعشاب، وطين الغاسول المعطر بماء الورد الطائفي لبشرة حريرية متوهجة.',
    suggestedPriceNote: 'السعر المقترح للباقة: 690 ر.س · مثالية لحجوزات نهاية الأسبوع',
  },
  {
    id: 'st-3',
    category: 'CAMPAIGN',
    titleAr: 'نص حملة واتساب للعميلات العائدات',
    tone: 'دافئة ومباشرة',
    outputTitle: 'مساء الدلال في منزلك بلمسة واحدة 🌸',
    outputBody:
      'أهلاً {الاسم}، اشتقنا لتدليلك! خصصنا لكِ أولوية الحجز المسائي هذا الأسبوع مع خصم 15% على أي جلسة مساج أو عناية بالبشرة عند استخدام الكود RELAX15.',
    suggestedPriceNote: 'أفضل وقت للإرسال: الخميس الساعة 4:00 عصراً · معدل فتح متوقع 84%',
  },
  {
    id: 'st-4',
    category: 'SEASONAL_PACK',
    titleAr: 'مقترح باقة الشتاء الدافئة (3 جلسات)',
    tone: 'تسويقية متوازنة',
    outputTitle: 'باقة شتاء الهدوء — 3 جلسات استشفاء منزلية',
    outputBody:
      'تتضمن جلستي مساج بالزيوت الدافئة + جلسة عناية بالبشرة بالماسك الذهبي، صالحة للاستخدام على مدار 90 يوماً مع أولوية اختيار الأخصائية المفضلة.',
    suggestedPriceNote: 'سعر الباقة المقترح: 980 ر.س بدلاً من 1,210 ر.س (توفير 19%)',
  },
];

export function AdminAiStudioPage() {
  const toast = useToast();
  const [previewActive, setPreviewActive] = useState(true);
  const [activeTab, setActiveTab] = useState<'ALL' | StudioTemplatePreset['category']>('ALL');
  const [selectedId, setSelectedId] = useState(STUDIO_PRESETS[0]?.id ?? 'st-1');
  const [toneFilter, setToneFilter] = useState('فاخرة وهادئة');
  const [copied, setCopied] = useState(false);

  const visiblePresets =
    activeTab === 'ALL' ? STUDIO_PRESETS : STUDIO_PRESETS.filter((p) => p.category === activeTab);
  const activePreset =
    visiblePresets.find((p) => p.id === selectedId) ?? visiblePresets[0] ?? STUDIO_PRESETS[0]!;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${activePreset.outputTitle}\n\n${activePreset.outputBody}`);
      setCopied(true);
      toast.success('تم نسخ النص الجاهز للحافظة');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.info('حددي النص لنسخه');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">استوديو المحتوى والتصميم الذكي</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            إضافة ترويجية لتجهيز أوصاف الخدمات الفاخرة وقوالب الحملات التسويقية وتنسيق الباقات الموسمية
          </p>
        </div>
      </div>

      <AddonActivationBanner
        slug="ai-studio"
        previewActive={previewActive}
        onTogglePreview={() => setPreviewActive((v) => !v)}
      />

      {previewActive && (
        <div className="space-y-5">
          {/* Studio Tooling Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] flex items-center justify-center shrink-0">
                <FileText className="w-4.5 h-4.5 text-[#CF3A69]" />
              </div>
              <div>
                <h3 className="text-[14px] font-bold text-[#2B151F]">صياغة أوصاف الجلسات</h3>
                <p className="text-[12px] text-[#8E717D] mt-0.5">
                  قوالب لغوية أنثوية راقية جاهزة للنشر في كتالوج المتجر الإلكتروني
                </p>
              </div>
            </Card>

            <Card className="p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] flex items-center justify-center shrink-0">
                <Tag className="w-4.5 h-4.5 text-[#CF3A69]" />
              </div>
              <div>
                <h3 className="text-[14px] font-bold text-[#2B151F]">تنسيق الباقات الموسمية</h3>
                <p className="text-[12px] text-[#8E717D] mt-0.5">
                  هيكلة الأسعار والعروض التوفيرية لمواسم الأعراس والشتاء والأعياد
                </p>
              </div>
            </Card>

            <Card className="p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] flex items-center justify-center shrink-0">
                <ImageIcon className="w-4.5 h-4.5 text-[#CF3A69]" />
              </div>
              <div>
                <h3 className="text-[14px] font-bold text-[#2B151F]">بطاقات الحملات البصرية</h3>
                <p className="text-[12px] text-[#8E717D] mt-0.5">
                  معاينة فورية لشكل البطاقة الترويجية بألوان علامة ليتس ريلاكس
                </p>
              </div>
            </Card>
          </div>

          {/* Interactive Template Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-5 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[15.5px] font-bold text-[#2B151F] flex items-center gap-2">
                  <LayoutTemplate className="w-4.5 h-4.5 text-[#CF3A69]" />
                  <span>مكتبة القوالب الجاهزة</span>
                </h2>
              </div>

              <Tabs
                variant="pill"
                activeId={activeTab}
                onChange={(id) => setActiveTab(id as 'ALL' | StudioTemplatePreset['category'])}
                items={[
                  { id: 'ALL', label: 'الكل' },
                  { id: 'SERVICE_COPY', label: 'أوصاف الخدمات' },
                  { id: 'CAMPAIGN', label: 'الحملات' },
                  { id: 'SEASONAL_PACK', label: 'الباقات' },
                ]}
              />

              <Select
                label="نبرة الكتابة"
                value={toneFilter}
                onChange={setToneFilter}
                options={[
                  { value: 'فاخرة وهادئة', label: 'فاخرة وهادئة' },
                  { value: 'أنثوية راقية', label: 'أنثوية راقية' },
                  { value: 'دافئة ومباشرة', label: 'دافئة ومباشرة' },
                ]}
              />

              <div className="space-y-2">
                {visiblePresets.map((preset) => {
                  const active = preset.id === activePreset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedId(preset.id)}
                      className={cn(
                        'w-full p-3.5 rounded-[11px] border text-start transition-colors cursor-pointer',
                        active
                          ? 'bg-[#FFF9FA] border-[#CF3A69]'
                          : 'bg-white border-[#F3E8EC] hover:border-[#E8D5DD]'
                      )}
                    >
                      <div className="text-[13.5px] font-bold text-[#2B151F]">{preset.titleAr}</div>
                      <div className="text-[11.5px] text-[#8E717D] mt-0.5">النبرة: {preset.tone}</div>
                    </button>
                  );
                })}
              </div>
            </Card>

            <Card className="lg:col-span-7 p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#F3E8EC]">
                  <div className="text-[12.5px] text-[#8E717D]">
                    معاينة القالب المختار · النبرة: <strong className="text-[#2B151F]">{toneFilter}</strong>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    iconStart={copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    onClick={handleCopy}
                  >
                    {copied ? 'تم النسخ' : 'نسخ النص'}
                  </Button>
                </div>

                {/* Luxury Preview Card */}
                <div className="p-6 rounded-[14px] bg-[#2B151F] text-white space-y-3">
                  <div className="text-[11.5px] text-[#F4D4DE] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>ليتس ريلاكس · تجربة استرخاء منزلية</span>
                  </div>
                  <h3 className="text-[19px] font-bold leading-snug">{activePreset.outputTitle}</h3>
                  <p className="text-[13.5px] text-white/85 leading-relaxed">
                    {activePreset.outputBody}
                  </p>
                </div>

                <div className="p-3.5 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] text-[12.5px] text-[#5A3F4B]">
                  {activePreset.suggestedPriceNote}
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
