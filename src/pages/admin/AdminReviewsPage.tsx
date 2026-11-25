import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquareQuote, Star, TrendingUp, UserCheck } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Avatar } from '@/src/components/ui/Avatar';
import { Badge } from '@/src/components/ui/Badge';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Progress } from '@/src/components/ui/Progress';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Tabs } from '@/src/components/ui/Tabs';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { USE_REAL_API } from '@/src/lib/http';
import { RealReviewsPanel } from '@/src/components/feature/reviews/RealReviewsPanel';
import type { Review } from '@/src/types/domain';

interface SatisfactionPoint {
  dateLabel: string;
  satisfactionPct: number;
  cumulativeAvg: number;
  count: number;
}

/** W2-F2: real API mode moderates real customer reviews; mock mode keeps the existing demo page unchanged. */
export function AdminReviewsPage() {
  if (USE_REAL_API) {
    return (
      <div className="space-y-6 pb-20">
        <div>
          <h1 className="text-[28px] font-bold text-[#2B151F]">آراء العميلات</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">مراجعة تقييمات الجلسات المكتملة ونشرها أو إخفاؤها.</p>
        </div>
        <RealReviewsPanel />
      </div>
    );
  }
  return <MockAdminReviewsPage />;
}

function MockAdminReviewsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [reviewTab, setReviewTab] = useState<'ORDER' | 'PROVIDER'>('ORDER');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const { data: reviews = [], isLoading } = useQuery({
    queryKey: ['reviews'],
    queryFn: () => api.getReviews(),
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Review['status'] }) =>
      api.updateReviewStatus(id, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reviews'] });
    },
  });

  const orderReviews = useMemo(
    () => reviews.filter((r) => (r.reviewType ?? 'ORDER') === 'ORDER'),
    [reviews]
  );
  const providerReviews = useMemo(
    () => reviews.filter((r) => r.reviewType === 'PROVIDER'),
    [reviews]
  );

  const tabReviews = reviewTab === 'ORDER' ? orderReviews : providerReviews;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tabReviews.filter((r) => {
      const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
      const matchesQuery =
        !q ||
        r.clientName.toLowerCase().includes(q) ||
        r.staffName.toLowerCase().includes(q) ||
        r.serviceName.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [tabReviews, statusFilter, search]);

  const avgNum =
    tabReviews.length > 0
      ? tabReviews.reduce((s, r) => s + r.rating, 0) / tabReviews.length
      : 5;
  const avgLabel = avgNum.toFixed(2);
  const overallSatisfactionPct = Math.round((avgNum / 5) * 100);

  // Build cumulative satisfaction trend series sorted chronologically
  const trendData: SatisfactionPoint[] = useMemo(() => {
    const sorted = [...tabReviews].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    let runningSum = 0;
    let runningCount = 0;
    const points: SatisfactionPoint[] = [];

    sorted.forEach((rev) => {
      runningSum += rev.rating;
      runningCount += 1;
      const cumAvg = runningSum / runningCount;
      const pct = Math.round((cumAvg / 5) * 1000) / 10;
      const shortDate = rev.createdAt.slice(5); // MM-DD
      const existingLast = points[points.length - 1];
      if (existingLast && existingLast.dateLabel === shortDate) {
        existingLast.satisfactionPct = pct;
        existingLast.cumulativeAvg = Math.round(cumAvg * 100) / 100;
        existingLast.count = runningCount;
      } else {
        points.push({
          dateLabel: shortDate,
          satisfactionPct: pct,
          cumulativeAvg: Math.round(cumAvg * 100) / 100,
          count: runningCount,
        });
      }
    });
    return points;
  }, [tabReviews]);

  const firstPct = trendData[0]?.satisfactionPct ?? 100;
  const lastPct = trendData[trendData.length - 1]?.satisfactionPct ?? 100;
  const trendDelta = Math.round((lastPct - firstPct) * 10) / 10;

  const toggleVisibility = async (review: Review) => {
    const next: Review['status'] = review.status === 'PUBLISHED' ? 'HIDDEN' : 'PUBLISHED';
    await updateStatusMutation.mutateAsync({ id: review.id, status: next });
    toast.success(next === 'PUBLISHED' ? 'تم نشر التقييم في المتجر' : 'تم إخفاء التقييم من المتجر');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#2B151F]">آراء وتقييمات العميلات</h1>
          <p className="text-[13px] text-[#5A3F4B] mt-0.5">
            متابعة رضا العميلات التراكمي ومراجعة تقييمات الطلبات ومزودات الخدمات
          </p>
        </div>
      </div>

      {/* Separate Primary Tabs: Order Reviews / Provider Reviews */}
      <Tabs
        activeId={reviewTab}
        onChange={(id) => {
          setReviewTab(id === 'PROVIDER' ? 'PROVIDER' : 'ORDER');
          setStatusFilter('ALL');
        }}
        items={[
          { id: 'ORDER', label: 'آراء الطلبات', count: orderReviews.length },
          { id: 'PROVIDER', label: 'آراء مزودات الخدمات', count: providerReviews.length },
        ]}
      />

      {/* Rating Summary & Cumulative Satisfaction Trend Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <Card className="lg:col-span-5 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#F3E8EC]">
            <div>
              <div className="text-[12px] font-medium text-[#8E717D]">
                {reviewTab === 'ORDER' ? 'متوسط تقييم الطلبات' : 'متوسط تقييم مزودات الخدمات'}
              </div>
              <div className="text-[38px] font-bold text-[#2B151F] leading-tight tabular-nums mt-1">
                {avgLabel}
                <span className="text-[15px] font-medium text-[#8E717D]"> / 5.0</span>
              </div>
              <div className="text-[12px] text-[#8E717D] tabular-nums">
                بناءً على {tabReviews.length} تقييم موثق
              </div>
            </div>
            <div className="text-end">
              <div className="flex items-center justify-end gap-0.5 mb-1.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`w-4 h-4 ${
                      i < Math.round(avgNum)
                        ? 'text-[#F59E0B] fill-[#F59E0B]'
                        : 'text-[#E8D5DD]'
                    }`}
                  />
                ))}
              </div>
              <Badge variant="success" className="tabular-nums">
                نسبة الرضا {overallSatisfactionPct}%
              </Badge>
            </div>
          </div>

          <div className="space-y-2.5">
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = tabReviews.filter((r) => r.rating === stars).length;
              const pct = tabReviews.length > 0 ? Math.round((count / tabReviews.length) * 100) : 0;
              return (
                <div key={stars} className="flex items-center gap-3 text-[13px]">
                  <span className="w-12 text-[#5A3F4B] font-medium tabular-nums">{stars} نجوم</span>
                  <Progress value={pct} className="flex-1" />
                  <span className="w-10 text-end text-[#8E717D] tabular-nums">{pct}%</span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="lg:col-span-7 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#CF3A69]" />
                <h2 className="text-[15px] font-bold text-[#2B151F]">اتجاه الرضا التراكمي</h2>
              </div>
              <p className="text-[12px] text-[#8E717D] mt-0.5">
                تطور نسبة الرضا التراكمية للعميلات عبر التقييمات المتتالية
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[20px] font-bold text-[#CF3A69] tabular-nums">{lastPct}%</span>
              <Badge variant={trendDelta >= 0 ? 'success' : 'warning'} className="tabular-nums">
                {trendDelta >= 0 ? `+${trendDelta}%` : `${trendDelta}%`}
              </Badge>
            </div>
          </div>

          <div className="h-[220px] w-full" dir="ltr">
            {trendData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-[13px] text-[#8E717D]">
                لا توجد بيانات كافية لرسم الاتجاه التراكمي
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="satisfactionGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#CF3A69" stopOpacity={0.24} />
                      <stop offset="95%" stopColor="#CF3A69" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F3E8EC" vertical={false} />
                  <XAxis
                    dataKey="dateLabel"
                    tick={{ fill: '#8E717D', fontSize: 11 }}
                    axisLine={{ stroke: '#F3E8EC' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[60, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#8E717D', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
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
                    formatter={(val) => [`${String(val ?? 0)}%`, 'الرضا التراكمي']}
                    labelFormatter={(label) => `التاريخ: ${String(label)}`}
                  />
                  <Area
                    type="monotone"
                    dataKey="satisfactionPct"
                    stroke="#CF3A69"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#CF3A69', strokeWidth: 2, stroke: '#FFFFFF' }}
                    activeDot={{ r: 6, fill: '#B02652' }}
                    fillOpacity={1}
                    fill="url(#satisfactionGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          variant="pill"
          activeId={statusFilter}
          onChange={setStatusFilter}
          items={[
            { id: 'ALL', label: 'الكل', count: tabReviews.length },
            {
              id: 'PUBLISHED',
              label: 'منشور',
              count: tabReviews.filter((r) => r.status === 'PUBLISHED').length,
            },
            {
              id: 'PENDING',
              label: 'قيد المراجعة',
              count: tabReviews.filter((r) => r.status === 'PENDING').length,
            },
            {
              id: 'HIDDEN',
              label: 'مخفي',
              count: tabReviews.filter((r) => r.status === 'HIDDEN').length,
            },
          ]}
        />

        <div className="w-full sm:w-72">
          <Input
            variant="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onClear={() => setSearch('')}
            placeholder={
              reviewTab === 'ORDER'
                ? 'بحث باسم العميلة أو الخدمة...'
                : 'بحث باسم العميلة أو الأخصائية...'
            }
          />
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-48 w-full rounded-[12px]" />
      ) : filtered.length === 0 ? (
        <Card className="py-12 text-center text-[13px] text-[#8E717D]">
          لا توجد تقييمات مطابقة للفلتر المحدد.
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((rev) => (
            <Card key={rev.id} className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar name={rev.clientName} size="sm" />
                  <div>
                    <div className="text-[14px] font-bold text-[#2B151F]">{rev.clientName}</div>
                    <div className="text-[12px] text-[#8E717D] tabular-nums">
                      {rev.orderNumber} · {rev.createdAt}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge variant={rev.reviewType === 'PROVIDER' ? 'rose' : 'info'}>
                    {rev.reviewType === 'PROVIDER' ? 'تقييم مزودة' : 'تقييم طلب'}
                  </Badge>
                  <Badge
                    variant={
                      rev.status === 'PUBLISHED'
                        ? 'success'
                        : rev.status === 'PENDING'
                          ? 'warning'
                          : 'neutral'
                    }
                  >
                    {rev.status === 'PUBLISHED'
                      ? 'منشور'
                      : rev.status === 'PENDING'
                        ? 'قيد المراجعة'
                        : 'مخفي'}
                  </Badge>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Star
                    key={idx}
                    className={`w-4 h-4 ${
                      idx < rev.rating ? 'text-[#F59E0B] fill-[#F59E0B]' : 'text-[#E8D5DD]'
                    }`}
                  />
                ))}
              </div>

              <p className="text-[14px] text-[#2B151F] leading-relaxed flex items-start gap-2">
                <MessageSquareQuote className="w-4 h-4 text-[#CF3A69] shrink-0 mt-1" />
                <span>{rev.comment}</span>
              </p>

              <div className="pt-2 border-t border-[#F3E8EC] flex items-center justify-between text-[12px] text-[#8E717D]">
                <span className="inline-flex items-center gap-1.5">
                  {rev.reviewType === 'PROVIDER' && (
                    <UserCheck className="w-3.5 h-3.5 text-[#CF3A69]" />
                  )}
                  <span>
                    {rev.serviceName} · الأخصائية <strong className="text-[#2B151F]">{rev.staffName}</strong>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void toggleVisibility(rev);
                  }}
                  className="text-[#CF3A69] font-bold hover:underline cursor-pointer"
                >
                  {rev.status === 'PUBLISHED' ? 'إخفاء' : 'نشر في المتجر'}
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
