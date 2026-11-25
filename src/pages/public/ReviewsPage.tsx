import { Star } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { ReviewStars } from '@/src/components/feature/reviews/ReviewStars';
import { Avatar } from '@/src/components/ui/Avatar';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { SEED_REVIEWS } from '@/src/data/reviews';
import { USE_REAL_API } from '@/src/lib/http';
import { reviewsApi, type PublicReview } from '@/src/lib/realApi';

/**
 * Real API mode: only PUBLISHED reviews from GET /public/reviews (first name only); the average and count are shown
 * only when at least one review exists (never invented content). Mock mode keeps the existing demo page unchanged.
 */
export function ReviewsPage() {
  return USE_REAL_API ? <RealReviewsPage /> : <MockReviewsPage />;
}

/** Average (1 decimal) and count of the listed published reviews; null when there are none. */
export function publishedSummary(reviews: Pick<PublicReview, 'rating'>[]): { average: string; count: number } | null {
  if (reviews.length === 0) return null;
  const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
  return { average: (Math.round(avg * 10) / 10).toFixed(1), count: reviews.length };
}

const fmtDate = (iso: string) => new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium' }).format(new Date(iso));

export function RealReviewsPage() {
  const [params] = useSearchParams();
  const serviceId = params.get('serviceId')?.trim() || undefined;
  const query = useQuery({ queryKey: ['public-reviews', serviceId ?? null], queryFn: () => reviewsApi.published({ serviceId }) });
  const reviews = query.data ?? [];
  const summary = publishedSummary(reviews);
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-bold text-[#2B151F]">آراء العميلات</h1>
          <p className="text-[15px] text-[#5A3F4B] mt-1">تقييمات منشورة من عميلات أتممن جلساتهن ودفعن قيمتها.</p>
        </div>
        {summary && (
          <div className="p-4 rounded-[12px] bg-white border border-[#F3E8EC] flex items-center gap-3">
            <span className="text-[28px] font-bold text-[#CF3A69] tabular-nums">{summary.average}</span>
            <div className="text-[12px] text-[#5A3F4B]">
              <ReviewStars rating={Math.round(Number(summary.average))} />
              <div className="mt-0.5">من {summary.count} {summary.count === 1 ? 'تقييم' : 'تقييمات'}</div>
            </div>
          </div>
        )}
      </div>

      {query.isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true">
          <span className="sr-only">جارٍ تحميل التقييمات</span>
          {[0, 1, 2].map((i) => (
            <Card key={i} className="space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </Card>
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState message="تعذّر تحميل التقييمات." onRetry={() => void query.refetch()} />
      ) : reviews.length === 0 ? (
        <Card className="max-w-2xl mx-auto space-y-4 text-center">
          <p className="text-[15px] text-[#5A3F4B]">لا توجد تقييمات منشورة بعد.</p>
          <Link to="/booking" className="inline-block">
            <Button variant="primary">احجزي الآن</Button>
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {reviews.map((r) => (
            <Card key={r.id} className="flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={r.customerFirstName} size="sm" />
                    <div>
                      <div className="text-[14px] font-bold text-[#2B151F]">{r.customerFirstName}</div>
                      <div className="text-[11px] text-[#8E717D] tabular-nums">{fmtDate(r.createdAt)}</div>
                    </div>
                  </div>
                  <ReviewStars rating={r.rating} />
                </div>
                {r.comment && <p className="text-[14px] text-[#5A3F4B] leading-relaxed whitespace-pre-line">{r.comment}</p>}
              </div>
              {r.serviceNameAr && <div className="pt-3 border-t border-[#F3E8EC] text-[12px] text-[#8E717D]">{r.serviceNameAr}</div>}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function MockReviewsPage() {
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-bold text-[#2B151F]">آراء وتقييمات ضيفاتنا</h1>
          <p className="text-[15px] text-[#5A3F4B] mt-1">تقييمات حقيقية موثقة بعد إتمام الجلسات المنزلية</p>
        </div>
        <div className="p-4 rounded-[12px] bg-white border border-[#F3E8EC] flex items-center gap-3">
          <span className="text-[28px] font-bold text-[#CF3A69] tabular-nums">4.9</span>
          <div className="text-[12px] text-[#5A3F4B]">
            <div className="flex items-center gap-0.5 text-[#F59E0B]">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="w-3.5 h-3.5 fill-current" />
              ))}
            </div>
            <div className="mt-0.5">بناءً على 920+ جلسة مكتملة</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {SEED_REVIEWS.map((rev) => (
          <Card key={rev.id} className="flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Avatar name={rev.clientName} size="sm" />
                  <div>
                    <div className="text-[14px] font-bold text-[#2B151F]">{rev.clientName}</div>
                    <div className="text-[11px] text-[#8E717D] tabular-nums">{rev.createdAt}</div>
                  </div>
                </div>
                <div className="flex items-center gap-0.5 text-[#F59E0B]">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-current" />
                  ))}
                </div>
              </div>
              <p className="text-[14px] text-[#5A3F4B] leading-relaxed">{rev.comment}</p>
            </div>
            <div className="pt-3 border-t border-[#F3E8EC] text-[12px] text-[#8E717D]">
              {rev.serviceName} · الأخصائية {rev.staffName}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
