import { useState } from 'react';
import { CalendarOff, ChevronLeft, ChevronRight, Plus, ShoppingBag } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { BlockedTimeModal } from '@/src/components/feature/calendar/BlockedTimeModal';
import { NewOrderModal } from '@/src/components/feature/orders/NewOrderModal';
import { OrderDetailsModal } from '@/src/components/feature/orders/OrderDetailsModal';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Dropdown } from '@/src/components/ui/Dropdown';
import { RadioGroup } from '@/src/components/ui/RadioGroup';
import { useBookings } from '@/src/hooks/useBookings';
import { useStaff } from '@/src/hooks/useStaff';
import { api } from '@/src/lib/api';
import { formatTime12h } from '@/src/lib/formatters';
import { USE_REAL_API } from '@/src/lib/http';
import { RealCalendarPanel } from '@/src/components/feature/calendar/RealCalendarPanel';
import { cn } from '@/src/lib/utils';

const CALENDAR_HOURS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'];
const WEEK_DAYS = [
  { date: '2026-11-14', label: 'السبت 14' },
  { date: '2026-11-15', label: 'الأحد 15' },
  { date: '2026-11-16', label: 'الاثنين 16' },
  { date: '2026-11-17', label: 'الثلاثاء 17' },
  { date: '2026-11-18', label: 'الأربعاء 18' },
  { date: '2026-11-19', label: 'الخميس 19' },
  { date: '2026-11-20', label: 'الجمعة 20' },
];

/** Batch C: real-API mode shows real data only; mock mode keeps the existing screen unchanged. */
export function AdminCalendarPage() {
  if (USE_REAL_API) {
    return (
      <div className="space-y-6 pb-20">
        <h1 className="text-[28px] font-bold text-[#2B151F]">التقويم</h1>
        <RealCalendarPanel />
      </div>
    );
  }
  return <MockAdminCalendarPage />;
}

function MockAdminCalendarPage() {
  const [view, setView] = useState<'DAY' | 'WEEK' | 'MONTH'>('DAY');
  const [activeDate, setActiveDate] = useState('2026-11-16');
  const [selectedStaffId, setSelectedStaffId] = useState<string>('ALL');

  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [blockedOpen, setBlockedOpen] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);

  const { data: bookingsData } = useBookings({ pageSize: 100 });
  const { data: staff = [] } = useStaff();
  const { data: blockedTimes = [] } = useQuery({
    queryKey: ['blocked-times'],
    queryFn: () => api.getBlockedTimes(),
  });

  const bookings = bookingsData?.items ?? [];
  const visibleStaff = selectedStaffId === 'ALL' ? staff : staff.filter((s) => s.id === selectedStaffId);

  const shiftDate = (delta: number) => {
    const dt = new Date(activeDate);
    dt.setDate(dt.getDate() + delta);
    setActiveDate(dt.toISOString().slice(0, 10));
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <RadioGroup
            layout="segmented"
            value={view}
            onChange={(v) => {
              if (v === 'DAY' || v === 'WEEK' || v === 'MONTH') setView(v);
            }}
            options={[
              { value: 'DAY', label: 'يوم' },
              { value: 'WEEK', label: 'أسبوع' },
              { value: 'MONTH', label: 'شهر' },
            ]}
          />

          <div className="flex items-center gap-1.5 bg-white border border-[#F3E8EC] rounded-[10px] p-1">
            <button
              type="button"
              aria-label="اليوم السابق"
              onClick={() => shiftDate(-1)}
              className="w-8 h-8 rounded-[7px] flex items-center justify-center hover:bg-[#FFF9FA] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <input
              type="date"
              value={activeDate}
              onChange={(e) => setActiveDate(e.target.value)}
              className="px-2 text-[13px] font-bold text-[#2B151F] tabular-nums focus:outline-none"
            />
            <button
              type="button"
              aria-label="اليوم التالي"
              onClick={() => shiftDate(1)}
              className="w-8 h-8 rounded-[7px] flex items-center justify-center hover:bg-[#FFF9FA] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        <Dropdown
          align="end"
          trigger={
            <Button variant="primary" size="md" iconStart={<Plus className="w-4 h-4" />}>
              إضافة
            </Button>
          }
          items={[
            {
              id: 'new-order',
              label: 'إنشاء طلب جديد',
              icon: <ShoppingBag className="w-4 h-4 text-[#CF3A69]" />,
              onClick: () => setNewOrderOpen(true),
            },
            {
              id: 'block-time',
              label: 'فترة غير متاحة',
              icon: <CalendarOff className="w-4 h-4 text-[#5A3F4B]" />,
              onClick: () => setBlockedOpen(true),
            },
          ]}
        />
      </div>

      {/* Staff Filter Chips */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedStaffId('ALL')}
          className={cn(
            'px-3.5 py-1.5 rounded-[8px] text-[13px] font-medium border transition-colors cursor-pointer',
            selectedStaffId === 'ALL'
              ? 'bg-[#2B151F] text-white border-[#2B151F]'
              : 'bg-white text-[#5A3F4B] border-[#F3E8EC] hover:border-[#E8D5DD]'
          )}
        >
          الكل ({staff.length})
        </button>
        {staff.map((member) => {
          const active = selectedStaffId === member.id;
          return (
            <button
              key={member.id}
              type="button"
              onClick={() => setSelectedStaffId(member.id)}
              className={cn(
                'px-3.5 py-1.5 rounded-[8px] text-[13px] font-medium border transition-colors cursor-pointer',
                active
                  ? 'bg-[#CF3A69] text-white border-[#CF3A69]'
                  : 'bg-white text-[#5A3F4B] border-[#F3E8EC] hover:border-[#E8D5DD]'
              )}
            >
              {member.name}
            </button>
          );
        })}
      </div>

      {/* Calendar Grid */}
      {view === 'DAY' && (
        <Card padding="none" className="overflow-x-auto scrollbar-thin">
          <div className="min-w-[760px]">
            <div
              className="grid border-b border-[#F3E8EC] bg-[#FFF9FA]"
              style={{ gridTemplateColumns: `90px repeat(${visibleStaff.length}, minmax(160px, 1fr))` }}
            >
              <div className="p-3 text-[12px] font-bold text-[#8E717D]">الوقت</div>
              {visibleStaff.map((member) => (
                <div key={member.id} className="p-3 text-center border-s border-[#F3E8EC]">
                  <div className="text-[14px] font-bold text-[#2B151F]">{member.name}</div>
                  <div className="text-[11px] text-[#8E717D]">{member.branchName}</div>
                </div>
              ))}
            </div>

            <div className="divide-y divide-[#F3E8EC]">
              {CALENDAR_HOURS.map((hr) => {
                const hourPrefix = hr.slice(0, 2);
                return (
                  <div
                    key={hr}
                    className="grid min-h-[68px]"
                    style={{ gridTemplateColumns: `90px repeat(${visibleStaff.length}, minmax(160px, 1fr))` }}
                  >
                    <div className="p-3 text-[12px] font-medium text-[#8E717D] tabular-nums">
                      {formatTime12h(hr)}
                    </div>
                    {visibleStaff.map((member) => {
                      const bookingMatch = bookings.find(
                        (b) =>
                          b.date === activeDate &&
                          b.staffId === member.id &&
                          b.startTime.startsWith(hourPrefix)
                      );
                      const blockedMatch = blockedTimes.find(
                        (blk) =>
                          blk.date === activeDate &&
                          blk.staffId === member.id &&
                          blk.startTime.startsWith(hourPrefix)
                      );

                      return (
                        <div key={member.id} className="border-s border-[#F3E8EC] p-1.5">
                          {bookingMatch && (
                            <button
                              type="button"
                              onClick={() => setActiveOrderId(bookingMatch.orderId)}
                              className="w-full h-full p-2 rounded-[8px] bg-[#D1FAE5]/70 border border-[#A7F3D0] text-start hover:shadow-sm transition-all cursor-pointer"
                            >
                              <div className="text-[12px] font-bold text-[#065F46] truncate">
                                {bookingMatch.clientName}
                              </div>
                              <div className="text-[11px] text-[#065F46]/80 truncate">
                                {bookingMatch.serviceName}
                              </div>
                            </button>
                          )}
                          {!bookingMatch && blockedMatch && (
                            <div className="w-full h-full p-2 rounded-[8px] bg-[#F3E8EC]/80 border border-[#E8D5DD] text-[11px] text-[#5A3F4B]">
                              <div className="font-bold">فترة غير متاحة</div>
                              <div className="truncate">{blockedMatch.reason}</div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      )}

      {view === 'WEEK' && (
        <Card padding="none" className="overflow-x-auto scrollbar-thin">
          <div className="min-w-[900px] grid grid-cols-7 divide-x divide-x-reverse divide-[#F3E8EC]">
            {WEEK_DAYS.map((day) => {
              const dayBookings = bookings.filter(
                (b) =>
                  b.date === day.date &&
                  (selectedStaffId === 'ALL' || b.staffId === selectedStaffId)
              );
              return (
                <div key={day.date} className="min-h-[340px] flex flex-col">
                  <div
                    className={cn(
                      'p-3 text-center border-b border-[#F3E8EC] text-[13px] font-bold',
                      day.date === activeDate ? 'bg-[#CF3A69] text-white' : 'bg-[#FFF9FA] text-[#2B151F]'
                    )}
                  >
                    {day.label}
                  </div>
                  <div className="p-2 space-y-2 flex-1">
                    {dayBookings.map((bk) => (
                      <button
                        key={bk.id}
                        type="button"
                        onClick={() => setActiveOrderId(bk.orderId)}
                        className="w-full p-2.5 rounded-[8px] bg-[#FFF9FA] border border-[#F4D4DE] text-start hover:border-[#CF3A69] transition-colors cursor-pointer"
                      >
                        <div className="text-[11px] font-bold text-[#CF3A69] tabular-nums">
                          {formatTime12h(bk.startTime)}
                        </div>
                        <div className="text-[12px] font-bold text-[#2B151F] truncate">{bk.clientName}</div>
                        <div className="text-[11px] text-[#8E717D] truncate">{bk.serviceName}</div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {view === 'MONTH' && (
        <Card padding="none" className="overflow-hidden">
          <div className="grid grid-cols-7 bg-[#FFF9FA] border-b border-[#F3E8EC] text-center text-[12px] font-bold text-[#5A3F4B] py-2.5">
            {['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-x-reverse divide-y divide-[#F3E8EC]">
            {Array.from({ length: 30 }).map((_, idx) => {
              const dayNum = idx + 1;
              const dateKey = `2026-11-${String(dayNum).padStart(2, '0')}`;
              const dayItems = bookings.filter((b) => b.date === dateKey);
              return (
                <div
                  key={dayNum}
                  onClick={() => {
                    setActiveDate(dateKey);
                    setView('DAY');
                  }}
                  className={cn(
                    'min-h-[96px] p-2 hover:bg-[#FFF9FA] transition-colors cursor-pointer',
                    dateKey === activeDate && 'bg-[#F4D4DE]/20'
                  )}
                >
                  <div className="text-[12px] font-bold text-[#2B151F] tabular-nums mb-1">{dayNum}</div>
                  <div className="space-y-1">
                    {dayItems.slice(0, 2).map((bk) => (
                      <div
                        key={bk.id}
                        className="px-1.5 py-0.5 rounded-[5px] bg-[#D1FAE5] text-[#065F46] text-[10px] font-medium truncate"
                      >
                        {bk.startTime} {bk.clientName}
                      </div>
                    ))}
                    {dayItems.length > 2 && (
                      <div className="text-[10px] text-[#CF3A69] font-bold">+{dayItems.length - 2} أخرى</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <NewOrderModal
        open={newOrderOpen}
        onClose={() => setNewOrderOpen(false)}
        defaultDate={activeDate}
      />
      <BlockedTimeModal
        open={blockedOpen}
        onClose={() => setBlockedOpen(false)}
        defaultDate={activeDate}
      />
      <OrderDetailsModal orderId={activeOrderId} onClose={() => setActiveOrderId(null)} />
    </div>
  );
}
