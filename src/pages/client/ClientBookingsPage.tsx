import { useState } from 'react';
import { Calendar, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { RealCustomerPortal } from '@/src/components/feature/client/RealCustomerPortal';
import { USE_REAL_API } from '@/src/lib/http';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { Tabs } from '@/src/components/ui/Tabs';
import { useAuth } from '@/src/hooks/useAuth';
import { useBookings, useUpdateBookingStatus } from '@/src/hooks/useBookings';
import { useToast } from '@/src/hooks/useToast';
import { BOOKING_STATUS_META } from '@/src/lib/constants';
import { formatCurrency, formatTime12h } from '@/src/lib/formatters';

/** P8: real-API mode uses the real customer APIs; mock mode keeps the existing page unchanged. */
export function ClientBookingsPage() {
  return USE_REAL_API ? <RealCustomerPortal section="bookings" /> : <MockClientBookingsPage />;
}

function MockClientBookingsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const { data: bookingsData, isLoading } = useBookings({ pageSize: 30 });
  const updateStatus = useUpdateBookingStatus();

  const [tab, setTab] = useState('UPCOMING');
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);

  const allMy = (bookingsData?.items ?? []).filter(
    (b) => !user?.phone || b.clientPhone === user.phone || b.clientName.includes(user.name.split(' ')[0] ?? '')
  );

  const filtered = allMy.filter((b) => {
    if (tab === 'UPCOMING') return b.status !== 'COMPLETED' && b.status !== 'CANCELLED';
    if (tab === 'COMPLETED') return b.status === 'COMPLETED';
    return b.status === 'CANCELLED';
  });

  const handleCancel = async () => {
    if (!cancelTargetId) return;
    await updateStatus.mutateAsync({ id: cancelTargetId, status: 'CANCELLED' });
    setCancelTargetId(null);
    toast.success('تم إلغاء الموعد بنجاح');
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#2B151F]">سجل حجوزاتي</h1>
          <p className="text-[14px] text-[#5A3F4B]">متابعة الجلسات القادمة والسابقة</p>
        </div>
        <Button variant="primary" size="sm" onClick={() => navigate('/booking')}>
          حجز جلسة جديدة
        </Button>
      </div>

      <Tabs
        activeId={tab}
        onChange={setTab}
        items={[
          { id: 'UPCOMING', label: 'القادمة' },
          { id: 'COMPLETED', label: 'المكتملة' },
          { id: 'CANCELLED', label: 'الملغاة' },
        ]}
      />

      {isLoading ? (
        <div className="py-12 text-center text-[14px] text-[#8E717D]">جاري تحميل حجوزاتك...</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="لا توجد حجوزات بعد"
          description="احجزي جلستك الأولى لتستمتعي بتجربة سبا منزلي متكاملة."
          actionLabel="احجزي جلستك الأولى"
          onAction={() => navigate('/booking')}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((bk) => (
            <Card key={bk.id} className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <span className="text-[13px] font-bold text-[#CF3A69] tabular-nums">{bk.bookingNumber}</span>
                  <span className="text-[16px] font-bold text-[#2B151F]">{bk.serviceName}</span>
                  <Badge variant={BOOKING_STATUS_META[bk.status].variant}>
                    {BOOKING_STATUS_META[bk.status].label}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-[13px] text-[#5A3F4B] tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#CF3A69]" />
                    {bk.date} · {formatTime12h(bk.startTime)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#CF3A69]" />
                    {bk.cityName}
                  </span>
                  <span>الأخصائية: {bk.staffName}</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-[16px] font-bold text-[#2B151F] tabular-nums">{formatCurrency(bk.price)}</span>
                {tab === 'UPCOMING' && (
                  <Button variant="secondary" size="sm" onClick={() => setCancelTargetId(bk.id)}>
                    إلغاء الموعد
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTargetId)}
        onClose={() => setCancelTargetId(null)}
        onConfirm={handleCancel}
        title="تأكيد إلغاء الحجز"
        message="هل أنتِ متأكدة من رغبتك في إلغاء هذا الموعد؟ يمكنك حجز موعد بديل في أي وقت."
        confirmLabel="نعم، إلغاء الحجز"
        loading={updateStatus.isPending}
      />
    </div>
  );
}
