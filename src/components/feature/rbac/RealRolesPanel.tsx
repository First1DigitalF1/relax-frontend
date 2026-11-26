import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { Input } from '@/src/components/ui/Input';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { Select } from '@/src/components/ui/Select';
import { rbacApi } from '@/src/lib/realApi';
import { useAuthStore } from '@/src/stores/authStore';
import { PermissionList } from './PermissionList';
import { groupPermissions } from './rbacUtils';
import { UserRolesPanel } from './UserRolesPanel';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');

/**
 * W2-F4 (real API only): the 6 system roles and their permissions (read-only; seeded on the server), and the role
 * assignments of an admin account.
 */
export function RealRolesPanel() {
  const roles = useQuery({ queryKey: ['rbac-roles'], queryFn: rbacApi.roles });
  const catalog = useQuery({ queryKey: ['rbac-permissions'], queryFn: rbacApi.permissions });
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-[18px] font-bold text-[#2B151F]">الأدوار</h2>
        <p className="text-[12px] text-[#8E717D]">أدوار النظام ثابتة ولا يمكن تعديلها. حساب الإدارة بدون أي دور يملك كل الصلاحيات.</p>
        {roles.isLoading ? (
          <LoadingState title="جارٍ تحميل الأدوار" />
        ) : roles.isError ? (
          <ErrorState message={errorText(roles.error)} onRetry={() => void roles.refetch()} />
        ) : (roles.data ?? []).length === 0 ? (
          <EmptyState title="لا توجد أدوار" description="لم تُضف أدوار النظام بعد." />
        ) : (
          <Card variant="list" padding="none">
            <ul className="divide-y divide-[#F3E8EC]">
              {(roles.data ?? []).map((r) => (
                <li key={r.id}>
                  <details className="group">
                    <summary className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 cursor-pointer list-none hover:bg-[#FDF7F9]">
                      <span className="font-bold text-[#2B151F]">{r.nameAr}</span>
                      <span dir="ltr" className="font-mono text-[12px] text-[#8E717D]">{r.key}</span>
                      {r.system && <Badge variant="neutral">دور نظام</Badge>}
                      <span className="ms-auto text-[13px] text-[#5A3F4B] tabular-nums">{r.permissions.length} صلاحية</span>
                      <ChevronDown aria-hidden="true" className="w-4 h-4 text-[#8E717D] transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="px-4 pb-4">
                      <PermissionList sections={groupPermissions(r.permissions, catalog.data)} />
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>
      <AccountRolesSection />
    </div>
  );
}

/**
 * Picks the admin account whose roles are managed: a searchable list from GET /users?role=ADMIN, plus "حسابي".
 * If the list cannot be loaded, falls back to typing the account id.
 */
export function AccountRolesSection() {
  const me = useAuthStore((s) => s.user);
  const admins = useQuery({ queryKey: ['admin-users'], queryFn: () => rbacApi.adminUsers({ limit: 200 }), retry: false });
  const [draft, setDraft] = useState('');
  const [userId, setUserId] = useState<string | null>(null);
  return (
    <section className="space-y-3">
      <h2 className="text-[18px] font-bold text-[#2B151F]">أدوار حسابات الإدارة</h2>
      <Card padding="compact" className="flex flex-wrap items-end gap-3">
        {admins.isError ? (
          <>
            <div className="flex-1 min-w-[220px] space-y-1">
              <Input label="معرّف حساب الإدارة" value={draft} dir="ltr" onChange={(e) => setDraft(e.target.value)} />
              <p className="text-[12px] text-[#B4232C]">تعذّر تحميل قائمة الحسابات.</p>
            </div>
            <Button variant="secondary" disabled={!draft.trim()} onClick={() => setUserId(draft.trim())}>عرض الأدوار</Button>
          </>
        ) : (
          <div className="flex-1 min-w-[260px]">
            <Select
              label="حساب الإدارة"
              searchable
              placeholder={admins.isLoading ? 'جارٍ تحميل الحسابات…' : 'اختاري الحساب'}
              disabled={admins.isLoading}
              value={userId ?? ''}
              onChange={(v) => setUserId(v || null)}
              options={(admins.data ?? []).map((u) => ({ value: u.id, label: `${u.name}${u.email ? ` — ${u.email}` : ''}${u.active ? '' : ' (موقوف)'}` }))}
            />
          </div>
        )}
        {me && <Button variant="link" onClick={() => { setDraft(me.id); setUserId(me.id); }}>حسابي</Button>}
      </Card>
      {userId ? <UserRolesPanel key={userId} userId={userId} /> : (
        <p className="text-[13px] text-[#8E717D]">اختاري حساباً لعرض أدواره وتعديلها.</p>
      )}
    </section>
  );
}
