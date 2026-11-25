import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StaffScheduleSection } from '@/src/components/feature/staff/StaffScheduleSection';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { Drawer } from '@/src/components/ui/Drawer';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { Input } from '@/src/components/ui/Input';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Tabs } from '@/src/components/ui/Tabs';
import { useCities } from '@/src/hooks/useCities';
import { useServices } from '@/src/hooks/useServices';
import { useToast } from '@/src/hooks/useToast';
import { staffApi, type RealStaff, type StaffProfileInput } from '@/src/lib/realApi';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
/** Same rule as the backend password policy: 10–128 characters with a letter and a digit. */
export const isStrongPassword = (v: string) => v.length >= 10 && v.length <= 128 && /[A-Za-z؀-ۿ]/.test(v) && /\d/.test(v);
const PASSWORD_HINT = '10 أحرف على الأقل وتحتوي على حرف ورقم';

/**
 * P6 (real API only): staff directory and management on the existing W2 staff APIs (profile, branch, commission,
 * services, active state, login account, schedules). Mock mode keeps the existing staff screen.
 */
export function RealStaffPanel() {
  const query = useQuery({ queryKey: ['real-staff'], queryFn: staffApi.list });
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (query.data ?? []).filter((s) =>
      (filter === 'ALL' || s.active === (filter === 'ACTIVE')) &&
      (!q || s.nameAr.toLowerCase().includes(q) || (s.phone ?? '').includes(q) || (s.email ?? '').toLowerCase().includes(q)));
  }, [query.data, filter, search]);
  const selected = query.data?.find((s) => s.id === selectedId) ?? null;

  return (
    <div className="space-y-4">
      <Card padding="compact" className="flex flex-wrap items-end gap-3">
        <Input variant="search" label="بحث" value={search} onChange={(e) => setSearch(e.target.value)} containerClassName="min-w-[220px]" />
        <Select label="الحالة" value={filter} onChange={(v) => setFilter(v as typeof filter)} className="min-w-[160px]"
          options={[{ value: 'ACTIVE', label: 'النشطات' }, { value: 'INACTIVE', label: 'الموقوفات' }, { value: 'ALL', label: 'الكل' }]} />
        <Button variant="secondary" size="sm" iconStart={<RefreshCw className="w-4 h-4" />} onClick={() => void query.refetch()}>تحديث</Button>
        <Button variant="primary" size="sm" className="ms-auto" iconStart={<Plus className="w-4 h-4" />} onClick={() => setCreateOpen(true)}>إضافة أخصائية</Button>
      </Card>

      {query.isLoading ? (
        <LoadingState title="جارٍ تحميل الأخصائيات" />
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState title="لا توجد أخصائيات" description="لا توجد نتائج لهذه التصفية." actionLabel="إضافة أخصائية" onAction={() => setCreateOpen(true)} />
      ) : (
        <Card variant="list" padding="none">
          {list.map((s) => (
            <button key={s.id} type="button" onClick={() => setSelectedId(s.id)}
              className="w-full text-start px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 hover:bg-[#FDF7F9]">
              <span className="font-bold text-[#2B151F]">{s.nameAr}</span>
              <span className="text-[13px] text-[#8E717D]">{s.branchName ?? 'بدون فرع'} · {s.services.length} خدمات · عمولة {s.commissionRate}%</span>
              <span className="ms-auto flex gap-2">
                <Badge variant={s.active ? 'success' : 'neutral'}>{s.active ? 'نشطة' : 'موقوفة'}</Badge>
                <Badge variant={!s.account ? 'info' : s.account.mustChangePassword ? 'warning' : 'success'}>
                  {!s.account ? 'بدون حساب' : s.account.mustChangePassword ? 'كلمة مرور مؤقتة' : 'حساب مفعّل'}
                </Badge>
              </span>
            </button>
          ))}
        </Card>
      )}

      <CreateStaffModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={(id) => { setCreateOpen(false); setSelectedId(id); }} />
      <StaffDrawer staff={selected} onClose={() => setSelectedId(null)} />
    </div>
  );
}

function useStaffOptions() {
  const { data: cities } = useCities();
  const { data: services } = useServices();
  return {
    branches: [{ value: '', label: 'بدون فرع' }, ...(cities?.branches ?? []).filter((b) => b.active).map((b) => ({ value: b.id, label: b.nameAr }))],
    services: (services ?? []).map((s) => ({ value: s.id, label: s.active ? s.nameAr : `${s.nameAr} (موقوفة)` })),
  };
}

function CreateStaffModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const options = useStaffOptions();
  const empty = { nameAr: '', phone: '', email: '', specialtyAr: '', branchId: '', commissionRate: '30', serviceIds: [] as string[] };
  const [form, setForm] = useState(empty);
  useEffect(() => { if (open) setForm(empty); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const commission = Number(form.commissionRate);
  const valid = form.nameAr.trim().length > 0 && Number.isFinite(commission) && commission >= 0 && commission <= 100;
  const create = useMutation({
    mutationFn: () => {
      const input: StaffProfileInput = {
        nameAr: form.nameAr.trim(),
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        specialtyAr: form.specialtyAr.trim() || null,
        branchId: form.branchId || null,
        commissionRate: commission,
        serviceIds: form.serviceIds,
      };
      return staffApi.create(input);
    },
    onSuccess: async (s) => {
      toast.success(`تمت إضافة ${s.nameAr}`);
      await queryClient.invalidateQueries({ queryKey: ['real-staff'] });
      onCreated(s.id);
    },
    onError: (e) => toast.error('تعذر إضافة الأخصائية', errorText(e)),
  });
  return (
    <Modal open={open} onClose={onClose} size="lg" title="إضافة أخصائية" subtitle="الحساب وكلمة المرور المؤقتة يُنشآن من صفحة الأخصائية بعد الحفظ"
      footer={<div className="flex gap-2 justify-end"><Button variant="secondary" onClick={onClose}>إلغاء</Button>
        <Button variant="primary" disabled={!valid} loading={create.isPending} onClick={() => create.mutate()}>حفظ</Button></div>}>
      <div className="grid gap-3 md:grid-cols-2">
        <Input label="الاسم" requiredMark value={form.nameAr} maxLength={120} onChange={(e) => setForm((p) => ({ ...p, nameAr: e.target.value }))} />
        <Input label="الجوال" optional variant="phone" placeholder="+9665XXXXXXXX" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} />
        <Input label="البريد الإلكتروني" optional variant="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} />
        <Input label="التخصص" optional value={form.specialtyAr} maxLength={200} onChange={(e) => setForm((p) => ({ ...p, specialtyAr: e.target.value }))} />
        <Select label="الفرع" value={form.branchId} onChange={(branchId) => setForm((p) => ({ ...p, branchId }))} options={options.branches} />
        <Input label="نسبة العمولة (%)" variant="number" value={form.commissionRate} onChange={(e) => setForm((p) => ({ ...p, commissionRate: e.target.value }))}
          error={valid || !form.nameAr ? undefined : 'العمولة بين 0 و 100'} />
        <Select label="الخدمات" multiple searchable value={form.serviceIds} onChange={(serviceIds) => setForm((p) => ({ ...p, serviceIds }))} options={options.services} className="md:col-span-2" />
      </div>
    </Modal>
  );
}

function StaffDrawer({ staff, onClose }: { staff: RealStaff | null; onClose: () => void }) {
  const [tab, setTab] = useState('profile');
  useEffect(() => setTab('profile'), [staff?.id]);
  if (!staff) return <Drawer open={false} onClose={onClose}>{null}</Drawer>;
  return (
    <Drawer open onClose={onClose} size="lg" title={staff.nameAr} subtitle={staff.branchName ?? 'بدون فرع'}>
      <div className="space-y-4">
        <Tabs items={[{ id: 'profile', label: 'الملف' }, { id: 'account', label: 'الحساب' }, { id: 'schedule', label: 'الجدول' }]} activeId={tab} onChange={setTab} />
        {tab === 'profile' && <ProfileSection staff={staff} />}
        {tab === 'account' && <AccountSection staff={staff} />}
        {tab === 'schedule' && <StaffScheduleSection staffId={staff.id} />}
      </div>
    </Drawer>
  );
}

function ProfileSection({ staff }: { staff: RealStaff }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const options = useStaffOptions();
  const [form, setForm] = useState({ branchId: '', commissionRate: '', phone: '', specialtyAr: '' });
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [confirmToggle, setConfirmToggle] = useState(false);
  useEffect(() => {
    setForm({ branchId: staff.branchId ?? '', commissionRate: String(staff.commissionRate), phone: staff.phone ?? '', specialtyAr: staff.specialtyAr ?? '' });
    setServiceIds(staff.serviceIds);
  }, [staff]);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['real-staff'] });
  const commission = Number(form.commissionRate);
  const save = useMutation({
    mutationFn: () => staffApi.update(staff.id, {
      branchId: form.branchId || null, commissionRate: commission, phone: form.phone.trim() || null, specialtyAr: form.specialtyAr.trim() || null,
    }),
    onSuccess: async () => { toast.success('تم حفظ الملف'); await refresh(); },
    onError: (e) => toast.error('تعذر الحفظ', errorText(e)),
  });
  const saveServices = useMutation({
    mutationFn: () => staffApi.setServices(staff.id, serviceIds),
    onSuccess: async () => { toast.success('تم تحديث الخدمات'); await refresh(); },
    onError: (e) => toast.error('تعذر تحديث الخدمات', errorText(e)),
  });
  const toggle = useMutation({
    mutationFn: () => (staff.active ? staffApi.deactivate(staff.id) : staffApi.reactivate(staff.id)),
    onSuccess: async (s) => { toast.success(s.active ? 'تم تفعيل الأخصائية' : 'تم إيقاف الأخصائية وحسابها'); setConfirmToggle(false); await refresh(); },
    onError: (e) => toast.error('تعذر تغيير الحالة', errorText(e)),
  });

  return (
    <div className="space-y-5">
      <div className="grid gap-3 md:grid-cols-2">
        <Select label="الفرع" value={form.branchId} onChange={(branchId) => setForm((p) => ({ ...p, branchId }))} options={options.branches} />
        <div className="space-y-1">
          <Input label="نسبة العمولة (%)" variant="number" value={form.commissionRate} onChange={(e) => setForm((p) => ({ ...p, commissionRate: e.target.value }))} />
          <Link to={`/admin/commissions?staffId=${encodeURIComponent(staff.id)}`} className="text-[12px] font-bold text-[#CF3A69] hover:underline">
            عرض عمولات هذه الموظفة
          </Link>
        </div>
        <Input label="الجوال" optional variant="phone" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} />
        <Input label="التخصص" optional value={form.specialtyAr} onChange={(e) => setForm((p) => ({ ...p, specialtyAr: e.target.value }))} />
      </div>
      <Button variant="primary" size="sm" disabled={!(commission >= 0 && commission <= 100)} loading={save.isPending} onClick={() => save.mutate()}>حفظ الملف</Button>

      <div className="space-y-2">
        <Select label="الخدمات التي تقدمها" multiple searchable value={serviceIds} onChange={setServiceIds} options={options.services} />
        <Button variant="secondary" size="sm" loading={saveServices.isPending} onClick={() => saveServices.mutate()}>حفظ الخدمات</Button>
      </div>

      <div className="flex items-center gap-3 pt-2 border-t border-[#F3E8EC]">
        <Badge variant={staff.active ? 'success' : 'neutral'}>{staff.active ? 'نشطة' : 'موقوفة'}</Badge>
        <Button variant={staff.active ? 'danger' : 'primary'} size="sm" onClick={() => setConfirmToggle(true)}>{staff.active ? 'إيقاف الأخصائية' : 'إعادة التفعيل'}</Button>
      </div>
      <ConfirmDialog open={confirmToggle} onClose={() => setConfirmToggle(false)} onConfirm={() => toggle.mutate()} loading={toggle.isPending}
        variant={staff.active ? 'danger' : 'primary'} title={staff.active ? 'إيقاف الأخصائية' : 'إعادة تفعيل الأخصائية'}
        message={staff.active ? 'سيُوقف حسابها فوراً وتنتهي جلساتها. يبقى ملفها وسجلها محفوظين.' : 'سيُعاد تفعيل الملف والحساب المرتبط، وتحتاج لتسجيل الدخول من جديد.'} />
    </div>
  );
}

function AccountSection({ staff }: { staff: RealStaff }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState(staff.email ?? '');
  const [temp, setTemp] = useState('');
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  useEffect(() => { setEmail(staff.email ?? ''); setTemp(''); }, [staff.id, staff.email]);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['real-staff'] });
  const done = (msg: string) => async () => { toast.success(msg); setTemp(''); await refresh(); };
  const create = useMutation({ mutationFn: () => staffApi.createAccount(staff.id, email.trim().toLowerCase(), temp), onSuccess: done('تم إنشاء الحساب. سلّمي كلمة المرور المؤقتة للأخصائية بشكل آمن'), onError: (e) => toast.error('تعذر إنشاء الحساب', errorText(e)) });
  const reset = useMutation({ mutationFn: () => staffApi.resetPassword(staff.id, temp), onSuccess: done('تم تعيين كلمة مرور مؤقتة جديدة وإنهاء الجلسات السابقة'), onError: (e) => toast.error('تعذر إعادة التعيين', errorText(e)) });
  const unlink = useMutation({ mutationFn: () => staffApi.unlinkAccount(staff.id), onSuccess: async () => { setConfirmUnlink(false); await done('تم فصل الحساب وإيقافه')(); }, onError: (e) => toast.error('تعذر فصل الحساب', errorText(e)) });
  const tempError = temp && !isStrongPassword(temp) ? PASSWORD_HINT : undefined;

  if (!staff.account) {
    return (
      <div className="space-y-3">
        <p className="text-[13px] text-[#5A3F4B]">لا يوجد حساب دخول لهذه الأخصائية. أنشئي حساباً بكلمة مرور مؤقتة، وستُطلب منها تغييرها عند أول دخول.</p>
        <Input label="البريد الإلكتروني" variant="email" requiredMark value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label="كلمة مرور مؤقتة" variant="password" requiredMark autoComplete="new-password" value={temp} onChange={(e) => setTemp(e.target.value)} hint={PASSWORD_HINT} error={tempError} />
        <Button variant="primary" size="sm" disabled={!staff.active || !email.includes('@') || !isStrongPassword(temp)} loading={create.isPending} onClick={() => create.mutate()}>إنشاء الحساب</Button>
        {!staff.active && <p className="text-[12px] text-[#8E717D]">فعّلي الأخصائية أولاً لإنشاء حساب.</p>}
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <span dir="ltr">{staff.account.email}</span>
        <Badge variant={staff.account.active ? 'success' : 'neutral'}>{staff.account.active ? 'الحساب نشط' : 'الحساب موقوف'}</Badge>
        {staff.account.mustChangePassword && <Badge variant="warning">بانتظار تغيير كلمة المرور</Badge>}
      </div>
      <div className="space-y-2">
        <Input label="كلمة مرور مؤقتة جديدة" variant="password" autoComplete="new-password" value={temp} onChange={(e) => setTemp(e.target.value)} hint={PASSWORD_HINT} error={tempError} />
        <Button variant="secondary" size="sm" disabled={!isStrongPassword(temp)} loading={reset.isPending} onClick={() => reset.mutate()}>إعادة تعيين كلمة المرور</Button>
      </div>
      <Button variant="danger" size="sm" onClick={() => setConfirmUnlink(true)}>فصل الحساب</Button>
      <ConfirmDialog open={confirmUnlink} onClose={() => setConfirmUnlink(false)} onConfirm={() => unlink.mutate()} loading={unlink.isPending} variant="danger"
        title="فصل الحساب" message="سيُوقف الحساب فوراً وتنتهي جلساته. يبقى ملف الأخصائية والحساب محفوظين." />
    </div>
  );
}
