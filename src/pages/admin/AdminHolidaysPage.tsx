import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CalendarDays,
  CalendarOff,
  Clock,
  Pencil,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { RealHolidaysPanel } from '@/src/components/feature/holidays/RealHolidaysPanel';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { RadioGroup } from '@/src/components/ui/RadioGroup';
import { Select } from '@/src/components/ui/Select';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatNumber } from '@/src/lib/formatters';
import { USE_REAL_API } from '@/src/lib/http';
import { cn } from '@/src/lib/utils';
import type { HolidayClosureMode, OfficialHoliday } from '@/src/types/domain';
import type { SelectOption } from '@/src/types/ui';

const SAUDI_HOLIDAY_PRESETS: Array<{
  title: string;
  startDate: string;
  endDate: string;
  closureMode: HolidayClosureMode;
  clientNotice: string;
  recurringYearly: boolean;
}> = [
  {
    title: 'إجازة عيد الأضحى المبارك',
    startDate: '2027-05-16',
    endDate: '2027-05-19',
    closureMode: 'FULL_CLOSE',
    clientNotice: 'كل عام وأنتم بخير — إجازة عيد الأضحى المبارك، ونعود لاستقبالكم رابع أيام العيد.',
    recurringYearly: false,
  },
  {
    title: 'إجازة نهاية الأسبوع المطوّلة',
    startDate: '2026-12-18',
    endDate: '2026-12-19',
    closureMode: 'REDUCED_HOURS',
    clientNotice: 'ساعات عمل مسائية مخفضة خلال الإجازة المطولة من 3 عصراً حتى 10 مساءً.',
    recurringYearly: false,
  },
];

/** Batch B: real-API mode manages holidays through the W2 holidays API; mock mode keeps the existing screen unchanged. */
export function AdminHolidaysPage() {
  if (USE_REAL_API) {
    return (
      <div className="space-y-6 pb-20">
        <h1 className="text-[28px] font-bold text-[#2B151F]">أيام الإجازة الرسمية</h1>
        <RealHolidaysPanel />
      </div>
    );
  }
  return <MockAdminHolidaysPage />;
}

function MockAdminHolidaysPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'ALL' | 'FULL_CLOSE' | 'REDUCED_HOURS'>('ALL');

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formStart, setFormStart] = useState('2026-12-15');
  const [formEnd, setFormEnd] = useState('2026-12-15');
  const [formBranchId, setFormBranchId] = useState('ALL');
  const [formClosureMode, setFormClosureMode] = useState<HolidayClosureMode>('FULL_CLOSE');
  const [formReducedNote, setFormReducedNote] = useState('العمل من 2:00 ظهراً حتى 10:00 مساءً');
  const [formNotice, setFormNotice] = useState('');
  const [formRecurring, setFormRecurring] = useState(false);
  const [formActive, setFormActive] = useState(true);

  const holidaysQuery = useQuery({
    queryKey: ['official-holidays'],
    queryFn: api.getOfficialHolidays,
  });

  const branchesQuery = useQuery({
    queryKey: ['cities-branches'],
    queryFn: api.getCitiesAndBranches,
  });

  const createMut = useMutation({
    mutationFn: api.createOfficialHoliday,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['official-holidays'] });
      setModalOpen(false);
      toast.success('تمت إضافة الإجازة الرسمية وتحديث تقويم الحجز');
    },
  });

  const updateMut = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<Omit<OfficialHoliday, 'id'>>;
    }) => api.updateOfficialHoliday(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['official-holidays'] });
      setModalOpen(false);
      toast.success('تم تحديث بيانات الإجازة');
    },
  });

  const deleteMut = useMutation({
    mutationFn: api.deleteOfficialHoliday,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['official-holidays'] });
      toast.info('تم حذف الإجازة من الجدول');
    },
  });

  const holidays = holidaysQuery.data ?? [];
  const branches = branchesQuery.data?.branches ?? [];

  const branchOptions: SelectOption[] = useMemo(() => {
    return [
      { value: 'ALL', label: 'جميع الفروع والمدن' },
      ...branches.map((b) => ({ value: b.id, label: `فرع ${b.nameAr}` })),
    ];
  }, [branches]);

  const filteredHolidays = useMemo(() => {
    const q = search.trim().toLowerCase();
    return holidays.filter((h) => {
      if (scopeFilter !== 'ALL' && h.closureMode !== scopeFilter) return false;
      if (!q) return true;
      return (
        h.title.toLowerCase().includes(q) ||
        h.branchName.toLowerCase().includes(q) ||
        h.clientNotice.toLowerCase().includes(q)
      );
    });
  }, [holidays, search, scopeFilter]);

  const stats = useMemo(() => {
    const activeCount = holidays.filter((h) => h.active).length;
    const fullClose = holidays.filter((h) => h.closureMode === 'FULL_CLOSE' && h.active).length;
    const reduced = holidays.filter((h) => h.closureMode === 'REDUCED_HOURS' && h.active).length;
    const recurring = holidays.filter((h) => h.recurringYearly).length;
    return { activeCount, fullClose, reduced, recurring };
  }, [holidays]);

  const openCreateModal = () => {
    setEditingId(null);
    setFormTitle('');
    setFormStart('2026-12-15');
    setFormEnd('2026-12-15');
    setFormBranchId('ALL');
    setFormClosureMode('FULL_CLOSE');
    setFormReducedNote('العمل من 2:00 ظهراً حتى 10:00 مساءً');
    setFormNotice('نعتذر عن استقبال الحجوزات في هذا اليوم بمناسبة الإجازة الرسمية.');
    setFormRecurring(false);
    setFormActive(true);
    setModalOpen(true);
  };

  const openEditModal = (hol: OfficialHoliday) => {
    setEditingId(hol.id);
    setFormTitle(hol.title);
    setFormStart(hol.startDate);
    setFormEnd(hol.endDate);
    setFormBranchId(hol.branchId);
    setFormClosureMode(hol.closureMode);
    setFormReducedNote(hol.reducedHoursNote ?? '');
    setFormNotice(hol.clientNotice);
    setFormRecurring(hol.recurringYearly);
    setFormActive(hol.active);
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!formTitle.trim() || !formStart || !formEnd) {
      toast.error('يرجى إدخال مسمى الإجازة وتاريخ البداية والنهاية');
      return;
    }
    const matchedBranch = branches.find((b) => b.id === formBranchId);
    const branchName = formBranchId === 'ALL' ? 'جميع الفروع' : matchedBranch?.nameAr ?? 'فرع محدد';
    const payload: Omit<OfficialHoliday, 'id'> = {
      title: formTitle.trim(),
      startDate: formStart,
      endDate: formEnd < formStart ? formStart : formEnd,
      branchId: formBranchId,
      branchName,
      closureMode: formClosureMode,
      reducedHoursNote: formClosureMode === 'REDUCED_HOURS' ? formReducedNote.trim() : undefined,
      clientNotice: formNotice.trim() || 'إجازة رسمية للمتجر.',
      recurringYearly: formRecurring,
      active: formActive,
    };

    if (editingId) {
      updateMut.mutate({ id: editingId, payload });
    } else {
      createMut.mutate(payload);
    }
  };

  const quickAddPreset = (preset: (typeof SAUDI_HOLIDAY_PRESETS)[number]) => {
    createMut.mutate({
      title: preset.title,
      startDate: preset.startDate,
      endDate: preset.endDate,
      branchId: 'ALL',
      branchName: 'جميع الفروع',
      closureMode: preset.closureMode,
      reducedHoursNote:
        preset.closureMode === 'REDUCED_HOURS' ? 'العمل من 3:00 عصراً حتى 10:00 مساءً' : undefined,
      clientNotice: preset.clientNotice,
      recurringYearly: preset.recurringYearly,
      active: true,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">أيام الإجازة الرسمية</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            إدارة عطلات المتجر الرسمية وإغلاق المواعيد على مستوى جميع الفروع أو فرع محدد تلقائياً
          </p>
        </div>
        <Button iconStart={<Plus className="w-4 h-4" />} onClick={openCreateModal}>
          إضافة إجازة رسمية
        </Button>
      </div>

      {/* KPI Strip */}
      {holidaysQuery.isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-[98px] rounded-[14px]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>الإجازات المفعّلة</span>
              <CalendarDays className="w-4 h-4 text-[#CF3A69]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatNumber(stats.activeCount)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">مطبقة على تقويم الحجز</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>إغلاق كامل للحجوزات</span>
              <CalendarOff className="w-4 h-4 text-[#EF4444]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatNumber(stats.fullClose)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">لا يتاح الحجز خلالها</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>ساعات عمل مخفضة</span>
              <Clock className="w-4 h-4 text-[#F59E0B]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatNumber(stats.reduced)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">مواعيد جزئية مخصصة</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>عطلات متكررة سنوياً</span>
              <Repeat className="w-4 h-4 text-[#10B981]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatNumber(stats.recurring)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">تُجدول تلقائياً كل عام</div>
          </Card>
        </div>
      )}

      {/* Saudi Holiday Presets Bar */}
      <Card className="p-4 flex flex-wrap items-center justify-between gap-3 bg-[#FFF9FA]">
        <div className="flex items-center gap-2 text-[13px] font-medium text-[#2B151F]">
          <Sparkles className="w-4 h-4 text-[#CF3A69]" />
          <span>إضافة سريعة من التقويم السعودي:</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {SAUDI_HOLIDAY_PRESETS.map((preset) => (
            <Button
              key={preset.title}
              size="sm"
              variant="secondary"
              loading={createMut.isPending}
              onClick={() => quickAddPreset(preset)}
            >
              + {preset.title}
            </Button>
          ))}
        </div>
      </Card>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(
            [
              { id: 'ALL', label: 'الكل' },
              { id: 'FULL_CLOSE', label: 'إغلاق كامل' },
              { id: 'REDUCED_HOURS', label: 'ساعات مخفضة' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setScopeFilter(f.id)}
              className={cn(
                'px-3.5 py-1.5 rounded-[8px] text-[13px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                scopeFilter === f.id
                  ? 'bg-[#CF3A69] text-white border-[#CF3A69]'
                  : 'bg-white text-[#5A3F4B] border-[#F3E8EC] hover:border-[#E8D5DD]'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-[280px]">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم الإجازة أو الفرع..."
            iconStart={<Search className="w-4 h-4" />}
          />
        </div>
      </div>

      {/* Holidays List */}
      {filteredHolidays.length === 0 ? (
        <Card className="p-10 text-center">
          <CalendarOff className="w-9 h-9 text-[#CF3A69] mx-auto mb-3 opacity-80" />
          <h3 className="text-[16px] font-bold text-[#2B151F]">لا توجد إجازات رسمية مسجلة</h3>
          <p className="text-[13px] text-[#8E717D] mt-1">
            أضيفي أيام الإجازات الرسمية ليتم إيقاف استقبال الحجوزات خلالها تلقائياً.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredHolidays.map((hol) => (
            <Card key={hol.id} className="p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-[15.5px] font-bold text-[#2B151F]">{hol.title}</h3>
                    <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#8E717D] mt-1 tabular-nums">
                      <span dir="ltr">
                        {hol.startDate === hol.endDate
                          ? hol.startDate
                          : `${hol.startDate} → ${hol.endDate}`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5" />
                        <span>{hol.branchName}</span>
                      </span>
                      {hol.recurringYearly && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#10B981] font-medium">يتكرر سنوياً</span>
                        </>
                      )}
                    </div>
                  </div>
                  <Badge variant={hol.closureMode === 'FULL_CLOSE' ? 'danger' : 'warning'}>
                    {hol.closureMode === 'FULL_CLOSE' ? 'إغلاق كامل' : 'ساعات مخفضة'}
                  </Badge>
                </div>

                <p className="mt-3 text-[13px] text-[#5A3F4B] leading-relaxed">
                  {hol.clientNotice}
                </p>

                {hol.reducedHoursNote && (
                  <div className="mt-2 text-[12px] font-medium text-[#B02652]">
                    المواعيد المتاحة: {hol.reducedHoursNote}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[#F3E8EC] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={hol.active}
                    onChange={(next) =>
                      updateMut.mutate({ id: hol.id, payload: { active: next } })
                    }
                  />
                  <span className="text-[12.5px] text-[#5A3F4B]">
                    {hol.active ? 'مفعّلة في المتجر' : 'معطّلة'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`تعديل ${hol.title}`}
                    iconStart={<Pencil className="w-4 h-4 text-[#CF3A69]" />}
                    onClick={() => openEditModal(hol)}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`حذف ${hol.title}`}
                    iconStart={<Trash2 className="w-4 h-4 text-[#EF4444]" />}
                    onClick={() => deleteMut.mutate(hol.id)}
                  />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'تعديل الإجازة الرسمية' : 'إضافة إجازة رسمية جديدة'}
        subtitle="تُطبق الإجازة تلقائياً على صفحة الحجز وتمنع الحجز في الفترات المغلقة"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              إلغاء
            </Button>
            <Button loading={createMut.isPending || updateMut.isPending} onClick={handleSave}>
              {editingId ? 'حفظ التعديلات' : 'اعتماد الإجازة'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="مسمى الإجازة أو المناسبة"
            requiredMark
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
            placeholder="مثال: إجازة عيد الأضحى المبارك"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <Input
              label="من تاريخ"
              type="date"
              value={formStart}
              onChange={(e) => setFormStart(e.target.value)}
              dir="ltr"
            />
            <Input
              label="إلى تاريخ"
              type="date"
              value={formEnd}
              onChange={(e) => setFormEnd(e.target.value)}
              dir="ltr"
            />
            <Select
              label="نطاق التطبيق"
              value={formBranchId}
              onChange={setFormBranchId}
              options={branchOptions}
            />
          </div>

          <RadioGroup
            label="نظام الدوام خلال الإجازة"
            value={formClosureMode}
            onChange={(val) => {
              if (val === 'FULL_CLOSE' || val === 'REDUCED_HOURS') {
                setFormClosureMode(val);
              }
            }}
            layout="horizontal"
            options={[
              { value: 'FULL_CLOSE', label: 'إغلاق كامل للحجوزات' },
              { value: 'REDUCED_HOURS', label: 'دوام مخفّض بساعات محددة' },
            ]}
          />

          {formClosureMode === 'REDUCED_HOURS' && (
            <Input
              label="ملاحظة ساعات الدوام المخفض"
              value={formReducedNote}
              onChange={(e) => setFormReducedNote(e.target.value)}
            />
          )}

          <Textarea
            label="رسالة التنويه الظاهرة للعميلات في صفحة الحجز"
            rows={2}
            value={formNotice}
            onChange={(e) => setFormNotice(e.target.value)}
          />

          <div className="flex flex-wrap items-center gap-6 pt-2">
            <label className="flex items-center gap-2 text-[13px] font-medium text-[#2B151F] cursor-pointer">
              <Switch checked={formRecurring} onChange={setFormRecurring} />
              <span>تتكرر سنوياً في نفس التاريخ</span>
            </label>
            <label className="flex items-center gap-2 text-[13px] font-medium text-[#2B151F] cursor-pointer">
              <Switch checked={formActive} onChange={setFormActive} />
              <span>تفعيل الإجازة مباشرة</span>
            </label>
          </div>
        </div>
      </Modal>
    </div>
  );
}
