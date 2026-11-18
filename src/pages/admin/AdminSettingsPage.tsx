import { useEffect, useState, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Globe,
  Image as ImageIcon,
  Plus,
  QrCode,
  Save,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { RadioGroup } from '@/src/components/ui/RadioGroup';
import { Select } from '@/src/components/ui/Select';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { Tabs } from '@/src/components/ui/Tabs';
import { SEED_GALLERY_IMAGES } from '@/src/data/operations';
import { useToast } from '@/src/hooks/useToast';
import { api, type DomainAvailabilityOption } from '@/src/lib/api';
import { formatCurrency, formatNumber } from '@/src/lib/formatters';
import { createId } from '@/src/lib/utils';
import type { StoreGalleryImage, StoreSettings } from '@/src/types/domain';

type GalleryCategory = StoreGalleryImage['category'];

const GALLERY_CATEGORIES: readonly GalleryCategory[] = [
  'السبا المنزلي',
  'الحمام المغربي',
  'تجهيز الجلسات',
  'الهدايا',
];

function isGalleryCategory(val: string): val is GalleryCategory {
  return (GALLERY_CATEGORIES as readonly string[]).includes(val);
}

export function AdminSettingsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('general');
  const [form, setForm] = useState<StoreSettings | null>(null);

  // Gallery state
  const [galleryFilter, setGalleryFilter] = useState<'ALL' | GalleryCategory>('ALL');
  const [addPhotoOpen, setAddPhotoOpen] = useState(false);
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoCategory, setPhotoCategory] = useState<GalleryCategory>('السبا المنزلي');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoAsCover, setPhotoAsCover] = useState(false);

  // Domain availability checker state
  const [domainQuery, setDomainQuery] = useState('relaxspa');
  const [domainResults, setDomainResults] = useState<DomainAvailabilityOption[]>([]);

  const { data: settings, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.getSettings(),
  });

  useEffect(() => {
    if (settings && !form) {
      setForm({
        ...settings,
        galleryImages: settings.galleryImages ?? SEED_GALLERY_IMAGES,
      });
    }
  }, [settings, form]);

  const updateSettings = useMutation({
    mutationFn: (next: Partial<StoreSettings>) => api.updateSettings(next),
    onSuccess: (saved) => {
      setForm({
        ...saved,
        galleryImages: saved.galleryImages ?? SEED_GALLERY_IMAGES,
      });
      void queryClient.invalidateQueries({ queryKey: ['settings'] });
      toast.success('تم حفظ إعدادات المتجر بنجاح');
    },
  });

  const checkDomainMutation = useMutation({
    mutationFn: (query: string) => api.checkDomainAvailability(query),
    onSuccess: (results) => {
      setDomainResults(results);
    },
  });

  if (isLoading || !form) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-72 w-full rounded-[12px]" />
      </div>
    );
  }

  const updateField = <K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const galleryImages = form.galleryImages ?? [];
  const filteredGallery =
    galleryFilter === 'ALL'
      ? galleryImages
      : galleryImages.filter((img) => img.category === galleryFilter);

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!photoTitle.trim()) {
      setPhotoTitle(file.name.replace(/\.[^/.]+$/, ''));
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddPhoto = () => {
    if (!photoTitle.trim()) {
      toast.error('يرجى إدخال عنوان الصورة');
      return;
    }
    const fallbackImg = SEED_GALLERY_IMAGES[0]?.dataUrl ?? '';
    const nextItem: StoreGalleryImage = {
      id: createId('gal'),
      title: photoTitle.trim(),
      category: photoCategory,
      dataUrl: photoDataUrl || fallbackImg,
      isCover: photoAsCover,
      visible: true,
      order: galleryImages.length + 1,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    const updatedList = [
      ...(photoAsCover
        ? galleryImages.map((img) => ({ ...img, isCover: false }))
        : galleryImages),
      nextItem,
    ];
    updateField('galleryImages', updatedList);
    setAddPhotoOpen(false);
    setPhotoTitle('');
    setPhotoDataUrl('');
    setPhotoAsCover(false);
    toast.success('تمت إضافة الصورة للمعرض — اضغطي «حفظ الإعدادات» لاعتمادها');
  };

  const toggleGalleryVisible = (id: string) => {
    updateField(
      'galleryImages',
      galleryImages.map((img) => (img.id === id ? { ...img, visible: !img.visible } : img))
    );
  };

  const setGalleryCover = (id: string) => {
    updateField(
      'galleryImages',
      galleryImages.map((img) => ({ ...img, isCover: img.id === id }))
    );
    toast.success('تم تعيين الصورة كغلاف رئيسي للمتجر');
  };

  const moveGalleryImage = (id: string, dir: -1 | 1) => {
    const idx = galleryImages.findIndex((img) => img.id === id);
    const targetIdx = idx + dir;
    if (idx === -1 || targetIdx < 0 || targetIdx >= galleryImages.length) return;
    const copy = [...galleryImages];
    const current = copy[idx];
    const target = copy[targetIdx];
    if (!current || !target) return;
    copy[idx] = target;
    copy[targetIdx] = current;
    updateField(
      'galleryImages',
      copy.map((item, i) => ({ ...item, order: i + 1 }))
    );
  };

  const removeGalleryImage = (id: string) => {
    updateField(
      'galleryImages',
      galleryImages
        .filter((img) => img.id !== id)
        .map((item, i) => ({ ...item, order: i + 1 }))
    );
    toast.info('تمت إزالة الصورة من المعرض');
  };

  const storeUrl = `https://${form.customDomain}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#2B151F]">إعدادات المتجر</h1>
          <p className="text-[13px] text-[#5A3F4B] mt-0.5">
            التحكم بحالة استقبال الطلبات، مدير صور المعرض، قواعد الحجز، وسائل الدفع، وفحص توفر النطاق
          </p>
        </div>

        <Button
          variant="primary"
          loading={updateSettings.isPending}
          iconStart={<Save className="w-4 h-4" />}
          onClick={() => void updateSettings.mutateAsync(form)}
        >
          حفظ الإعدادات
        </Button>
      </div>

      <Tabs
        activeId={tab}
        onChange={setTab}
        items={[
          { id: 'general', label: 'عامة ورابط المتجر' },
          { id: 'branding', label: 'الهوية والتواصل' },
          { id: 'gallery', label: 'معرض الصور', count: galleryImages.length },
          { id: 'booking', label: 'الحجز والطلبات' },
          { id: 'payments', label: 'الدفع والضريبة' },
          { id: 'domain', label: 'النطاق و SEO' },
        ]}
      />

      {tab === 'general' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-8 space-y-5">
            <Input
              label="اسم المنشأة / العلامة"
              value={form.storeName}
              onChange={(e) => updateField('storeName', e.target.value)}
            />
            <RadioGroup
              label="حالة المتجر الإلكتروني"
              value={form.status}
              onChange={(v) =>
                updateField('status', v === 'MAINTENANCE' ? 'MAINTENANCE' : v === 'CLOSED' ? 'CLOSED' : 'OPEN')
              }
              options={[
                { value: 'OPEN', label: 'مفتوح ويستقبل الطلبات', description: 'تظهر جميع الجلسات والأوقات للعميلات' },
                { value: 'MAINTENANCE', label: 'وضع الصيانة المؤقت', description: 'إيقاف الحجز مؤقتاً مع إظهار رسالة توضيحية' },
                { value: 'CLOSED', label: 'مغلق مؤقتاً', description: 'إغلاق المتجر بالكامل' },
              ]}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="المدينة الرئيسية"
                value={form.city}
                onChange={(e) => updateField('city', e.target.value)}
              />
              <Input
                label="العملة الافتراضية"
                value={form.currency}
                disabled
              />
            </div>
          </Card>

          <Card className="lg:col-span-4 space-y-4 text-center">
            <div className="w-12 h-12 rounded-[12px] bg-[#F4D4DE]/60 text-[#CF3A69] flex items-center justify-center mx-auto">
              <QrCode className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-[#2B151F]">رمز الاستجابة السريع للمتجر</h3>
              <p className="text-[12px] text-[#8E717D] mt-0.5">شاركيه في حسابات التواصل أو البطاقات المطبوعة</p>
            </div>
            <div className="w-36 h-36 mx-auto rounded-[12px] border border-[#F3E8EC] bg-[#FFF9FA] p-3 grid grid-cols-5 gap-1">
              {Array.from({ length: 25 }).map((_, i) => (
                <span
                  key={i}
                  className={i % 3 === 0 || i === 0 || i === 4 || i === 20 || i === 24 ? 'bg-[#2B151F] rounded-[2px]' : 'bg-transparent'}
                />
              ))}
            </div>
            <div dir="ltr" className="text-[12px] font-medium text-[#CF3A69] truncate">
              {storeUrl}
            </div>
            <Button
              variant="secondary"
              size="sm"
              fullWidth
              iconStart={<Copy className="w-3.5 h-3.5" />}
              onClick={() => {
                void navigator.clipboard?.writeText(storeUrl);
                toast.success('تم نسخ رابط المتجر');
              }}
            >
              نسخ رابط المتجر
            </Button>
          </Card>
        </div>
      )}

      {tab === 'branding' && (
        <Card className="space-y-4 max-w-3xl">
          <Textarea
            label="النبذة التعريفية للمتجر"
            value={form.bio}
            onChange={(e) => updateField('bio', e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              variant="phone"
              label="رقم خدمة العميلات الموحد"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
            />
            <Input
              variant="email"
              label="البريد الإلكتروني الرسمي"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#F3E8EC]">
            <Input
              label="حساب إنستغرام"
              dir="ltr"
              value={form.instagramUrl}
              onChange={(e) => updateField('instagramUrl', e.target.value)}
            />
            <Input
              label="حساب تيك توك"
              dir="ltr"
              value={form.tiktokUrl}
              onChange={(e) => updateField('tiktokUrl', e.target.value)}
            />
            <Input
              label="حساب سناب شات"
              dir="ltr"
              value={form.snapchatUrl}
              onChange={(e) => updateField('snapchatUrl', e.target.value)}
            />
          </div>
        </Card>
      )}

      {tab === 'gallery' && (
        <div className="space-y-5">
          <Card className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-[16px] font-bold text-[#2B151F] flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#CF3A69]" />
                <span>مدير صور المعرض</span>
              </h3>
              <p className="text-[12px] text-[#8E717D] mt-0.5">
                إدارة صور أجواء السبا وتجهيزات الأخصائيات الظاهرة للعميلات مع تحديد صورة الغلاف ({formatNumber(galleryImages.filter((g) => g.visible).length)} ظاهرة)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                loading={updateSettings.isPending}
                iconStart={<Save className="w-3.5 h-3.5" />}
                onClick={() => void updateSettings.mutateAsync(form)}
              >
                حفظ المعرض
              </Button>
              <Button
                variant="primary"
                size="sm"
                iconStart={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setAddPhotoOpen(true)}
              >
                رفع صورة جديدة
              </Button>
            </div>
          </Card>

          <Tabs
            variant="pill"
            activeId={galleryFilter}
            onChange={(val) =>
              setGalleryFilter(val === 'ALL' ? 'ALL' : isGalleryCategory(val) ? val : 'ALL')
            }
            items={[
              { id: 'ALL', label: 'الكل', count: galleryImages.length },
              ...GALLERY_CATEGORIES.map((cat) => ({
                id: cat,
                label: cat,
                count: galleryImages.filter((g) => g.category === cat).length,
              })),
            ]}
          />

          {filteredGallery.length === 0 ? (
            <Card className="py-12 text-center space-y-3">
              <p className="text-[14px] font-bold text-[#2B151F]">لا توجد صور في هذا التصنيف</p>
              <Button variant="primary" size="sm" onClick={() => setAddPhotoOpen(true)}>
                إضافة صورة للمعرض
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredGallery.map((img, idx) => (
                <Card key={img.id} padding="none" className="overflow-hidden flex flex-col">
                  <div className="relative h-44 bg-[#FFF9FA] border-b border-[#F3E8EC]">
                    <img
                      src={img.dataUrl}
                      alt={img.title}
                      className={`w-full h-full object-cover transition-opacity ${
                        img.visible ? 'opacity-100' : 'opacity-45'
                      }`}
                    />
                    <div className="absolute top-2.5 start-2.5 flex items-center gap-1.5">
                      {img.isCover && <Badge variant="rose">صورة الغلاف</Badge>}
                      <Badge variant={img.visible ? 'success' : 'neutral'}>
                        {img.visible ? 'ظاهرة' : 'مخفية'}
                      </Badge>
                    </div>
                    <span className="absolute top-2.5 end-2.5 px-2 py-0.5 rounded-[6px] bg-white/90 text-[11px] font-bold text-[#2B151F] tabular-nums">
                      #{idx + 1}
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <div className="text-[14px] font-bold text-[#2B151F]">{img.title}</div>
                      <div className="text-[12px] text-[#8E717D] mt-0.5">
                        {img.category} · {img.createdAt}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-[#F3E8EC] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="تحريك لليمين"
                          onClick={() => moveGalleryImage(img.id, -1)}
                          className="p-1.5 rounded-[6px] text-[#5A3F4B] hover:bg-[#FFF9FA] cursor-pointer"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="تحريك لليسار"
                          onClick={() => moveGalleryImage(img.id, 1)}
                          className="p-1.5 rounded-[6px] text-[#5A3F4B] hover:bg-[#FFF9FA] cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={img.visible ? 'إخفاء' : 'إظهار'}
                          onClick={() => toggleGalleryVisible(img.id)}
                          className="p-1.5 rounded-[6px] text-[#5A3F4B] hover:bg-[#FFF9FA] cursor-pointer"
                        >
                          {img.visible ? (
                            <Eye className="w-3.5 h-3.5 text-[#10B981]" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5 text-[#8E717D]" />
                          )}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!img.isCover && (
                          <button
                            type="button"
                            onClick={() => setGalleryCover(img.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#FFF0F5] text-[#CF3A69] text-[11px] font-bold hover:bg-[#F4D4DE] cursor-pointer"
                          >
                            <Star className="w-3 h-3" />
                            <span>تعيين غلاف</span>
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label="حذف الصورة"
                          onClick={() => removeGalleryImage(img.id)}
                          className="p-1.5 rounded-[6px] text-[#8E717D] hover:text-[#EF4444] hover:bg-[#FEE2E2]/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'booking' && (
        <Card className="space-y-5 max-w-3xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="المدة المسبقة المطلوبة قبل الموعد"
              value={String(form.bookingLeadMinutes)}
              onChange={(v) => updateField('bookingLeadMinutes', Number(v))}
              options={[
                { value: '60', label: 'ساعة واحدة' },
                { value: '120', label: 'ساعتان (موصى به)' },
                { value: '180', label: '3 ساعات' },
                { value: '1440', label: '24 ساعة' },
              ]}
            />
            <Select
              label="الفاصل الزمني بين المواعيد"
              value={String(form.slotIntervalMinutes)}
              onChange={(v) => updateField('slotIntervalMinutes', Number(v))}
              options={[
                { value: '30', label: 'كل 30 دقيقة' },
                { value: '60', label: 'كل 60 دقيقة' },
              ]}
            />
          </div>
          <Switch
            checked={form.autoConfirm}
            onChange={(v) => updateField('autoConfirm', v)}
            label="تأكيد الحجوزات المدفوعة تلقائياً"
            description="يتم إرسال رسالة تأكيد فورية للعميلة وإشعار للأخصائية عند إتمام الدفع الإلكتروني"
          />
        </Card>
      )}

      {tab === 'payments' && (
        <Card className="space-y-5 max-w-3xl">
          <div className="p-4 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-4">
            <Switch
              checked={form.vatEnabled}
              onChange={(v) => updateField('vatEnabled', v)}
              label="تفعيل ضريبة القيمة المضافة (15%)"
              description="إصدار فواتير ضريبية شاملة لضريبة القيمة المضافة"
            />
            <Input
              label="الرقم الضريبي"
              dir="ltr"
              value={form.taxNumber}
              onChange={(e) => updateField('taxNumber', e.target.value)}
            />
          </div>

          <div className="space-y-3">
            <div className="text-[14px] font-bold text-[#2B151F]">بوابات ووسائل الدفع المفعلة</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-[10px] border border-[#F3E8EC]">
                <Switch
                  checked={form.applePayEnabled}
                  onChange={(v) => updateField('applePayEnabled', v)}
                  label="Apple Pay"
                />
              </div>
              <div className="p-3.5 rounded-[10px] border border-[#F3E8EC]">
                <Switch
                  checked={form.madaEnabled}
                  onChange={(v) => updateField('madaEnabled', v)}
                  label="بطاقة مدى والبطاقات الائتمانية"
                />
              </div>
              <div className="p-3.5 rounded-[10px] border border-[#F3E8EC]">
                <Switch
                  checked={form.tamaraEnabled}
                  onChange={(v) => updateField('tamaraEnabled', v)}
                  label="تمارا (قسّطيها على 4 دفعات)"
                />
              </div>
              <div className="p-3.5 rounded-[10px] border border-[#F3E8EC]">
                <Switch
                  checked={form.allowPayOnArrival}
                  onChange={(v) => updateField('allowPayOnArrival', v)}
                  label="الدفع عند وصول الأخصائية"
                />
              </div>
            </div>
          </div>
        </Card>
      )}

      {tab === 'domain' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Domain Availability Search */}
          <Card className="lg:col-span-7 space-y-4">
            <div>
              <h3 className="text-[16px] font-bold text-[#2B151F] flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#CF3A69]" />
                <span>البحث عن توفر النطاق (Domain Availability)</span>
              </h3>
              <p className="text-[12px] text-[#8E717D] mt-0.5">
                تحققي من توفر النطاقات المناسبة لمتجرك واختاري النطاق الرئيسي مباشرة
              </p>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-end gap-2.5">
              <Input
                label="اسم النطاق المقترح"
                dir="ltr"
                iconStart={<Search className="w-4 h-4" />}
                value={domainQuery}
                onChange={(e) => setDomainQuery(e.target.value)}
                placeholder="example: letsrelax"
              />
              <Button
                variant="primary"
                className="shrink-0"
                loading={checkDomainMutation.isPending}
                onClick={() => void checkDomainMutation.mutateAsync(domainQuery)}
              >
                فحص التوفر
              </Button>
            </div>

            {domainResults.length > 0 && (
              <div className="divide-y divide-[#F3E8EC] border border-[#F3E8EC] rounded-[12px] overflow-hidden">
                {domainResults.map((opt) => {
                  const isCurrent = form.customDomain.toLowerCase() === opt.domain.toLowerCase();
                  return (
                    <div
                      key={opt.domain}
                      className="p-3.5 bg-white flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5">
                        {opt.available ? (
                          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-[#8E717D] shrink-0" />
                        )}
                        <div>
                          <div className="flex items-center gap-2">
                            <span dir="ltr" className="text-[14px] font-bold text-[#2B151F]">
                              {opt.domain}
                            </span>
                            {opt.recommended && opt.available && (
                              <Badge variant="rose">موصى به للسعودية</Badge>
                            )}
                            {isCurrent && <Badge variant="info">النطاق الحالي</Badge>}
                          </div>
                          <div className="text-[11px] text-[#8E717D] tabular-nums">
                            {opt.available
                              ? `متاح للتسجيل · ${formatCurrency(opt.priceSar)} / سنوياً`
                              : isCurrent
                                ? 'مرتبط حالياً بمتجرك'
                                : 'محجوز مسبقاً — جربي إضافة كلمة أخرى'}
                          </div>
                        </div>
                      </div>

                      {opt.available && !isCurrent && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            updateField('customDomain', opt.domain);
                            toast.success(`تم اختيار النطاق ${opt.domain} — احفظي الإعدادات لاعتماده`);
                          }}
                        >
                          اختيار النطاق
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-3 border-t border-[#F3E8EC] space-y-4">
              <Input
                label="النطاق المخصص الحالي (Custom Domain)"
                dir="ltr"
                iconStart={<Globe className="w-4 h-4" />}
                value={form.customDomain}
                onChange={(e) => updateField('customDomain', e.target.value)}
              />
              <Input
                label="عنوان محركات البحث (SEO Title)"
                value={form.seoTitle}
                onChange={(e) => updateField('seoTitle', e.target.value)}
              />
              <Textarea
                label="وصف محركات البحث (Meta Description)"
                value={form.seoDescription}
                onChange={(e) => updateField('seoDescription', e.target.value)}
              />
            </div>
          </Card>

          {/* SSL & DNS Status Card */}
          <Card className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-[#2B151F] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                <span>حالة ربط النطاق و SSL</span>
              </h3>
              <Badge variant="success">متصل وآمن</Badge>
            </div>
            <div className="p-3.5 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-2 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="text-[#8E717D]">النطاق الفعّال:</span>
                <span dir="ltr" className="font-bold text-[#CF3A69]">
                  {form.customDomain}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8E717D]">سجل CNAME المطلوب:</span>
                <span dir="ltr" className="font-medium text-[#2B151F]">
                  cname.letsrelax.sa
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8E717D]">سجل A Record:</span>
                <span dir="ltr" className="font-medium text-[#2B151F] tabular-nums">
                  76.76.21.21
                </span>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              fullWidth
              iconStart={<Copy className="w-3.5 h-3.5" />}
              onClick={() => {
                void navigator.clipboard?.writeText('cname.letsrelax.sa');
                toast.success('تم نسخ سجل CNAME');
              }}
            >
              نسخ بيانات الربط DNS
            </Button>
          </Card>
        </div>
      )}

      {/* Add Photo Modal */}
      <Modal
        open={addPhotoOpen}
        onClose={() => setAddPhotoOpen(false)}
        title="رفع صورة جديدة لمعرض المتجر"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddPhotoOpen(false)}>
              إلغاء
            </Button>
            <Button variant="primary" iconStart={<Plus className="w-4 h-4" />} onClick={handleAddPhoto}>
              إضافة للمعرض
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="عنوان الصورة"
            requiredMark
            placeholder="مثال: تجهيزات المساج بالأحجار الساخنة"
            value={photoTitle}
            onChange={(e) => setPhotoTitle(e.target.value)}
          />
          <Select
            label="تصنيف الصورة"
            value={photoCategory}
            onChange={(val) => {
              if (isGalleryCategory(val)) setPhotoCategory(val);
            }}
            options={GALLERY_CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
          <div>
            <div className="mb-1.5 text-[13px] font-medium text-[#2B151F]">اختيار ملف الصورة</div>
            <label className="flex flex-col items-center justify-center p-5 rounded-[12px] border border-dashed border-[#E8D5DD] bg-[#FFF9FA]/60 hover:border-[#CF3A69] cursor-pointer text-center">
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={handlePhotoUpload}
              />
              {photoDataUrl ? (
                <img
                  src={photoDataUrl}
                  alt="معاينة الصورة"
                  className="w-full h-36 object-cover rounded-[10px]"
                />
              ) : (
                <>
                  <UploadCloud className="w-7 h-7 text-[#CF3A69] mb-2" strokeWidth={1.5} />
                  <span className="text-[13px] font-medium text-[#2B151F]">اضغطي لاختيار صورة من جهازك</span>
                  <span className="text-[11px] text-[#8E717D] mt-1">PNG, JPG, WEBP</span>
                </>
              )}
            </label>
          </div>
          <Switch
            checked={photoAsCover}
            onChange={setPhotoAsCover}
            label="تعيين كصورة الغلاف الرئيسية للمتجر"
          />
        </div>
      </Modal>
    </div>
  );
}
