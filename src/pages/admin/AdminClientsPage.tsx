import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Crown,
  Download,
  FileSpreadsheet,
  HeartHandshake,
  MapPin,
  Moon,
  Percent,
  Plus,
  RotateCcw,
  Sparkles,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { StatCard } from '@/src/components/charts/StatCard';
import { ClientProfileModal } from '@/src/components/feature/clients/ClientProfileModal';
import { Avatar } from '@/src/components/ui/Avatar';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Checkbox } from '@/src/components/ui/Checkbox';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { RadioGroup } from '@/src/components/ui/RadioGroup';
import { Select } from '@/src/components/ui/Select';
import { DataTable } from '@/src/components/ui/Table';
import { Tabs } from '@/src/components/ui/Tabs';
import { useCities } from '@/src/hooks/useCities';
import { useClients, useCreateClient, useImportClients } from '@/src/hooks/useClients';
import { useDebounce } from '@/src/hooks/useDebounce';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { CLIENT_SEGMENT_META, getClientSegment, type ConcreteClientSegment } from '@/src/lib/constants';
import { formatCurrency, formatNumber } from '@/src/lib/formatters';
import { USE_REAL_API } from '@/src/lib/http';
import { RealClientsPanel } from '@/src/components/feature/clients/RealClientsPanel';
import { cn, exportToCsv } from '@/src/lib/utils';
import { useUiStore } from '@/src/stores/uiStore';
import type { ClientSegmentId } from '@/src/types/api';
import type { Client, ClientTag } from '@/src/types/domain';
import type { TableColumn } from '@/src/types/ui';

const TAG_FILTERS: Array<{ id: string; label: string }> = [
  { id: 'ALL', label: 'الكل' },
  { id: 'VIP', label: 'VIP' },
  { id: 'عميلة مميزة', label: 'عميلة مميزة' },
  { id: 'متكررة', label: 'متكررة' },
  { id: 'باقات', label: 'باقات' },
  { id: 'جديدة', label: 'جديدة' },
];

const AVAILABLE_TAGS: ClientTag[] = ['جديدة', 'عميلة مميزة', 'VIP', 'باقات', 'متكررة', 'تفضل الهدوء'];

const SEGMENT_ORDER: ConcreteClientSegment[] = [
  'CHAMPIONS',
  'LOYAL',
  'POTENTIAL',
  'NEW',
  'AT_RISK',
  'DORMANT',
];

function renderSegmentIcon(seg: ConcreteClientSegment) {
  switch (seg) {
    case 'CHAMPIONS':
      return <Crown className="w-4 h-4" />;
    case 'LOYAL':
      return <HeartHandshake className="w-4 h-4" />;
    case 'POTENTIAL':
      return <Sparkles className="w-4 h-4" />;
    case 'NEW':
      return <UserPlus className="w-4 h-4" />;
    case 'AT_RISK':
      return <AlertTriangle className="w-4 h-4" />;
    case 'DORMANT':
      return <Moon className="w-4 h-4" />;
  }
}

interface ParsedImportRow {
  fullName: string;
  phone: string;
  email?: string;
  cityName?: string;
  address?: string;
  notes?: string;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseClientsCsv(rawText: string): ParsedImportRow[] {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const firstCells = splitCsvLine(lines[0] ?? '').map((c) => c.toLowerCase());
  const looksLikeHeader = firstCells.some(
    (h) =>
      h.includes('اسم') ||
      h.includes('name') ||
      h.includes('جوال') ||
      h.includes('phone')
  );

  const startIdx = looksLikeHeader ? 1 : 0;
  const rows: ParsedImportRow[] = [];

  for (let i = startIdx; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i] ?? '');
    const fullName = (cells[0] ?? '').trim();
    const phone = (cells[1] ?? '').trim();
    if (!fullName || !phone) continue;
    rows.push({
      fullName,
      phone,
      email: cells[2]?.trim() || undefined,
      cityName: cells[3]?.trim() || undefined,
      address: cells[4]?.trim() || undefined,
      notes: cells[5]?.trim() || undefined,
    });
  }
  return rows;
}

/** Batch E: real-API mode shows the real customer directory; mock mode keeps the existing screen unchanged. */
export function AdminClientsPage() {
  if (USE_REAL_API) {
    return (
      <div className="space-y-6 pb-20">
        <h1 className="text-[28px] font-bold text-[#2B151F]">العميلات</h1>
        <RealClientsPanel />
      </div>
    );
  }
  return <MockAdminClientsPage />;
}

function MockAdminClientsPage() {
  const toast = useToast();
  const setNewOrderModalOpen = useUiStore((s) => s.setNewOrderModalOpen);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);
  const [tag, setTag] = useState('ALL');
  const [cityId, setCityId] = useState('ALL');
  const [segment, setSegment] = useState<ClientSegmentId>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [activeClient, setActiveClient] = useState<Client | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Import modal state
  const [importFileName, setImportFileName] = useState('');
  const [importCsvText, setImportCsvText] = useState('');
  const [parsedImportRows, setParsedImportRows] = useState<ParsedImportRow[]>([]);
  const importFileInputRef = useRef<HTMLInputElement>(null);

  // Add client form state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [clientType, setClientType] = useState<'INDIVIDUAL' | 'VIP_GROUP'>('INDIVIDUAL');
  const [selectedTags, setSelectedTags] = useState<ClientTag[]>(['جديدة']);
  const [isSaudi, setIsSaudi] = useState(true);
  const [formCityId, setFormCityId] = useState('city-riyadh');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Full unpaginated client list for accurate KPIs and Segment percentages
  const { data: allClientsData } = useClients({ page: 1, pageSize: 1000 });
  const allClients = allClientsData?.items ?? [];

  const { data, isLoading, isError, refetch } = useClients({
    search: debouncedSearch,
    tag,
    cityId,
    segment,
    page,
    pageSize,
  });
  const { data: citiesData } = useCities();
  const createClient = useCreateClient();
  const importClients = useImportClients();

  const clients = data?.items ?? [];
  const cities = citiesData?.cities ?? [];

  // 4 KPI metrics across full client base
  const totalClientsCount = allClients.length;
  const returningClientsCount = allClients.filter((c) => c.totalOrders >= 2).length;
  const returningRate =
    totalClientsCount > 0
      ? Math.round((returningClientsCount / totalClientsCount) * 1000) / 10
      : 0;
  const totalSpentAll = allClients.reduce((sum, c) => sum + c.totalSpent, 0);
  const avgSpent = totalClientsCount > 0 ? Math.round(totalSpentAll / totalClientsCount) : 0;

  // Segment breakdown counts & percentages
  const segmentCounts = SEGMENT_ORDER.reduce<Record<ConcreteClientSegment, number>>(
    (acc, key) => {
      acc[key] = 0;
      return acc;
    },
    {
      CHAMPIONS: 0,
      LOYAL: 0,
      POTENTIAL: 0,
      NEW: 0,
      AT_RISK: 0,
      DORMANT: 0,
    }
  );
  allClients.forEach((c) => {
    const seg = getClientSegment(c);
    segmentCounts[seg] += 1;
  });

  const resetForm = () => {
    setFirstName('');
    setLastName('');
    setPhone('');
    setEmail('');
    setClientType('INDIVIDUAL');
    setSelectedTags(['جديدة']);
    setIsSaudi(true);
    setFormCityId('city-riyadh');
    setAddress('');
    setNotes('');
  };

  const resetAllFilters = () => {
    setSearch('');
    setTag('ALL');
    setCityId('ALL');
    setSegment('ALL');
    setPage(1);
  };

  const handleCreateClient = async () => {
    if (!firstName.trim() || !phone.trim()) {
      toast.error('يرجى إدخال الاسم الأول ورقم الجوال');
      return;
    }
    const created = await createClient.mutateAsync({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      type: clientType,
      tags: selectedTags,
      isSaudi,
      cityId: formCityId,
      address: address.trim() || 'الرياض',
      notes: notes.trim() || undefined,
    });
    toast.success(`تمت إضافة العميلة ${created.fullName} بنجاح`);
    resetForm();
    setAddOpen(false);
    setActiveClient(created);
  };

  const handleExportClients = async () => {
    try {
      setIsExporting(true);
      const res = await api.getClients({
        search: debouncedSearch,
        tag,
        cityId,
        segment,
        page: 1,
        pageSize: 1000,
      });
      if (res.items.length === 0) {
        toast.info('لا توجد عميلات مطابقات للتصدير');
        return;
      }
      const headers = [
        'الاسم الكامل',
        'رقم الجوال',
        'البريد الإلكتروني',
        'المدينة',
        'العنوان',
        'الشريحة',
        'الوسوم',
        'عدد الطلبات',
        'إجمالي الإنفاق (ر.س)',
        'نقاط الولاء',
        'آخر زيارة',
        'تاريخ التسجيل',
      ];
      const rows = res.items.map((c) => [
        c.fullName,
        c.phone,
        c.email ?? '',
        c.cityName,
        c.address,
        CLIENT_SEGMENT_META[getClientSegment(c)].label,
        c.tags.join('، '),
        c.totalOrders,
        c.totalSpent,
        c.loyaltyPoints,
        c.lastVisit ?? '—',
        c.createdAt,
      ]);
      const todayStamp = new Date().toISOString().slice(0, 10);
      exportToCsv(`clients-${todayStamp}.csv`, headers, rows);
      toast.success(`تم تصدير ${res.items.length} عميلة بصيغة CSV`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadImportTemplate = () => {
    exportToCsv(
      'clients-import-template.csv',
      ['الاسم الكامل', 'رقم الجوال', 'البريد الإلكتروني', 'المدينة', 'العنوان', 'ملاحظات'],
      [
        ['عبير السبيعي', '0551122334', 'abeer@example.sa', 'الرياض', 'حي العليا، شارع التحلية', 'تفضل الجلسات المسائية'],
        ['نجلاء الشمري', '0508877665', 'najla@example.sa', 'جدة', 'حي الزهراء، شارع البترجي', ''],
      ]
    );
    toast.success('تم تحميل نموذج CSV للاستيراد');
  };

  const handleImportFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportCsvText(reader.result);
        setParsedImportRows(parseClientsCsv(reader.result));
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleConfirmImport = async () => {
    if (parsedImportRows.length === 0) {
      toast.error('لا توجد صفوف صالحة للاستيراد (يجب توفر الاسم ورقم الجوال)');
      return;
    }
    const result = await importClients.mutateAsync(parsedImportRows);
    setImportOpen(false);
    setImportFileName('');
    setImportCsvText('');
    setParsedImportRows([]);
    toast.success(
      `تم استيراد ${result.importedCount} عميلة بنجاح`,
      result.skippedCount > 0 ? `تم تخطي ${result.skippedCount} صف مكرر أو غير مكتمل.` : undefined
    );
  };

  const columns: TableColumn<Client>[] = [
    {
      key: 'fullName',
      header: 'العميلة',
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar name={row.fullName} size="sm" />
          <div className="min-w-0">
            <div className="font-bold text-[#2B151F] truncate">{row.fullName}</div>
            <div dir="ltr" className="text-[12px] text-[#8E717D] tabular-nums text-end">
              {row.phone}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'cityName',
      header: 'المدينة',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 text-[13px] text-[#5A3F4B]">
          <MapPin className="w-3.5 h-3.5 text-[#CF3A69]" />
          <span>{row.cityName}</span>
        </span>
      ),
    },
    {
      key: 'segment',
      header: 'الشريحة',
      render: (row) => {
        const meta = CLIENT_SEGMENT_META[getClientSegment(row)];
        return <Badge variant={meta.badgeVariant}>{meta.label}</Badge>;
      },
    },
    {
      key: 'tags',
      header: 'التصنيفات',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {row.tags.slice(0, 2).map((t) => (
            <Badge key={t} variant={t === 'VIP' ? 'rose' : 'neutral'}>
              {t}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'totalOrders',
      header: 'الطلبات',
      align: 'center',
      render: (row) => <span className="font-bold text-[#2B151F] tabular-nums">{row.totalOrders}</span>,
    },
    {
      key: 'totalSpent',
      header: 'إجمالي الإنفاق',
      render: (row) => (
        <span className="font-bold text-[#2B151F] tabular-nums">{formatCurrency(row.totalSpent, false)}</span>
      ),
    },
    {
      key: 'loyaltyPoints',
      header: 'نقاط الولاء',
      render: (row) => (
        <span className="font-bold text-[#CF3A69] tabular-nums">{formatNumber(row.loyaltyPoints)} نقطة</span>
      ),
    },
    {
      key: 'lastVisit',
      header: 'آخر زيارة',
      render: (row) => <span className="text-[12px] text-[#8E717D] tabular-nums">{row.lastVisit ?? '—'}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-[28px] font-bold text-[#2B151F]">العميلات</h1>
            <span className="px-2.5 py-0.5 rounded-[8px] bg-[#F4D4DE]/60 text-[#B02652] text-[13px] font-bold tabular-nums">
              {totalClientsCount}
            </span>
          </div>
          <p className="text-[13px] text-[#5A3F4B] mt-0.5">
            ملفات العميلات، تحليل الشرائح الذكي، سجل الزيارات ونقاط الولاء
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="md"
            iconStart={<Upload className="w-4 h-4" />}
            onClick={() => setImportOpen(true)}
          >
            استيراد
          </Button>
          <Button
            variant="secondary"
            size="md"
            loading={isExporting}
            iconStart={<Download className="w-4 h-4" />}
            onClick={() => {
              void handleExportClients();
            }}
          >
            تصدير
          </Button>
          <Button
            variant="primary"
            size="md"
            iconStart={<Plus className="w-4 h-4" />}
            onClick={() => setAddOpen(true)}
          >
            إضافة عميلة جديدة
          </Button>
        </div>
      </div>

      {/* 4 Performance KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="إجمالي العملاء"
          value={formatNumber(totalClientsCount)}
          trend={9.4}
          trendLabel="قاعدة نشطة"
          icon={<Users className="w-4 h-4" />}
        />
        <StatCard
          label="عملاء عائدون"
          value={formatNumber(returningClientsCount)}
          trend={12.8}
          trendLabel="أكثر من زيارة"
          icon={<UserCheck className="w-4 h-4" />}
        />
        <StatCard
          label="نسبة العائدين %"
          value={`${returningRate}%`}
          trend={4.5}
          trendLabel="معدل الاحتفاظ"
          icon={<Percent className="w-4 h-4" />}
        />
        <StatCard
          label="متوسط الإنفاق"
          value={formatCurrency(avgSpent, false)}
          trend={7.2}
          trendLabel="لكل عميلة"
          icon={<Wallet className="w-4 h-4" />}
        />
      </div>

      {/* Ready Segments Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-[#2B151F]">الشرائح الجاهزة (Segments)</h2>
            <p className="text-[12px] text-[#8E717D]">
              اضغطي على أي شريحة لتصفية الجدول حسب سلوك الزيارات والإنفاق
            </p>
          </div>
          {segment !== 'ALL' && (
            <Button
              variant="ghost"
              size="sm"
              iconStart={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={() => {
                setSegment('ALL');
                setPage(1);
              }}
            >
              عرض كل الشرائح
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {SEGMENT_ORDER.map((segId) => {
            const meta = CLIENT_SEGMENT_META[segId];
            const count = segmentCounts[segId];
            const pct =
              totalClientsCount > 0 ? Math.round((count / totalClientsCount) * 1000) / 10 : 0;
            const active = segment === segId;

            return (
              <button
                key={segId}
                type="button"
                onClick={() => {
                  setSegment((prev) => (prev === segId ? 'ALL' : segId));
                  setPage(1);
                }}
                className={cn(
                  'p-3.5 rounded-[12px] border text-start transition-all duration-150 cursor-pointer flex flex-col justify-between gap-2.5',
                  active
                    ? 'bg-[#FFF9FA] border-[#CF3A69] ring-2 ring-[#CF3A69]/15 shadow-[0_6px_16px_rgba(207,58,105,0.1)]'
                    : 'bg-white border-[#F3E8EC] hover:border-[#E8D5DD]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={cn(
                        'w-7 h-7 rounded-[8px] flex items-center justify-center shrink-0',
                        meta.iconBg,
                        meta.iconColor
                      )}
                    >
                      {renderSegmentIcon(segId)}
                    </span>
                    <span className="text-[13px] font-bold text-[#2B151F] truncate">{meta.label}</span>
                  </div>
                  <span className="text-[13px] font-bold text-[#CF3A69] tabular-nums shrink-0">
                    {pct}%
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[18px] font-bold text-[#2B151F] tabular-nums">{count}</span>
                    <span className="text-[11px] text-[#8E717D] truncate">{meta.description}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#F3E8EC] overflow-hidden">
                    <div
                      className={cn('h-full rounded-full transition-all duration-300', meta.barColor)}
                      style={{ width: `${Math.max(count > 0 ? 8 : 0, Math.min(100, pct))}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters */}
      <Tabs
        variant="pill"
        activeId={tag}
        onChange={(v) => {
          setTag(v);
          setPage(1);
        }}
        items={TAG_FILTERS}
      />

      <div className="p-4 rounded-[12px] bg-white border border-[#F3E8EC] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <Input
          variant="search"
          label="بحث عن عميلة"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          onClear={() => setSearch('')}
          placeholder="الاسم، رقم الجوال، أو البريد الإلكتروني..."
          containerClassName="sm:col-span-2"
        />
        <Select
          label="المدينة"
          value={cityId}
          onChange={(v) => {
            setCityId(v);
            setPage(1);
          }}
          options={[
            { value: 'ALL', label: 'جميع المدن' },
            ...cities.map((c) => ({ value: c.id, label: c.nameAr })),
          ]}
        />
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="md"
            fullWidth
            iconStart={<RotateCcw className="w-4 h-4" />}
            onClick={resetAllFilters}
          >
            إعادة تعيين
          </Button>
        </div>
      </div>

      <DataTable
        data={clients}
        columns={columns}
        getRowId={(r) => r.id}
        loading={isLoading}
        error={isError}
        onRetry={() => void refetch()}
        page={data?.page ?? 1}
        pageSize={pageSize}
        total={data?.total ?? 0}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
        onRowClick={(row) => setActiveClient(row)}
        emptyTitle="لا توجد عميلات مطابقة"
        emptyDescription="جرّبي مسح فلاتر الشريحة أو المدينة أو أضيفي عميلة جديدة."
        emptyActionLabel="إعادة تعيين الفلاتر"
        onEmptyAction={resetAllFilters}
      />

      <ClientProfileModal
        client={activeClient}
        onClose={() => setActiveClient(null)}
        onCreateOrderForClient={() => setNewOrderModalOpen(true)}
      />

      {/* Import Clients Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="استيراد العميلات من ملف CSV"
        subtitle="ارفعي قائمة العميلات لإضافتها مباشرة إلى قاعدة البيانات"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setImportOpen(false)}>
              إلغاء
            </Button>
            <Button
              variant="primary"
              loading={importClients.isPending}
              disabled={parsedImportRows.length === 0}
              onClick={() => {
                void handleConfirmImport();
              }}
            >
              استيراد {parsedImportRows.length > 0 ? `(${parsedImportRows.length})` : ''}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-[13px] text-[#5A3F4B]">
              <FileSpreadsheet className="w-5 h-5 text-[#CF3A69] shrink-0" />
              <span>ترتيب الأعمدة المتوقع: الاسم الكامل، رقم الجوال، البريد، المدينة، العنوان، ملاحظات</span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              iconStart={<Download className="w-3.5 h-3.5" />}
              onClick={handleDownloadImportTemplate}
            >
              تحميل نموذج CSV
            </Button>
          </div>

          <div>
            <input
              ref={importFileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleImportFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importFileInputRef.current?.click()}
              className="w-full py-6 px-4 rounded-[12px] border border-dashed border-[#CF3A69]/45 bg-[#FFF9FA] hover:bg-[#F4D4DE]/20 transition-colors flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
            >
              <Upload className="w-5 h-5 text-[#CF3A69]" />
              <span className="text-[13.5px] font-bold text-[#2B151F]">
                {importFileName || 'اضغطي لاختيار ملف CSV من جهازك'}
              </span>
              <span className="text-[12px] text-[#8E717D]">
                يدعم الترميز العربي UTF-8 ويتم تخطي أرقام الجوال المكررة تلقائياً
              </span>
            </button>
          </div>

          <Textarea
            label="أو الصقي بيانات CSV مباشرة"
            optional
            rows={4}
            value={importCsvText}
            onChange={(e) => {
              setImportCsvText(e.target.value);
              setParsedImportRows(parseClientsCsv(e.target.value));
            }}
            placeholder={'الاسم الكامل,رقم الجوال,البريد الإلكتروني,المدينة,العنوان\nمها السديري,0551239876,maha@example.sa,الرياض,حي النرجس'}
          />

          {parsedImportRows.length > 0 && (
            <div className="border border-[#F3E8EC] rounded-[10px] overflow-hidden">
              <div className="px-3.5 py-2 bg-[#FEFCFD] border-b border-[#F3E8EC] flex items-center justify-between text-[12.5px]">
                <span className="font-bold text-[#2B151F]">معاينة البيانات المستخرجة</span>
                <Badge variant="success">{parsedImportRows.length} عميلة جاهزة للاستيراد</Badge>
              </div>
              <div className="divide-y divide-[#F3E8EC] max-h-44 overflow-y-auto scrollbar-thin">
                {parsedImportRows.slice(0, 5).map((r, idx) => (
                  <div key={`${r.phone}-${idx}`} className="px-3.5 py-2 flex items-center justify-between text-[12.5px]">
                    <div>
                      <span className="font-bold text-[#2B151F]">{r.fullName}</span>
                      {r.cityName && <span className="text-[#8E717D] ms-2">· {r.cityName}</span>}
                    </div>
                    <span dir="ltr" className="text-[#5A3F4B] tabular-nums">
                      {r.phone}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Add Client Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="إضافة عميلة جديدة"
        subtitle="أضيفي بيانات العميلة لحفظ عناوينها ونقاط الولاء"
        size="md"
        hasUnsavedChanges={Boolean(firstName || phone || address)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              إلغاء
            </Button>
            <Button variant="primary" loading={createClient.isPending} onClick={() => void handleCreateClient()}>
              حفظ العميلة
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="الاسم الأول"
              requiredMark
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="مثال: سارة"
            />
            <Input
              label="اسم العائلة"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="مثال: القحطاني"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              variant="phone"
              label="رقم الجوال"
              requiredMark
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0501234567"
            />
            <Input
              variant="email"
              label="البريد الإلكتروني"
              optional
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
          </div>

          <RadioGroup
            label="تصنيف الحساب"
            value={clientType}
            onChange={(val) => setClientType(val === 'VIP_GROUP' ? 'VIP_GROUP' : 'INDIVIDUAL')}
            options={[
              { value: 'INDIVIDUAL', label: 'فردية' },
              { value: 'VIP_GROUP', label: 'عضوية VIP / مجموعة' },
            ]}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="المدينة"
              value={formCityId}
              onChange={setFormCityId}
              options={cities.map((c) => ({ value: c.id, label: c.nameAr }))}
            />
            <Input
              label="العنوان التفصيلي"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="الحي، الشارع..."
            />
          </div>

          <div>
            <div className="mb-2 text-[13px] font-medium text-[#2B151F]">الوسوم</div>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_TAGS.map((t) => {
                const active = selectedTags.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() =>
                      setSelectedTags((prev) =>
                        prev.includes(t) ? prev.filter((item) => item !== t) : [...prev, t]
                      )
                    }
                    className={`px-3 py-1 rounded-[8px] text-[12px] font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#CF3A69] text-white border-[#CF3A69]'
                        : 'bg-white text-[#5A3F4B] border-[#F3E8EC] hover:border-[#CF3A69]/40'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          <Checkbox
            checked={isSaudi}
            onChange={setIsSaudi}
            label="مقيمة داخل المملكة العربية السعودية"
          />

          <Textarea
            label="ملاحظات وتفضيلات الجلسة"
            optional
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="مثال: تفضل زيت اللافندر والإضاءة الهادئة..."
          />
        </div>
      </Modal>
    </div>
  );
}
