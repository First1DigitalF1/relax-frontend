import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/src/components/ui/Badge';
import { Card } from '@/src/components/ui/Card';
import { rbacApi } from '@/src/lib/realApi';
import { useAuthStore } from '@/src/stores/authStore';
import { PermissionList } from './PermissionList';
import { ROLE_AR, groupPermissions } from './rbacUtils';

/** True for a full administrator (no role assignment, or the server's "*" marker). */
export const hasAllPermissions = (permissions: readonly string[] | undefined) => Boolean(permissions?.includes('*'));

/**
 * W2-F4 (real API only): the signed-in admin's own roles and permissions, read-only, from GET /me/permissions —
 * available to every signed-in account (no roles:read needed). Descriptions are built locally, so the permission
 * catalog (which needs roles:read) is not loaded.
 */
export function MyAccessCard({ userId }: { userId?: string }) {
  const me = useAuthStore((s) => s.user);
  const signedIn = Boolean(userId ?? me?.id);
  const query = useQuery({ queryKey: ['my-permissions'], queryFn: rbacApi.myPermissions, enabled: signedIn, retry: false });
  const data = query.data;
  return (
    <Card className="space-y-4">
      <h2 className="text-[16px] font-bold text-[#2B151F]">الأدوار</h2>
      {!signedIn ? (
        <p className="text-[13px] text-[#8E717D]">سجّلي الدخول لعرض أدوارك.</p>
      ) : query.isError ? (
        <p className="text-[13px] text-[#B4232C]">تعذّر تحميل أدوارك.</p>
      ) : !data ? (
        <p className="text-[13px] text-[#8E717D]">جارٍ التحميل…</p>
      ) : hasAllPermissions(data.permissions) ? (
        <>
          <div className="flex flex-wrap gap-2">
            {data.roles.map((r) => <Badge key={r} variant="rose">{ROLE_AR[r] ?? r}</Badge>)}
          </div>
          <p className="text-[14px] font-bold text-[#1F7A4D]">لديك كل الصلاحيات (مدير نظام).</p>
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {data.roles.length === 0
              ? <span className="text-[13px] text-[#8E717D]">لا توجد أدوار مُسندة.</span>
              : data.roles.map((r) => <Badge key={r} variant="rose">{ROLE_AR[r] ?? r}</Badge>)}
          </div>
          <h3 className="text-[14px] font-bold text-[#2B151F]">الصلاحيات</h3>
          <PermissionList sections={groupPermissions(data.permissions, undefined)} />
        </>
      )}
    </Card>
  );
}
