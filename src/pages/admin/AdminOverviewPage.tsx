import { useState } from 'react';
import { Calendar, Plus, Radio, ShoppingBag, Sparkles, TrendingUp, Users } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { DonutChart } from '@/src/components/charts/DonutChart';
import { StatCard } from '@/src/components/charts/StatCard';
import { OrderDetailsModal } from '@/src/components/feature/orders/OrderDetailsModal';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { useBookings } from '@/src/hooks/useBookings';
import { useOrders } from '@/src/hooks/useOrders';
import { useServices } from '@/src/hooks/useServices';
import { useStaff } from '@/src/hooks/useStaff';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { BOOKING_STATUS_META, ORDER_SOURCE_LABELS } from '@/src/lib/constants';
import { formatCurrency, formatCurrencySAR, formatTime12h } from '@/src/lib/formatters';
import { USE_REAL_API } from '@/src/lib/http';
import { RealOverviewPanel } from '@/src/components/feature/dashboard/RealOverviewPanel';
import { cn } from '@/src/lib/utils';
import { useUiStore } from '@/src/stores/uiStore';
import { useQueryClient } from '@tanstack/react-query';

const HOURS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'];

/** Batch C: real-API mode shows real data only; mock mode keeps the existing screen unchanged. */
export function AdminOverviewPage() {
  if (USE_REAL_API) {
    return (
      <div className="space-y-6 pb-20">
        <h1 className="text-[28px] font-bold text-[#2B151F]">نظرة عامة على اليوم</h1>
        <RealOverviewPanel />
      </div>
    );
  }
  return <MockAdminOverviewPage />;
}

function MockAdminOverviewPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const setNewOrderModalOpen = useUiStore((s) => s.setNewOrderModalOpen);

  const { data: bookingsData, isLoading: loadingBookings } = useBookings({ pageSize: 50 });
  const { data: ordersData } = useOrders({ pageSize: 20 });
  const { data: staff = [] } = useStaff();
  const { data: services = [] } = useServices();

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [liveHighlightId, setLiveHighlightId] = useState<string | null>(null);
  const [simulatingLive, setSimulatingLive] = useState(false);

  const bookings = bookingsData?.items ?? [];
  const orders = ordersData?.items ?? [];

  const todayBookings = bookings.filter((b) => b.date === '2026-11-16');
  const todayRevenue = todayBookings.reduce((sum, b) => sum + b.price, 0);

  const simulateLiveBooking = async () => {
    setSimulatingLive(true);
    try {
      const res = await api.createOrder({
        clientId: 'cli-noura',
        branchId: 'branch-riyadh',
        serviceId: 'srv-1',
        staffId: 'staff-mariam',
        date: '2026-11-16',
        startTime: '20:00',
        recordPaymentNow: true,
        source: 'STOREFRONT',
      });
      await queryClient.invalidateQueries({ queryKey: ['orders'] });
      await queryClient.invalidateQueries({ queryKey: ['bookings'] });
      setLiveHighlightId(res.order.id);
      toast.success(`وصل حجز فوري جديد ${res.order.orderNumber}`);
      setTimeout(() => setLiveHighlightId(null), 3500);
    } catch (e) {
      // S3 (D2): in real-API mode createOrder refuses (ORDERS_NOT_AVAILABLE); show its Arabic message.
      toast.error(e instanceof Error ? e.message : 'تعذر إنشاء الحجز');
    } finally {
      setSimulatingLive(false);
    }
  };

  const sourceBreakdown = [
    { name: ORDER_SOURCE_LABELS.STOREFRONT, value: 48, color: '#CF3A69' },
    { name: ORDER_SOURCE_LABELS.WHATSAPP, value: 26, color: '#2B151F' },
    { name: ORDER_SOURCE_LABELS.INSTAGRAM, value: 14, color: '#B02652' },
    { name: ORDER_SOURCE_LABELS.ADMIN, value: 12, color: '#E5B869' },
  ];

  return (
    <div className="space-y-6">
      {/* Top Overview Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-[14px] bg-white border border-[#F3E8EC] shadow-[0_2px_4px_rgba(43,21,31,0.05)] flex flex-col items-center justify-center shrink-0">
            <span className="text-[20px] font-bold text-[#CF3A69] leading-none tabular-nums">16</span>
            <span className="text-[11px] font-medium text-[#8E717D] mt-0.5">نوفمبر</span>
          </div>
          <div>
            <h1 className="text-[26px] font-bold text-[#2B151F]">نظرة عامة على اليوم</h1>
            <p className="text-[13px] text-[#5A3F4B]">متابعة جدول الأخصائيات والمبيعات الفورية عبر الفروع</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-2 rounded-[10px] bg-white border border-[#F3E8EC] text-end">
            <div className="text-[11px] text-[#8E717D]">مبيعات اليوم</div>
            <div className="text-[18px] font-bold text-[#2B151F] tabular-nums" dir="ltr">
              {formatCurrencySAR(todayRevenue)}
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            loading={simulatingLive}
            iconStart={<Radio className="w-4 h-4 text-[#10B981]" />}
            onClick={simulateLiveBooking}
          >
            محاكاة حجز مباشر
          </Button>
          <Button
            variant="secondary"
            size="sm"
            iconStart={<Calendar className="w-4 h-4" />}
            onClick={() => navigate('/admin/calendar')}
          >
            التقويم
          </Button>
          <Button
            variant="primary"
            size="sm"
            iconStart={<Plus className="w-4 h-4" />}
            onClick={() => setNewOrderModalOpen(true)}
          >
            طلب جديد
          </Button>
        </div>
      </div>

      {/* Hourly Day Schedule Timeline */}
      <Card padding="none" className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#F3E8EC] bg-[#FEFCFD] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-bold text-[#2B151F]">جدول اليوم — الأخصائيات</h2>
            <p className="text-[12px] text-[#8E717D]">اضغطي على أي جلسة لعرض تفاصيل الطلب وتحديث السداد</p>
          </div>
          <div className="flex items-center gap-4 text-[12px] text-[#5A3F4B]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#3B82F6]" />
              مؤكد
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#CF3A69]" />
              جاري / في الطريق
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
              مكتمل
            </span>
          </div>
        </div>

        {loadingBookings ? (
          <div className="p-6">
            <Skeleton className="h-44 w-full" />
          </div>
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <div className="min-w-[920px]">
              {/* Hours header */}
              <div className="grid grid-cols-[160px_repeat(12,minmax(60px,1fr))] border-b border-[#F3E8EC] bg-[#FFF9FA] text-[11px] font-medium text-[#8E717D] tabular-nums">
                <div className="px-4 py-2.5 font-bold text-[#2B151F]">الأخصائية</div>
                {HOURS.map((hr) => (
                  <div key={hr} className="px-2 py-2.5 text-center border-s border-[#F3E8EC]">
                    {hr}
                  </div>
                ))}
              </div>

              {/* Staff rows */}
              <div className="divide-y divide-[#F3E8EC]">
                {staff.slice(0, 4).map((member) => {
                  const memberBookings = todayBookings.filter((b) => b.staffId === member.id);
                  return (
                    <div key={member.id} className="grid grid-cols-[160px_repeat(12,minmax(60px,1fr))] min-h-[64px] items-center">
                      <div className="px-4 py-2 text-[13px] font-bold text-[#2B151F] truncate">
                        {member.name}
                        <div className="text-[11px] font-normal text-[#8E717D]">{member.branchName}</div>
                      </div>
                      {HOURS.map((hr) => {
                        const slotHour = hr.slice(0, 2);
                        const match = memberBookings.find((b) => b.startTime.startsWith(slotHour));
                        return (
                          <div key={hr} className="h-full border-s border-[#F3E8EC] p-1 flex items-center">
                            {match && (
                              <button
                                type="button"
                                onClick={() => setSelectedOrderId(match.orderId)}
                                className={cn(
                                  'w-full px-2 py-1.5 rounded-[7px] text-start text-[11px] transition-transform hover:-translate-y-[1px] cursor-pointer truncate border',
                                  match.status === 'COMPLETED'
                                    ? 'bg-[#D1FAE5]/70 border-[#A7F3D0] text-[#065F46]'
                                    : match.status === 'IN_PROGRESS' || match.status === 'ON_WAY'
                                      ? 'bg-[#F4D4DE]/70 border-[#CF3A69]/30 text-[#2B151F]'
                                      : 'bg-[#DBEAFE]/70 border-[#BFDBFE] text-[#1E3A8A]'
                                )}
                              >
                                <div className="font-bold truncate">{match.clientName}</div>
                                <div className="truncate opacity-80">{match.serviceName}</div>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="المبيعات (اليوم)"
          value={formatCurrency(todayRevenue, false)}
          trend={14.2}
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <StatCard
          label="الحجوزات (اليوم)"
          value={String(todayBookings.length)}
          trend={8.5}
          icon={<Calendar className="w-4 h-4" />}
        />
        <StatCard
          label="العميلات (اليوم)"
          value={String(new Set(todayBookings.map((b) => b.clientId)).size)}
          trend={5.0}
          icon={<Users className="w-4 h-4" />}
        />
        <StatCard
          label="العميلات الجدد (اليوم)"
          value="3"
          trend={12.0}
          icon={<Sparkles className="w-4 h-4" />}
        />
      </div>

      {/* Bottom 3-column Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Live Feed / Recent Orders */}
        <Card className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[16px] font-bold text-[#2B151F]">آخر الطلبات (بث مباشر)</h3>
            <button
              type="button"
              onClick={() => navigate('/admin/orders')}
              className="text-[12px] font-bold text-[#CF3A69] hover:underline cursor-pointer"
            >
              كل الطلبات
            </button>
          </div>

          <div className="divide-y divide-[#F3E8EC]">
            <AnimatePresence initial={false}>
              {orders.slice(0, 5).map((ord) => {
                const isNewLive = ord.id === liveHighlightId;
                return (
                  <motion.div
                    key={ord.id}
                    initial={isNewLive ? { opacity: 0, y: -16, scale: 0.97 } : false}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.35, ease: [0.34, 1.56, 0.64, 1] }}
                    onClick={() => setSelectedOrderId(ord.id)}
                    className={cn(
                      'py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FFF9FA] px-2 -mx-2 rounded-[8px] transition-colors',
                      isNewLive && 'bg-[#F4D4DE]/35 ring-1 ring-[#CF3A69]/30'
                    )}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {isNewLive && (
                          <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse shrink-0" />
                        )}
                        <span className="text-[13px] font-bold text-[#CF3A69] tabular-nums">{ord.orderNumber}</span>
                        <span className="text-[14px] font-bold text-[#2B151F] truncate">{ord.clientName}</span>
                      </div>
                      <div className="text-[12px] text-[#8E717D] truncate">
                        {ord.branchName} · {ord.createdAtRelative}
                      </div>
                    </div>
                    <div className="text-end shrink-0">
                      <div className="text-[14px] font-bold text-[#2B151F] tabular-nums">
                        {formatCurrency(ord.total, false)}
                      </div>
                      <div className="text-[11px] text-[#8E717D]">{ORDER_SOURCE_LABELS[ord.source]}</div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </Card>

        {/* Top Services */}
        <Card className="lg:col-span-3 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[16px] font-bold text-[#2B151F]">الخدمات الأكثر طلباً</h3>
            <ShoppingBag className="w-4 h-4 text-[#CF3A69]" />
          </div>
          <div className="space-y-3">
            {services.slice(0, 4).map((srv, idx) => (
              <div key={srv.id} className="flex items-center justify-between gap-2 text-[13px]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-[6px] bg-[#FFF9FA] border border-[#F3E8EC] text-[12px] font-bold text-[#CF3A69] flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="font-medium text-[#2B151F] truncate">{srv.nameAr}</span>
                </div>
                <span className="font-bold text-[#5A3F4B] tabular-nums shrink-0">
                  {formatCurrency(srv.price, false)}
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* Order Sources Donut */}
        <Card className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[16px] font-bold text-[#2B151F]">مصادر الطلبات</h3>
            <Badge variant="rose">مباشر</Badge>
          </div>
          <DonutChart
            data={sourceBreakdown}
            centerValue={String(orders.length)}
            centerLabel="إجمالي الطلبات"
            height={170}
          />
        </Card>
      </div>

      <OrderDetailsModal orderId={selectedOrderId} onClose={() => setSelectedOrderId(null)} />
    </div>
  );
}
