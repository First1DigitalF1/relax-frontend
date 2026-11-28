import type { RealBlockedPeriod, RealBlockedPeriodInput, TimeOff } from '@/src/lib/realApi';

/** Riyadh is UTC+3 all year (no daylight saving). */
const OFFSET_MS = 3 * 3_600_000;
const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** Start times every 15 minutes; end times also allow "24:00" (end of the day). */
export const START_TIMES = Array.from({ length: 96 }, (_, i) => hhmm(i * 15));
export const END_TIMES = [...START_TIMES.slice(1), '24:00'];

/** The part of a blocked period that falls on one local Riyadh date, as "HH:mm" times; null if it misses that day. */
export function periodOnDate(p: Pick<RealBlockedPeriod, 'startsAt' | 'endsAt'>, date: string): { start: string; end: string; fullDay: boolean } | null {
  const dayStart = Date.parse(`${date}T00:00:00Z`) - OFFSET_MS;
  const from = Math.max(Date.parse(p.startsAt), dayStart);
  const to = Math.min(Date.parse(p.endsAt), dayStart + DAY_MS);
  if (!(to > from)) return null;
  const s = Math.round((from - dayStart) / 60_000);
  const e = Math.round((to - dayStart) / 60_000);
  return { start: hhmm(s), end: hhmm(e), fullDay: s === 0 && e === 1440 };
}

/** Local Riyadh date and "HH:mm" of an instant. */
export function localDateTime(iso: string): { date: string; time: string } {
  const local = new Date(Date.parse(iso) + OFFSET_MS).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

/** Staff time off (LEAVE or BLOCKED) covering one date, with its window when it is a partial day. */
export function timeOffOnDate(t: TimeOff, date: string): { start: string; end: string; fullDay: boolean } | null {
  if (t.cancelled || date < t.startDate || date > t.endDate) return null;
  if (t.startTime && t.endTime) return { start: t.startTime, end: t.endTime, fullDay: false };
  return { start: '00:00', end: '24:00', fullDay: true };
}

export type BlockScope = 'ALL' | 'BRANCH' | 'STAFF';
export interface BlockForm {
  scope: BlockScope;
  branchId: string;
  staffId: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  reason: string;
}
export const emptyBlockForm = (date: string): BlockForm => ({
  scope: 'ALL', branchId: '', staffId: '', startDate: date, startTime: '09:00', endDate: date, endTime: '12:00', reason: '',
});

export type BlockRequest =
  | { kind: 'PERIOD'; body: RealBlockedPeriodInput }
  | { kind: 'STAFF'; staffId: string; body: { kind: 'BLOCKED'; startDate: string; endDate: string; startTime?: string; endTime?: string; reason?: string } };

/**
 * Turns the form into the right API call, or an Arabic error. All branches / one branch → POST /blocked-periods (exact
 * start and end, may span days). One staff member → her existing time off (kind BLOCKED): the backend takes hours on a
 * single day only, so a staff block over several days covers whole days.
 */
export function blockRequest(f: BlockForm): { ok: true; request: BlockRequest } | { ok: false; error: string } {
  if (!f.startDate || !f.endDate) return { ok: false, error: 'حددي تاريخ البداية والنهاية' };
  if (`${f.endDate} ${f.endTime}` <= `${f.startDate} ${f.startTime}`) return { ok: false, error: 'يجب أن تكون النهاية بعد البداية' };
  const reason = f.reason.trim() || undefined;
  if (f.scope === 'STAFF') {
    if (!f.staffId) return { ok: false, error: 'اختاري الأخصائية' };
    const fullDays = f.startTime === '00:00' && f.endTime === '24:00';
    if (f.startDate !== f.endDate && !fullDays) {
      return { ok: false, error: 'حظر أخصائية لعدة أيام يكون لأيام كاملة (من 00:00 إلى 24:00)، أو اختاري يوماً واحداً بساعات محددة' };
    }
    const body = { kind: 'BLOCKED' as const, startDate: f.startDate, endDate: f.endDate, ...(fullDays ? {} : { startTime: f.startTime, endTime: f.endTime }), ...(reason ? { reason } : {}) };
    return { ok: true, request: { kind: 'STAFF', staffId: f.staffId, body } };
  }
  if (f.scope === 'BRANCH' && !f.branchId) return { ok: false, error: 'اختاري الفرع' };
  return {
    ok: true,
    request: {
      kind: 'PERIOD',
      body: { branchId: f.scope === 'BRANCH' ? f.branchId : null, startDate: f.startDate, startTime: f.startTime, endDate: f.endDate, endTime: f.endTime, ...(reason ? { reason } : {}) },
    },
  };
}
