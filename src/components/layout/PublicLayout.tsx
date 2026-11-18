import { Outlet } from 'react-router-dom';
import { CartDrawer } from '@/src/components/feature/cart/CartDrawer';
import { PublicFooter } from '@/src/components/layout/PublicFooter';
import { PublicHeader } from '@/src/components/layout/PublicHeader';

export function PublicLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9FA] text-[#2B151F]">
      <a
        href="#public-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-[#CF3A69] focus:text-white focus:rounded-[8px]"
      >
        تخطي إلى المحتوى
      </a>
      <PublicHeader />
      <main id="public-main" className="flex-1">
        <Outlet />
      </main>
      <PublicFooter />
      <CartDrawer />
    </div>
  );
}
