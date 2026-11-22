import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  KeyRound,
  MapPin,
  Phone,
  Plus,
  Smartphone,
  Sparkles,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import { StatCard } from '@/src/components/charts/StatCard';
import { Avatar } from '@/src/components/ui/Avatar';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { Tabs } from '@/src/components/ui/Tabs';
import { useCities } from '@/src/hooks/useCities';
import { useServices } from '@/src/hooks/useServices';
import {
  useCreateStaffMember,
  useStaff,
  useToggleStaffActive,
  useUpdateStaffMember,
} from '@/src/hooks/useStaff';
import { useToast } from '@/src/hooks/useToast';
import { formatCurrency, formatNumber, formatTime12h } from '@/src/lib/formatters';
import type { StaffMember } from '@/src/types/domain';
import { RealStaffPanel } from '@/src/components/feature/staff/RealStaffPanel';
import { USE_REAL_API } from '@/src/lib/http';

type DiagnosticFilter = 'ALL' | 'NO_SERVICES' | 'NO_BRANCH' | 'PENDING_APP';

const WEEK_DAYS = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'] as const;

interface CreateStaffFormState {
  name: string;
  phone: string;
  email: string;
  specialty: string;
  bio: string;
  branchId: string;
  commissionRate: string;
  shiftStart: string;
  shiftEnd: string;
  workingDays: string[];
  serviceIds: string[];
  hasAccount: boolean;
  tempPassword: string;
  active: boolean;
}

const INITIAL_FORM: CreateStaffFormState = {
  name: '',
  phone: '',
  email: '',
  specialty: '',
  bio: '',
  branchId: '',
  commissionRate: '30',
  shiftStart: '12:00',
  shiftEnd: '22:00',
  workingDays: ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'],
  serviceIds: [],
  hasAccount: true,
  tempPassword: '',
  active: true,
};

/** P6: real-API mode manages staff through the W2 staff APIs; mock mode keeps the existing screen unchanged. */
export function AdminStaffPage() {
  if (USE_REAL_API) {
    return (
      <div className="space-y-6 pb-20">
        <h1 className="text-[28px] font-bold text-[#2B151F]">مزودات الخدمة</h1>
        <RealStaffPanel />
      </div>
    );
  }
  return <MockAdminStaffPage />;
}

function MockAdminStaffPage() {
  const toast = useToast();
  const { data: staff = [], isLoading } = useStaff();
  const { data: citiesData } = useCities();
  const { data: services = [] } = useServices();
  const toggleActive = useToggleStaffActive();
  const createStaffMember = useCreateStaffMember();
  const updateStaffMember = useUpdateStaffMember();

  const [tab, setTab] = useState('directory');
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [issueFilter, setIssueFilter] = useState<DiagnosticFilter>('ALL');
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<CreateStaffFormState>(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState<Partial<Record<'name' | 'phone' | 'email' | 'specialty', string>>>({});

  const branches = citiesData?.branches ?? [];

  const selectedStaff = useMemo(
    () => staff.find((s) => s.id === selectedStaffId) ?? null,
    [staff, selectedStaffId]
  );

  // Diagnostic stats
  const noServicesCount = useMemo(
    () => staff.filter((s) => s.serviceIds.length === 0).length,
    [staff]
  );
  const noBranchCount = useMemo(
    () => staff.filter((s) => !s.branchId).length,
    [staff]
  );
  const pendingAppCount = useMemo(
    () => staff.filter((s) => !s.hasAccount).length,
    [staff]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter((member) => {
      const matchesSearch =
        !q ||
        member.name.toLowerCase().includes(q) ||
        member.specialty.toLowerCase().includes(q) ||
        member.phone.includes(search.trim());
      const matchesBranch =
        branchFilter === 'ALL'
          ? true
          : branchFilter === 'UNASSIGNED'
            ? !member.branchId
            : member.branchId === branchFilter;
      const matchesIssue =
        issueFilter === 'ALL'
          ? true
          : issueFilter === 'NO_SERVICES'
            ? member.serviceIds.length === 0
            : issueFilter === 'NO_BRANCH'
              ? !member.branchId
              : !member.hasAccount;
      return matchesSearch && matchesBranch && matchesIssue;
    });
  }, [staff, search, branchFilter, issueFilter]);

  const activeCount = staff.filter((s) => s.active).length;
  const totalSessionsToday = staff.reduce((sum, s) => sum + s.todaySessions, 0);
  const avgRating =
    staff.length > 0
      ? (staff.reduce((sum, s) => sum + s.rating, 0) / staff.length).toFixed(2)
      : '4.9';

  const handleToggle = async (member: StaffMember) => {
    const updated = await toggleActive.mutateAsync(member.id);
    toast.success(
      updated.active ? `تم تفعيل حساب ${updated.name}` : `تم إيقاف استقبال الحجوزات لـ ${updated.name}`
    );
  };

  const handleDiagnosticSelect = (filterKey: DiagnosticFilter) => {
    setIssueFilter((prev) => (prev === filterKey ? 'ALL' : filterKey));
    setTab('directory');
  };

  const handleActivateAccount = async (member: StaffMember) => {
    await updateStaffMember.mutateAsync({
      id: member.id,
      hasAccount: true,
      active: true,
    });
    toast.success(`تم إنشاء وتفعيل حساب التطبيق للأخصائية ${member.name}`);
  };

  const handleUpdateBranch = async (member: StaffMember, nextBranchId: string) => {
    await updateStaffMember.mutateAsync({
      id: member.id,
      branchId: nextBranchId,
    });
    toast.success('تم تحديث الفرع المسند للأخصائية');
  };

  const handleToggleServiceForStaff = async (member: StaffMember, serviceId: string) => {
    const exists = member.serviceIds.includes(serviceId);
    const nextServiceIds = exists
      ? member.serviceIds.filter((id) => id !== serviceId)
      : [...member.serviceIds, serviceId];
    await updateStaffMember.mutateAsync({
      id: member.id,
      serviceIds: nextServiceIds,
    });
    toast.success(exists ? 'تمت إزالة الخدمة من صلاحيات الأخصائية' : 'تمت إضافة الخدمة للأخصائية');
  };

  const toggleFormDay = (day: string) => {
    setForm((prev) => ({
      ...prev,
      workingDays: prev.workingDays.includes(day)
        ? prev.workingDays.filter((d) => d !== day)
        : [...prev.workingDays, day],
    }));
  };

  const toggleFormService = (serviceId: string) => {
    setForm((prev) => ({
      ...prev,
      serviceIds: prev.serviceIds.includes(serviceId)
        ? prev.serviceIds.filter((id) => id !== serviceId)
        : [...prev.serviceIds, serviceId],
    }));
  };

  const handleOpenCreate = () => {
    setForm({
      ...INITIAL_FORM,
      branchId: branches[0]?.id ?? '',
    });
    setFormErrors({});
    setCreateOpen(true);
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<Record<'name' | 'phone' | 'email' | 'specialty', string>> = {};
    if (!form.name.trim()) nextErrors.name = 'اسم المزودة مطلوب';
    if (!form.phone.trim()) nextErrors.phone = 'رقم الجوال مطلوب';
    if (!form.email.trim()) nextErrors.email = 'البريد الإلكتروني مطلوب';
    if (!form.specialty.trim()) nextErrors.specialty = 'التخصص المهني مطلوب';

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return;
    }

    const parsedCommission = Number(form.commissionRate);
    const commissionRate = Number.isFinite(parsedCommission)
      ? Math.min(100, Math.max(0, parsedCommission))
      : 30;

    const created = await createStaffMember.mutateAsync({
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      specialty: form.specialty.trim(),
      bio: form.bio.trim(),
      branchId: form.branchId,
      commissionRate,
      workingDays: form.workingDays.length > 0 ? form.workingDays : ['السبت', 'الأحد', 'الإثنين'],
      shiftStart: form.shiftStart || '12:00',
      shiftEnd: form.shiftEnd || '22:00',
      serviceIds: form.serviceIds,
      hasAccount: form.hasAccount,
      active: form.hasAccount ? form.active : false,
    });

    toast.success(
      created.hasAccount
        ? `تمت إضافة ${created.name} وإنشاء حساب التطبيق بنجاح`
        : `تمت إضافة ${created.name} (بانتظار إكمال إعداد التطبيق)`
    );
    setCreateOpen(false);
    setForm(INITIAL_FORM);
    setFormErrors({});
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#2B151F]">مزودات الخدمة</h1>
          <p className="text-[13px] text-[#5A3F4B] mt-0.5">
            إدارة الأخصائيات، ساعات العمل، نسب العمولات، جاهزية الحسابات والخدمات المسندة
          </p>
        </div>
        <Button
          variant="primary"
          iconStart={<Plus className="w-4 h-4" />}
          onClick={handleOpenCreate}
        >
          إضافة مزودة جديدة
        </Button>
      </div>

      {/* Operational KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="الأخصائيات النشطات"
          value={`${activeCount} / ${staff.length}`}
          icon={<UserCheck className="w-4 h-4" />}
        />
        <StatCard
          label="جلسات اليوم المجدولة"
          value={formatNumber(totalSessionsToday)}
          trend={10.5}
          icon={<Calendar className="w-4 h-4" />}
        />
        <StatCard
          label="متوسط تقييم الفريق"
          value={avgRating}
          trend={2.1}
          trendLabel="من 5.0"
          icon={<Star className="w-4 h-4" />}
        />
      </div>

      {/* Diagnostic Setup Stats Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => handleDiagnosticSelect('NO_SERVICES')}
          className={`text-start p-4 rounded-[12px] border transition-all cursor-pointer ${
            issueFilter === 'NO_SERVICES'
              ? 'bg-[#FFF0F5] border-[#CF3A69] ring-2 ring-[#CF3A69]/15'
              : 'bg-white border-[#F3E8EC] hover:border-[#CF3A69]/40'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-[#5A3F4B]">بلا خدمات</span>
            <span className="w-8 h-8 rounded-[8px] bg-[#FEF3C7] text-[#92400E] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-[24px] font-bold text-[#2B151F] tabular-nums">
              {formatNumber(noServicesCount)}
            </span>
            <span className="text-[11px] font-medium text-[#8E717D]">
              {issueFilter === 'NO_SERVICES' ? 'انقر لإلغاء الفلتر' : 'تصفية المزودات بلا خدمات'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleDiagnosticSelect('NO_BRANCH')}
          className={`text-start p-4 rounded-[12px] border transition-all cursor-pointer ${
            issueFilter === 'NO_BRANCH'
              ? 'bg-[#FFF0F5] border-[#CF3A69] ring-2 ring-[#CF3A69]/15'
              : 'bg-white border-[#F3E8EC] hover:border-[#CF3A69]/40'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-[#5A3F4B]">بلا فروع</span>
            <span className="w-8 h-8 rounded-[8px] bg-[#FEE2E2] text-[#991B1B] flex items-center justify-center">
              <MapPin className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-[24px] font-bold text-[#2B151F] tabular-nums">
              {formatNumber(noBranchCount)}
            </span>
            <span className="text-[11px] font-medium text-[#8E717D]">
              {issueFilter === 'NO_BRANCH' ? 'انقر لإلغاء الفلتر' : 'تصفية المزودات بلا فرع'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleDiagnosticSelect('PENDING_APP')}
          className={`text-start p-4 rounded-[12px] border transition-all cursor-pointer ${
            issueFilter === 'PENDING_APP'
              ? 'bg-[#FFF0F5] border-[#CF3A69] ring-2 ring-[#CF3A69]/15'
              : 'bg-white border-[#F3E8EC] hover:border-[#CF3A69]/40'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-[#5A3F4B]">بانتظار إكمال التطبيق</span>
            <span className="w-8 h-8 rounded-[8px] bg-[#DBEAFE] text-[#1E40AF] flex items-center justify-center">
              <Smartphone className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-[24px] font-bold text-[#2B151F] tabular-nums">
              {formatNumber(pendingAppCount)}
            </span>
            <span className="text-[11px] font-medium text-[#8E717D]">
              {issueFilter === 'PENDING_APP' ? 'انقر لإلغاء الفلتر' : 'تصفية الحسابات غير المكتملة'}
            </span>
          </div>
        </button>
      </div>

      <Tabs
        activeId={tab}
        onChange={setTab}
        items={[
          { id: 'directory', label: 'دليل الأخصائيات', count: staff.length },
          { id: 'schedule', label: 'ساعات العمل والورديات' },
        ]}
      />

      {tab === 'directory' && (
        <>
          <div className="p-4 rounded-[12px] bg-white border border-[#F3E8EC] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                variant="search"
                label="بحث عن أخصائية"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onClear={() => setSearch('')}
                placeholder="الاسم، التخصص، أو الجوال..."
                containerClassName="sm:col-span-2"
              />
              <Select
                label="الفرع"
                value={branchFilter}
                onChange={setBranchFilter}
                options={[
                  { value: 'ALL', label: 'جميع الفروع' },
                  { value: 'UNASSIGNED', label: 'بلا فرع مسند' },
                  ...branches.map((b) => ({ value: b.id, label: b.nameAr })),
                ]}
              />
            </div>

            {issueFilter !== 'ALL' && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F3E8EC] text-[12px]">
                <div className="flex items-center gap-2 text-[#5A3F4B]">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#CF3A69]" />
                  <span>
                    الفلتر النشط:{' '}
                    <strong className="text-[#2B151F]">
                      {issueFilter === 'NO_SERVICES'
                        ? 'مزودات بلا خدمات'
                        : issueFilter === 'NO_BRANCH'
                          ? 'مزودات بلا فروع'
                          : 'بانتظار إكمال التطبيق'}
                    </strong>{' '}
                    ({formatNumber(filtered.length)} من {formatNumber(staff.length)})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIssueFilter('ALL')}
                  className="inline-flex items-center gap-1 text-[#CF3A69] font-bold hover:underline cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>عرض الكل</span>
                </button>
              </div>
            )}
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-52 rounded-[12px]" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <Card className="py-12 text-center space-y-3">
              <p className="text-[14px] font-bold text-[#2B151F]">لا توجد مزودات خدمة مطابقة</p>
              <p className="text-[12px] text-[#8E717D]">
                يمكنك إعادة ضبط الفلاتر أو إضافة مزودة خدمة جديدة مباشرة من اللوحة
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch('');
                    setBranchFilter('ALL');
                    setIssueFilter('ALL');
                  }}
                >
                  إعادة ضبط الفلاتر
                </Button>
                <Button variant="primary" size="sm" onClick={handleOpenCreate}>
                  إضافة مزودة جديدة
                </Button>
              </div>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((member) => {
                const hasMissingServices = member.serviceIds.length === 0;
                const hasMissingBranch = !member.branchId;
                const isPendingApp = !member.hasAccount;

                return (
                  <Card
                    key={member.id}
                    variant="action"
                    onClick={() => setSelectedStaffId(member.id)}
                    className="flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={member.name} size="md" />
                        <div className="min-w-0">
                          <div className="text-[16px] font-bold text-[#2B151F] truncate">
                            {member.name}
                          </div>
                          <div className="text-[12px] text-[#CF3A69] font-medium truncate">
                            {member.specialty}
                          </div>
                        </div>
                      </div>
                      <div onClick={(e) => e.stopPropagation()}>
                        <Switch
                          size="sm"
                          checked={member.active}
                          onChange={() => void handleToggle(member)}
                        />
                      </div>
                    </div>

                    <p className="text-[13px] text-[#5A3F4B] line-clamp-2">
                      {member.bio || 'لا توجد نبذة تعريفية مضافة بعد.'}
                    </p>

                    {(hasMissingServices || hasMissingBranch || isPendingApp) && (
                      <div className="flex flex-wrap gap-1.5">
                        {isPendingApp && <Badge variant="info">بانتظار إكمال التطبيق</Badge>}
                        {hasMissingBranch && <Badge variant="danger">بلا فرع</Badge>}
                        {hasMissingServices && <Badge variant="warning">بلا خدمات</Badge>}
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2 py-2.5 px-3 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] text-center">
                      <div>
                        <div className="text-[11px] text-[#8E717D]">التقييم</div>
                        <div className="text-[14px] font-bold text-[#2B151F] inline-flex items-center gap-1 tabular-nums">
                          <Star className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                          {member.rating}
                        </div>
                      </div>
                      <div className="border-s border-[#F3E8EC]">
                        <div className="text-[11px] text-[#8E717D]">الجلسات</div>
                        <div className="text-[14px] font-bold text-[#2B151F] tabular-nums">
                          {formatNumber(member.completedSessions)}
                        </div>
                      </div>
                      <div className="border-s border-[#F3E8EC]">
                        <div className="text-[11px] text-[#8E717D]">العمولة</div>
                        <div className="text-[14px] font-bold text-[#CF3A69] tabular-nums">
                          {member.commissionRate}%
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[12px] text-[#8E717D] pt-2 border-t border-[#F3E8EC]">
                      <span className="inline-flex items-center gap-1 min-w-0 truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#CF3A69] shrink-0" />
                        <span className="truncate">{member.branchName}</span>
                      </span>

                      {isPendingApp ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleActivateAccount(member);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#CF3A69] text-white text-[11px] font-bold hover:bg-[#B02652] transition-colors cursor-pointer shrink-0"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>تفعيل التطبيق</span>
                        </button>
                      ) : (
                        <Badge variant={member.active ? 'success' : 'neutral'}>
                          {member.active ? 'متاحة للحجز' : 'متوقفة مؤقتاً'}
                        </Badge>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'schedule' && (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead className="bg-[#FFF9FA] border-b border-[#F3E8EC]">
                <tr>
                  <th className="px-4 py-3 text-[12px] font-bold text-[#5A3F4B] text-start">الأخصائية</th>
                  <th className="px-4 py-3 text-[12px] font-bold text-[#5A3F4B] text-start">الفرع</th>
                  <th className="px-4 py-3 text-[12px] font-bold text-[#5A3F4B] text-start">أيام العمل</th>
                  <th className="px-4 py-3 text-[12px] font-bold text-[#5A3F4B] text-start">فترة الدوام</th>
                  <th className="px-4 py-3 text-[12px] font-bold text-[#5A3F4B] text-start">حساب التطبيق</th>
                  <th className="px-4 py-3 text-[12px] font-bold text-[#5A3F4B] text-start">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3E8EC]">
                {staff.map((member) => (
                  <tr key={member.id} className="hover:bg-[#FFF9FA]/60">
                    <td className="px-4 py-3.5 font-bold text-[#2B151F]">{member.name}</td>
                    <td className="px-4 py-3.5 text-[13px] text-[#5A3F4B]">{member.branchName}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {member.workingDays.map((day) => (
                          <span
                            key={day}
                            className="px-2 py-0.5 rounded-[6px] bg-[#FFF9FA] border border-[#F3E8EC] text-[11px] text-[#5A3F4B]"
                          >
                            {day}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[13px] text-[#2B151F] tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#CF3A69]" />
                        {formatTime12h(member.shiftStart)} — {formatTime12h(member.shiftEnd)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={member.hasAccount ? 'success' : 'info'}>
                        {member.hasAccount ? 'مفعل' : 'بانتظار الإكمال'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <Switch
                        size="sm"
                        checked={member.active}
                        onChange={() => void handleToggle(member)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Add / Create New Provider Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="إضافة مزودة خدمة جديدة"
        subtitle="إدخال بيانات الأخصائية وإسناد الفرع والخدمات وإنشاء حسابها في التطبيق"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              إلغاء
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="create-staff-form"
              loading={createStaffMember.isPending}
              iconStart={<Plus className="w-4 h-4" />}
            >
              حفظ وإنشاء المزودة
            </Button>
          </>
        }
      >
        <form id="create-staff-form" onSubmit={(e) => void handleCreateSubmit(e)} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="الاسم الكامل للأخصائية"
              requiredMark
              placeholder="مثال: نورة السبيعي"
              value={form.name}
              onChange={(e) => {
                setForm((p) => ({ ...p, name: e.target.value }));
                setFormErrors((err) => ({ ...err, name: undefined }));
              }}
              error={formErrors.name}
            />
            <Input
              variant="phone"
              label="رقم الجوال"
              requiredMark
              placeholder="5XXXXXXXX"
              value={form.phone}
              onChange={(e) => {
                setForm((p) => ({ ...p, phone: e.target.value }));
                setFormErrors((err) => ({ ...err, phone: undefined }));
              }}
              error={formErrors.phone}
            />
            <Input
              variant="email"
              label="البريد الإلكتروني للحساب"
              requiredMark
              placeholder="provider@letsrelax.sa"
              value={form.email}
              onChange={(e) => {
                setForm((p) => ({ ...p, email: e.target.value }));
                setFormErrors((err) => ({ ...err, email: undefined }));
              }}
              error={formErrors.email}
            />
            <Input
              label="التخصص المهني"
              requiredMark
              placeholder="مثال: أخصائية مساج وعناية بالجسم"
              value={form.specialty}
              onChange={(e) => {
                setForm((p) => ({ ...p, specialty: e.target.value }));
                setFormErrors((err) => ({ ...err, specialty: undefined }));
              }}
              error={formErrors.specialty}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <Select
              label="الفرع المسند"
              value={form.branchId}
              onChange={(val) => setForm((p) => ({ ...p, branchId: val }))}
              options={[
                { value: '', label: 'بدون فرع حالياً' },
                ...branches.map((b) => ({ value: b.id, label: b.nameAr })),
              ]}
            />
            <Input
              variant="number"
              label="نسبة العمولة (%)"
              min={0}
              max={100}
              value={form.commissionRate}
              onChange={(e) => setForm((p) => ({ ...p, commissionRate: e.target.value }))}
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                label="بداية الدوام"
                type="time"
                value={form.shiftStart}
                onChange={(e) => setForm((p) => ({ ...p, shiftStart: e.target.value }))}
              />
              <Input
                label="نهاية الدوام"
                type="time"
                value={form.shiftEnd}
                onChange={(e) => setForm((p) => ({ ...p, shiftEnd: e.target.value }))}
              />
            </div>
          </div>

          <Textarea
            label="نبذة تعريفية"
            optional
            rows={2}
            placeholder="خبرة الأخصائية وشهاداتها المعتمدة..."
            value={form.bio}
            onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
          />

          {/* Working Days */}
          <div>
            <div className="text-[13px] font-medium text-[#2B151F] mb-2">أيام العمل الأسبوعية</div>
            <div className="flex flex-wrap gap-2">
              {WEEK_DAYS.map((day) => {
                const selected = form.workingDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleFormDay(day)}
                    className={`px-3 py-1.5 rounded-[8px] border text-[12px] font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#CF3A69] text-white border-[#CF3A69]'
                        : 'bg-[#FFF9FA] text-[#5A3F4B] border-[#F3E8EC] hover:border-[#CF3A69]/40'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Services Assignment */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[13px] font-medium text-[#2B151F]">
                الخدمات المعتمدة للمزودة ({formatNumber(form.serviceIds.length)} محددة)
              </span>
              {form.serviceIds.length === 0 && (
                <span className="text-[11px] text-[#92400E]">يمكنك تركها فارغة وإسنادها لاحقاً</span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pe-1">
              {services.map((srv) => {
                const activeSrv = form.serviceIds.includes(srv.id);
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => toggleFormService(srv.id)}
                    className={`p-2.5 rounded-[10px] border text-start flex items-center justify-between gap-2 text-[12px] transition-all cursor-pointer ${
                      activeSrv
                        ? 'bg-[#FFF0F5] border-[#CF3A69] text-[#2B151F]'
                        : 'bg-white border-[#F3E8EC] text-[#5A3F4B] hover:border-[#CF3A69]/40'
                    }`}
                  >
                    <span className="font-medium truncate">{srv.nameAr}</span>
                    <span
                      className={`w-4 h-4 rounded-[4px] flex items-center justify-center shrink-0 ${
                        activeSrv ? 'bg-[#CF3A69] text-white' : 'border border-[#E8D5DD] bg-white'
                      }`}
                    >
                      {activeSrv && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* App Account Provisioning */}
          <div className="p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[13px] font-bold text-[#2B151F] flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-[#CF3A69]" />
                  <span>إنشاء وتفعيل حساب التطبيق للمزودة</span>
                </div>
                <p className="text-[12px] text-[#8E717D] mt-0.5">
                  عند الإيقاف ستُحفظ المزودة في حالة «بانتظار إكمال التطبيق» حتى يتم تفعيل دخولها
                </p>
              </div>
              <Switch
                checked={form.hasAccount}
                onChange={(checked) => setForm((p) => ({ ...p, hasAccount: checked }))}
              />
            </div>

            {form.hasAccount && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#F3E8EC]">
                <Input
                  variant="password"
                  label="كلمة المرور المؤقتة لتطبيق المزودة"
                  optional
                  placeholder="تُرسل عبر رسالة نصية"
                  value={form.tempPassword}
                  onChange={(e) => setForm((p) => ({ ...p, tempPassword: e.target.value }))}
                />
                <div className="flex items-center justify-between gap-3 p-3 rounded-[10px] bg-white border border-[#F3E8EC]">
                  <div>
                    <div className="text-[12px] font-bold text-[#2B151F]">تفعيل استقبال الحجوزات</div>
                    <div className="text-[11px] text-[#8E717D]">إتاحة الأخصائية في جدول الحجز مباشرة</div>
                  </div>
                  <Switch
                    size="sm"
                    checked={form.active}
                    onChange={(checked) => setForm((p) => ({ ...p, active: checked }))}
                  />
                </div>
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* Staff Detail & Setup Modal */}
      <Modal
        open={Boolean(selectedStaff)}
        onClose={() => setSelectedStaffId(null)}
        title={selectedStaff?.name}
        subtitle={selectedStaff ? `${selectedStaff.specialty} · ${selectedStaff.branchName}` : undefined}
        size="lg"
        footer={
          <Button variant="secondary" onClick={() => setSelectedStaffId(null)}>
            إغلاق
          </Button>
        }
      >
        {selectedStaff && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC]">
              <div className="flex items-center gap-3.5">
                <Avatar name={selectedStaff.name} size="lg" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[17px] font-bold text-[#2B151F]">{selectedStaff.name}</span>
                    <Badge variant={selectedStaff.hasAccount ? 'success' : 'info'}>
                      {selectedStaff.hasAccount ? 'حساب التطبيق مفعل' : 'بانتظار إكمال التطبيق'}
                    </Badge>
                  </div>
                  <div className="text-[13px] text-[#5A3F4B]">
                    {selectedStaff.bio || 'أخصائية معتمدة لدى ليتس ريلاكس'}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[12px] text-[#8E717D]">
                    <span dir="ltr" className="inline-flex items-center gap-1 tabular-nums">
                      <Phone className="w-3.5 h-3.5 text-[#CF3A69]" />
                      {selectedStaff.phone}
                    </span>
                    <span>·</span>
                    <span>{selectedStaff.email}</span>
                  </div>
                </div>
              </div>
              <div className="text-end">
                <div className="text-[11px] text-[#8E717D]">دخل الشهر التقديري</div>
                <div className="text-[20px] font-bold text-[#CF3A69] tabular-nums">
                  {formatCurrency(selectedStaff.monthlyEarnings)}
                </div>
              </div>
            </div>

            {!selectedStaff.hasAccount && (
              <div className="p-4 rounded-[12px] bg-[#EFF6FF] border border-[#BFDBFE] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-[13px] text-[#1E3A8A]">
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>هذه المزودة لم تكمل إعداد حسابها في التطبيق بعد.</span>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  loading={updateStaffMember.isPending}
                  iconStart={<KeyRound className="w-3.5 h-3.5" />}
                  onClick={() => void handleActivateAccount(selectedStaff)}
                >
                  إنشاء وتفعيل حساب التطبيق
                </Button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Select
                label="الفرع المسند"
                value={selectedStaff.branchId}
                onChange={(val) => void handleUpdateBranch(selectedStaff, val)}
                options={[
                  { value: '', label: 'بدون فرع حالياً' },
                  ...branches.map((b) => ({ value: b.id, label: b.nameAr })),
                ]}
              />
              <div className="p-3 rounded-[10px] border border-[#F3E8EC] bg-white flex items-center justify-between">
                <div>
                  <div className="text-[12px] font-bold text-[#2B151F]">حالة استقبال الحجوزات</div>
                  <div className="text-[11px] text-[#8E717D]">
                    {selectedStaff.active ? 'تظهر للعميلات في المواعيد المتاحة' : 'متوقفة مؤقتاً عن استقبال الطلبات'}
                  </div>
                </div>
                <Switch
                  size="sm"
                  checked={selectedStaff.active}
                  onChange={() => void handleToggle(selectedStaff)}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-[14px] font-bold text-[#2B151F]">
                  الخدمات المعتمدة للأخصائية ({formatNumber(selectedStaff.serviceIds.length)})
                </h3>
                <span className="text-[11px] text-[#8E717D]">انقري على الخدمة لتفعيلها أو إزالتها</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pe-1">
                {services.map((srv) => {
                  const assigned = selectedStaff.serviceIds.includes(srv.id);
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => void handleToggleServiceForStaff(selectedStaff, srv.id)}
                      className={`p-3 rounded-[10px] border flex items-center justify-between text-[13px] text-start transition-all cursor-pointer ${
                        assigned
                          ? 'bg-[#FFF0F5] border-[#CF3A69]'
                          : 'bg-white border-[#F3E8EC] hover:border-[#CF3A69]/40'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-4 h-4 rounded-[4px] flex items-center justify-center shrink-0 ${
                            assigned ? 'bg-[#CF3A69] text-white' : 'border border-[#E8D5DD] bg-white'
                          }`}
                        >
                          {assigned && <Check className="w-3 h-3" />}
                        </span>
                        <span className="font-medium text-[#2B151F] truncate">{srv.nameAr}</span>
                      </div>
                      <span className="font-bold text-[#CF3A69] tabular-nums shrink-0 ms-2">
                        {formatCurrency(srv.price, false)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
