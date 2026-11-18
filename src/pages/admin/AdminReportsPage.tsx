import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Calendar,
  Download,
  FileSpreadsheet,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { LuxuryBarChart } from '@/src/components/charts/BarChart';
import { DonutChart } from '@/src/components/charts/DonutChart';
import { StatCard } from '@/src/components/charts/StatCard';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Select } from '@/src/components/ui/Select';
import { Tabs } from '@/src/components/ui/Tabs';
import { useBookings } from '@/src/hooks/useBookings';
import { useOrders } from '@/src/hooks/useOrders';
import { useServices } from '@/src/hooks/useServices';
import { useToast } from '@/src/hooks/useToast';
import { formatCurrency, formatNumber } from '@/src/lib/formatters';
import { exportToCsv } from '@/src/lib/utils';

type ReportPeriod = 'TODAY' | 'LAST_7_DAYS' | 'THIS_MONTH';
type ComparisonMode = 'PREVIOUS_PERIOD' | 'PREVIOUS_MONTH' | 'NONE';

interface PeriodDataset {
  label: string;
  compareLabelPeriod: string;
  compareLabelMonth: string;
  revenueMultiplier: number;
  bookingsCountOverride: number;
  repeatRate: string;
  repeatTrend: number;
  avgOrderTrend: number;
  revenueTrend: number;
  bookingsTrend: number;
  series: Array<{ label: string; current: number; previous: number; prevMonth: number }>;
  branches: Array<{ name: string; value: number }>;
  payments: Array<{ name: string; value: number; color: string }>;
}

const PERIOD_DATASETS: Record<ReportPeriod, PeriodDataset> = {
  TODAY: {
    label: 'اليوم (17 نوفمبر)',
    compareLabelPeriod: 'عن أمس',
    compareLabelMonth: 'عن نفس اليوم الشهر الماضي',
    revenueMultiplier: 0.18,
    bookingsCountOverride: 14,
    repeatRate: '71%',
    repeatTrend: 4.5,
    avgOrderTrend: 3.2,
    revenueTrend: 14.8,
    bookingsTrend: 12.0,
    series: [
      { label: '09 ص', current: 950, previous: 780, prevMonth: 710 },
      { label: '12 م', current: 1850, previous: 1620, prevMonth: 1490 },
      { label: '03 م', current: 2400, previous: 2050, prevMonth: 1920 },
      { label: '06 م', current: 3650, previous: 3100, prevMonth: 2890 },
      { label: '09 م', current: 3950, previous: 3600, prevMonth: 3250 },
    ],
    branches: [
      { name: 'الرياض - الملقا', value: 4950 },
      { name: 'الرياض - النرجس', value: 3320 },
      { name: 'جدة - الروضة', value: 2780 },
      { name: 'الخبر - الحزام الذهبي', value: 1750 },
    ],
    payments: [
      { name: 'مدى', value: 44, color: '#CF3A69' },
      { name: 'Apple Pay', value: 34, color: '#2B151F' },
      { name: 'نقدي عند الوصول', value: 12, color: '#E5B869' },
      { name: 'تحويل / رابط دفع', value: 10, color: '#B02652' },
    ],
  },
  LAST_7_DAYS: {
    label: 'آخر 7 أيام',
    compareLabelPeriod: 'عن الـ 7 أيام السابقة',
    compareLabelMonth: 'عن نفس الأسبوع الشهر الماضي',
    revenueMultiplier: 1,
    bookingsCountOverride: 78,
    repeatRate: '68%',
    repeatTrend: 6.1,
    avgOrderTrend: 4.8,
    revenueTrend: 16.4,
    bookingsTrend: 11.2,
    series: [
      { label: '10 نوفمبر', current: 6400, previous: 5700, prevMonth: 5200 },
      { label: '11 نوفمبر', current: 7850, previous: 6900, prevMonth: 6450 },
      { label: '12 نوفمبر', current: 7100, previous: 6600, prevMonth: 6150 },
      { label: '13 نوفمبر', current: 9300, previous: 7900, prevMonth: 7400 },
      { label: '14 نوفمبر', current: 11200, previous: 9400, prevMonth: 8800 },
      { label: '15 نوفمبر', current: 10450, previous: 9200, prevMonth: 8700 },
      { label: '16 نوفمبر', current: 12800, previous: 10200, prevMonth: 9650 },
    ],
    branches: [
      { name: 'الرياض - الملقا', value: 28400 },
      { name: 'الرياض - النرجس', value: 19600 },
      { name: 'جدة - الروضة', value: 16200 },
      { name: 'الخبر - الحزام الذهبي', value: 11800 },
    ],
    payments: [
      { name: 'مدى', value: 42, color: '#CF3A69' },
      { name: 'Apple Pay', value: 31, color: '#2B151F' },
      { name: 'نقدي عند الوصول', value: 15, color: '#E5B869' },
      { name: 'تحويل / رابط دفع', value: 12, color: '#B02652' },
    ],
  },
  THIS_MONTH: {
    label: 'هذا الشهر (نوفمبر 2026)',
    compareLabelPeriod: 'عن الشهر الماضي',
    compareLabelMonth: 'عن العام الماضي',
    revenueMultiplier: 3.85,
    bookingsCountOverride: 294,
    repeatRate: '73%',
    repeatTrend: 8.4,
    avgOrderTrend: 7.1,
    revenueTrend: 21.6,
    bookingsTrend: 18.5,
    series: [
      { label: 'الأسبوع 1', current: 46800, previous: 39200, prevMonth: 35400 },
      { label: 'الأسبوع 2', current: 54200, previous: 44600, prevMonth: 41000 },
      { label: 'الأسبوع 3', current: 65100, previous: 53400, prevMonth: 48200 },
      { label: 'الأسبوع 4 (جاري)', current: 41900, previous: 35800, prevMonth: 32600 },
    ],
    branches: [
      { name: 'الرياض - الملقا', value: 98400 },
      { name: 'الرياض - النرجس', value: 68200 },
      { name: 'جدة - الروضة', value: 57600 },
      { name: 'الخبر - الحزام الذهبي', value: 41800 },
    ],
    payments: [
      { name: 'مدى', value: 45, color: '#CF3A69' },
      { name: 'Apple Pay', value: 33, color: '#2B151F' },
      { name: 'نقدي عند الوصول', value: 13, color: '#E5B869' },
      { name: 'تحويل / رابط دفع', value: 9, color: '#B02652' },
    ],
  },
};

const REPORT_TEMPLATES = [
  {
    id: 'rep-sales',
    title: 'تقرير المبيعات التفصيلي',
    description: 'ملخص الطلبات، الضريبة 15%، الخصومات، وصافي الإيرادات حسب الفرع.',
    period: 'يومي / شهري',
  },
  {
    id: 'rep-staff',
    title: 'تقرير أداء وعمولات الأخصائيات',
    description: 'عدد الجلسات المكتملة، متوسط التقييم، ونسبة العمولة المستحقة لكل أخصائية.',
    period: 'شهري',
  },
  {
    id: 'rep-clients',
    title: 'تقرير نمو واحتفاظ العميلات',
    description: 'نسبة العميلات العائدات، العميلات الجدد، ومتوسط قيمة الطلب للعميلة.',
    period: 'ربع سنوي',
  },
  {
    id: 'rep-vat',
    title: 'الإقرار الضريبي (ضريبة القيمة المضافة)',
    description: 'كشف الفواتير الضريبية المصدّرة المتوافقة مع متطلبات الزكاة والضريبة.',
    period: 'شهري / ربع سنوي',
  },
];

export function AdminReportsPage() {
  const toast = useToast();
  const [tab, setTab] = useState('analytics');
  const [period, setPeriod] = useState<ReportPeriod>('LAST_7_DAYS');
  const [compareMode, setCompareMode] = useState<ComparisonMode>('PREVIOUS_PERIOD');

  const { data: ordersData } = useOrders({ pageSize: 100 });
  const { data: bookingsData } = useBookings({ pageSize: 100 });
  const { data: services = [] } = useServices();

  const orders = ordersData?.items ?? [];
  const bookings = bookingsData?.items ?? [];

  const dataset = PERIOD_DATASETS[period];
  const baseRevenue = orders.reduce((s, o) => s + o.total, 0);
  const seriesRevenueSum = dataset.series.reduce((s, p) => s + p.current, 0);
  const totalRevenue =
    period === 'LAST_7_DAYS' && baseRevenue > 0
      ? Math.round(seriesRevenueSum + baseRevenue * 0.15)
      : seriesRevenueSum;

  const previousRevenueSum = dataset.series.reduce(
    (s, p) => s + (compareMode === 'PREVIOUS_MONTH' ? p.prevMonth : p.previous),
    0
  );
  const computedGrowth =
    previousRevenueSum > 0
      ? Math.round(((totalRevenue - previousRevenueSum) / previousRevenueSum) * 1000) / 10
      : dataset.revenueTrend;

  const activeBookingsCount =
    period === 'LAST_7_DAYS'
      ? Math.max(bookings.length, dataset.bookingsCountOverride)
      : dataset.bookingsCountOverride;
  const avgOrder = activeBookingsCount > 0 ? Math.round(totalRevenue / activeBookingsCount) : 0;

  const activeCompareLabel =
    compareMode === 'NONE'
      ? ''
      : compareMode === 'PREVIOUS_MONTH'
        ? dataset.compareLabelMonth
        : dataset.compareLabelPeriod;

  const chartData = useMemo(
    () =>
      dataset.series.map((pt) => ({
        label: pt.label,
        current: pt.current,
        comparison: compareMode === 'PREVIOUS_MONTH' ? pt.prevMonth : pt.previous,
      })),
    [dataset, compareMode]
  );

  const handleExportCsv = (title: string) => {
    exportToCsv(
      `lets-relax-${period.toLowerCase()}-${title}`,
      ['الفترة / النقطة', 'الإيراد الحالي (ر.س)', 'فترة المقارنة (ر.س)', 'الفرق %'],
      chartData.map((row) => {
        const diff =
          row.comparison > 0
            ? Math.round(((row.current - row.comparison) / row.comparison) * 1000) / 10
            : 0;
        return [row.label, row.current, row.comparison, `${diff}%`];
      })
    );
    toast.success(`تم تجهيز وتحميل «${title}» بصيغة CSV`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#2B151F]">التحليلات والتقارير</h1>
          <p className="text-[13px] text-[#5A3F4B] mt-0.5">
            مؤشرات الأداء المالي، مقارنة الفترات الزمنية، توزيع وسائل الدفع، وأداء الفروع والخدمات
          </p>
        </div>

        <Button
          variant="secondary"
          iconStart={<Download className="w-4 h-4" />}
          onClick={() => handleExportCsv('التقرير_الشامل_للأداء')}
        >
          تصدير التقرير CSV
        </Button>
      </div>

      {/* Quick Date Filters + Period Comparison Bar */}
      <Card className="p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[13px] font-bold text-[#2B151F]">النطاق الزمني:</span>
          <div className="inline-flex items-center p-1 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] gap-1">
            {(
              [
                { id: 'TODAY', label: 'اليوم' },
                { id: 'LAST_7_DAYS', label: 'آخر 7 أيام' },
                { id: 'THIS_MONTH', label: 'هذا الشهر' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPeriod(item.id)}
                className={`px-3.5 py-1.5 rounded-[8px] text-[13px] font-bold transition-all cursor-pointer ${
                  period === item.id
                    ? 'bg-[#CF3A69] text-white shadow-sm'
                    : 'text-[#5A3F4B] hover:text-[#2B151F]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <Badge variant="rose">{dataset.label}</Badge>
        </div>

        <div className="flex items-center gap-2.5 min-w-[240px]">
          <ArrowLeftRight className="w-4 h-4 text-[#CF3A69] shrink-0" />
          <Select
            value={compareMode}
            onChange={(val) => {
              if (val === 'PREVIOUS_MONTH' || val === 'NONE' || val === 'PREVIOUS_PERIOD') {
                setCompareMode(val);
              }
            }}
            options={[
              { value: 'PREVIOUS_PERIOD', label: 'مقارنة مع: الفترة السابقة مباشرة' },
              { value: 'PREVIOUS_MONTH', label: 'مقارنة مع: الشهر الماضي' },
              { value: 'NONE', label: 'بدون مقارنة فترات' },
            ]}
          />
        </div>
      </Card>

      <Tabs
        activeId={tab}
        onChange={setTab}
        items={[
          { id: 'analytics', label: 'لوحة التحليلات' },
          { id: 'directory', label: 'دليل التقارير الجاهزة', count: REPORT_TEMPLATES.length },
        ]}
      />

      {tab === 'analytics' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="إجمالي الإيرادات"
              value={formatCurrency(totalRevenue, false)}
              trend={compareMode === 'NONE' ? undefined : computedGrowth}
              trendLabel={activeCompareLabel}
              icon={<TrendingUp className="w-4 h-4" />}
            />
            <StatCard
              label="إجمالي الحجوزات"
              value={formatNumber(activeBookingsCount)}
              trend={compareMode === 'NONE' ? undefined : dataset.bookingsTrend}
              trendLabel={activeCompareLabel}
              icon={<Calendar className="w-4 h-4" />}
            />
            <StatCard
              label="متوسط قيمة الطلب"
              value={formatCurrency(avgOrder, false)}
              trend={compareMode === 'NONE' ? undefined : dataset.avgOrderTrend}
              trendLabel={activeCompareLabel}
              icon={<BarChart3 className="w-4 h-4" />}
            />
            <StatCard
              label="نسبة العميلات المتكررات"
              value={dataset.repeatRate}
              trend={compareMode === 'NONE' ? undefined : dataset.repeatTrend}
              trendLabel="نمو الولاء"
              icon={<Users className="w-4 h-4" />}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-8 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-[16px] font-bold text-[#2B151F]">
                    الإيرادات عبر الزمن {compareMode !== 'NONE' ? 'ومقارنة الفترات' : ''}
                  </h3>
                  <p className="text-[12px] text-[#8E717D]">
                    {dataset.label}
                    {compareMode !== 'NONE' ? ` — مقارنةً بـ (${activeCompareLabel})` : ''}
                  </p>
                </div>

                {compareMode !== 'NONE' && (
                  <div className="flex flex-wrap items-center gap-4 text-[12px]">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#2B151F]">
                      <span className="w-3 h-3 rounded-full bg-[#CF3A69]" />
                      <span>الفترة الحالية ({formatCurrency(totalRevenue, false)})</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#8E717D]">
                      <span className="w-3 h-0.5 border-t-2 border-dashed border-[#8E717D]" />
                      <span>فترة المقارنة ({formatCurrency(previousRevenueSum, false)})</span>
                    </span>
                  </div>
                )}
              </div>

              <div className="h-[275px] w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="reportsRoseCurrent" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#CF3A69" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#CF3A69" stopOpacity={0.01} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F3E8EC" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#8E717D', fontSize: 11 }}
                      axisLine={{ stroke: '#F3E8EC' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: '#8E717D', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#F3E8EC',
                        borderRadius: '10px',
                        boxShadow: '0 12px 32px rgba(43, 21, 31, 0.12)',
                        fontFamily: 'Tajawal, sans-serif',
                        fontSize: '13px',
                      }}
                      formatter={(val, name) => [
                        `${formatNumber(Number(val ?? 0))} ر.س`,
                        name === 'current' ? 'الفترة الحالية' : 'فترة المقارنة',
                      ]}
                    />
                    {compareMode !== 'NONE' && (
                      <Area
                        type="monotone"
                        dataKey="comparison"
                        stroke="#8E717D"
                        strokeWidth={2}
                        strokeDasharray="5 4"
                        fillOpacity={0}
                      />
                    )}
                    <Area
                      type="monotone"
                      dataKey="current"
                      stroke="#CF3A69"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#reportsRoseCurrent)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-4 space-y-4">
              <div>
                <h3 className="text-[16px] font-bold text-[#2B151F]">المبيعات حسب وسيلة الدفع</h3>
                <p className="text-[12px] text-[#8E717D]">توزيع المدفوعات المؤكدة في {dataset.label}</p>
              </div>
              <DonutChart
                data={dataset.payments}
                centerValue="100%"
                centerLabel="المدفوعات"
                height={180}
              />
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-7 space-y-3">
              <div>
                <h3 className="text-[16px] font-bold text-[#2B151F]">الإيرادات حسب الفرع</h3>
                <p className="text-[12px] text-[#8E717D]">مقارنة أداء الفروع بالمملكة ({dataset.label})</p>
              </div>
              <LuxuryBarChart data={dataset.branches} height={240} />
            </Card>

            <Card className="lg:col-span-5 space-y-4">
              <h3 className="text-[16px] font-bold text-[#2B151F]">الخدمات الأعلى دخلاً</h3>
              <div className="divide-y divide-[#F3E8EC]">
                {services.slice(0, 5).map((srv, idx) => (
                  <div key={srv.id} className="py-2.5 flex items-center justify-between gap-3 text-[13px]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-[6px] bg-[#FFF9FA] border border-[#F3E8EC] text-[12px] font-bold text-[#CF3A69] flex items-center justify-center shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <span className="font-medium text-[#2B151F] truncate">{srv.nameAr}</span>
                    </div>
                    <span className="font-bold text-[#2B151F] tabular-nums shrink-0">
                      {formatCurrency(Math.round(srv.price * (18 - idx * 2) * dataset.revenueMultiplier))}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {REPORT_TEMPLATES.map((rep) => (
            <Card key={rep.id} className="flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-[10px] bg-[#F4D4DE]/55 text-[#CF3A69] flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-[16px] font-bold text-[#2B151F]">{rep.title}</h3>
                  <p className="text-[13px] text-[#5A3F4B]">{rep.description}</p>
                  <div className="text-[12px] text-[#8E717D]">الدورية: {rep.period}</div>
                </div>
              </div>
              <div className="flex justify-end pt-2 border-t border-[#F3E8EC]">
                <Button
                  size="sm"
                  variant="secondary"
                  iconStart={<Download className="w-3.5 h-3.5" />}
                  onClick={() => handleExportCsv(rep.title)}
                >
                  تحميل CSV
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
