import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ScheduleSummary } from '@/src/components/feature/staff/StaffScheduleSection';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { useToast } from '@/src/hooks/useToast';
import { ApiError } from '@/src/lib/http';
import { meApi } from '@/src/lib/realApi';
import { useAuthStore } from '@/src/stores/authStore';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
const fmt = (iso: string) => new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

/** P6 (real API): staff self-service from GET /me/staff, /me/schedule and /me/notifications. No mock data. */
export function RealStaffHome({ section = 'home' }: { section?: 'home' | 'profile' }) {
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);
  const profile = useQuery({ queryKey: ['me-staff'], queryFn: meApi.staff, retry: false });

  const signOut = () => { logout(); navigate('/staff/login', { replace: true }); };
  if (profile.isLoading) return <LoadingState title="جارٍ تحميل ملفك" />;
  if (profile.isError) {
    const noProfile = profile.error instanceof ApiError && profile.error.code === 'STAFF_PROFILE_NOT_FOUND';
    return (
      <div className="max-w-[720px] mx-auto px-4 py-10 space-y-4">
        <ErrorState
          title={noProfile ? 'لا يوجد ملف أخصائية نشط' : 'تعذر تحميل ملفك'}
          message={noProfile ? 'حسابك غير مرتبط بملف نشط. تواصلي مع الإدارة.' : errorText(profile.error)}
          onRetry={noProfile ? undefined : () => void profile.refetch()}
        />
        <Button variant="secondary" iconStart={<LogOut className="w-4 h-4" />} onClick={signOut}>تسجيل الخروج</Button>
      </div>
    );
  }
  const me = profile.data!;
  return (
    <div className="max-w-[980px] mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold text-[#2B151F]">أهلاً {me.nameAr}</h1>
          <p className="text-[13px] text-[#8E717D]">{me.branch?.nameAr ?? 'بدون فرع'}{me.specialtyAr ? ` · ${me.specialtyAr}` : ''}</p>
        </div>
        <div className="flex gap-2">
          {section === 'home'
            ? <Button variant="secondary" size="sm" onClick={() => navigate('/staff/profile')}>ملفي</Button>
            : <Button variant="secondary" size="sm" onClick={() => navigate('/staff')}>جدولي</Button>}
          <Button variant="secondary" size="sm" onClick={() => navigate('/staff/change-password')}>كلمة المرور</Button>
          <Button variant="ghost" size="sm" iconStart={<LogOut className="w-4 h-4" />} onClick={signOut}>خروج</Button>
        </div>
      </div>
      {section === 'profile' ? <ProfileCard /> : (
        <div className="grid gap-6 md:grid-cols-2">
          <ScheduleCard />
          <NotificationsCard />
        </div>
      )}
      <Card padding="compact" className="text-[13px] text-[#5A3F4B]">
        حجوزاتك اليومية ستظهر هنا عند توفرها من النظام. حتى ذلك الحين تابعي المواعيد مع الإدارة.
      </Card>
    </div>
  );
}

function ProfileCard() {
  const { data: me } = useQuery({ queryKey: ['me-staff'], queryFn: meApi.staff });
  if (!me) return null;
  return (
    <Card className="space-y-3 text-[14px]">
      <div><span className="text-[#8E717D]">الجوال: </span><span dir="ltr">{me.phone ?? '—'}</span></div>
      <div><span className="text-[#8E717D]">البريد: </span><span dir="ltr">{me.email ?? '—'}</span></div>
      <div><span className="text-[#8E717D]">نسبة العمولة: </span>{me.commissionRate}%</div>
      <div className="flex flex-wrap gap-2">{me.services.map((s) => <Badge key={s.id} variant="rose">{s.nameAr}</Badge>)}</div>
      <p className="text-[12px] text-[#8E717D]">لتعديل بياناتك تواصلي مع الإدارة.</p>
    </Card>
  );
}

function ScheduleCard() {
  const query = useQuery({ queryKey: ['me-schedule'], queryFn: meApi.schedule });
  return (
    <Card className="space-y-3">
      <h2 className="text-[16px] font-bold text-[#2B151F]">جدول عملي</h2>
      {query.isLoading ? <p className="text-[13px] text-[#8E717D]">جارٍ التحميل…</p>
        : query.isError ? <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
          : <ScheduleSummary schedule={query.data!} />}
    </Card>
  );
}

function NotificationsCard() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['me-notifications'], queryFn: meApi.notifications });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['me-notifications'] });
  const markRead = useMutation({ mutationFn: meApi.markRead, onSuccess: refresh, onError: (e) => toast.error('تعذر التحديث', errorText(e)) });
  const markAll = useMutation({ mutationFn: meApi.markAllRead, onSuccess: refresh, onError: (e) => toast.error('تعذر التحديث', errorText(e)) });
  const unread = (query.data ?? []).filter((n) => !n.read).length;
  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[16px] font-bold text-[#2B151F] flex items-center gap-2"><Bell className="w-4 h-4" /> الإشعارات {unread > 0 && <Badge variant="rose">{unread}</Badge>}</h2>
        {unread > 0 && <Button variant="link" size="sm" loading={markAll.isPending} onClick={() => markAll.mutate()}>تعليم الكل كمقروء</Button>}
      </div>
      {query.isLoading ? <p className="text-[13px] text-[#8E717D]">جارٍ التحميل…</p>
        : query.isError ? <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
          : (query.data ?? []).length === 0 ? <EmptyState title="لا توجد إشعارات" description="ستظهر هنا تحديثات جدولك وخدماتك." />
            : (
              <ul className="space-y-2">
                {query.data!.map((n) => (
                  <li key={n.id} className={`rounded-[8px] p-3 border ${n.read ? 'border-[#F3E8EC]' : 'border-[#F4D4DE] bg-[#FDF7F9]'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-[13px] text-[#2B151F]">{n.titleAr}</div>
                        <div className="text-[13px] text-[#5A3F4B]">{n.bodyAr}</div>
                        <div className="text-[11px] text-[#8E717D]">{fmt(n.createdAt)}</div>
                      </div>
                      {!n.read && <Button variant="link" size="sm" onClick={() => markRead.mutate(n.id)}>مقروء</Button>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
    </Card>
  );
}
