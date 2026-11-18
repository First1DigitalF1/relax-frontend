import { lazy } from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import { PublicLayout } from '@/src/components/layout/PublicLayout';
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

export const clientRoutes: RouteObject[] = [
  {
    path: '/client/login',
    element: <ClientLoginPage />,
  },
  {
    path: '/client',
    element: (
      <RoleGuard allowedRoles={['CLIENT', 'ADMIN']} redirectTo="/client/login">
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
];
