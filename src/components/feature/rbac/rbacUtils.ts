import { ApiError } from '@/src/lib/http';
import type { RbacPermissionGroup, RbacRole } from '@/src/lib/realApi';

/** Arabic resource names (same catalog as the backend, src/rbac/permissions.ts). */
export const RESOURCE_AR: Record<string, string> = {
  bookings: 'الحجوزات',
  payments: 'المدفوعات',
  staff: 'الأخصائيات',
  clients: 'العميلات',
  services: 'الخدمات',
  categories: 'تصنيفات الخدمات',
  'add-ons': 'الإضافات',
  packages: 'الباقات',
  branches: 'الفروع',
  cities: 'المدن',
  reviews: 'التقييمات',
  commissions: 'العمولات',
  coupons: 'الكوبونات',
  offers: 'العروض التلقائية',
  'gift-cards': 'بطاقات الهدايا',
  loyalty: 'برنامج الولاء',
  wallet: 'المحافظ',
  holidays: 'الإجازات الرسمية',
  'audit-log': 'سجل التدقيق',
  reports: 'التقارير',
  settings: 'الإعدادات',
  roles: 'الأدوار والصلاحيات',
};

/** Arabic names of the 6 system roles (same as the server seed). */
export const ROLE_AR: Record<string, string> = {
  SYSTEM_ADMIN: 'مدير النظام',
  MANAGEMENT: 'الإدارة',
  CUSTOMER_SERVICE: 'خدمة العملاء',
  ACCOUNTANT: 'المحاسب',
  SUPERVISOR: 'المشرف',
  BRANCH_MANAGER: 'مدير الفرع',
};

const ACTIONS_AR: Record<string, string> = {
  read: 'عرض', create: 'إضافة', update: 'تعديل', delete: 'حذف', cancel: 'إلغاء', confirm: 'تأكيد', reject: 'رفض',
  deactivate: 'إيقاف وإعادة تفعيل', accounts: 'إدارة حسابات الدخول', moderate: 'نشر وإخفاء', pay: 'تسجيل دفع',
  adjust: 'تعديل إعدادات', credit: 'إضافة رصيد', assign: 'إسناد',
};

/** Arabic description of a "resource:action" key, built like the server's (used when the catalog is not loaded). */
export function describePermission(key: string): string {
  const [resource = '', action = ''] = key.split(':');
  const a = ACTIONS_AR[action];
  const r = RESOURCE_AR[resource];
  return a && r ? `${a} ${r}` : key;
}

export interface PermissionSection {
  resource: string;
  labelAr: string;
  items: { key: string; descriptionAr: string }[];
}

/** Permission keys grouped by resource, in catalog order, with Arabic descriptions. */
export function groupPermissions(keys: readonly string[], catalog: RbacPermissionGroup[] | undefined): PermissionSection[] {
  const wanted = new Set(keys);
  const sections: PermissionSection[] = [];
  const seen = new Set<string>();
  for (const g of catalog ?? []) {
    const items = g.permissions.filter((p) => wanted.has(p.key));
    items.forEach((p) => seen.add(p.key));
    if (items.length) sections.push({ resource: g.resource, labelAr: RESOURCE_AR[g.resource] ?? g.resource, items });
  }
  // Keys missing from the catalog (should not happen) are still shown.
  const rest = keys.filter((k) => !seen.has(k));
  for (const k of rest) {
    const resource = k.split(':')[0]!;
    let s = sections.find((x) => x.resource === resource);
    if (!s) sections.push((s = { resource, labelAr: RESOURCE_AR[resource] ?? resource, items: [] }));
    s.items.push({ key: k, descriptionAr: describePermission(k) });
  }
  return sections;
}

/** Union of the permissions of the given role keys. */
export function permissionsOf(roleKeys: readonly string[], roles: RbacRole[] | undefined): string[] {
  const keys = new Set(roleKeys);
  return [...new Set((roles ?? []).filter((r) => keys.has(r.key)).flatMap((r) => r.permissions))].sort();
}

const GENERIC = 'تعذّر إتمام العملية، حاولي مجدداً.';
const RBAC_ERRORS = new Set([
  'ROLE_LAST_ASSIGNMENT', 'ROLE_LAST_SYSTEM_ADMIN', 'ROLE_ALREADY_ASSIGNED', 'ROLE_BRANCH_REQUIRED', 'ROLE_BRANCH_NOT_ALLOWED',
  'USER_NOT_ADMIN', 'USER_NOT_FOUND', 'ROLE_NOT_FOUND', 'ROLE_ASSIGNMENT_NOT_FOUND', 'FORBIDDEN', 'BRANCH_NOT_FOUND',
]);

/** Arabic message for a failed role change: known RBAC codes, otherwise the generic retry message. */
export function rbacErrorMessage(e: unknown): string {
  return e instanceof ApiError && RBAC_ERRORS.has(e.code) ? e.message : GENERIC;
}

export const fmtDate = (iso: string) => new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium' }).format(new Date(iso));
