import { Award, Calendar, LogOut, MapPin, Plus, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { RealCustomerPortal } from '@/src/components/feature/client/RealCustomerPortal';
import { USE_REAL_API } from '@/src/lib/http';
import { CustomerNotificationsCard } from '@/src/components/feature/client/CustomerNotificationsCard';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { useAuth } from '@/src/hooks/useAuth';
import { useBookings } from '@/src/hooks/useBookings';
import { BOOKING_STATUS_META } from '@/src/lib/constants';
import { formatCurrency, formatNumber, formatTime12h } from '@/src/lib/formatters';

/** P8: real-API mode uses the real customer APIs; mock mode keeps the existing page unchanged. */
export function ClientPortalPage() {
  return USE_REAL_API ? <RealCustomerPortal /> : <MockClientPortalPage />;
}

function MockClientPortalPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { data: bookingsData } = useBookings({ pageSize: 20 });

  const myBookings = (bookingsData?.items ?? []).filter(
    (b) => !user?.phone || b.clientPhone === user.phone || b.clientName.includes(user.name.split(' ')[0] ?? '')
  );
  const upcoming = myBookings.filter((b) => b.status !== 'COMPLETED' && b.status !== 'CANCELLED');
  const nextSession = upcoming[0];

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#2B151F]">أهلاً {user?.name ?? 'ضيفتنا العزيزة'}</h1>
          <p className="text-[14px] text-[#5A3F4B]">إدارة مواعيدك المنزلية ونقاط الولاء الخاصة بك</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => navigate('/client/bookings')}>
            كل حجوزاتي
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate('/client/profile')}>
            الملف والعناوين
          </Button>
          <Button variant="primary" size="sm" iconStart={<Plus className="w-4 h-4" />} onClick={() => navigate('/booking')}>
            حجز جديد
          </Button>
          <Button
            variant="ghost"
            size="sm"
            iconStart={<LogOut className="w-4 h-4" />}
            onClick={() => {
              logout();
              navigate('/client/login');
            }}
          >
            خروج
          </Button>
        </div>
      </div>

      <CustomerNotificationsCard />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Next Upcoming Booking */}
        <div className="lg:col-span-7">
          <Card variant="feature" className="h-full flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-bold text-[#2B151F]">جلستك القادمة</h2>
              {nextSession && (
                <Badge variant={BOOKING_STATUS_META[nextSession.status].variant}>
                  {BOOKING_STATUS_META[nextSession.status].label}
                </Badge>
              )}
            </div>

            {nextSession ? (
              <div className="space-y-4">
                <div className="p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-2">
                  <div className="text-[18px] font-bold text-[#2B151F]">{nextSession.serviceName}</div>
                  <div className="text-[13px] text-[#5A3F4B] flex flex-wrap gap-3 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-4 h-4 text-[#CF3A69]" />
                      {nextSession.date} · {formatTime12h(nextSession.startTime)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-4 h-4 text-[#CF3A69]" />
                      {nextSession.cityName}
                    </span>
                  </div>
                  <div className="text-[13px] text-[#8E717D]">الأخصائية: {nextSession.staffName}</div>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span className="text-[16px] font-bold text-[#CF3A69] tabular-nums">
                    {formatCurrency(nextSession.price)}
                  </span>
                  <Link to="/client/bookings" className="text-[13px] font-bold text-[#CF3A69] hover:underline">
                    إدارة الموعد
                  </Link>
                </div>
              </div>
            ) : (
              <EmptyState
                title="لا توجد حجوزات قادمة"
                description="حان الوقت لتخصيص ساعة من الهدوء لنفسك."
                actionLabel="احجزي جلستك الآن"
                onAction={() => navigate('/booking')}
              />
            )}
          </Card>
        </div>

        {/* Digital Loyalty Card */}
        <div className="lg:col-span-5">
          <div className="h-full rounded-[16px] bg-gradient-to-br from-[#2B151F] via-[#4A2234] to-[#CF3A69] p-6 text-white flex flex-col justify-between shadow-[0_12px_32px_rgba(43,21,31,0.16)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#F4D4DE]" />
                <span className="text-[15px] font-bold">بطاقة ولاء ليتس ريلاكس</span>
              </div>
              <Award className="w-6 h-6 text-[#F4D4DE]" />
            </div>

            <div className="my-6">
              <div className="text-[12px] text-[#F4D4DE]">رصيد النقاط المتاح</div>
              <div className="text-[36px] font-bold tabular-nums mt-1">
                {formatNumber(user?.loyaltyPoints ?? 1450)}
              </div>
              <div className="text-[13px] text-[#F4D4DE]/90 tabular-nums">
                تعادل {formatCurrency((user?.loyaltyPoints ?? 1450) * 0.1, false)} رصيد خصم
              </div>
            </div>

            <div className="pt-4 border-t border-white/15 flex items-center justify-between text-[12px] text-[#F4D4DE]">
              <span>{user?.name ?? 'نورة القحطاني'}</span>
              <span>فئة العضوية: الملكية</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
