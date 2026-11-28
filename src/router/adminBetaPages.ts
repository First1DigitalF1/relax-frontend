import { USE_REAL_API } from '@/src/lib/http';

/**
 * Batch A: admin pages backed by the real API. Every other admin page still reads the localStorage mock: in Real API
 * mode it is still shown, marked "تجريبي" in the sidebar and wrapped in a "بيانات تجريبية" banner, and it cannot
 * write to the real backend (see enterSimulatedPage in http.ts). Mock mode is unaffected. Add a path here only once
 * its page reads and writes through the real API.
 */
export const REAL_API_ADMIN_PATHS: readonly string[] = [
  '/admin', // Batch C: overview (index)
  '/admin/calendar', // Batch C
  '/admin/bookings',
  '/admin/services',
  '/admin/staff',
  '/admin/cities',
  '/admin/holidays', // Batch B
  '/admin/audit-log', // Batch B: real-only page (no mock counterpart, no route in mock mode)
  '/admin/profile', // Batch D: account details + real password change
  '/admin/clients', // Batch E: read-only customer directory
  '/admin/marketing', // F3: coupons only (other marketing tools not shown in real mode)
  '/admin/reviews', // W2-F2: review moderation
  '/admin/commissions', // W2-F3: staff commissions ledger and payouts
  '/admin/roles', // W2-F4: admin roles, permissions and role assignments
];

/** Target of the "not available in Beta" link; same page the admin login opens in real mode. */
export const REAL_MODE_ADMIN_HOME = '/admin/bookings';

/** Real API mode, and this admin page still shows demo data. */
export function isAdminPageSimulated(path: string, realApi: boolean = USE_REAL_API): boolean {
  return realApi && !REAL_API_ADMIN_PATHS.includes(path);
}

export function isAdminPageAvailable(path: string, realApi: boolean = USE_REAL_API): boolean {
  return !realApi || REAL_API_ADMIN_PATHS.includes(path);
}
