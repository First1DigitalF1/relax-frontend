import { LogOut, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { CustomerNotificationsCard } from '@/src/components/feature/client/CustomerNotificationsCard';
import { RealCustomerBookings } from '@/src/components/feature/client/RealCustomerBookings';
import { CustomerLoyaltyCard } from '@/src/components/feature/loyalty/LoyaltyViews';
import { CustomerWalletCard } from '@/src/components/feature/wallet/WalletViews';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { useAuthStore } from '@/src/stores/authStore';

/** P8 (real API only): customer home with upcoming bookings and notifications. No mock data. */
export function RealCustomerPortal({ section = 'home' }: { section?: 'home' | 'bookings' | 'profile' }) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const signOut = () => { logout(); navigate('/client/login', { replace: true }); };
  const title = section === 'bookings' ? 'حجوزاتي' : section === 'profile' ? 'ملفي' : `أهلاً ${user?.name ?? ''}`;

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[26px] font-bold text-[#2B151F]">{title}</h1>
        <div className="flex flex-wrap gap-2">
          {section !== 'home' && <Link to="/client"><Button variant="secondary" size="sm">الرئيسية</Button></Link>}
          {section !== 'bookings' && <Link to="/client/bookings"><Button variant="secondary" size="sm">حجوزاتي</Button></Link>}
          <Link to="/booking"><Button variant="primary" size="sm" iconStart={<Plus className="w-4 h-4" />}>حجز جديد</Button></Link>
          <Button variant="ghost" size="sm" iconStart={<LogOut className="w-4 h-4" />} onClick={signOut}>خروج</Button>
        </div>
      </div>
      {section === 'home' && (
        <>
          <CustomerNotificationsCard />
          <CustomerWalletCard />
          <CustomerLoyaltyCard />
          <Card className="space-y-3">
            <h2 className="text-[16px] font-bold text-[#2B151F]">حجوزاتك القادمة</h2>
            <RealCustomerBookings compact />
          </Card>
        </>
      )}
      {section === 'bookings' && <RealCustomerBookings />}
      {section === 'profile' && (
        <Card className="space-y-2 text-[14px]">
          <div><span className="text-[#8E717D]">الاسم: </span>{user?.name}</div>
          <div><span className="text-[#8E717D]">البريد: </span><span dir="ltr">{user?.email}</span></div>
          <Link to="/reset-password" className="text-[13px] text-[#CF3A69] font-bold">تغيير كلمة المرور عبر البريد</Link>
        </Card>
      )}
      {section === 'profile' && (
        <>
          <CustomerWalletCard />
          <CustomerLoyaltyCard />
        </>
      )}
    </div>
  );
}
