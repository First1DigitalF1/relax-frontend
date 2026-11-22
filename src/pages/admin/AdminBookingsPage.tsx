import { useState } from 'react';
import { Download, MapPin, MapPinOff, Plus, RotateCcw } from 'lucide-react';
import { RealBookingsPanel } from '@/src/components/feature/bookings/RealBookingsPanel';
import { OrderDetailsModal } from '@/src/components/feature/orders/OrderDetailsModal';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { Select } from '@/src/components/ui/Select';
import { DataTable } from '@/src/components/ui/Table';
import { Tabs } from '@/src/components/ui/Tabs';
import { useBookings, useBulkUpdateBookings, useUpdateBookingStatus } from '@/src/hooks/useBookings';
import { useCities } from '@/src/hooks/useCities';
import { useDebounce } from '@/src/hooks/useDebounce';
import { useServices } from '@/src/hooks/useServices';
import { useStaff } from '@/src/hooks/useStaff';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { USE_REAL_API } from '@/src/lib/http';
import { BOOKING_STATUS_META, PAYMENT_STATUS_META } from '@/src/lib/constants';
import { formatTime12h } from '@/src/lib/formatters';
import { exportToCsv } from '@/src/lib/utils';
import { useUiStore } from '@/src/stores/uiStore';
import type { Booking, BookingStatus } from '@/src/types/domain';
import type { TableColumn } from '@/src/types/ui';

const STATUS_VALUES: BookingStatus[] = [
  'PENDING',
  'CONFIRMED',
  'ON_WAY',
  'IN_PROGRESS',
  'COMPLETED',
  'NO_SHOW',
  'CANCELLED',
];

/** P6: real-API mode shows real bookings and manual payments; mock mode keeps the existing screen unchanged. */
export function AdminBookingsPage() {
  if (USE_REAL_API) {
    return (
      <div className="space-y-6 pb-20">
        <h1 className="text-[28px] font-bold text-[#2B151F]">الحجوزات والمدفوعات</h1>
        <RealBookingsPanel />
      </div>
    );
  }
  return <MockAdminBookingsPage />;
}

function MockAdminBookingsPage() {
  const toast = useToast();
  const setNewOrderModalOpen = useUiStore((s) => s.setNewOrderModalOpen);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [status, setStatus] = useState('ALL');
  const [serviceId, setServiceId] = useState('ALL');
  const [staffId, setStaffId] = useState('ALL');
  const [branchId, setBranchId] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState<'date' | 'price' | 'clientName' | 'bookingNumber'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const { data, isLoading, isError, refetch } = useBookings({
    search: debouncedSearch,
    status,
    serviceId,
    staffId,
    branchId,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    page,
    pageSize,
    sortBy,
    sortDir,
  });

  const { data: services = [] } = useServices();
  const { data: staff = [] } = useStaff();
  const { data: citiesData } = useCities();
  const updateStatus = useUpdateBookingStatus();
  const bulkUpdate = useBulkUpdateBookings();

  const branches = citiesData?.branches ?? [];
  const bookings = data?.items ?? [];

  const handleSort = (key: string) => {
    const valid: Array<'date' | 'price' | 'clientName' | 'bookingNumber'> = [
      'date',
      'price',
      'clientName',
      'bookingNumber',
    ];
    const matched = valid.find((v) => v === key);
    if (!matched) return;
    if (sortBy === matched) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(matched);
      setSortDir('desc');
    }
  };

  const handleInlineStatus = async (id: string, nextVal: string) => {
    const matched = STATUS_VALUES.find((s) => s === nextVal);
    if (!matched) return;
    await updateStatus.mutateAsync({ id, status: matched });
    toast.success(`تم تحديث حالة الحجز إلى ${BOOKING_STATUS_META[matched].label}`);
  };

  const handleBulkStatus = async (targetStatus: BookingStatus) => {
    if (selectedIds.length === 0) return;
    const count = await bulkUpdate.mutateAsync({ ids: selectedIds, status: targetStatus });
    setSelectedIds([]);
    toast.success(`تم تحديث ${count} حجوزات إلى ${BOOKING_STATUS_META[targetStatus].label}`);
  };

  const resetFilters = () => {
    setSearch('');
    setStatus('ALL');
    setServiceId('ALL');
    setStaffId('ALL');
    setBranchId('ALL');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const handleExportBookings = async () => {
    try {
      setIsExporting(true);
      const res = await api.getBookings({
        search: debouncedSearch,
        status,
        serviceId,
        staffId,
        branchId,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        sortBy,
        sortDir,
        page: 1,
        pageSize: 1000,
      });
      if (res.items.length === 0) {
        toast.info('لا توجد حجوزات مطابقة للتصدير');
        return;
      }
      const headers = [
        'رقم الحجز',
        'العميلة',
        'رقم الجوال',
        'الأخصائية',
        'الخدمة',
        'الفرع',
        'العنوان',
        'التاريخ',
        'وقت البدء',
        'وقت الانتهاء',
        'توافر الموقع',
        'حالة الحجز',
        'حالة الدفع',
        'السعر (ر.س)',
      ];
      const rows = res.items.map((bk) => [
        bk.bookingNumber,
        bk.clientName,
        bk.clientPhone,
        bk.staffName,
        bk.serviceName,
        bk.branchName,
        bk.address,
        bk.date,
        formatTime12h(bk.startTime),
        formatTime12h(bk.endTime),
        bk.locationSent ? 'تم الإرسال' : 'لم يُرسل',
        BOOKING_STATUS_META[bk.status].label,
        PAYMENT_STATUS_META[bk.paymentStatus].label,
        bk.price,
      ]);
      const todayStamp = new Date().toISOString().slice(0, 10);
      exportToCsv(`bookings-${todayStamp}.csv`, headers, rows);
      toast.success(`تم تصدير ${res.items.length} حجز بصيغة CSV`);
    } finally {
      setIsExporting(false);
    }
  };

  const columns: TableColumn<Booking>[] = [
    {
      key: 'bookingNumber',
      header: 'الحجز',
      sortable: true,
      render: (row) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setActiveOrderId(row.orderId);
          }}
          className="px-2.5 py-1 rounded-[7px] bg-[#DBEAFE]/60 text-[#1E40AF] text-[12px] font-bold tabular-nums hover:bg-[#DBEAFE] transition-colors cursor-pointer"
        >
          رقم الطلب {row.bookingNumber}
        </button>
      ),
    },
    {
      key: 'clientName',
      header: 'العميل',
      sortable: true,
      render: (row) => (
        <div>
          <div className="font-bold text-[#2B151F]">{row.clientName}</div>
          <div dir="ltr" className="text-[12px] text-[#8E717D] tabular-nums text-end">
            {row.clientPhone}
          </div>
        </div>
      ),
    },
    {
      key: 'staffName',
      header: 'مزود الخدمة',
      render: (row) => <span className="text-[#2B151F] font-medium">{row.staffName}</span>,
    },
    {
      key: 'serviceName',
      header: 'الخدمة',
      render: (row) => (
        <div>
          <div className="font-medium text-[#2B151F]">{row.serviceName}</div>
          {row.addonNames.length > 0 && (
            <div className="text-[11px] text-[#CF3A69]">+{row.addonNames.length} إضافات</div>
          )}
        </div>
      ),
    },
    {
      key: 'date',
      header: 'التاريخ',
      sortable: true,
      render: (row) => <span className="tabular-nums text-[13px] text-[#5A3F4B]">{row.date}</span>,
    },
    {
      key: 'time',
      header: 'الوقت',
      render: (row) => (
        <span className="tabular-nums text-[13px] text-[#5A3F4B]">
          {formatTime12h(row.startTime)} - {formatTime12h(row.endTime)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'الحالة',
      render: (row) => (
        <div onClick={(e) => e.stopPropagation()}>
          <select
            aria-label={`تغيير حالة الحجز ${row.bookingNumber}`}
            value={row.status}
            onChange={(e) => void handleInlineStatus(row.id, e.target.value)}
            className="h-8 px-2.5 rounded-[7px] border border-[#F3E8EC] bg-white text-[12px] font-bold text-[#2B151F] focus:outline-none focus:border-[#CF3A69] cursor-pointer"
          >
            {STATUS_VALUES.map((st) => (
              <option key={st} value={st}>
                {BOOKING_STATUS_META[st].label}
              </option>
            ))}
          </select>
        </div>
      ),
    },
    {
      key: 'locationSent',
      header: 'توافر الموقع',
      render: (row) =>
        row.locationSent ? (
          <Badge variant="success" className="gap-1">
            <MapPin className="w-3 h-3" />
            <span>تم الإرسال</span>
          </Badge>
        ) : (
          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <Badge variant="warning" className="gap-1">
              <MapPinOff className="w-3 h-3" />
              <span>لم يُرسل</span>
            </Badge>
            <button
              type="button"
              onClick={() =>
                toast.success(`تم إرسال رابط مشاركة الموقع للعميلة ${row.clientName} عبر واتساب`)
              }
              className="text-[11px] font-bold text-[#CF3A69] hover:text-[#B02652] hover:underline whitespace-nowrap cursor-pointer"
            >
              طلب الموقع
            </button>
          </div>
        ),
    },
    {
      key: 'paymentStatus',
      header: 'حالة الدفع',
      render: (row) => (
        <Badge variant={PAYMENT_STATUS_META[row.paymentStatus].variant}>
          {PAYMENT_STATUS_META[row.paymentStatus].label}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-[28px] font-bold text-[#2B151F]">الحجوزات</h1>
          <span className="px-2.5 py-0.5 rounded-[8px] bg-[#F4D4DE]/60 text-[#B02652] text-[13px] font-bold tabular-nums">
            {data?.total ?? 0}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="md"
            loading={isExporting}
            iconStart={<Download className="w-4 h-4" />}
            onClick={() => {
              void handleExportBookings();
            }}
          >
            تصدير الحجوزات
          </Button>
          <Button
            variant="primary"
            size="md"
            iconStart={<Plus className="w-4 h-4" />}
            onClick={() => setNewOrderModalOpen(true)}
          >
            طلب جديد
          </Button>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <Tabs
        variant="pill"
        activeId={status}
        onChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
        items={[
          { id: 'ALL', label: 'الكل' },
          { id: 'PENDING', label: 'معلق' },
          { id: 'CONFIRMED', label: 'مؤكد' },
          { id: 'ON_WAY', label: 'في الطريق' },
          { id: 'IN_PROGRESS', label: 'قيد التنفيذ' },
          { id: 'COMPLETED', label: 'مكتمل' },
          { id: 'CANCELLED', label: 'ملغى' },
        ]}
      />

      {/* Filter Toolbar */}
      <div className="p-4 rounded-[12px] bg-white border border-[#F3E8EC] space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <Input
            variant="search"
            label="بحث سريع"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            onClear={() => setSearch('')}
            placeholder="اسم العميلة، الجوال، أو رقم الطلب..."
            containerClassName="lg:col-span-2"
          />
          <Select
            label="الخدمة"
            value={serviceId}
            onChange={(v) => {
              setServiceId(v);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'جميع الخدمات' },
              ...services.map((s) => ({ value: s.id, label: s.nameAr })),
            ]}
          />
          <Select
            label="الأخصائية"
            value={staffId}
            onChange={(v) => {
              setStaffId(v);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'جميع الأخصائيات' },
              ...staff.map((st) => ({ value: st.id, label: st.name })),
            ]}
          />
          <Select
            label="الفرع"
            value={branchId}
            onChange={(v) => {
              setBranchId(v);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'جميع الفروع' },
              ...branches.map((b) => ({ value: b.id, label: b.nameAr })),
            ]}
          />
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="md" fullWidth iconStart={<RotateCcw className="w-4 h-4" />} onClick={resetFilters}>
              إعادة تعيين
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1 border-t border-[#F3E8EC]/70">
          <Input
            type="date"
            label="من تاريخ"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
          />
          <Input
            type="date"
            label="إلى تاريخ"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Data Table */}
      <DataTable
        data={bookings}
        columns={columns}
        getRowId={(r) => r.id}
        loading={isLoading}
        error={isError}
        onRetry={() => void refetch()}
        selectable
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        sortBy={sortBy}
        sortDir={sortDir}
        onSortChange={handleSort}
        page={data?.page ?? 1}
        pageSize={pageSize}
        total={data?.total ?? 0}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        onRowClick={(row) => setActiveOrderId(row.orderId)}
        emptyTitle="لا توجد حجوزات مطابقة"
        emptyDescription="جرّبي مسح الفلاتر الحالية أو إنشاء طلب حجز جديد."
        emptyActionLabel="إعادة تعيين الفلاتر"
        onEmptyAction={resetFilters}
      />

      {/* Floating Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-5 inset-x-4 sm:inset-x-auto sm:start-1/2 sm:-translate-x-1/2 z-40 bg-[#2B151F] text-white px-4 py-3 rounded-[14px] shadow-[0_24px_48px_rgba(43,21,31,0.28)] border border-white/10 flex flex-wrap items-center justify-center gap-2.5">
          <span className="text-[13px] font-bold px-2 tabular-nums">
            تم تحديد {selectedIds.length}
          </span>
          <div className="h-5 w-[1px] bg-white/15 hidden sm:block" />
          {(['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'NO_SHOW', 'CANCELLED'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => void handleBulkStatus(st)}
                className="px-3 py-1.5 rounded-[8px] text-[12px] font-medium bg-white/10 hover:bg-[#CF3A69] transition-colors cursor-pointer whitespace-nowrap"
              >
                {BOOKING_STATUS_META[st].label}
              </button>
            )
          )}
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="px-2.5 py-1.5 text-[12px] text-[#B5A0A8] hover:text-white cursor-pointer"
          >
            إلغاء
          </button>
        </div>
      )}

      <OrderDetailsModal orderId={activeOrderId} onClose={() => setActiveOrderId(null)} />
    </div>
  );
}
