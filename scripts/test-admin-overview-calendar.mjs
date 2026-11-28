// Batch C: admin Overview and Calendar on the real API (GET /bookings by date / status / branch, GET /payments,
// GET /staff). Checks the date and summary helpers, the screens rendered from API data (no mock data in real mode),
// day and week calendar views, and an unchanged mock mode. No network, no DB, no files written.
//   npm run test:admin-overview-calendar  (or node scripts/test-admin-overview-calendar.mjs)
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.window ??= { localStorage: globalThis.localStorage, addEventListener() {}, removeEventListener() {} };
const calls = [];
globalThis.fetch = async (url, init = {}) => {
  calls.push(`${init.method} ${url}`);
  return { ok: true, status: 200, json: async () => [] };
};

async function startVite(realApi) {
  process.env.VITE_USE_REAL_API = realApi ? 'true' : 'false';
  process.env.VITE_API_URL = 'http://api.test/api/v1';
  return createServer({
    root,
    configFile: path.join(root, 'vite.config.ts'),
    envDir: mkdtempSync(path.join(tmpdir(), 'relax-env-')),
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
  });
}

let passed = 0;
let failed = 0;
const t = async (name, fn) => {
  calls.length = 0;
  try { await fn(); passed++; console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e?.stack ?? e}`); }
};

const React = (await import('react')).default;
const { renderToString } = await import('react-dom/server');
const { MemoryRouter } = await import('react-router-dom');
const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
const h = React.createElement;
function render(Component, cache = [], props = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  for (const [key, value] of cache) qc.setQueryData(key, value);
  return renderToString(h(QueryClientProvider, { client: qc }, h(MemoryRouter, null, h(Component, props)))).replaceAll('<!-- -->', '');
}

const DAY = '2026-12-01'; // Tuesday
const booking = (over) => ({
  id: 'bk-1', status: 'CONFIRMED', date: DAY, startTime: '10:00', endTime: '11:00', startsAt: `${DAY}T07:00:00.000Z`, endsAt: `${DAY}T08:00:00.000Z`,
  durationMinutes: 60, serviceId: 'srv-1', serviceNameAr: 'مساج استرخائي', branchId: 'br-1', addons: [],
  pricing: { discountableAmount: 190, discountAmount: 0, discountSource: null, deliveryFee: 25, vatRate: 0.15, vatAmount: 28.04, totalPayable: 215 },
  customerNotes: null, cancelledAt: null, cancellationFeePercent: null, paymentStatus: 'UNPAID', paidAmount: 0, createdAt: '2026-11-20T08:00:00.000Z',
  customerId: 'cust-1', staffId: 'st-1', cancelledByUserId: null, cancellationReason: null, customer: { name: 'نورة الحقيقية', email: null, phone: null },
  ...over,
});
const dayBookings = [
  booking({ id: 'bk-2', status: 'PENDING', startTime: '12:00', endTime: '13:00', startsAt: `${DAY}T09:00:00.000Z`, staffId: 'st-2', customer: { name: 'سارة', email: null, phone: null } }),
  booking({ id: 'bk-1', paidAmount: 100, paymentStatus: 'PARTIALLY_PAID' }),
  booking({ id: 'bk-3', status: 'CANCELLED', startTime: '15:00', endTime: '16:00', startsAt: `${DAY}T12:00:00.000Z`, serviceNameAr: 'حجز ملغي', paidAmount: 50 }),
];
const staff = [
  { id: 'st-1', nameAr: 'ريم', active: true },
  { id: 'st-2', nameAr: 'هند', active: true },
  { id: 'st-3', nameAr: 'موقوفة', active: false },
];
const pendingPayment = { id: 'pay-1', bookingId: 'bk-1', method: 'CASH', amount: 115, status: 'PENDING' };
const MOCK_OVERVIEW = 'متابعة جدول الأخصائيات والمبيعات الفورية';

console.log('Real API mode');
{
  const server = await startVite(true);
  const mod = (p) => server.ssrLoadModule(p);
  const d = await mod('/src/components/feature/dashboard/realDashboard.ts');
  const { RealOverviewPanel } = await mod('/src/components/feature/dashboard/RealOverviewPanel.tsx');
  const { RealCalendarPanel, calendarDates } = await mod('/src/components/feature/calendar/RealCalendarPanel.tsx');
  const { AdminOverviewPage } = await mod('/src/pages/admin/AdminOverviewPage.tsx');
  const { AdminCalendarPage } = await mod('/src/pages/admin/AdminCalendarPage.tsx');

  await t('dates: Riyadh "today", day stepping across months, Sunday-to-Saturday weeks, day/week views', () => {
    assert.equal(d.riyadhDate(new Date('2026-11-24T22:30:00Z')), '2026-11-25', 'Riyadh is UTC+3');
    assert.equal(d.riyadhDate(new Date('2026-11-24T20:59:00Z')), '2026-11-24');
    assert.equal(d.addDays('2026-11-30', 1), '2026-12-01');
    assert.equal(d.addDays('2026-12-01', -7), '2026-11-24');
    assert.deepEqual(d.weekDates('2026-11-25'), ['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28']);
    assert.deepEqual(d.weekDates('2026-11-22')[0], '2026-11-22', 'Sunday starts its own week');
    assert.deepEqual(calendarDates('DAY', DAY), [DAY]);
    assert.equal(calendarDates('WEEK', DAY).length, 7);
  });

  await t('summary: counts by status, booked value and collected exclude cancelled bookings; 200-row cap detected', () => {
    const s = d.summarizeBookings(dayBookings);
    assert.equal(s.total, 2);
    assert.deepEqual(s.byStatus, { PENDING: 1, CONFIRMED: 1, COMPLETED: 0, CANCELLED: 1, NO_SHOW: 0 });
    assert.equal(s.bookedValue, 430);
    assert.equal(s.collected, 100);
    assert.equal(d.hitsCap(Array(199)), false);
    assert.equal(d.hitsCap(Array(200)), true);
  });

  await t('calendar filters: staff (in the browser), hide cancelled, sorted by start time', () => {
    assert.deepEqual(d.filterBookings(dayBookings, {}).map((b) => b.id), ['bk-1', 'bk-2', 'bk-3']);
    assert.deepEqual(d.filterBookings(dayBookings, { hideCancelled: true }).map((b) => b.id), ['bk-1', 'bk-2']);
    assert.deepEqual(d.filterBookings(dayBookings, { staffId: 'st-2' }).map((b) => b.id), ['bk-2']);
  });

  await t('overview: real metrics and today\'s schedule from the API, no mock content', () => {
    const html = render(RealOverviewPanel, [
      [['real-bookings', { date: DAY }], dayBookings],
      [['real-bookings', { status: 'PENDING' }], [dayBookings[0]]],
      [['real-payments', { status: 'PENDING' }], [pendingPayment]],
      [['real-staff'], staff],
    ], { today: DAY });
    for (const text of ['حجوزات اليوم', 'بانتظار التأكيد', 'مدفوعات بانتظار المراجعة', 'أخصائيات فعّالات', 'من 3', 'نورة الحقيقية', 'ريم', 'هند',
      'مساج استرخائي', '10:00–11:00', 'إدارة الحجوزات', 'مواعيد اليوم']) {
      assert.ok(html.includes(text), text);
    }
    assert.match(html, />2</, 'two non-cancelled bookings today; two active staff');
    assert.ok(html.includes('115'), 'pending payment amount');
    assert.ok(html.includes('430') && html.includes('100'), 'booked value and collected');
    assert.ok(!html.includes(MOCK_OVERVIEW), 'no mock overview');
  });

  await t('overview: a full page of 200 shows "+" and a cap warning; loading state before data', () => {
    const many = Array.from({ length: 200 }, (_, i) => booking({ id: `bk-${i}` }));
    const html = render(RealOverviewPanel, [
      [['real-bookings', { date: DAY }], many],
      [['real-bookings', { status: 'PENDING' }], []],
      [['real-payments', { status: 'PENDING' }], []],
      [['real-staff'], staff],
    ], { today: DAY });
    assert.ok(html.includes('200+'));
    assert.ok(html.includes('يعرض النظام أول 200'));
    assert.ok(render(RealOverviewPanel, [], { today: DAY }).includes('جارٍ تحميل لوحة اليوم'));
  });

  await t('calendar day view: real bookings for the day with customer, staff and status; cancelled hidden by default', () => {
    const html = render(RealCalendarPanel, [[['real-bookings', { date: DAY }], dayBookings], [['real-staff'], staff]], { initialDate: DAY });
    for (const text of ['الثلاثاء', DAY, 'نورة الحقيقية', 'ريم', 'هند', 'مساج استرخائي', 'مؤكد', 'بانتظار التأكيد', 'يوم', 'أسبوع', 'كل الفروع', 'كل الأخصائيات']) {
      assert.ok(html.includes(text), text);
    }
    assert.ok(!html.includes('حجز ملغي'), 'cancelled hidden');
    assert.ok(!html.includes('شهر'), 'no month view (not supported by a per-day API without range)');
  });

  await t('calendar week view: 7 days (Sunday to Saturday), each from its own per-day request', () => {
    const week = calendarDates('WEEK', DAY);
    const cache = week.map((date) => [['real-bookings', { date }], date === DAY ? dayBookings : []]);
    const html = render(RealCalendarPanel, [...cache, [['real-staff'], staff]], { initialDate: DAY, initialView: 'WEEK' });
    for (const day of ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']) assert.ok(html.includes(day), day);
    for (const date of week) assert.ok(html.includes(date), date);
    assert.equal(html.split('لا توجد حجوزات').length - 1, 6, 'six empty days');
    assert.ok(html.includes('نورة الحقيقية'));
  });

  const bp = await mod('/src/components/feature/calendar/blockedPeriods.ts');
  const { blockedPeriodsApi } = await mod('/src/lib/realApi.ts');
  const period = (over) => ({ id: 'bp-1', branchId: null, branchName: null, startsAt: `${DAY}T10:00:00.000Z`, endsAt: `${DAY}T12:30:00.000Z`,
    reason: 'صيانة', createdByUserId: 'u-1', cancelledAt: null, createdAt: '2026-11-28T08:00:00.000Z', ...over });

  await t('blocked periods: clipped to each Riyadh day (UTC+3), full days detected, misses return null', () => {
    assert.deepEqual(bp.periodOnDate(period({}), DAY), { start: '13:00', end: '15:30', fullDay: false });
    const overnight = period({ startsAt: `${DAY}T19:00:00.000Z`, endsAt: '2026-12-03T06:00:00.000Z' });
    assert.deepEqual(bp.periodOnDate(overnight, DAY), { start: '22:00', end: '24:00', fullDay: false });
    assert.deepEqual(bp.periodOnDate(overnight, '2026-12-02'), { start: '00:00', end: '24:00', fullDay: true });
    assert.deepEqual(bp.periodOnDate(overnight, '2026-12-03'), { start: '00:00', end: '09:00', fullDay: false });
    assert.equal(bp.periodOnDate(overnight, '2026-12-04'), null);
    assert.equal(bp.periodOnDate(period({}), '2026-11-30'), null);
    assert.deepEqual(bp.localDateTime('2026-12-01T21:30:00.000Z'), { date: '2026-12-02', time: '00:30' });
    assert.equal(bp.END_TIMES.at(-1), '24:00');
    assert.equal(bp.START_TIMES[0], '00:00');
  });

  await t('block form: all branches / one branch -> blocked period; one staff member -> BLOCKED time off; Arabic errors', () => {
    const base = { ...bp.emptyBlockForm(DAY), startTime: '13:00', endTime: '15:00', reason: '  صيانة  ' };
    assert.deepEqual(bp.blockRequest(base), { ok: true, request: { kind: 'PERIOD', body: { branchId: null, startDate: DAY, startTime: '13:00', endDate: DAY, endTime: '15:00', reason: 'صيانة' } } });
    assert.equal(bp.blockRequest({ ...base, scope: 'BRANCH' }).ok, false, 'branch required');
    assert.equal(bp.blockRequest({ ...base, scope: 'BRANCH', branchId: 'br-1' }).request.body.branchId, 'br-1');
    assert.equal(bp.blockRequest({ ...base, endTime: '12:00' }).error, 'يجب أن تكون النهاية بعد البداية');
    assert.equal(bp.blockRequest({ ...base, endDate: '2026-12-03', endTime: '10:00' }).ok, true, 'multi-day branch block with exact times');
    assert.equal(bp.blockRequest({ ...base, scope: 'STAFF' }).error, 'اختاري الأخصائية');
    assert.deepEqual(bp.blockRequest({ ...base, scope: 'STAFF', staffId: 'st-1' }).request,
      { kind: 'STAFF', staffId: 'st-1', body: { kind: 'BLOCKED', startDate: DAY, endDate: DAY, startTime: '13:00', endTime: '15:00', reason: 'صيانة' } });
    assert.equal(bp.blockRequest({ ...base, scope: 'STAFF', staffId: 'st-1', endDate: '2026-12-02' }).ok, false, 'staff multi-day needs whole days');
    const whole = bp.blockRequest({ ...base, scope: 'STAFF', staffId: 'st-1', startTime: '00:00', endDate: '2026-12-02', endTime: '24:00' });
    assert.deepEqual(whole.request.body, { kind: 'BLOCKED', startDate: DAY, endDate: '2026-12-02', reason: 'صيانة' }, 'whole days send no times');
  });

  await t('blocked periods client: list with range and branch, create, cancel', async () => {
    await blockedPeriodsApi.list({ from: DAY, to: '2026-12-07', branchId: 'br-1' });
    await blockedPeriodsApi.cancel('bp/1');
    assert.deepEqual(calls, ['GET http://api.test/api/v1/blocked-periods?from=2026-12-01&to=2026-12-07&branchId=br-1', 'POST http://api.test/api/v1/blocked-periods/bp%2F1/cancel']);
  });

  await t('calendar: blocked periods drawn on the day with branch, reason, times and a lift button; "حظر فترة" button', () => {
    const range = { from: DAY, to: DAY, branchId: '' };
    const html = render(RealCalendarPanel, [[['real-bookings', { date: DAY }], dayBookings], [['real-staff'], staff],
      [['real-blocked-periods', range], [period({}), period({ id: 'bp-2', branchId: 'br-1', branchName: 'فرع الرياض', reason: null })]]], { initialDate: DAY });
    for (const text of ['حظر فترة', 'محظور: لا حجوزات جديدة', '13:00–15:30', 'كل الفروع · صيانة', 'فرع الرياض', 'إلغاء الحظر']) assert.ok(html.includes(text), text);
    assert.equal(html.split('إلغاء الحظر').length - 1, 2);
    assert.ok(html.includes('نورة الحقيقية'), 'bookings still shown');
  });

  await t('calendar week view: a period over several days appears on each day it covers', () => {
    const week = calendarDates('WEEK', DAY);
    const cache = week.map((date) => [['real-bookings', { date }], []]);
    const long = period({ startsAt: `${DAY}T19:00:00.000Z`, endsAt: '2026-12-03T06:00:00.000Z' });
    const html = render(RealCalendarPanel, [...cache, [['real-staff'], staff], [['real-blocked-periods', { from: week[0], to: week[6], branchId: '' }], [long]]],
      { initialDate: DAY, initialView: 'WEEK' });
    assert.equal(html.split('محظور: لا حجوزات جديدة').length - 1, 3);
    assert.ok(html.includes('22:00–24:00') && html.includes('اليوم كاملاً') && html.includes('00:00–09:00'));
  });

  await t('block modal: scopes, dates, hours and reason; no request until submitted', async () => {
    const { BlockPeriodModal } = await mod('/src/components/feature/calendar/BlockPeriodModal.tsx');
    const html = render(BlockPeriodModal, [], { open: true, onClose() {}, defaultDate: DAY, branches: [{ id: 'br-1', nameAr: 'فرع الرياض' }], staff });
    for (const text of ['حظر فترة', 'كل الفروع', 'فرع واحد', 'أخصائية واحدة', 'من تاريخ', 'من الساعة', 'إلى تاريخ', 'إلى الساعة', 'السبب', 'الحجوزات القائمة لا تُلغى']) {
      assert.ok(html.includes(text), text);
    }
    assert.deepEqual(calls, []);
  });

  await t('pages: Overview and Calendar render the real panels (no mock screen) in real mode', () => {
    const overview = render(AdminOverviewPage);
    assert.ok(overview.includes('جارٍ تحميل لوحة اليوم') && !overview.includes(MOCK_OVERVIEW));
    const calendar = render(AdminCalendarPage);
    assert.ok(calendar.includes('جارٍ تحميل التقويم') && !calendar.includes('شهر'));
  });
  await server.close();
}

console.log('Mock mode');
{
  const server = await startVite(false);
  const mod = (p) => server.ssrLoadModule(p);
  const { AdminOverviewPage } = await mod('/src/pages/admin/AdminOverviewPage.tsx');
  const { AdminCalendarPage } = await mod('/src/pages/admin/AdminCalendarPage.tsx');

  await t('Overview and Calendar keep the existing mock screens and call no API', () => {
    assert.ok(render(AdminOverviewPage).includes(MOCK_OVERVIEW), 'mock overview');
    const calendar = render(AdminCalendarPage);
    assert.ok(calendar.includes('شهر') && !calendar.includes('جارٍ تحميل التقويم'), 'mock calendar with month view');
    assert.deepEqual(calls, []);
  });
  await server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
