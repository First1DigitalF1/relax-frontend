// W2-F3 commissions in the frontend (real API mode): admin ledger (/admin/commissions) with filters, summary and
// payouts; staff "عمولاتي" on the staff profile; link from the admin staff drawer (?staffId=). Mock mode unchanged.
// No network (fetch is mocked), no DB, no files written.   npm run test:commissions-real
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
let respond = () => ({ status: 200, body: {} });
const API = 'http://api.test/api/v1';
globalThis.fetch = async (url, init = {}) => {
  calls.push({ url: String(url).replace(API, ''), method: init.method, body: init.body ? JSON.parse(init.body) : undefined });
  const r = respond(String(url), init);
  return { ok: r.status < 400, status: r.status, json: async () => r.body };
};
const seen = () => calls.map((c) => `${c.method} ${c.url}`);

async function startVite(realApi) {
  process.env.VITE_USE_REAL_API = realApi ? 'true' : 'false';
  process.env.VITE_API_URL = API;
  return createServer({
    root, configFile: path.join(root, 'vite.config.ts'), envDir: mkdtempSync(path.join(tmpdir(), 'relax-env-')),
    logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom',
  });
}

let passed = 0;
let failed = 0;
const t = async (name, fn) => {
  calls.length = 0;
  respond = () => ({ status: 200, body: {} });
  try { await fn(); passed++; console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e?.stack ?? e}`); }
};

const React = (await import('react')).default;
const { renderToString } = await import('react-dom/server');
const { MemoryRouter } = await import('react-router-dom');
const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
const h = React.createElement;
function render(Component, { cache = [], props = {}, url = '/' } = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  for (const [key, value] of cache) qc.setQueryData(key, value);
  return renderToString(h(QueryClientProvider, { client: qc }, h(MemoryRouter, { initialEntries: [url] }, h(Component, props)))).replaceAll('<!-- -->', '');
}
const count = (html, s) => html.split(s).length - 1;

const commission = (over = {}) => ({
  id: 'com-1', bookingId: 'bk_aaa111', bookingRef: 'AAA111', serviceNameAr: 'مساج ملكي', bookingDate: '2026-12-01', staffId: 'st-a', staffName: 'مريم',
  basis: 326.52, rate: 30, amount: 97.96, status: 'EARNED', earnedAt: '2026-12-01T10:00:00.000Z', paidAt: null, paidByUserId: null, ...over,
});
const page = (items, total = items.length) => ({ items, total, page: 1, pageSize: 50 });
const summary = [
  { staffId: 'st-a', staffName: 'مريم', earned: 148.21, paid: 50.25, pending: 97.96, count: 2 },
  { staffId: 'st-b', staffName: 'هند', earned: 80, paid: 0, pending: 80, count: 1 },
];
const staffList = [{ id: 'st-a', nameAr: 'مريم' }, { id: 'st-b', nameAr: 'هند' }];
const adminCache = (filters = {}, items = [commission(), commission({ id: 'com-2', bookingRef: 'AAA222', status: 'PAID', paidAt: '2026-12-05T10:00:00.000Z', amount: 50.25, basis: 201, rate: 25 })]) => [
  [['real-commissions', filters, 1], page(items)],
  [['real-commissions-summary', { from: undefined, to: undefined }], summary],
  [['real-staff'], staffList],
];

console.log('Real API mode');
{
  const server = await startVite(true);
  const mod = (p) => server.ssrLoadModule(p);
  try {
    const realApi = await mod('/src/lib/realApi.ts');
    const { ApiError } = await mod('/src/lib/http.ts');
    const panel = await mod('/src/components/feature/commissions/RealCommissionsPanel.tsx');
    const utils = await mod('/src/components/feature/commissions/commissionUtils.ts');
    const staffSection = await mod('/src/components/feature/commissions/StaffCommissionsSection.tsx');
    const { AdminCommissionsPage } = await mod('/src/pages/admin/AdminCommissionsPage.tsx');
    const { isAdminPageAvailable } = await mod('/src/router/adminBetaPages.ts');

    await t('a. admin panel: table with booking ref, service, staff, basis, rate, amount, status, earned and paid dates', () => {
      const html = render(panel.RealCommissionsPanel, { cache: adminCache() });
      for (const s of ['الحجز', 'الخدمة', 'الأخصائية', 'الأساس', 'النسبة', 'العمولة', 'الحالة', 'تاريخ الاستحقاق', 'تاريخ الدفع']) assert.ok(html.includes(`>${s}</th>`), s);
      for (const s of ['#AAA111', '#AAA222', 'مساج ملكي', 'مريم', '326.52', '30%', '97.96', '201', '25%', '50.25', 'مستحقة', 'مدفوعة']) assert.ok(html.includes(s), s);
      assert.ok(render(panel.RealCommissionsPanel, { cache: [[['real-staff'], staffList]] }).includes('جارٍ تحميل العمولات'));
      assert.ok(render(panel.RealCommissionsPanel, { cache: adminCache({}, []) }).includes('لا توجد عمولات'));
    });

    await t('b. filters: staffId, status, from/to and page reach GET /commissions; summary uses the same dates', async () => {
      respond = (url) => ({ status: 200, body: url.includes('/summary') ? [] : page([]) });
      await realApi.commissionsApi.list({});
      await realApi.commissionsApi.list({ staffId: 'st-a', status: 'EARNED', from: '2026-12-01', to: '2026-12-31', page: 2, pageSize: 50 });
      await realApi.commissionsApi.summary({ from: '2026-12-01', to: '2026-12-31' });
      assert.deepEqual(seen(), [
        'GET /commissions',
        'GET /commissions?staffId=st-a&status=EARNED&from=2026-12-01&to=2026-12-31&page=2&pageSize=50',
        'GET /commissions/summary?from=2026-12-01&to=2026-12-31',
      ]);
      const filtered = render(panel.RealCommissionsPanel, { url: '/admin/commissions?staffId=st-b', cache: adminCache({ staffId: 'st-b' }, []) });
      assert.ok(filtered.includes('لا توجد نتائج مطابقة.'), 'filtered empty state');
    });

    await t('c. summary card: earned / paid / pending totals (all staff, or the filtered staff member)', () => {
      assert.deepEqual(utils.summaryTotals(summary), { earned: 228.21, paid: 50.25, pending: 177.96, count: 3 });
      assert.deepEqual(utils.summaryTotals(summary, 'st-b'), { earned: 80, paid: 0, pending: 80, count: 1 });
      assert.deepEqual(utils.summaryTotals([], 'st-a'), { earned: 0, paid: 0, pending: 0, count: 0 });
      const html = render(panel.RealCommissionsPanel, { cache: adminCache() });
      for (const s of ['إجمالي المستحق', 'المدفوع', 'بانتظار الدفع', '228.21', '177.96']) assert.ok(html.includes(s), s);
    });

    await t('d. pay: POST /commissions/:id/pay; Arabic messages for already-paid and other errors', async () => {
      respond = () => ({ status: 200, body: commission({ status: 'PAID' }) });
      await realApi.commissionsApi.pay('com/1');
      assert.deepEqual(seen(), ['POST /commissions/com%2F1/pay']);
      assert.equal(calls[0].body, undefined, 'no body');
      assert.equal(utils.payErrorMessage(new ApiError('COMMISSION_ALREADY_PAID', 409)), 'هذه العمولة مدفوعة بالفعل.');
      assert.equal(utils.payErrorMessage(new ApiError('INTERNAL_ERROR', 500)), 'تعذّر تسجيل الدفع، حاولي مجدداً.');
      assert.equal(utils.payErrorMessage(new Error('offline')), 'تعذّر تسجيل الدفع، حاولي مجدداً.');
      assert.equal(new ApiError('COMMISSION_ALREADY_PAID', 409).message, 'هذه العمولة مدفوعة بالفعل.');
    });

    await t('e. "تسجيل الدفع" only on EARNED rows', () => {
      const html = render(panel.RealCommissionsPanel, { cache: adminCache() });
      assert.equal(count(html, '>تسجيل الدفع<'), 1, 'one EARNED row, one PAID row');
      const allPaid = render(panel.RealCommissionsPanel, { cache: adminCache({}, [commission({ status: 'PAID', paidAt: '2026-12-05T10:00:00.000Z' })]) });
      assert.equal(count(allPaid, '>تسجيل الدفع<'), 0);
    });

    await t('f. staff: "عمولاتي" from GET /me/commissions (own rows only, server-scoped): totals, basis × rate, empty state', async () => {
      const range = utils.riyadhMonthRange(new Date('2026-12-15T12:00:00Z'));
      assert.deepEqual(range, { from: '2026-12-01', to: '2026-12-31' });
      assert.deepEqual(utils.riyadhMonthRange(new Date('2026-11-30T22:00:00Z')), { from: '2026-12-01', to: '2026-12-31' }, 'Riyadh is already in December');
      assert.deepEqual(utils.riyadhMonthRange(new Date('2028-02-10T00:00:00Z')), { from: '2028-02-01', to: '2028-02-29' }, 'leap year');
      respond = () => ({ status: 200, body: [] });
      await realApi.commissionsApi.mine(range);
      assert.deepEqual(seen(), ['GET /me/commissions?from=2026-12-01&to=2026-12-31']);
      const mine = [
        { id: 'c1', bookingRef: 'AAA111', serviceNameAr: 'مساج ملكي', bookingDate: '2026-12-01', basis: 326.52, rate: 30, amount: 97.96, status: 'EARNED', earnedAt: '2026-12-01T10:00:00.000Z', paidAt: null },
        { id: 'c2', bookingRef: 'AAA222', serviceNameAr: null, bookingDate: '2026-12-05', basis: 201, rate: 25, amount: 50.25, status: 'PAID', earnedAt: '2026-12-05T10:00:00.000Z', paidAt: '2026-12-06T10:00:00.000Z' },
      ];
      const props = { now: new Date('2026-12-15T12:00:00Z') };
      const html = render(staffSection.StaffCommissionsSection, { props, cache: [[['my-commissions', range], mine]] });
      for (const s of ['عمولاتي', '#AAA111', '#AAA222', '2026-12-05', 'الأساس', '326.52', '30%', '97.96', 'مستحقة', 'مدفوعة', '148.21', 'بانتظار الدفع']) assert.ok(html.includes(s), s);
      assert.ok(!html.includes('هند') && !html.includes('st-b'), 'no other staff data');
      assert.deepEqual(utils.myTotals(mine), { earned: 148.21, paid: 50.25, pending: 97.96, count: 2 });
      const empty = render(staffSection.StaffCommissionsSection, { props, cache: [[['my-commissions', range], []]] });
      assert.ok(empty.includes('لا توجد عمولات مسجلة بعد.'));
      const many = Array.from({ length: 25 }, (_, i) => ({ ...mine[0], id: `c${i}`, bookingRef: `REF${String(i).padStart(3, '0')}` }));
      const capped = render(staffSection.StaffCommissionsSection, { props, cache: [[['my-commissions', range], many]] });
      assert.equal(count(capped, '#REF'), 20, 'latest 20 only');
    });

    await t('g. ?staffId= from the URL is applied to the filters; staff drawer links there', async () => {
      assert.deepEqual(panel.filtersFromParams(new URLSearchParams('staffId=st-a')), { staffId: 'st-a' });
      assert.deepEqual(panel.filtersFromParams(new URLSearchParams('')), {});
      assert.deepEqual(panel.filtersFromParams(new URLSearchParams('staffId=%20')), {});
      const html = render(panel.RealCommissionsPanel, { url: '/admin/commissions?staffId=st-a', cache: adminCache({ staffId: 'st-a' }, [commission()]) });
      assert.ok(html.includes('#AAA111'), 'rows of the filtered query');
      const unfiltered = render(panel.RealCommissionsPanel, { url: '/admin/commissions?staffId=st-a', cache: adminCache({}, [commission({ bookingRef: 'ZZZ999' })]) });
      assert.ok(!unfiltered.includes('#ZZZ999'), 'the unfiltered list is not used when ?staffId= is set');
      const { readFileSync } = await import('node:fs');
      const drawer = readFileSync(path.join(root, 'src/components/feature/staff/RealStaffPanel.tsx'), 'utf8');
      assert.ok(drawer.includes('/admin/commissions?staffId=${encodeURIComponent(staff.id)}') && drawer.includes('عرض عمولات هذه الموظفة'));
    });

    await t('admin page: /admin/commissions is a real-mode page and renders the real panel', () => {
      assert.ok(isAdminPageAvailable('/admin/commissions', true));
      const html = render(AdminCommissionsPage, { cache: [[['real-staff'], staffList]] });
      assert.ok(html.includes('جارٍ تحميل العمولات') && !html.includes('العمولات المتقدمة والحوافز'));
    });
  } finally {
    await server.close();
  }
}

console.log('Mock mode');
{
  store.clear();
  const server = await startVite(false);
  const mod = (p) => server.ssrLoadModule(p);
  try {
    const { AdminCommissionsPage } = await mod('/src/pages/admin/AdminCommissionsPage.tsx');
    const { StaffProfilePage } = await mod('/src/pages/staff/StaffProfilePage.tsx');
    await t('h. mock mode unchanged: demo commissions page, no "عمولاتي" section, no commission requests', () => {
      calls.length = 0;
      const admin = render(AdminCommissionsPage);
      assert.ok(admin.includes('العمولات المتقدمة والحوافز'), 'mock admin page');
      assert.ok(!admin.includes('>تاريخ الاستحقاق</th>') && !admin.includes('إجمالي المستحق'), 'not the real table or summary');
      const profile = render(StaffProfilePage);
      assert.ok(!profile.includes('عمولاتي'));
      assert.ok(!seen().some((c) => c.includes('commissions')), 'no commission API calls');
    });
  } finally {
    await server.close();
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
