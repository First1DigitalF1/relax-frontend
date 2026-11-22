import { useState, type FormEvent } from 'react';
import { Building2, Clock, MapPin, Pencil, Phone, Plus, Trash2, Users } from 'lucide-react';
import { BusinessHoursEditor } from '@/src/components/feature/branches/BusinessHoursEditor';
import {
  defaultBusinessHours,
  formatHoursSummary,
  parseHoursSummary,
  validateBusinessHours,
  type BusinessHoursValue,
} from '@/src/components/feature/branches/businessHours';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { Input } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { Tabs } from '@/src/components/ui/Tabs';
import { useCities, useSaveBranch, useSaveCity, useToggleBranchActive } from '@/src/hooks/useCities';
import { useToast } from '@/src/hooks/useToast';
import type { BranchInput, CityInput } from '@/src/lib/api';
import { formatCurrency } from '@/src/lib/formatters';
import { ApiError, USE_REAL_API } from '@/src/lib/http';
import { BranchHoursModal } from '@/src/components/feature/cities/BranchHoursModal';
import type { Branch, City } from '@/src/types/domain';

type FieldErrors = Record<string, string>;

/** Maps API constraint codes (VALIDATION_FAILED details) to Arabic field messages. */
function constraintMessage(field: string, codes: string[]): string {
  if (codes.some((c) => c === 'minLength' || c === 'isNotEmpty' || c === 'isString')) return 'هذا الحقل مطلوب';
  if (codes.includes('maxLength')) return 'النص أطول من المسموح';
  if (codes.includes('matches') && field === 'phone') return 'رقم غير صحيح، مثال: 0112345678 أو 0501234567';
  if (codes.includes('maxDecimalPlaces') || codes.includes('isNumber')) return 'أدخلي مبلغاً صحيحاً بحد أقصى منزلتين عشريتين';
  if (codes.includes('min')) return 'لا يمكن أن تكون القيمة سالبة';
  if (codes.includes('max')) return 'القيمة أكبر من المسموح';
  return 'قيمة غير صالحة';
}

function apiFieldErrors(err: unknown): FieldErrors {
  if (!(err instanceof ApiError) || err.code !== 'VALIDATION_FAILED') return {};
  return Object.fromEntries(Object.entries(err.fieldErrors).map(([field, codes]) => [field, constraintMessage(field, codes)]));
}

/** "0112345678", "112345678", "+966112345678" -> "+966112345678". */
function toE164(local: string): string {
  let digits = local.replace(/\D/g, '');
  if (digits.startsWith('966')) digits = digits.slice(3);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return `+966${digits}`;
}

const PHONE_E164 = /^\+966\d{8,9}$/;
const MONEY = /^\d+(\.\d{1,2})?$/;

export function AdminCitiesPage() {
  const toast = useToast();
  const [tab, setTab] = useState('branches');
  const [hoursBranch, setHoursBranch] = useState<Branch | null>(null);
  const { data, isLoading } = useCities();
  const toggleBranch = useToggleBranchActive();
  const [cityModal, setCityModal] = useState<{ open: boolean; city?: City }>({ open: false });
  const [branchModal, setBranchModal] = useState<{ open: boolean; branch?: Branch }>({ open: false });

  const cities = data?.cities ?? [];
  const branches = data?.branches ?? [];

  const handleToggleBranch = async (id: string) => {
    try {
      const updated = await toggleBranch.mutateAsync(id);
      toast.success(updated.active ? `تم تفعيل فرع ${updated.nameAr}` : `تم إيقاف فرع ${updated.nameAr} مؤقتاً`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تعذر تحديث الفرع');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold text-[#2B151F]">المدن والفروع</h1>
          <p className="text-[13px] text-[#5A3F4B] mt-0.5">
            إدارة نطاقات التغطية المنزلية، الفروع التشغيلية، والموارد المشتركة
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" iconStart={<Plus className="w-4 h-4" />} onClick={() => setCityModal({ open: true })}>
            إضافة مدينة
          </Button>
          <Button
            variant="primary"
            iconStart={<Plus className="w-4 h-4" />}
            onClick={() => setBranchModal({ open: true })}
            disabled={cities.length === 0}
          >
            إضافة فرع
          </Button>
        </div>
      </div>

      <Tabs
        activeId={tab}
        onChange={setTab}
        items={[
          { id: 'branches', label: 'الفروع والمدن', count: branches.length },
          { id: 'zones', label: 'النطاقات الجغرافية', count: cities.length },
          { id: 'resources', label: 'الموارد المشتركة' },
          { id: 'waitlist', label: 'قائمة الانتظار' },
        ]}
      />

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-44 rounded-[12px]" />
          <Skeleton className="h-44 rounded-[12px]" />
        </div>
      ) : tab === 'branches' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {branches.map((branch) => (
            <Card key={branch.id} className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-[10px] bg-[#F4D4DE]/50 text-[#CF3A69] flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[16px] font-bold text-[#2B151F]">{branch.nameAr}</div>
                    <div className="text-[12px] text-[#8E717D]">{branch.cityName}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`تعديل فرع ${branch.nameAr}`}
                    iconStart={<Pencil className="w-4 h-4" />}
                    onClick={() => setBranchModal({ open: true, branch })}
                  >
                    تعديل
                  </Button>
                  {USE_REAL_API && (
                    <Button variant="ghost" size="sm" onClick={() => setHoursBranch(branch)}>
                      ساعات العمل
                    </Button>
                  )}
                  <Switch
                    checked={branch.active}
                    onChange={() => void handleToggleBranch(branch.id)}
                  />
                </div>
              </div>

              <div className="space-y-2 text-[13px] text-[#5A3F4B]">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#CF3A69] shrink-0" />
                  <span>{branch.address}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#CF3A69] shrink-0" />
                  <span>{branch.workingHoursSummary}</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#F3E8EC]">
                  <span dir="ltr" className="inline-flex items-center gap-1.5 tabular-nums text-[12px]">
                    <Phone className="w-3.5 h-3.5 text-[#CF3A69]" />
                    {branch.phone}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#2B151F]">
                    <Users className="w-3.5 h-3.5 text-[#CF3A69]" />
                    {branch.staffCount} أخصائيات
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : tab === 'zones' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cities.map((city) => (
            <Card key={city.id} className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[17px] font-bold text-[#2B151F]">{city.nameAr}</div>
                  <div className="text-[12px] text-[#8E717D]">{city.nameEn}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge variant={city.active ? 'success' : 'neutral'}>
                    {city.active ? 'خدمة مفعّلة' : 'غير متاحة حالياً'}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`تعديل مدينة ${city.nameAr}`}
                    iconStart={<Pencil className="w-4 h-4" />}
                    onClick={() => setCityModal({ open: true, city })}
                  >
                    تعديل
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-between text-[13px] py-2.5 px-3 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC]">
                <span className="text-[#5A3F4B]">رسوم التوصيل المنزلي</span>
                <span className="font-bold text-[#2B151F] tabular-nums">
                  {city.deliveryFee === 0 ? 'مجاناً' : formatCurrency(city.deliveryFee)}
                </span>
              </div>

              <div>
                <div className="text-[12px] font-bold text-[#8E717D] mb-2">الأحياء المخدومة</div>
                <div className="flex flex-wrap gap-1.5">
                  {city.neighborhoods.map((nb) => (
                    <span
                      key={nb}
                      className="px-2.5 py-1 rounded-[7px] bg-[#FFF9FA] border border-[#F3E8EC] text-[12px] text-[#5A3F4B]"
                    >
                      {nb}
                    </span>
                  ))}
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : tab === 'resources' ? (
        <Card>
          <EmptyState
            title="لا توجد موارد مشتركة مقيدة"
            description="تعتمد جلسات ليتس ريلاكس المنزلية على حقائب تجهيز خاصة بكل أخصائية، ويمكنكِ إضافة أجهزة متخصصة مشتركة عند الحاجة."
            actionLabel="استعراض الفروع"
            onAction={() => setTab('branches')}
          />
        </Card>
      ) : (
        <Card>
          <EmptyState
            title="قائمة الانتظار فارغة حالياً"
            description="جميع طلبات اليوم والأسبوع الحالي تم تأكيدها وتوزيعها على الأخصائيات المتاحات."
          />
        </Card>
      )}

      {cityModal.open && (
        <CityFormModal city={cityModal.city} onClose={() => setCityModal({ open: false })} />
      )}
      {hoursBranch && (
        <BranchHoursModal branchId={hoursBranch.id} branchName={hoursBranch.nameAr} onClose={() => setHoursBranch(null)} />
      )}
      {branchModal.open && (
        <BranchFormModal
          branch={branchModal.branch}
          cities={cities}
          onClose={() => setBranchModal({ open: false })}
        />
      )}
    </div>
  );
}

interface NeighborhoodRow {
  key: number;
  nameAr: string;
  nameEn: string;
}

function CityFormModal({ city, onClose }: { city?: City; onClose: () => void }) {
  const toast = useToast();
  const saveCity = useSaveCity();
  const [nameAr, setNameAr] = useState(city?.nameAr ?? '');
  const [nameEn, setNameEn] = useState(city?.nameEn ?? '');
  const [deliveryFee, setDeliveryFee] = useState(city ? String(city.deliveryFee) : '0');
  const [active, setActive] = useState(city?.active ?? true);
  const [rows, setRows] = useState<NeighborhoodRow[]>(() =>
    (city?.neighborhoodItems ?? city?.neighborhoods.map((n) => ({ nameAr: n, nameEn: null })) ?? []).map((n, i) => ({
      key: i,
      nameAr: n.nameAr,
      nameEn: n.nameEn ?? '',
    }))
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dirty, setDirty] = useState(false);

  const touch = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setDirty(true);
  };

  const updateRow = (key: number, patch: Partial<NeighborhoodRow>) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setDirty(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    // Rows left completely empty are ignored.
    const filled = rows.filter((r) => r.nameAr.trim() || r.nameEn.trim());
    const next: FieldErrors = {};
    if (!nameAr.trim()) next.nameAr = 'هذا الحقل مطلوب';
    if (!MONEY.test(deliveryFee.trim())) next.deliveryFee = 'أدخلي مبلغاً صحيحاً بحد أقصى منزلتين عشريتين';
    const seen = new Set<string>();
    filled.forEach((r, i) => {
      const key = r.nameAr.trim();
      if (!key) next[`neighborhoods.${i}.nameAr`] = 'هذا الحقل مطلوب';
      else if (seen.has(key)) next[`neighborhoods.${i}.nameAr`] = 'هذا الحي مكرر';
      seen.add(key);
    });
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const input: CityInput = {
      nameAr: nameAr.trim(),
      nameEn: nameEn.trim(),
      deliveryFee: Number(deliveryFee.trim()),
      active,
      neighborhoods: filled.map((r) => ({ nameAr: r.nameAr.trim(), ...(r.nameEn.trim() ? { nameEn: r.nameEn.trim() } : {}) })),
    };
    try {
      const saved = await saveCity.mutateAsync({ id: city?.id, input });
      toast.success(city ? `تم حفظ تعديلات مدينة ${saved.nameAr}` : `تمت إضافة مدينة ${saved.nameAr}`);
      onClose();
    } catch (err) {
      setErrors(apiFieldErrors(err));
      toast.error(err instanceof Error ? err.message : 'تعذر حفظ المدينة');
    }
  };

  // Index of each row among the non-empty rows, matching the API's `neighborhoods.N` paths.
  let filledIndex = -1;

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={city ? `تعديل مدينة ${city.nameAr}` : 'إضافة مدينة جديدة'}
      subtitle="الاسم بالإنجليزية اختياري، ويُعرض الاسم العربي عند غيابه"
      hasUnsavedChanges={dirty}
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button type="submit" form="city-form" variant="primary" loading={saveCity.isPending}>
            {city ? 'حفظ التعديلات' : 'إضافة المدينة'}
          </Button>
        </div>
      }
    >
      <form id="city-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="اسم المدينة بالعربية" requiredMark value={nameAr} onChange={(e) => touch(setNameAr)(e.target.value)} error={errors.nameAr} />
          <Input label="اسم المدينة بالإنجليزية" optional dir="ltr" value={nameEn} onChange={(e) => touch(setNameEn)(e.target.value)} error={errors.nameEn} />
          <Input
            label="رسوم التوصيل المنزلي (ر.س)"
            requiredMark
            inputMode="decimal"
            dir="ltr"
            value={deliveryFee}
            onChange={(e) => touch(setDeliveryFee)(e.target.value)}
            hint="0 = توصيل مجاني"
            error={errors.deliveryFee}
          />
          <div className="flex items-end pb-1">
            <Switch checked={active} onChange={touch(setActive)} label="الخدمة مفعّلة في هذه المدينة" />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-[13px] font-bold text-[#2B151F]">الأحياء المخدومة</div>
            <Button
              variant="ghost"
              size="sm"
              iconStart={<Plus className="w-4 h-4" />}
              onClick={() => {
                setRows((prev) => [...prev, { key: Date.now(), nameAr: '', nameEn: '' }]);
                setDirty(true);
              }}
            >
              إضافة حي
            </Button>
          </div>
          {rows.length === 0 && <div className="text-[12px] text-[#8E717D]">لا توجد أحياء بعد.</div>}
          {rows.map((row) => {
            const isFilled = Boolean(row.nameAr.trim() || row.nameEn.trim());
            if (isFilled) filledIndex += 1;
            const path = isFilled ? `neighborhoods.${filledIndex}` : '';
            return (
              <div key={row.key} className="flex items-start gap-2">
                <Input
                  containerClassName="flex-1"
                  placeholder="اسم الحي بالعربية"
                  aria-label="اسم الحي بالعربية"
                  value={row.nameAr}
                  onChange={(e) => updateRow(row.key, { nameAr: e.target.value })}
                  error={path ? errors[`${path}.nameAr`] : undefined}
                />
                <Input
                  containerClassName="flex-1"
                  placeholder="Neighborhood (English)"
                  aria-label="اسم الحي بالإنجليزية"
                  dir="ltr"
                  value={row.nameEn}
                  onChange={(e) => updateRow(row.key, { nameEn: e.target.value })}
                  error={path ? errors[`${path}.nameEn`] : undefined}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="حذف الحي"
                  className="mt-1"
                  iconStart={<Trash2 className="w-4 h-4" />}
                  onClick={() => {
                    setRows((prev) => prev.filter((r) => r.key !== row.key));
                    setDirty(true);
                  }}
                />
              </div>
            );
          })}
        </div>
      </form>
    </Modal>
  );
}

function BranchFormModal({ branch, cities, onClose }: { branch?: Branch; cities: City[]; onClose: () => void }) {
  const toast = useToast();
  const saveBranch = useSaveBranch();
  const [form, setForm] = useState({
    cityId: branch?.cityId ?? cities[0]?.id ?? '',
    nameAr: branch?.nameAr ?? '',
    nameEn: branch?.nameEn ?? '',
    phone: branch ? branch.phone.replace(/^\+966/, '') : '',
    addressAr: branch?.address ?? '',
    addressEn: branch?.addressEn ?? '',
    active: branch?.active ?? true,
  });
  // Parsed once from the saved strings; unrecognised text falls back to defaults (and is shown as a hint).
  const [initialHours] = useState(() =>
    branch
      ? parseHoursSummary(branch.workingHoursSummary, branch.workingHoursSummaryEn)
      : { value: defaultBusinessHours(), unparsedText: undefined }
  );
  const [hours, setHours] = useState<BusinessHoursValue>(initialHours.value);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dirty, setDirty] = useState(false);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const phone = toE164(form.phone);
    const next: FieldErrors = {};
    if (!form.cityId) next.cityId = 'اختاري المدينة';
    if (!form.nameAr.trim()) next.nameAr = 'هذا الحقل مطلوب';
    if (!form.addressAr.trim()) next.addressAr = 'هذا الحقل مطلوب';
    if (!PHONE_E164.test(phone)) next.phone = 'رقم غير صحيح، مثال: 0112345678 أو 0501234567';
    setErrors(next);
    const hoursInvalid = Object.keys(validateBusinessHours(hours)).length > 0;
    if (hoursInvalid) toast.error('راجعي ساعات العمل: وقت الإغلاق يجب أن يكون بعد وقت الفتح');
    if (Object.keys(next).length > 0 || hoursInvalid) return;

    const summary = formatHoursSummary(hours);
    const input: BranchInput = {
      ...form,
      phone,
      workingHoursSummaryAr: summary.ar,
      workingHoursSummaryEn: summary.en,
    };
    try {
      const saved = await saveBranch.mutateAsync({ id: branch?.id, input });
      toast.success(branch ? `تم حفظ تعديلات فرع ${saved.nameAr}` : `تمت إضافة فرع ${saved.nameAr}`);
      onClose();
    } catch (err) {
      const fieldErrs = apiFieldErrors(err);
      if (err instanceof ApiError && err.code === 'CITY_NOT_FOUND') fieldErrs.cityId = err.message;
      setErrors(fieldErrs);
      toast.error(err instanceof Error ? err.message : 'تعذر حفظ الفرع');
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={branch ? `تعديل فرع ${branch.nameAr}` : 'إضافة فرع جديد'}
      subtitle="الحقول بالإنجليزية اختيارية، ويُعرض النص العربي عند غيابها"
      hasUnsavedChanges={dirty}
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button type="submit" form="branch-form" variant="primary" loading={saveBranch.isPending}>
            {branch ? 'حفظ التعديلات' : 'إضافة الفرع'}
          </Button>
        </div>
      }
    >
      <form id="branch-form" onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4" noValidate>
        <Select
          label="المدينة"
          requiredMark
          value={form.cityId}
          onChange={(v) => set('cityId', v)}
          options={cities.map((c) => ({ value: c.id, label: c.nameAr, hint: c.active ? undefined : 'غير مفعّلة' }))}
          error={errors.cityId}
        />
        <Input
          variant="phone"
          label="هاتف الفرع"
          requiredMark
          placeholder="112345678"
          value={form.phone}
          onChange={(e) => set('phone', e.target.value)}
          error={errors.phone}
        />
        <Input label="اسم الفرع بالعربية" requiredMark value={form.nameAr} onChange={(e) => set('nameAr', e.target.value)} error={errors.nameAr} />
        <Input label="اسم الفرع بالإنجليزية" optional dir="ltr" value={form.nameEn} onChange={(e) => set('nameEn', e.target.value)} error={errors.nameEn} />
        <Input label="العنوان بالعربية" requiredMark value={form.addressAr} onChange={(e) => set('addressAr', e.target.value)} error={errors.addressAr} />
        <Input label="العنوان بالإنجليزية" optional dir="ltr" value={form.addressEn} onChange={(e) => set('addressEn', e.target.value)} error={errors.addressEn} />
        <div className="sm:col-span-2 space-y-1">
          <div className="text-[13px] font-medium text-[#2B151F]">
            ساعات العمل <span className="text-[12px] font-normal text-[#8E717D]">(اختياري)</span>
          </div>
          <BusinessHoursEditor
            value={hours}
            onChange={(next) => {
              setHours(next);
              setDirty(true);
            }}
            unparsedText={initialHours.unparsedText}
          />
          {(errors.workingHoursSummaryAr || errors.workingHoursSummaryEn) && (
            <p className="text-[12px] text-[#EF4444]">{errors.workingHoursSummaryAr ?? errors.workingHoursSummaryEn}</p>
          )}
        </div>
        <div className="sm:col-span-2">
          <Switch checked={form.active} onChange={(v) => set('active', v)} label="الفرع مفعّل ويستقبل الحجوزات" />
        </div>
      </form>
    </Modal>
  );
}
