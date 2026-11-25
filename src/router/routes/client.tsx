import { lazy } from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import { PublicLayout } from '@/src/components/layout/PublicLayout';
import { USE_REAL_API } from '@/src/lib/http';
import { RoleGuard } from '@/src/router/guards';

const ClientLoginPage = lazy(() =>
  import('@/src/pages/client/ClientLoginPage').then((m) => ({ default: m.ClientLoginPage }))
);
const ClientPortalPage = lazy(() =>
  import('@/src/pages/client/ClientPortalPage').then((m) => ({ default: m.ClientPortalPage }))
);
const ClientBookingsPage = lazy(() =>
  import('@/src/pages/client/ClientBookingsPage').then((m) => ({ default: m.ClientBookingsPage }))
);
const ClientProfilePage = lazy(() =>
  import('@/src/pages/client/ClientProfilePage').then((m) => ({ default: m.ClientProfilePage }))
);
const RealCustomerRegister = lazy(() =>
  import('@/src/components/feature/client/RealCustomerAuth').then((m) => ({ default: m.RealCustomerRegister }))
);
const RealVerifyEmail = lazy(() =>
  import('@/src/components/feature/client/RealCustomerAuth').then((m) => ({ default: m.RealVerifyEmail }))
);
const RealResetPassword = lazy(() =>
  import('@/src/components/feature/client/RealCustomerAuth').then((m) => ({ default: m.RealResetPassword }))
);

/**
 * P8: with the real API only CLIENT accounts use the customer area (admins have no customer data; the backend
 * enforces CLIENT on every /me route). Mock mode keeps the demo behaviour (CLIENT or ADMIN).
 */
export const CLIENT_AREA_ROLES = USE_REAL_API ? (['CLIENT'] as const) : (['CLIENT', 'ADMIN'] as const);

export const clientRoutes: RouteObject[] = [
  {
    path: '/client/login',
    element: <ClientLoginPage />,
  },
  {
    path: '/client',
    element: (
      <RoleGuard allowedRoles={[...CLIENT_AREA_ROLES]} redirectTo="/client/login" keepNext={USE_REAL_API}>
        <PublicLayout />
      </RoleGuard>
    ),
    children: [
      { index: true, element: <ClientPortalPage /> },
      { path: 'bookings', element: <ClientBookingsPage /> },
      { path: 'profile', element: <ClientProfilePage /> },
    ],
  },
  {
    path: '/portal',
    element: <Navigate to="/client" replace />,
  },
  // P8 (real API only): account pages. /verify-email and /reset-password match the links in the account emails.
  ...(USE_REAL_API
    ? [
        {
          element: <PublicLayout />,
          children: [
            { path: '/client/register', element: <RealCustomerRegister /> },
            { path: '/verify-email', element: <RealVerifyEmail /> },
            { path: '/reset-password', element: <RealResetPassword /> },
          ],
        },
      ]
    : []),
];
