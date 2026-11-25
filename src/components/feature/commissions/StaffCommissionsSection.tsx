import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/src/components/ui/Badge';
import { Card } from '@/src/components/ui/Card';
import { DatePicker } from '@/src/components/ui/DatePicker';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { formatPrice } from '@/src/lib/pricing';
import { COMMISSION_STATUS_AR, commissionsApi } from '@/src/lib/realApi';
import { myTotals, riyadhMonthRange } from './commissionUtils';
import { TotalsCard } from './RealCommissionsPanel';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
export const STAFF_RECENT_LIMIT = 20;

/**
 * W2-F3 (real API only): the signed-in staff member's own commissions (GET /me/commissions), current month by
 * default. Totals cover the whole range; the list shows the latest 20.
 */
export function StaffCommissionsSection({ now }: { now?: Date }) {
  const [range, setRange] = useState(() => riyadhMonthRange(now));
  const query = useQuery({ queryKey: ['my-commissions', range], queryFn: () => commissionsApi.mine(range) });
  const rows = query.data ?? [];
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-[16px] font-bold text-[#2B151F]">عمولاتي</h2>
        <div className="flex flex-wrap gap-2">
          <DatePicker label="من" value={range.from} max={range.to} onChange={(from) => from && setRange((r) => ({ ...r, from }))} />
          <DatePicker label="إلى" value={range.to} min={range.from} onChange={(to) => to && setRange((r) => ({ ...r, to }))} />
        </div>
      </div>
      {query.isLoading ? (
        <p className="text-[13px] text-[#8E717D]">جارٍ تحميل العمولات…</p>
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <TotalsCard totals={myTotals(rows)} />
          {rows.length === 0 ? (
            <p className="text-[13px] text-[#8E717D]">لا توجد عمولات مسجلة بعد.</p>
          ) : (
            <ul className="divide-y divide-[#F3E8EC] text-[13px]">
              {rows.slice(0, STAFF_RECENT_LIMIT).map((c) => (
                <li key={c.id} className="py-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-mono" dir="ltr">#{c.bookingRef}</span>
                  <span className="tabular-nums" dir="ltr">{c.bookingDate ?? '—'}</span>
                  {c.serviceNameAr && <span>{c.serviceNameAr}</span>}
                  <span className="text-[#8E717D] tabular-nums">الأساس {formatPrice(c.basis)} × {c.rate}%</span>
                  <span className="font-bold tabular-nums">{formatPrice(c.amount)}</span>
                  <Badge variant={COMMISSION_STATUS_AR[c.status].variant}>{COMMISSION_STATUS_AR[c.status].label}</Badge>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}
