import { Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar } from '@/src/components/ui/Avatar';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { SEED_REVIEWS } from '@/src/data/reviews';
import { USE_REAL_API } from '@/src/lib/http';

/**
 * Real API mode: there is no reviews backend yet, so no review, rating or count is shown (never invented content).
 * Mock mode keeps the existing demo page unchanged.
 */
export function ReviewsPage() {
  return USE_REAL_API ? <ReviewsComingSoon /> : <MockReviewsPage />;
}

export function ReviewsComingSoon() {
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <Card className="max-w-2xl mx-auto space-y-4 text-center">
        <h1 className="text-[28px] font-bold text-[#2B151F]">آراء العميلات</h1>
        <p className="text-[15px] text-[#5A3F4B] leading-relaxed">
          سيتم عرض التقييمات هنا بعد إتمام الحجوزات في النسخة القادمة. لا توجد تقييمات معروضة حالياً.
        </p>
        <Link to="/booking" className="inline-block">
          <Button variant="primary">احجزي الآن</Button>
        </Link>
      </Card>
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
