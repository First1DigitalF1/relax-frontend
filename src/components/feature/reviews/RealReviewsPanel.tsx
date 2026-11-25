import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { Select } from '@/src/components/ui/Select';
import { useServices } from '@/src/hooks/useServices';
import { useToast } from '@/src/hooks/useToast';
import { REVIEW_STATUS_AR, reviewsApi, type AdminReview, type ReviewStatus } from '@/src/lib/realApi';
import { ReviewStars } from './ReviewStars';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
const fmtDate = (iso: string) => new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium' }).format(new Date(iso));
const shortId = (v: string) => v.slice(-6).toUpperCase();

/** First word of the account name (the panel never needs the full name to moderate). */
export function firstName(name: string | null | undefined): string {
  return (name ?? '').trim().split(/\s+/)[0] || 'عميلة';
}

export function excerpt(text: string | null, max = 120): string {
  if (!text) return '—';
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

type Action = { review: AdminReview; to: 'PUBLISHED' | 'HIDDEN' };

/**
 * W2-F2 (real API only): moderation of customer reviews (GET /reviews, PATCH /reviews/:id/status).
 * Publishing or hiding recomputes the service rating on the server.
 */
export function RealReviewsPanel() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const services = useServices();
  const [status, setStatus] = useState<ReviewStatus | 'ALL'>('PENDING');
  const [serviceId, setServiceId] = useState('ALL');
  const [action, setAction] = useState<Action | null>(null);
  const filters = { status: status === 'ALL' ? undefined : status, serviceId: serviceId === 'ALL' ? undefined : serviceId };
  const query = useQuery({ queryKey: ['real-reviews', filters], queryFn: () => reviewsApi.list(filters) });

  const moderate = useMutation({
    mutationFn: (a: Action) => reviewsApi.setStatus(a.review.id, a.to),
    onSuccess: async (_r, a) => {
      toast.success(a.to === 'PUBLISHED' ? 'تم نشر التقييم' : 'تم إخفاء التقييم');
      setAction(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['real-reviews'] }),
        queryClient.invalidateQueries({ queryKey: ['services'] }),
      ]);
    },
    onError: (e) => {
      toast.error('تعذر تحديث التقييم', errorText(e));
      setAction(null);
      void queryClient.invalidateQueries({ queryKey: ['real-reviews'] });
    },
  });

  const rows = query.data ?? [];
  return (
    <div className="space-y-4">
      <Card padding="compact" className="grid gap-3 md:grid-cols-3 items-end">
        <Select label="الحالة" value={status} onChange={(v) => setStatus(v as ReviewStatus | 'ALL')}
          options={[{ value: 'ALL', label: 'الكل' }, ...(Object.keys(REVIEW_STATUS_AR) as ReviewStatus[]).map((s) => ({ value: s, label: REVIEW_STATUS_AR[s].label }))]} />
        <Select label="الخدمة" value={serviceId} onChange={setServiceId}
          options={[{ value: 'ALL', label: 'كل الخدمات' }, ...(services.data ?? []).map((s) => ({ value: s.id, label: s.nameAr }))]} />
        <p className="text-[12px] text-[#8E717D]">التقييمات الجديدة تبقى بانتظار المراجعة حتى تُنشر. يُحسب تقييم الخدمة من المنشور فقط.</p>
      </Card>

      {query.isLoading ? (
        <LoadingState title="جارٍ تحميل التقييمات" />
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="لا توجد تقييمات" description={status !== 'ALL' || serviceId !== 'ALL' ? 'لا توجد نتائج مطابقة.' : 'ستظهر هنا تقييمات العميلات بعد إتمام الجلسات.'} />
      ) : (
        <Card variant="list" padding="none" className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-[#FDF7F9] text-[#5A3F4B]">
              <tr>
                {['الحجز', 'الخدمة', 'العميلة', 'التقييم', 'التعليق', 'الحالة', 'التاريخ', ''].map((h, i) => (
                  <th key={i} scope="col" className="px-3 py-2 text-start font-bold whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3E8EC]">
              {rows.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="px-3 py-2 font-mono whitespace-nowrap" dir="ltr">#{shortId(r.bookingId)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{r.serviceNameAr ?? '—'}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{firstName(r.customerName)}</td>
                  <td className="px-3 py-2"><ReviewStars rating={r.rating} /></td>
                  <td className="px-3 py-2 min-w-[200px] text-[#5A3F4B]">{excerpt(r.comment)}</td>
                  <td className="px-3 py-2"><Badge variant={REVIEW_STATUS_AR[r.status].variant}>{REVIEW_STATUS_AR[r.status].label}</Badge></td>
                  <td className="px-3 py-2 whitespace-nowrap tabular-nums">{fmtDate(r.createdAt)}</td>
                  <td className="px-3 py-2">
                    <div className="flex gap-1 justify-end">
                      {r.status !== 'PUBLISHED' && (
                        <Button variant="link" size="sm" onClick={() => setAction({ review: r, to: 'PUBLISHED' })}>نشر</Button>
                      )}
                      {r.status !== 'HIDDEN' && (
                        <Button variant="link" size="sm" onClick={() => setAction({ review: r, to: 'HIDDEN' })}>إخفاء</Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <ConfirmDialog
        open={action !== null}
        onClose={() => setAction(null)}
        onConfirm={() => action && moderate.mutate(action)}
        loading={moderate.isPending}
        variant={action?.to === 'HIDDEN' ? 'danger' : 'primary'}
        title={action?.to === 'PUBLISHED' ? 'نشر التقييم' : 'إخفاء التقييم'}
        message={action?.to === 'PUBLISHED'
          ? 'سيظهر التقييم في صفحة الآراء باسم العميلة الأول فقط، ويُحتسب في تقييم الخدمة.'
          : 'لن يظهر التقييم للزوار ولن يُحتسب في تقييم الخدمة.'}
        confirmLabel={action?.to === 'PUBLISHED' ? 'نشر' : 'إخفاء'}
      />
    </div>
  );
}
