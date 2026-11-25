import { lazy } from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import { AppShell } from '@/src/components/layout/AppShell';
import { USE_REAL_API } from '@/src/lib/http';
import { AdminBetaUnavailablePage } from '@/src/pages/admin/AdminBetaUnavailablePage';
import { isAdminPageAvailable, REAL_MODE_ADMIN_HOME } from '@/src/router/adminBetaPages';
import { RoleGuard } from '@/src/router/guards';

const AdminLoginPage = lazy(() =>
  import('@/src/pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminOverviewPage = lazy(() =>
  import('@/src/pages/admin/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage }))
);
const AdminOnboardingPage = lazy(() =>
  import('@/src/pages/admin/AdminOnboardingPage').then((m) => ({ default: m.AdminOnboardingPage }))
);
const AdminInboxPage = lazy(() =>
  import('@/src/pages/admin/AdminInboxPage').then((m) => ({ default: m.AdminInboxPage }))
);
const AdminCalendarPage = lazy(() =>
  import('@/src/pages/admin/AdminCalendarPage').then((m) => ({ default: m.AdminCalendarPage }))
);
const AdminBookingsPage = lazy(() =>
  import('@/src/pages/admin/AdminBookingsPage').then((m) => ({ default: m.AdminBookingsPage }))
);
const AdminOrdersPage = lazy(() =>
  import('@/src/pages/admin/AdminOrdersPage').then((m) => ({ default: m.AdminOrdersPage }))
);
const AdminClientsPage = lazy(() =>
  import('@/src/pages/admin/AdminClientsPage').then((m) => ({ default: m.AdminClientsPage }))
);
const AdminServicesPage = lazy(() =>
  import('@/src/pages/admin/AdminServicesPage').then((m) => ({ default: m.AdminServicesPage }))
);
const AdminStaffPage = lazy(() =>
  import('@/src/pages/admin/AdminStaffPage').then((m) => ({ default: m.AdminStaffPage }))
);
const AdminCitiesPage = lazy(() =>
  import('@/src/pages/admin/AdminCitiesPage').then((m) => ({ default: m.AdminCitiesPage }))
);
const AdminReviewsPage = lazy(() =>
  import('@/src/pages/admin/AdminReviewsPage').then((m) => ({ default: m.AdminReviewsPage }))
);
const AdminMarketingPage = lazy(() =>
  import('@/src/pages/admin/AdminMarketingPage').then((m) => ({ default: m.AdminMarketingPage }))
);
const AdminWhatsAppPage = lazy(() =>
  import('@/src/pages/admin/AdminWhatsAppPage').then((m) => ({ default: m.AdminWhatsAppPage }))
);
const AdminSequencesPage = lazy(() =>
  import('@/src/pages/admin/AdminSequencesPage').then((m) => ({ default: m.AdminSequencesPage }))
);
const AdminCmsPage = lazy(() =>
  import('@/src/pages/admin/AdminCmsPage').then((m) => ({ default: m.AdminCmsPage }))
);
const AdminBlogPage = lazy(() =>
  import('@/src/pages/admin/AdminBlogPage').then((m) => ({ default: m.AdminBlogPage }))
);
const AdminReportsPage = lazy(() =>
  import('@/src/pages/admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage }))
);
const AdminTicketsPage = lazy(() =>
  import('@/src/pages/admin/AdminTicketsPage').then((m) => ({ default: m.AdminTicketsPage }))
);
const AdminNotificationsPage = lazy(() =>
  import('@/src/pages/admin/AdminNotificationsPage').then((m) => ({ default: m.AdminNotificationsPage }))
);
const AdminRolesPage = lazy(() =>
  import('@/src/pages/admin/AdminRolesPage').then((m) => ({ default: m.AdminRolesPage }))
);
const AdminSettingsPage = lazy(() =>
  import('@/src/pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage }))
);
const AdminHolidaysPage = lazy(() =>
  import('@/src/pages/admin/AdminHolidaysPage').then((m) => ({ default: m.AdminHolidaysPage }))
);
const AdminHelpCenterPage = lazy(() =>
  import('@/src/pages/admin/AdminHelpCenterPage').then((m) => ({ default: m.AdminHelpCenterPage }))
);
const AdminChangelogPage = lazy(() =>
  import('@/src/pages/admin/AdminChangelogPage').then((m) => ({ default: m.AdminChangelogPage }))
);
const AdminPixelsPage = lazy(() =>
  import('@/src/pages/admin/AdminPixelsPage').then((m) => ({ default: m.AdminPixelsPage }))
);
const AdminBillingPage = lazy(() =>
  import('@/src/pages/admin/AdminBillingPage').then((m) => ({ default: m.AdminBillingPage }))
);
const AdminMobileAppPage = lazy(() =>
  import('@/src/pages/admin/AdminMobileAppPage').then((m) => ({ default: m.AdminMobileAppPage }))
);
const AdminAddonsPage = lazy(() =>
  import('@/src/pages/admin/AdminAddonsPage').then((m) => ({ default: m.AdminAddonsPage }))
);
const AdminPosPage = lazy(() =>
  import('@/src/pages/admin/AdminPosPage').then((m) => ({ default: m.AdminPosPage }))
);
const AdminInventoryPage = lazy(() =>
  import('@/src/pages/admin/AdminInventoryPage').then((m) => ({ default: m.AdminInventoryPage }))
);
const AdminPurchasesPage = lazy(() =>
  import('@/src/pages/admin/AdminPurchasesPage').then((m) => ({ default: m.AdminPurchasesPage }))
);
const AdminExpensesPage = lazy(() =>
  import('@/src/pages/admin/AdminExpensesPage').then((m) => ({ default: m.AdminExpensesPage }))
);
const AdminCourierPage = lazy(() =>
  import('@/src/pages/admin/AdminCourierPage').then((m) => ({ default: m.AdminCourierPage }))
);
const AdminWarrantyPage = lazy(() =>
  import('@/src/pages/admin/AdminWarrantyPage').then((m) => ({ default: m.AdminWarrantyPage }))
);
const AdminSmartLocksPage = lazy(() =>
  import('@/src/pages/admin/AdminSmartLocksPage').then((m) => ({ default: m.AdminSmartLocksPage }))
);
const AdminCommissionsPage = lazy(() =>
  import('@/src/pages/admin/AdminCommissionsPage').then((m) => ({
    default: m.AdminCommissionsPage,
  }))
);
const AdminAiStudioPage = lazy(() =>
  import('@/src/pages/admin/AdminAiStudioPage').then((m) => ({ default: m.AdminAiStudioPage }))
);
const AdminAuditLogPage = lazy(() =>
  import('@/src/pages/admin/AdminAuditLogPage').then((m) => ({ default: m.AdminAuditLogPage }))
);
const AdminProfilePage = lazy(() =>
  import('@/src/pages/admin/AdminProfilePage').then((m) => ({ default: m.AdminProfilePage }))
);

/**
 * Batch A: in Real API mode, admin pages that still read mock data render "not available in Beta" instead, and the
 * mock-only overview (index) redirects to the real bookings page. Mock mode gets every route unchanged.
 */
export function gateAdminChildRoutes(children: RouteObject[], realApi: boolean = USE_REAL_API): RouteObject[] {
  return children.map((route) => {
    const fullPath = route.index ? '/admin' : `/admin/${route.path}`;
    if (isAdminPageAvailable(fullPath, realApi)) return route;
    if (route.index) return { index: true, element: <Navigate to={REAL_MODE_ADMIN_HOME} replace /> };
    return { path: route.path, element: <AdminBetaUnavailablePage /> };
  });
}

export const adminRoutes: RouteObject[] = [
  {
    path: '/admin/login',
    element: <AdminLoginPage />,
  },
  {
    path: '/admin',
    element: (
      <RoleGuard allowedRoles={['ADMIN']} redirectTo="/admin/login">
        <AppShell />
      </RoleGuard>
    ),
    children: gateAdminChildRoutes([
      { index: true, element: <AdminOverviewPage /> },
      { path: 'onboarding', element: <AdminOnboardingPage /> },
      { path: 'inbox', element: <AdminInboxPage /> },
      { path: 'calendar', element: <AdminCalendarPage /> },
      { path: 'bookings', element: <AdminBookingsPage /> },
      { path: 'orders', element: <AdminOrdersPage /> },
      { path: 'clients', element: <AdminClientsPage /> },
      { path: 'holidays', element: <AdminHolidaysPage /> },
      { path: 'services', element: <AdminServicesPage /> },
      { path: 'staff', element: <AdminStaffPage /> },
      { path: 'cities', element: <AdminCitiesPage /> },
      { path: 'reviews', element: <AdminReviewsPage /> },
      { path: 'marketing', element: <AdminMarketingPage /> },
      { path: 'whatsapp', element: <AdminWhatsAppPage /> },
      { path: 'sequences', element: <AdminSequencesPage /> },
      { path: 'cms', element: <AdminCmsPage /> },
      { path: 'blog', element: <AdminBlogPage /> },
      { path: 'reports', element: <AdminReportsPage /> },
      { path: 'help', element: <AdminHelpCenterPage /> },
      { path: 'tickets', element: <AdminTicketsPage /> },
      { path: 'notifications', element: <AdminNotificationsPage /> },
      { path: 'pixels', element: <AdminPixelsPage /> },
      { path: 'mobile-app', element: <AdminMobileAppPage /> },
      { path: 'billing', element: <AdminBillingPage /> },
      { path: 'changelog', element: <AdminChangelogPage /> },
      { path: 'addons', element: <AdminAddonsPage /> },
      { path: 'pos', element: <AdminPosPage /> },
      { path: 'inventory', element: <AdminInventoryPage /> },
      { path: 'purchases', element: <AdminPurchasesPage /> },
      { path: 'expenses', element: <AdminExpensesPage /> },
      { path: 'courier', element: <AdminCourierPage /> },
      { path: 'warranty', element: <AdminWarrantyPage /> },
      { path: 'smart-locks', element: <AdminSmartLocksPage /> },
      { path: 'commissions', element: <AdminCommissionsPage /> },
      { path: 'ai-studio', element: <AdminAiStudioPage /> },
      { path: 'roles', element: <AdminRolesPage /> },
      { path: 'settings', element: <AdminSettingsPage /> },
      { path: 'profile', element: <AdminProfilePage /> },
      // Batch B: the audit log reads the real API only, so the route exists only in real mode (mock mode unchanged).
      ...(USE_REAL_API ? [{ path: 'audit-log', element: <AdminAuditLogPage /> }] : []),
    ]),
  },
];
