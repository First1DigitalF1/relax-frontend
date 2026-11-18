/**
 * Branch business hours: structured editor state <-> the two display strings stored on the branch
 * (`workingHoursSummaryAr` / `workingHoursSummaryEn`).
 *
 * Generated grammar (also the format of the existing seed/mock data):
 *   group  := DAYS ": " (TIME " - " TIME | "مغلق" | "Closed")
 *   DAYS   := DAY | DAY " - " DAY            (consecutive days, week order Sat..Fri)
 *   TIME   := H ":" MM " " ("ص" | "م" | "AM" | "PM")   (12h, no leading zero on the hour)
 *   groups joined with "، " (Arabic) or ", " (English). Days not mentioned are closed.
 */

export const WEEK_DAYS = [
  { key: 'SAT', ar: 'السبت', en: 'Sat' },
  { key: 'SUN', ar: 'الأحد', en: 'Sun' },
  { key: 'MON', ar: 'الاثنين', en: 'Mon' },
  { key: 'TUE', ar: 'الثلاثاء', en: 'Tue' },
  { key: 'WED', ar: 'الأربعاء', en: 'Wed' },
  { key: 'THU', ar: 'الخميس', en: 'Thu' },
  { key: 'FRI', ar: 'الجمعة', en: 'Fri' },
] as const;

export type DayKey = (typeof WEEK_DAYS)[number]['key'];

export interface DayHours {
  open: boolean;
  /** "HH:mm", 24h */
  from: string;
  /** "HH:mm", 24h; must be after `from` (no overnight) */
  to: string;
}

export interface BusinessHoursValue {
  /** Off = no hours saved (both strings null). */
  enabled: boolean;
  days: Record<DayKey, DayHours>;
}

/** "00:00" .. "23:30" every 30 minutes. */
export const TIME_VALUES: string[] = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2);
  return `${String(h).padStart(2, '0')}:${i % 2 === 0 ? '00' : '30'}`;
});

/** "09:00" -> "9:00 ص" (ar) / "9:00 AM" (en). Midnight 12:00 ص/AM, noon 12:00 م/PM. */
export function formatTime12h(value: string, lang: 'ar' | 'en'): string {
  const [hStr = '0', m = '00'] = value.split(':');
  const h = Number(hStr);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const isAm = h < 12;
  const suffix = lang === 'ar' ? (isAm ? 'ص' : 'م') : isAm ? 'AM' : 'PM';
  return `${h12}:${m} ${suffix}`;
}

export function defaultBusinessHours(): BusinessHoursValue {
  const days = {} as Record<DayKey, DayHours>;
  for (const d of WEEK_DAYS) days[d.key] = { open: d.key !== 'FRI', from: '09:00', to: '23:00' };
  return { enabled: true, days };
}

function sameState(a: DayHours, b: DayHours): boolean {
  if (!a.open && !b.open) return true;
  return a.open && b.open && a.from === b.from && a.to === b.to;
}

/** Builds both summary strings, or nulls when hours are switched off. */
export function formatHoursSummary(value: BusinessHoursValue): { ar: string | null; en: string | null } {
  if (!value.enabled) return { ar: null, en: null };
  const groups: { start: number; end: number; state: DayHours }[] = [];
  WEEK_DAYS.forEach((d, i) => {
    const state = value.days[d.key];
    const last = groups[groups.length - 1];
    if (last && sameState(last.state, state)) last.end = i;
    else groups.push({ start: i, end: i, state });
  });
  const render = (lang: 'ar' | 'en') =>
    groups
      .map(({ start, end, state }) => {
        const first = WEEK_DAYS[start]![lang];
        const days = start === end ? first : `${first} - ${WEEK_DAYS[end]![lang]}`;
        const hours = state.open
          ? `${formatTime12h(state.from, lang)} - ${formatTime12h(state.to, lang)}`
          : lang === 'ar'
            ? 'مغلق'
            : 'Closed';
        return `${days}: ${hours}`;
      })
      .join(lang === 'ar' ? '، ' : ', ');
  return { ar: render('ar'), en: render('en') };
}

/** Per-day Arabic error for open days whose closing time is not after the opening time. */
export function validateBusinessHours(value: BusinessHoursValue): Partial<Record<DayKey, string>> {
  if (!value.enabled) return {};
  const errors: Partial<Record<DayKey, string>> = {};
  for (const d of WEEK_DAYS) {
    const day = value.days[d.key];
    if (day.open && day.to <= day.from) errors[d.key] = 'يجب أن يكون وقت الإغلاق بعد وقت الفتح (في نفس اليوم)';
  }
  return errors;
}

const TIME_RE = '(\\d{1,2}):(\\d{2}) (ص|م|AM|PM)';
const GROUP_RE = new RegExp(`^(.+?)(?: - (.+?))?: (?:${TIME_RE} - ${TIME_RE}|(مغلق|Closed))$`);

function dayIndex(name: string): number {
  return WEEK_DAYS.findIndex((d) => d.ar === name || d.en === name);
}

/** "9:00 ص" parts -> "09:00", or null if not on the 30-minute grid. */
function to24h(hStr: string, mStr: string, suffix: string): string | null {
  const h12 = Number(hStr);
  if (h12 < 1 || h12 > 12 || (mStr !== '00' && mStr !== '30')) return null;
  const pm = suffix === 'م' || suffix === 'PM';
  const h = (h12 % 12) + (pm ? 12 : 0);
  return `${String(h).padStart(2, '0')}:${mStr}`;
}

function parseOne(text: string): Record<DayKey, DayHours> | null {
  const segments = text.split(/،|,/).map((s) => s.trim()).filter(Boolean);
  if (segments.length === 0) return null;
  const days = {} as Record<DayKey, DayHours>;
  const seen = new Set<number>();
  for (const seg of segments) {
    const m = GROUP_RE.exec(seg);
    if (!m) return null;
    const [, startName = '', endName, fh, fm, fs, th, tm, ts, closed] = m;
    const start = dayIndex(startName.trim());
    const end = endName ? dayIndex(endName.trim()) : start;
    if (start < 0 || end < 0 || end < start) return null;
    let state: DayHours;
    if (closed) {
      state = { open: false, from: '09:00', to: '23:00' };
    } else {
      const from = to24h(fh!, fm!, fs!);
      const to = to24h(th!, tm!, ts!);
      if (!from || !to) return null;
      state = { open: true, from, to };
    }
    for (let i = start; i <= end; i += 1) {
      if (seen.has(i)) return null;
      seen.add(i);
      days[WEEK_DAYS[i]!.key] = { ...state };
    }
  }
  // Days not mentioned are closed (e.g. "السبت - الخميس: ..." means Friday is closed).
  for (const d of WEEK_DAYS) days[d.key] ??= { open: false, from: '09:00', to: '23:00' };
  return days;
}

/**
 * Prefill for the edit form. Parses Arabic first, then English.
 * - No saved text: switched off.
 * - Unrecognised text: defaults, plus `unparsedText` so the UI can show what will be overwritten.
 */
export function parseHoursSummary(
  ar: string | null | undefined,
  en: string | null | undefined
): { value: BusinessHoursValue; unparsedText?: string } {
  const arText = ar?.trim() ?? '';
  const enText = en?.trim() ?? '';
  if (!arText && !enText) return { value: { ...defaultBusinessHours(), enabled: false } };
  const days = (arText && parseOne(arText)) || (enText && parseOne(enText)) || null;
  if (days) return { value: { enabled: true, days } };
  return { value: defaultBusinessHours(), unparsedText: arText || enText };
}
