import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Textarea } from '@/src/components/ui/Input';
import { useToast } from '@/src/hooks/useToast';
import { ApiError } from '@/src/lib/http';
import { REVIEW_COMMENT_MAX, REVIEW_STATUS_AR, reviewsApi, type CustomerBooking, type MyReview } from '@/src/lib/realApi';
import { ReviewStars, StarRatingInput } from './ReviewStars';

const GENERIC_ERROR = 'تعذّر إرسال التقييم، حاولي مجدداً.';
const REVIEW_ERRORS: Record<string, string> = {
  REVIEW_ALREADY_EXISTS: 'لقد قيّمتِ هذه الجلسة من قبل.',
  REVIEW_BOOKING_NOT_COMPLETED: 'يمكن التقييم بعد إتمام الجلسة ودفع قيمتها.',
  REVIEW_BOOKING_NOT_PAID: 'يمكن التقييم بعد إتمام الجلسة ودفع قيمتها.',
  REVIEW_EDIT_WINDOW_CLOSED: 'انتهت مدة تعديل التقييم (7 أيام).',
  REVIEW_NOT_EDITABLE: 'لا يمكن تعديل تقييم منشور.',
};

/** Arabic message for a failed submit/edit: known review codes, otherwise the generic retry message. */
export function reviewErrorMessage(e: unknown): string {
  return e instanceof ApiError ? REVIEW_ERRORS[e.code] ?? GENERIC_ERROR : GENERIC_ERROR;
}

/** Same rule as the server: COMPLETED and fully PAID. */
export function canReviewBooking(b: Pick<CustomerBooking, 'status' | 'paymentStatus'>): boolean {
  return b.status === 'COMPLETED' && b.paymentStatus === 'PAID';
}

/** What the section shows: the existing review, the form (eligible, no review yet) or nothing. */
export function reviewSectionMode(booking: Pick<CustomerBooking, 'status' | 'paymentStatus'>, review: MyReview | undefined): 'view' | 'form' | 'none' {
  if (review) return 'view';
  return canReviewBooking(booking) ? 'form' : 'none';
}

/**
 * W2-F2 (real API only): the customer's review of a booking, inside the booking details drawer.
 * New reviews are PENDING until an admin publishes them; edits are allowed while the server says `editable`
 * (7 days, not published); an edited hidden review goes back to review.
 */
export function CustomerReviewSection({ booking }: { booking: CustomerBooking }) {
  const query = useQuery({ queryKey: ['my-reviews'], queryFn: reviewsApi.mine });
  const review = query.data?.find((r) => r.bookingId === booking.id);
  const mode = reviewSectionMode(booking, review);
  if (mode === 'none' || query.isLoading) return null;
  if (query.isError) {
    return (
      <p className="text-[13px] text-[#B4232C]">
        تعذّر تحميل التقييم.{' '}
        <Button variant="link" size="sm" onClick={() => void query.refetch()}>إعادة المحاولة</Button>
      </p>
    );
  }
  return (
    <section className="space-y-3" aria-label="تقييم الجلسة">
      <h3 className="text-[14px] font-bold text-[#2B151F]">قيّمي الجلسة</h3>
      {review ? <ReviewView review={review} /> : <ReviewForm bookingId={booking.id} />}
    </section>
  );
}

function ReviewView({ review }: { review: MyReview }) {
  const [editing, setEditing] = useState(false);
  if (editing) return <ReviewForm bookingId={review.bookingId} review={review} onDone={() => setEditing(false)} />;
  const status = REVIEW_STATUS_AR[review.status];
  return (
    <Card padding="compact" className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <ReviewStars rating={review.rating} size="md" />
        <Badge variant={status.variant}>{status.label}</Badge>
      </div>
      {review.comment && <p className="text-[14px] text-[#5A3F4B] leading-relaxed whitespace-pre-line">{review.comment}</p>}
      {review.status === 'HIDDEN' && <p className="text-[12px] text-[#8E717D]">لم يُنشر هذا التقييم. يمكنك تعديله وإرساله للمراجعة مجدداً.</p>}
      {review.status !== 'PUBLISHED' && review.editable && (
        <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>عدّلي التقييم</Button>
      )}
    </Card>
  );
}

function ReviewForm({ bookingId, review, onDone }: { bookingId: string; review?: MyReview; onDone?: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [comment, setComment] = useState(review?.comment ?? '');
  const [error, setError] = useState('');
  const save = useMutation({
    mutationFn: () => {
      const text = comment.trim();
      return review
        ? reviewsApi.update(review.id, { rating, comment: text })
        : reviewsApi.create(bookingId, { rating, ...(text ? { comment: text } : {}) });
    },
    onSuccess: async () => {
      toast.success(review ? 'تم حفظ التعديل وإرساله للمراجعة.' : 'شكراً! تم إرسال تقييمك للمراجعة.');
      await queryClient.invalidateQueries({ queryKey: ['my-reviews'] });
      onDone?.();
    },
    onError: (e) => setError(reviewErrorMessage(e)),
  });
  return (
    <Card padding="compact" className="space-y-3">
      <StarRatingInput value={rating} onChange={setRating} />
      <Textarea
        label="تعليقك"
        optional
        rows={3}
        value={comment}
        maxLength={REVIEW_COMMENT_MAX}
        hint={`${comment.length} / ${REVIEW_COMMENT_MAX}`}
        onChange={(e) => setComment(e.target.value)}
      />
      {error && <p role="alert" className="text-[13px] text-[#B4232C]">{error}</p>}
      <div className="flex gap-2 justify-end">
        {review && <Button variant="secondary" size="sm" onClick={onDone}>إلغاء</Button>}
        <Button variant="primary" size="sm" disabled={rating < 1} loading={save.isPending} onClick={() => { setError(''); save.mutate(); }}>
          {review ? 'حفظ التعديل' : 'إرسال التقييم'}
        </Button>
      </div>
    </Card>
  );
}
