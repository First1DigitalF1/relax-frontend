import { lazy } from 'react';
import type { RouteObject } from 'react-router-dom';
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

export const staffRoutes: RouteObject[] = [
  {
    path: '/staff/login',
    element: <StaffLoginPage />,
  },
  {
    path: '/staff',
    element: (
      <RoleGuard allowedRoles={['STAFF', 'ADMIN']} redirectTo="/staff/login">
        <StaffDashboardPage />
      </RoleGuard>
    ),
  },
  {
    path: '/staff/profile',
    element: (
      <RoleGuard allowedRoles={['STAFF', 'ADMIN']} redirectTo="/staff/login">
        <StaffProfilePage />
      </RoleGuard>
    ),
  },
];
