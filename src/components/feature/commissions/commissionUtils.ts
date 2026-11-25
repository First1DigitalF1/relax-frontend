import { ApiError } from '@/src/lib/http';
import type { CommissionSummaryRow, MyCommission } from '@/src/lib/realApi';

export interface CommissionTotals {
  earned: number;
  paid: number;
  pending: number;
  count: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Totals across the summary rows, or only one staff member's row when `staffId` is given. */
export function summaryTotals(rows: CommissionSummaryRow[], staffId?: string): CommissionTotals {
  const picked = staffId ? rows.filter((r) => r.staffId === staffId) : rows;
  return picked.reduce(
    (t, r) => ({ earned: round2(t.earned + r.earned), paid: round2(t.paid + r.paid), pending: round2(t.pending + r.pending), count: t.count + r.count }),
    { earned: 0, paid: 0, pending: 0, count: 0 },
  );
}

/** Staff totals from the own list (earned = all, paid = PAID, pending = EARNED). */
export function myTotals(rows: MyCommission[]): CommissionTotals {
  return rows.reduce(
    (t, r) => ({
      earned: round2(t.earned + r.amount),
      paid: round2(t.paid + (r.status === 'PAID' ? r.amount : 0)),
      pending: round2(t.pending + (r.status === 'EARNED' ? r.amount : 0)),
      count: t.count + 1,
    }),
    { earned: 0, paid: 0, pending: 0, count: 0 },
  );
}

/** First and last day of `now`'s month in Asia/Riyadh (YYYY-MM-DD), for the default date range. */
export function riyadhMonthRange(now: Date = new Date()): { from: string; to: string } {
  const [y, m] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit' }).format(now).split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, '0');
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, '0')}` };
}

/** Arabic message for a failed payout. */
export function payErrorMessage(e: unknown): string {
  if (e instanceof ApiError && e.code === 'COMMISSION_ALREADY_PAID') return 'هذه العمولة مدفوعة بالفعل.';
  return 'تعذّر تسجيل الدفع، حاولي مجدداً.';
}

export const fmtDate = (iso: string) => new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium' }).format(new Date(iso));
