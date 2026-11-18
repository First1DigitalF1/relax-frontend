import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Button } from '@/src/components/ui/Button';
import { cn } from '@/src/lib/utils';
import { useCartStore } from '@/src/stores/cartStore';

const PUBLIC_NAV = [
  { to: '/services', label: 'الخدمات' },
  { to: '/packages', label: 'الباقات' },
  { to: '/gallery', label: 'المعرض' },
  { to: '/reviews', label: 'التقييمات' },
  { to: '/about', label: 'من نحن' },
];

export function PublicHeader() {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const itemsCount = useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));
  const setDrawerOpen = useCartStore((s) => s.setDrawerOpen);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#F3E8EC]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <Link
          to="/"
          className="text-[20px] font-bold tracking-tight text-[#2B151F] whitespace-nowrap shrink-0"
        >
          ليتس ريلاكس
        </Link>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav aria-label="التنقل الرئيسي" className="hidden md:flex items-center gap-6 text-[14px] font-medium text-[#5A3F4B]">
          {PUBLIC_NAV.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                cn(
                  'whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#CF3A69]',
                  isActive && 'text-[#CF3A69] font-bold'
                )
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: Primary action + clean Cart / Mobile Menu */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            aria-label="عرض سلة الحجز"
            onClick={() => setDrawerOpen(true)}
            className="relative w-10 h-10 rounded-[8px] border border-[#F3E8EC] flex items-center justify-center text-[#2B151F] hover:border-[#CF3A69] hover:text-[#CF3A69] transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-4.5 h-4.5" strokeWidth={1.65} />
            {itemsCount > 0 && (
              <span className="absolute -top-1.5 -start-1.5 w-5 h-5 rounded-full bg-[#CF3A69] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                {itemsCount}
              </span>
            )}
          </button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/booking')}
            className="hidden sm:inline-flex"
          >
            احجزي الآن
          </Button>

          <button
            type="button"
            aria-label="القائمة"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden w-10 h-10 rounded-[8px] border border-[#F3E8EC] flex items-center justify-center text-[#2B151F] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#F3E8EC] bg-white px-4 py-4 space-y-2">
          {PUBLIC_NAV.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-[15px] font-medium text-[#2B151F] hover:text-[#CF3A69]"
            >
              {link.label}
            </NavLink>
          ))}
          <div className="pt-2 flex flex-col gap-2">
            <Button
              variant="primary"
              fullWidth
              onClick={() => {
                setMobileMenuOpen(false);
                navigate('/booking');
              }}
            >
              احجزي جلستك الآن
            </Button>
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                setMobileMenuOpen(false);
                navigate('/client');
              }}
            >
              حساب العميلة
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
