import { useState } from 'react';
import { Clock, Download, Eye, Plus, RotateCcw } from 'lucide-react';
import { OrderDetailsModal } from '@/src/components/feature/orders/OrderDetailsModal';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { Select } from '@/src/components/ui/Select';
import { DataTable } from '@/src/components/ui/Table';
import { Tabs } from '@/src/components/ui/Tabs';
import { useCities } from '@/src/hooks/useCities';
import { useDebounce } from '@/src/hooks/useDebounce';
import { useOrders, useUpdateOrderStatus } from '@/src/hooks/useOrders';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { ORDER_SOURCE_LABELS, ORDER_STATUS_META, PAYMENT_STATUS_META } from '@/src/lib/constants';
import { formatCurrency, formatNumber, formatTime12h } from '@/src/lib/formatters';
import { exportToCsv } from '@/src/lib/utils';
import { useUiStore } from '@/src/stores/uiStore';
import type { OrderAssignedRangeFilter, OrderTimeRangeFilter } from '@/src/types/api';
import type { Order, OrderStatus } from '@/src/types/domain';
import type { TableColumn } from '@/src/types/ui';

const ORDER_STATUS_VALUES: OrderStatus[] = [
  'PENDING',
  'AWAITING_CLIENT',
  'CONFIRMED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
];

function parseOrderTimeRange(val: string): OrderTimeRangeFilter {
  if (
    val === 'TODAY' ||
    val === 'YESTERDAY' ||
    val === 'LAST_7_DAYS' ||
    val === 'LAST_30_DAYS' ||
    val === 'MORNING' ||
    val === 'EVENING' ||
    val === 'CUSTOM'
  ) {
    return val;
  }
  return 'ALL';
}

function parseOrderAssignedRange(val: string): OrderAssignedRangeFilter {
  if (val === 'UNASSIGNED') {
    return 'UNASSIGNED';
  }
  return parseOrderTimeRange(val);
}

function formatOrderTimestamp(iso: string): { date: string; time: string } {
  const date = iso.slice(0, 10);
  const time = formatTime12h(iso.slice(11, 16));
  return { date, time };
}

export function AdminOrdersPage() {
  const toast = useToast();
  const setNewOrderModalOpen = useUiStore((s) => s.setNewOrderModalOpen);

  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [source, setSource] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [paymentStatus, setPaymentStatus] = useState('ALL');
  const [invoiceFilter, setInvoiceFilter] = useState<'ALL' | 'WITH_INVOICE' | 'WITHOUT_INVOICE'>('ALL');
  const [branchId, setBranchId] = useState('ALL');
  const [createdRange, setCreatedRange] = useState<OrderTimeRangeFilter>('ALL');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [assignedRange, setAssignedRange] = useState<OrderAssignedRangeFilter>('ALL');
  const [assignedFrom, setAssignedFrom] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState<'createdAt' | 'assignedAt' | 'total' | 'orderNumber'>('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const { data, isLoading, isError, refetch } = useOrders({
    search: debouncedSearch,
    source,
    status,
    paymentStatus,
    invoiceFilter,
    branchId,
    createdRange,
    createdFrom: createdRange === 'CUSTOM' && createdFrom ? createdFrom : undefined,
    createdTo: createdRange === 'CUSTOM' && createdTo ? createdTo : undefined,
    assignedRange,
    assignedFrom: assignedRange === 'CUSTOM' && assignedFrom ? assignedFrom : undefined,
    assignedTo: assignedRange === 'CUSTOM' && assignedTo ? assignedTo : undefined,
    page,
    pageSize,
    sortBy,
    sortDir,
  });

  const { data: citiesData } = useCities();
  const updateStatus = useUpdateOrderStatus();
  const branches = citiesData?.branches ?? [];
  const orders = data?.items ?? [];

  const handleSort = (key: string) => {
    const valid: Array<'createdAt' | 'assignedAt' | 'total' | 'orderNumber'> = [
      'createdAt',
      'assignedAt',
      'total',
      'orderNumber',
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

  const handleExportOrders = async () => {
    try {
      setIsExporting(true);
      const res = await api.getOrders({
        search: debouncedSearch,
        source,
        status,
        paymentStatus,
        invoiceFilter,
        branchId,
        createdRange,
        createdFrom: createdRange === 'CUSTOM' && createdFrom ? createdFrom : undefined,
        createdTo: createdRange === 'CUSTOM' && createdTo ? createdTo : undefined,
        assignedRange,
        assignedFrom: assignedRange === 'CUSTOM' && assignedFrom ? assignedFrom : undefined,
        assignedTo: assignedRange === 'CUSTOM' && assignedTo ? assignedTo : undefined,
        sortBy,
        sortDir,
        page: 1,
        pageSize: 1000,
      });
      if (res.items.length === 0) {
        toast.info('لا توجد طلبات مطابقة للتصدير');
        return;
      }
      const headers = [
        'رقم الطلب',
        'العميلة',
        'رقم الجوال',
        'مصدر الطلب',
        'الفرع',
        'وقت إنشاء الطلب',
        'وقت إسناد الطلب',
        'حالة الطلب',
        'حالة الدفع',
        'المجموع الفرعي (ر.س)',
        'الخصم (ر.س)',
        'رسوم التوصيل (ر.س)',
        'ضريبة القيمة المضافة (ر.س)',
        'الإجمالي النهائي (ر.س)',
      ];
      const rows = res.items.map((ord) => {
        const created = formatOrderTimestamp(ord.createdAt);
        const assigned = ord.assignedAt ? formatOrderTimestamp(ord.assignedAt) : null;
        return [
          ord.orderNumber,
          ord.clientName,
          ord.clientPhone,
          ORDER_SOURCE_LABELS[ord.source],
          ord.branchName,
          `${created.date} ${created.time}`,
          assigned ? `${assigned.date} ${assigned.time}` : 'غير مسند',
          ORDER_STATUS_META[ord.status].label,
          PAYMENT_STATUS_META[ord.paymentStatus].label,
          ord.subtotal,
          ord.discountAmount,
          ord.deliveryFee,
          ord.vatAmount,
          ord.total,
        ];
      });
      const todayStamp = new Date().toISOString().slice(0, 10);
      exportToCsv(`orders-${todayStamp}.csv`, headers, rows);
      toast.success(`تم تصدير ${res.items.length} طلب بصيغة CSV`);
    } finally {
      setIsExporting(false);
    }
  };

  const columns: TableColumn<Order>[] = [
    {
      key: 'orderNumber',
      header: '#',
      sortable: true,
      render: (row) => (
        <span className="font-bold text-[#CF3A69] tabular-nums">{row.orderNumber}</span>
      ),
    },
    {
      key: 'clientName',
      header: 'العميل',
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
      key: 'source',
      header: 'مصدر الطلب',
      render: (row) => <span className="text-[13px] text-[#5A3F4B]">{ORDER_SOURCE_LABELS[row.source]}</span>,
    },
    {
      key: 'branchName',
      header: 'الفرع',
      render: (row) => <span className="text-[13px] text-[#2B151F]">{row.branchName}</span>,
    },
    {
      key: 'createdAt',
      header: 'وقت إنشاء الطلب',
      sortable: true,
      render: (row) => {
        const ts = formatOrderTimestamp(row.createdAt);
        return (
          <div className="tabular-nums">
            <div className="text-[12.5px] font-medium text-[#2B151F]">
              {ts.date} · {ts.time}
            </div>
            <div className="text-[11px] text-[#8E717D]">{row.createdAtRelative}</div>
          </div>
        );
      },
    },
    {
      key: 'assignedAt',
      header: 'وقت إسناد الطلب',
      sortable: true,
      render: (row) => {
        if (!row.assignedAt) {
          return <Badge variant="warning">غير مسند بعد</Badge>;
        }
        const ts = formatOrderTimestamp(row.assignedAt);
        return (
          <div className="inline-flex items-center gap-1.5 text-[12.5px] text-[#5A3F4B] tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#CF3A69] shrink-0" />
            <span>
              {ts.date} · {ts.time}
            </span>
          </div>
        );
      },
    },
    {
      key: 'total',
      header: 'الإجمالي',
      sortable: true,
      render: (row) => <span className="font-bold text-[#2B151F] tabular-nums">{formatCurrency(row.total)}</span>,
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
    {
      key: 'status',
      header: 'حالة الطلب',
      render: (row) => (
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <select
            aria-label={`تغيير حالة الطلب ${row.orderNumber}`}
            value={row.status}
            onChange={(e) => {
              const matched = ORDER_STATUS_VALUES.find((s) => s === e.target.value);
              if (!matched) return;
              void updateStatus.mutateAsync({ id: row.id, status: matched }).then(() => {
                toast.success(`تم تحديث حالة الطلب ${row.orderNumber}`);
              });
            }}
            className="h-8 px-2.5 rounded-[7px] border border-[#F3E8EC] bg-white text-[12px] font-bold text-[#2B151F] focus:outline-none focus:border-[#CF3A69] cursor-pointer"
          >
            {ORDER_STATUS_VALUES.map((st) => (
              <option key={st} value={st}>
                {ORDER_STATUS_META[st].label}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label="عرض التفاصيل"
            onClick={() => setActiveOrderId(row.id)}
            className="w-8 h-8 rounded-[7px] border border-[#F3E8EC] flex items-center justify-center text-[#5A3F4B] hover:border-[#CF3A69] hover:text-[#CF3A69] cursor-pointer"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const resetAll = () => {
    setSearch('');
    setSource('ALL');
    setStatus('ALL');
    setPaymentStatus('ALL');
    setInvoiceFilter('ALL');
    setBranchId('ALL');
    setCreatedRange('ALL');
    setCreatedFrom('');
    setCreatedTo('');
    setAssignedRange('ALL');
    setAssignedFrom('');
    setAssignedTo('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-[28px] font-bold text-[#2B151F]">الطلبات</h1>
          <span className="px-2.5 py-0.5 rounded-[8px] bg-[#F4D4DE]/60 text-[#B02652] text-[13px] font-bold tabular-nums">
            {formatNumber(data?.total ?? 0)}
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            loading={isExporting}
            iconStart={<Download className="w-4 h-4" />}
            onClick={() => {
              void handleExportOrders();
            }}
          >
            تصدير الطلبات
          </Button>
          <Button
            variant="primary"
            iconStart={<Plus className="w-4 h-4" />}
            onClick={() => setNewOrderModalOpen(true)}
          >
            طلب جديد
          </Button>
        </div>
      </div>

      <Tabs
        activeId={tab}
        onChange={setTab}
        items={[
          { id: 'ALL', label: 'كل الطلبات' },
          { id: 'SETTINGS', label: 'إعدادات الطلبات' },
        ]}
      />

      {tab === 'ALL' ? (
        <>
          <div className="p-4 rounded-[12px] bg-white border border-[#F3E8EC] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
              <Input
                variant="search"
                label="بحث"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                onClear={() => setSearch('')}
                placeholder="رقم الطلب أو اسم العميلة..."
              />
              <Select
                label="مصدر الطلب"
                value={source}
                onChange={(v) => {
                  setSource(v);
                  setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'الكل' },
                  { value: 'STOREFRONT', label: 'المتجر الإلكتروني' },
                  { value: 'WHATSAPP', label: 'واتساب' },
                  { value: 'INSTAGRAM', label: 'إنستغرام' },
                  { value: 'CALL', label: 'مكالمة' },
                  { value: 'ADMIN', label: 'لوحة التحكم' },
                ]}
              />
              <Select
                label="حالة الطلب"
                value={status}
                onChange={(v) => {
                  setStatus(v);
                  setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'الكل' },
                  ...ORDER_STATUS_VALUES.map((st) => ({
                    value: st,
                    label: ORDER_STATUS_META[st].label,
                  })),
                ]}
              />
              <Select
                label="حالة الدفع"
                value={paymentStatus}
                onChange={(v) => {
                  setPaymentStatus(v);
                  setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'الكل' },
                  { value: 'PAID', label: 'مدفوع' },
                  { value: 'PARTIAL', label: 'مدفوع جزئياً' },
                  { value: 'UNPAID', label: 'غير مدفوع' },
                ]}
              />
              <Select
                label="الفاتورة والفرع"
                value={invoiceFilter}
                onChange={(v) => {
                  if (v === 'WITH_INVOICE' || v === 'WITHOUT_INVOICE' || v === 'ALL') {
                    setInvoiceFilter(v);
                    setPage(1);
                  }
                }}
                options={[
                  { value: 'ALL', label: 'جميع الفواتير' },
                  { value: 'WITH_INVOICE', label: 'مفوترة' },
                  { value: 'WITHOUT_INVOICE', label: 'غير مفوترة' },
                ]}
              />
              <div className="flex items-center gap-2">
                <Select
                  label="الفرع"
                  value={branchId}
                  onChange={(v) => {
                    setBranchId(v);
                    setPage(1);
                  }}
                  options={[
                    { value: 'ALL', label: 'كل الفروع' },
                    ...branches.map((b) => ({ value: b.id, label: b.nameAr })),
                  ]}
                />
                <Button variant="secondary" size="md" aria-label="إعادة تعيين" onClick={resetAll}>
                  <RotateCcw className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Order Creation Time & Assignment Time Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-[#F3E8EC]/70 items-end">
              <Select
                label="وقت إنشاء الطلب"
                value={createdRange}
                onChange={(v) => {
                  setCreatedRange(parseOrderTimeRange(v));
                  setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'كل الأوقات' },
                  { value: 'TODAY', label: 'اليوم' },
                  { value: 'YESTERDAY', label: 'أمس' },
                  { value: 'LAST_7_DAYS', label: 'آخر 7 أيام' },
                  { value: 'LAST_30_DAYS', label: 'آخر 30 يوماً' },
                  { value: 'MORNING', label: 'الفترة الصباحية (6 ص - 12 م)' },
                  { value: 'EVENING', label: 'الفترة المسائية (12 م - 12 ص)' },
                  { value: 'CUSTOM', label: 'تاريخ مخصص...' },
                ]}
              />

              <Select
                label="وقت إسناد الطلب"
                value={assignedRange}
                onChange={(v) => {
                  setAssignedRange(parseOrderAssignedRange(v));
                  setPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'كل الأوقات' },
                  { value: 'UNASSIGNED', label: 'غير مسند بعد' },
                  { value: 'TODAY', label: 'أُسند اليوم' },
                  { value: 'YESTERDAY', label: 'أُسند أمس' },
                  { value: 'LAST_7_DAYS', label: 'آخر 7 أيام' },
                  { value: 'MORNING', label: 'إسناد صباحي (6 ص - 12 م)' },
                  { value: 'EVENING', label: 'إسناد مسائي (12 م - 12 ص)' },
                  { value: 'CUSTOM', label: 'تاريخ إسناد مخصص...' },
                ]}
              />

              {createdRange === 'CUSTOM' && (
                <>
                  <Input
                    type="date"
                    label="إنشاء من تاريخ"
                    value={createdFrom}
                    onChange={(e) => {
                      setCreatedFrom(e.target.value);
                      setPage(1);
                    }}
                  />
                  <Input
                    type="date"
                    label="إنشاء إلى تاريخ"
                    value={createdTo}
                    onChange={(e) => {
                      setCreatedTo(e.target.value);
                      setPage(1);
                    }}
                  />
                </>
              )}

              {assignedRange === 'CUSTOM' && (
                <>
                  <Input
                    type="date"
                    label="إسناد من تاريخ"
                    value={assignedFrom}
                    onChange={(e) => {
                      setAssignedFrom(e.target.value);
                      setPage(1);
                    }}
                  />
                  <Input
                    type="date"
                    label="إسناد إلى تاريخ"
                    value={assignedTo}
                    onChange={(e) => {
                      setAssignedTo(e.target.value);
                      setPage(1);
                    }}
                  />
                </>
              )}
            </div>
          </div>

          <DataTable
            data={orders}
            columns={columns}
            getRowId={(r) => r.id}
            loading={isLoading}
            error={isError}
            onRetry={() => void refetch()}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={handleSort}
            page={data?.page ?? 1}
            pageSize={pageSize}
            total={data?.total ?? 0}
            onPageChange={setPage}
            onPageSizeChange={(s) => {
              setPageSize(s);
              setPage(1);
            }}
            onRowClick={(row) => setActiveOrderId(row.id)}
            emptyTitle="لا توجد طلبات مطابقة"
            emptyDescription="جرّبي تعديل فلاتر وقت الإنشاء أو وقت الإسناد أو إعادة تعيين الفلاتر."
            emptyActionLabel="إعادة تعيين الفلاتر"
            onEmptyAction={resetAll}
          />
        </>
      ) : (
        <div className="p-6 rounded-[12px] bg-white border border-[#F3E8EC] space-y-3 max-w-2xl">
          <h2 className="text-[18px] font-bold text-[#2B151F]">إعدادات استقبال الطلبات</h2>
          <p className="text-[14px] text-[#5A3F4B]">
            يتم تأكيد الطلبات المدفوعة إلكترونياً بشكل فوري وإصدار فاتورة ضريبية بنسبة 15% تلقائياً.
          </p>
        </div>
      )}

      <OrderDetailsModal orderId={activeOrderId} onClose={() => setActiveOrderId(null)} />
    </div>
  );
}
