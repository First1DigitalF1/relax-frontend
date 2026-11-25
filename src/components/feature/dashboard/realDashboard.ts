import type { RealBooking, RealBookingStatus } from '@/src/lib/realApi';

/**
 * Batch C: pure helpers for the real-API Overview and Calendar. Everything is derived from existing endpoints:
 * GET /bookings (filters: one date, status, branch; at most 200 rows, oldest first), GET /payments (status; at most
 * 200 rows) and GET /staff. There is no date-range, staff filter, aggregate or pagination on those endpoints.
 */
export const LIST_CAP = 200;

/** The backend returned its maximum, so more rows may exist than are shown. */
export const hitsCap = (rows: unknown[] | undefined): boolean => (rows?.length ?? 0) >= LIST_CAP;

/** Local date (YYYY-MM-DD) in Riyadh, the business timezone. */
export function riyadhDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The 7 dates (Sunday to Saturday) of the week containing `date`. */
export function weekDates(date: string): string[] {
  const start = addDays(date, -new Date(`${date}T00:00:00Z`).getUTCDay());
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export const isActiveBooking = (b: RealBooking) => b.status !== 'CANCELLED';

export interface DaySummary {
  total: number;
  byStatus: Record<RealBookingStatus, number>;
  /** Sum of totalPayable for non-cancelled bookings (SAR, VAT-inclusive). */
  bookedValue: number;
  /** Sum of confirmed payments recorded on non-cancelled bookings (SAR). */
  collected: number;
}

export function summarizeBookings(bookings: RealBooking[]): DaySummary {
  const byStatus: Record<RealBookingStatus, number> = { PENDING: 0, CONFIRMED: 0, COMPLETED: 0, CANCELLED: 0, NO_SHOW: 0 };
  let bookedValue = 0;
  let collected = 0;
  for (const b of bookings) {
    byStatus[b.status] += 1;
    if (!isActiveBooking(b)) continue;
    bookedValue += b.pricing.totalPayable;
    collected += b.paidAmount;
  }
  return {
    total: bookings.filter(isActiveBooking).length,
    byStatus,
    bookedValue: Math.round(bookedValue * 100) / 100,
    collected: Math.round(collected * 100) / 100,
  };
}

/** Client-side filters the endpoints do not offer (staff); bookings are sorted by start time. */
export function filterBookings(bookings: RealBooking[], f: { staffId?: string; hideCancelled?: boolean }): RealBooking[] {
  return bookings
    .filter((b) => (!f.staffId || b.staffId === f.staffId) && (!f.hideCancelled || isActiveBooking(b)))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
