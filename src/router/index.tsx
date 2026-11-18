import { Suspense } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { adminRoutes } from '@/src/router/routes/admin';
import { clientRoutes } from '@/src/router/routes/client';
import { publicRoutes } from '@/src/router/routes/public';
import { staffRoutes } from '@/src/router/routes/staff';

const router = createBrowserRouter([
  ...publicRoutes,
  ...clientRoutes,
  ...staffRoutes,
  ...adminRoutes,
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);

export function AppRouter() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FFF9FA] flex items-center justify-center">
          <LoadingState title="نُجهّز تجربتك في ليتس ريلاكس..." showPoetry />
        </div>
      }
    >
      <RouterProvider router={router} />
    </Suspense>
  );
}
