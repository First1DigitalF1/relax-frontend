import { useState } from 'react';
import { Award, CheckCircle2, Clock, LogOut, MapPin, Navigation, Play, User } from 'lucide-react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { StatCard } from '@/src/components/charts/StatCard';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { Modal } from '@/src/components/ui/Modal';
import { useAuth } from '@/src/hooks/useAuth';
import { useBookings, useUpdateBookingStatus } from '@/src/hooks/useBookings';
import { useToast } from '@/src/hooks/useToast';
import { playSoftChime, triggerSmallRoseConfetti } from '@/src/lib/celebrations';
import { BOOKING_STATUS_META } from '@/src/lib/constants';
import { formatCurrency, formatTime12h } from '@/src/lib/formatters';
import { RealStaffHome } from '@/src/components/feature/staff/RealStaffHome';
import { USE_REAL_API } from '@/src/lib/http';
import type { BookingStatus } from '@/src/types/domain';

/** P6: real-API mode shows the staff self-service data only (never the mock bookings). */
export function StaffDashboardPage() {
  return USE_REAL_API ? <RealStaffHome /> : <MockStaffDashboardPage />;
}

function MockStaffDashboardPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, logout } = useAuth();
  const { data: bookingsData } = useBookings({ pageSize: 30 });
  const updateStatus = useUpdateBookingStatus();

  const [celebrationCommission, setCelebrationCommission] = useState<number | null>(null);

  const staffName = user?.name ?? 'مريم صالح';
  const myBookings = (bookingsData?.items ?? []).filter(
    (b) => b.staffName === staffName || b.staffName.includes(staffName.split(' ')[0] ?? '')
  );

  const completedCount = myBookings.filter((b) => b.status === 'COMPLETED').length;
  const totalCommission = myBookings
    .filter((b) => b.status === 'COMPLETED')
    .reduce((sum, b) => sum + Math.round(b.price * 0.3), 0);

  const handleAdvanceStatus = async (id: string, nextStatus: BookingStatus, price: number) => {
    await updateStatus.mutateAsync({ id, status: nextStatus });
    if (nextStatus === 'COMPLETED') {
      const earned = Math.round(price * 0.3);
      setCelebrationCommission(earned);
      triggerSmallRoseConfetti();
      playSoftChime();
    } else {
      toast.success(`تم تحديث حالة الجلسة إلى ${BOOKING_STATUS_META[nextStatus].label}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF9FA]">
      <header className="bg-[#2B151F] text-white px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-[18px] font-bold">ليتس ريلاكس — بوابة الأخصائية</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" className="text-white hover:bg-white/10" onClick={() => navigate('/staff/profile')} iconStart={<User className="w-4 h-4" />}>
            {staffName}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-[#F4D4DE] hover:bg-white/10"
            iconStart={<LogOut className="w-4 h-4" />}
            onClick={() => {
              logout();
              navigate('/staff/login');
            }}
          >
            خروج
          </Button>
        </div>
      </header>

      <main className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="جلسات مجدولة" value={String(myBookings.length)} icon={<Clock className="w-4 h-4" />} />
          <StatCard label="الجلسات المكتملة" value={String(completedCount)} icon={<CheckCircle2 className="w-4 h-4" />} />
          <StatCard label="عمولاتي المكتسبة" value={formatCurrency(totalCommission, false)} icon={<Award className="w-4 h-4" />} />
        </div>

        <div className="space-y-4">
          <h2 className="text-[20px] font-bold text-[#2B151F]">جدول جلساتي</h2>

          {myBookings.length === 0 ? (
            <EmptyState
              title="لا توجد جلسات مسندة حالياً"
              description="ستظهر هنا الجلسات الجديدة بمجرد تعيينها لك."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myBookings.map((bk) => (
                <Card key={bk.id} className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[12px] font-bold text-[#CF3A69] tabular-nums">
                        {bk.bookingNumber} · {bk.date} · {formatTime12h(bk.startTime)}
                      </div>
                      <h3 className="text-[17px] font-bold text-[#2B151F] mt-0.5">{bk.serviceName}</h3>
                    </div>
                    <Badge variant={BOOKING_STATUS_META[bk.status].variant}>
                      {BOOKING_STATUS_META[bk.status].label}
                    </Badge>
                  </div>

                  <div className="text-[13px] text-[#5A3F4B] space-y-1">
                    <div>العميلة: <span className="font-bold text-[#2B151F]">{bk.clientName}</span></div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#CF3A69] shrink-0" />
                      <span>{bk.address}</span>
                    </div>
                    <div className="text-[12px] text-[#8E717D] tabular-nums">
                      العمولة المتوقعة: {formatCurrency(Math.round(bk.price * 0.3), false)}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#F3E8EC] flex flex-wrap gap-2">
                    {bk.status === 'CONFIRMED' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        iconStart={<Navigation className="w-3.5 h-3.5" />}
                        onClick={() => handleAdvanceStatus(bk.id, 'ON_WAY', bk.price)}
                      >
                        في الطريق للعميلة
                      </Button>
                    )}
                    {(bk.status === 'CONFIRMED' || bk.status === 'ON_WAY') && (
                      <Button
                        variant="primary"
                        size="sm"
                        iconStart={<Play className="w-3.5 h-3.5" />}
                        onClick={() => handleAdvanceStatus(bk.id, 'IN_PROGRESS', bk.price)}
                      >
                        بدء الجلسة
                      </Button>
                    )}
                    {bk.status === 'IN_PROGRESS' && (
                      <Button
                        variant="primary"
                        size="sm"
                        iconStart={<CheckCircle2 className="w-3.5 h-3.5" />}
                        onClick={() => handleAdvanceStatus(bk.id, 'COMPLETED', bk.price)}
                      >
                        إنهاء الجلسة
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Signature Moment #4: Status Change Celebration Modal */}
      <Modal
        open={celebrationCommission !== null}
        onClose={() => setCelebrationCommission(null)}
        size="sm"
        footer={
          <Button variant="primary" fullWidth onClick={() => setCelebrationCommission(null)}>
            ممتاز، متابعة الجدول
          </Button>
        }
      >
        <div className="py-4 text-center space-y-4">
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.4, ease: [0.34, 1.56, 0.64, 1] }}
            className="w-16 h-16 rounded-full bg-[#D1FAE5] text-[#10B981] flex items-center justify-center mx-auto"
          >
            <svg viewBox="0 0 24 24" className="w-8 h-8 fill-none stroke-current stroke-[2.5]">
              <motion.path
                d="M5 13l4 4L19 7"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.45 }}
              />
            </svg>
          </motion.div>
          <h3 className="text-[22px] font-bold text-[#2B151F]">تم إنهاء الجلسة بنجاح</h3>
          <p className="text-[14px] text-[#5A3F4B]">شكراً لعنايتك المميزة بضيفتنا</p>
          <div className="p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F4D4DE]">
            <div className="text-[12px] text-[#8E717D]">عمولتك المضافة لهذه الجلسة</div>
            <div className="text-[26px] font-bold text-[#CF3A69] tabular-nums mt-1">
              +{formatCurrency(celebrationCommission ?? 0, false)}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
