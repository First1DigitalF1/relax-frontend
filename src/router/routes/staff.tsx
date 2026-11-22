import { lazy, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import type { RouteObject } from 'react-router-dom';
import { useAuth } from '@/src/hooks/useAuth';
import { USE_REAL_API } from '@/src/lib/http';
import { RoleGuard } from '@/src/router/guards';

const StaffLoginPage = lazy(() =>
  import('@/src/pages/staff/StaffLoginPage').then((m) => ({ default: m.StaffLoginPage }))
);
const StaffDashboardPage = lazy(() =>
  import('@/src/pages/staff/StaffDashboardPage').then((m) => ({ default: m.StaffDashboardPage }))
);
const StaffProfilePage = lazy(() =>
  import('@/src/pages/staff/StaffProfilePage').then((m) => ({ default: m.StaffProfilePage }))
);
const StaffChangePasswordPage = lazy(() =>
  import('@/src/pages/staff/StaffChangePasswordPage').then((m) => ({ default: m.StaffChangePasswordPage }))
);

/**
 * P6: with the real API only STAFF accounts use the staff portal (an admin has no staff profile); mock mode keeps the
 * demo behaviour (STAFF or ADMIN). The backend enforces the same roles on every /me route.
 */
export const STAFF_PORTAL_ROLES = USE_REAL_API ? (['STAFF'] as const) : (['STAFF', 'ADMIN'] as const);

/** A temporary password must be changed before any other staff screen (mirrors the backend 403 PASSWORD_CHANGE_REQUIRED). */
function PasswordChangeGate({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user?.mustChangePassword) return <Navigate to="/staff/change-password" replace />;
  return <>{children}</>;
}

const staffOnly = (page: ReactNode, gate = true) => (
  <RoleGuard allowedRoles={[...STAFF_PORTAL_ROLES]} redirectTo="/staff/login">
    {gate ? <PasswordChangeGate>{page}</PasswordChangeGate> : page}
  </RoleGuard>
);

export const staffRoutes: RouteObject[] = [
  {
    path: '/staff/login',
    element: <StaffLoginPage />,
  },
  {
    path: '/staff',
    element: staffOnly(<StaffDashboardPage />),
  },
  {
    path: '/staff/profile',
    element: staffOnly(<StaffProfilePage />),
  },
  ...(USE_REAL_API
    ? [{ path: '/staff/change-password', element: staffOnly(<StaffChangePasswordPage />, false) }]
    : []),
];
