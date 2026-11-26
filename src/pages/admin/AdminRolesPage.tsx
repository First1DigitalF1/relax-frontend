import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck, Users } from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Checkbox } from '@/src/components/ui/Checkbox';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { USE_REAL_API } from '@/src/lib/http';
import { RealRolesPanel } from '@/src/components/feature/rbac/RealRolesPanel';

const ALL_PERMISSION_LABELS: Record<string, string> = {
  bookings: 'إدارة الحجوزات والتقويم',
  orders: 'إنشاء وتعديل الطلبات',
  clients: 'ملفات العميلات والولاء',
  reports: 'التقارير والتحليلات المالية',
  settings: 'إعدادات المتجر والربط',
  staff: 'إدارة مزودات الخدمة',
  marketing: 'العروض وأكواد الخصم',
  inbox: 'صندوق الوارد والرسائل',
};

/** W2-F4: real API mode shows the seeded roles and role assignments; mock mode keeps the existing demo page unchanged. */
export function AdminRolesPage() {
  if (USE_REAL_API) {
    return (
      <div className="space-y-6 pb-20">
        <div>
          <h1 className="text-[28px] font-bold text-[#2B151F]">الأدوار والصلاحيات</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">ستة أدوار للإدارة بصلاحيات محددة، ويمكن حصر بعضها بفرع واحد.</p>
        </div>
        <RealRolesPanel />
      </div>
    );
  }
  return <MockAdminRolesPage />;
}

function MockAdminRolesPage() {
  const toast = useToast();
  const [selectedRoleId, setSelectedRoleId] = useState<string>('role-owner');
  const [customPermissions, setCustomPermissions] = useState<Record<string, string[]>>({});

  const { data: roles = [], isLoading } = useQuery({
    queryKey: ['roles'],
    queryFn: () => api.getRoles(),
  });

  const activeRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0];
  const activePerms = activeRole
    ? (customPermissions[activeRole.id] ?? activeRole.permissions)
    : [];

  const togglePerm = (permKey: string) => {
    if (!activeRole) return;
    const current = customPermissions[activeRole.id] ?? activeRole.permissions;
    const exists = current.includes(permKey);
    const updated = exists ? current.filter((p) => p !== permKey) : [...current, permKey];
    setCustomPermissions((prev) => ({ ...prev, [activeRole.id]: updated }));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold text-[#2B151F]">الأدوار والصلاحيات</h1>
        <p className="text-[13px] text-[#5A3F4B] mt-0.5">
          تحديد صلاحيات فريق العمل والإداريات في الوصول لأقسام المنصة
        </p>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-[12px]" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <Card padding="compact" className="lg:col-span-5 space-y-2">
            {roles.map((role) => {
              const selected = activeRole?.id === role.id;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setSelectedRoleId(role.id)}
                  className={`w-full p-4 rounded-[10px] border text-start transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#FFF9FA] border-[#CF3A69] shadow-sm'
                      : 'bg-white border-[#F3E8EC] hover:border-[#E8D5DD]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-bold text-[15px] text-[#2B151F]">
                      <ShieldCheck className="w-4 h-4 text-[#CF3A69]" />
                      {role.nameAr}
                    </span>
                    <Badge variant="neutral">
                      <Users className="w-3 h-3" />
                      {role.membersCount} أعضاء
                    </Badge>
                  </div>
                  <p className="text-[12px] text-[#8E717D] mt-1">{role.descriptionAr}</p>
                </button>
              );
            })}
          </Card>

          {activeRole && (
            <Card className="lg:col-span-7 space-y-5">
              <div className="flex items-center justify-between border-b border-[#F3E8EC] pb-3">
                <div>
                  <h2 className="text-[18px] font-bold text-[#2B151F]">{activeRole.nameAr}</h2>
                  <p className="text-[13px] text-[#8E717D]">{activeRole.descriptionAr}</p>
                </div>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => toast.success(`تم حفظ صلاحيات دور «${activeRole.nameAr}»`)}
                >
                  حفظ الصلاحيات
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.entries(ALL_PERMISSION_LABELS).map(([key, label]) => {
                  const checked = activePerms.includes('ALL') || activePerms.includes(key);
                  return (
                    <div
                      key={key}
                      className="p-3.5 rounded-[10px] border border-[#F3E8EC] bg-[#FEFCFD]"
                    >
                      <Checkbox
                        checked={checked}
                        disabled={activePerms.includes('ALL')}
                        onChange={() => togglePerm(key)}
                        label={label}
                      />
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
