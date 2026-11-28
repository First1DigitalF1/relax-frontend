// Batch B: admin Holidays and Audit Log on the real API (GET/POST/PATCH /holidays, GET /audit-logs). Checks the exact
// requests, the screens rendered from API data, no mock data in real mode, and an unchanged mock mode.
// No network (fetch is mocked), no DB, no files written. Loaded through the project's own Vite, once per mode.
//   npm run test:admin-holidays-audit  (or node scripts/test-admin-holidays-audit.mjs)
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
globalThis.fetch = async (url, init = {}) => {
  calls.push({ url: String(url), method: init.method, body: init.body ? JSON.parse(init.body) : undefined });
  const r = respond(String(url), init);
  return { ok: r.status < 400, status: r.status, json: async () => r.body };
};
const API = 'http://api.test/api/v1';
const seen = () => calls.map((c) => `${c.method} ${c.url.replace(API, '')}`);

async function startVite(realApi) {
  process.env.VITE_USE_REAL_API = realApi ? 'true' : 'false';
  process.env.VITE_API_URL = API;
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
  respond = () => ({ status: 200, body: {} });
  try { await fn(); passed++; console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e?.stack ?? e}`); }
};

const React = (await import('react')).default;
const { renderToString } = await import('react-dom/server');
const { MemoryRouter, matchRoutes } = await import('react-router-dom');
const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
const h = React.createElement;
function render(Component, cache = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  for (const [key, value] of Object.entries(cache)) qc.setQueryData(JSON.parse(key), value);
  return renderToString(h(QueryClientProvider, { client: qc }, h(MemoryRouter, null, h(Component)))).replaceAll('<!-- -->', '');
}

const MOCK_PAGE_MARKER = 'إدارة عطلات المتجر الرسمية'; // subtitle of the mock holidays screen
const MOCK_SEED_HOLIDAY = 'إجازة اليوم الوطني السعودي';
const holiday = {
  id: 'hol-1', nameAr: 'عيد الفطر', nameEn: null, branchId: null, branchName: null, startDate: '2027-03-20', endDate: '2027-03-23',
  active: true, createdAt: '2026-11-20T08:00:00.000Z', updatedAt: '2026-11-20T08:00:00.000Z',
};
const branchHoliday = { ...holiday, id: 'hol-2', nameAr: 'صيانة الفرع', branchId: 'br-1', branchName: 'فرع الرياض', startDate: '2027-01-05', endDate: '2027-01-05', active: false };
const auditEntry = {
  id: 'aud-1', actorUserId: 'usr-admin', actorName: 'مديرة التجربة', action: 'HOLIDAY_CREATED', entityType: 'HOLIDAY', entityId: 'hol-1',
  before: null, after: { nameAr: 'عيد الفطر' }, createdAt: '2026-11-20T08:00:00.000Z',
};

console.log('Real API mode');
{
  const server = await startVite(true);
  const mod = (p) => server.ssrLoadModule(p);
  const realApi = await mod('/src/lib/realApi.ts');
  const { ApiError } = await mod('/src/lib/http.ts');
  const { RealHolidaysPanel, holidayInput } = await mod('/src/components/feature/holidays/RealHolidaysPanel.tsx');
  const { AdminHolidaysPage } = await mod('/src/pages/admin/AdminHolidaysPage.tsx');
  const { AdminAuditLogPage, nextAuditCursor } = await mod('/src/pages/admin/AdminAuditLogPage.tsx');
  const { adminRoutes } = await mod('/src/router/routes/admin.tsx');
  const { SimulatedDataPage } = await mod('/src/components/layout/SimulatedDataPage.tsx');
  const { visibleAdminNavGroups } = await mod('/src/components/layout/Sidebar.tsx');

  await t('holidays API: list (active / with inactive), create, edit and deactivate on the real endpoints only', async () => {
    respond = () => ({ status: 200, body: [holiday] });
    await realApi.holidaysApi.list(false);
    await realApi.holidaysApi.list(true);
    respond = () => ({ status: 201, body: holiday });
    await realApi.holidaysApi.create({ nameAr: 'عيد الفطر', nameEn: null, startDate: '2027-03-20', endDate: '2027-03-23', branchId: null });
    respond = () => ({ status: 200, body: { ...holiday, active: false } });
    await realApi.holidaysApi.update('hol/1', { active: false });
    assert.deepEqual(seen(), ['GET /holidays', 'GET /holidays?includeInactive=true', 'POST /holidays', 'PATCH /holidays/hol%2F1']);
    assert.deepEqual(calls[2].body, { nameAr: 'عيد الفطر', nameEn: null, startDate: '2027-03-20', endDate: '2027-03-23', branchId: null });
    assert.deepEqual(calls[3].body, { active: false }, 'deactivate, never delete');
    assert.ok(!calls.some((c) => c.method === 'DELETE'));
  });

  await t('holiday form -> request body: all branches = null, empty English name = null, one-day default, trimmed', () => {
    assert.deepEqual(holidayInput({ nameAr: '  يوم التأسيس ', nameEn: ' ', startDate: '2027-02-22', endDate: '', branchId: '' }),
      { nameAr: 'يوم التأسيس', nameEn: null, startDate: '2027-02-22', endDate: '2027-02-22', branchId: null });
    assert.deepEqual(holidayInput({ nameAr: 'صيانة', nameEn: 'Maintenance', startDate: '2027-01-05', endDate: '2027-01-06', branchId: 'br-1' }),
      { nameAr: 'صيانة', nameEn: 'Maintenance', startDate: '2027-01-05', endDate: '2027-01-06', branchId: 'br-1' });
  });

  await t('holidays screen shows API data (branch, all branches, status, deactivate / reactivate), never mock data', () => {
    const html = render(AdminHolidaysPage, {
      '["real-holidays",false]': [holiday, branchHoliday],
      '["cities-branches"]': { cities: [], branches: [{ id: 'br-1', nameAr: 'فرع الرياض' }] },
    });
    for (const text of ['عيد الفطر', 'كل الفروع', 'صيانة الفرع', 'فرع الرياض', 'فعّالة', 'موقوفة', 'إيقاف', 'إعادة تفعيل', 'تعديل', 'إضافة إجازة رسمية']) {
      assert.ok(html.includes(text), text);
    }
    assert.ok(!html.includes(MOCK_PAGE_MARKER) && !html.includes(MOCK_SEED_HOLIDAY), 'no mock screen or seed data');
    assert.ok(!html.includes('حذف'), 'no delete action');
  });

  await t('holidays: loading and empty states come from the API, not mock data', () => {
    assert.ok(render(RealHolidaysPanel).includes('جارٍ تحميل الإجازات'));
    assert.ok(render(RealHolidaysPanel, { '["real-holidays",false]': [] }).includes('لا توجد إجازات رسمية'));
  });

  await t('holiday errors map to clear Arabic messages', () => {
    assert.match(new ApiError('HOLIDAY_OVERLAP', 409).message, /تتداخل/);
    assert.match(new ApiError('HOLIDAY_NOT_FOUND', 404).message, /غير موجودة/);
  });

  await t('audit API: newest-first page of 50, entity-type filter and cursor pagination', async () => {
    respond = () => ({ status: 200, body: [auditEntry] });
    await realApi.auditApi.list({});
    await realApi.auditApi.list({ entityType: 'STAFF', before: 'aud-50' });
    assert.deepEqual(seen(), ['GET /audit-logs?take=50', 'GET /audit-logs?entityType=STAFF&before=aud-50&take=50']);
    assert.deepEqual([...realApi.AUDIT_FILTER_ENTITY_TYPES], ['STAFF', 'USER', 'HOLIDAY'], 'only the filters the backend accepts');
    const full = Array.from({ length: 50 }, (_, i) => ({ ...auditEntry, id: `aud-${i + 1}` }));
    assert.equal(nextAuditCursor(full), 'aud-50');
    assert.equal(nextAuditCursor(full.slice(0, 7)), undefined, 'short page = no more');
  });

  await t('audit screen shows real entries in Arabic (action, actor, entity, details); "load more" only after a full page', () => {
    const one = render(AdminAuditLogPage, { '["real-audit-logs",""]': { pages: [[auditEntry]], pageParams: [undefined] } });
    for (const text of ['سجل التدقيق', 'إضافة إجازة رسمية', 'مديرة التجربة', 'إجازة رسمية', 'التفاصيل', 'نوع السجل', 'الاسم', 'عيد الفطر']) assert.ok(one.includes(text), text);
    assert.ok(!one.includes('hol-1') && !one.includes('null') && !one.includes('nameAr'), 'no raw id, null or JSON keys');
    assert.ok(!one.includes('تحميل المزيد'));
    const system = render(AdminAuditLogPage, { '["real-audit-logs",""]': { pages: [[{ ...auditEntry, actorName: null, action: 'SOMETHING_NEW' }]], pageParams: [undefined] } });
    assert.ok(system.includes('النظام') && system.includes('SOMETHING_NEW'), 'system actor and unknown action fallback');
    const full = Array.from({ length: 50 }, (_, i) => ({ ...auditEntry, id: `aud-${i + 1}` }));
    assert.ok(render(AdminAuditLogPage, { '["real-audit-logs",""]': { pages: [full], pageParams: [undefined] } }).includes('تحميل المزيد'));
    assert.ok(render(AdminAuditLogPage, { '["real-audit-logs",""]': { pages: [[]], pageParams: [undefined] } }).includes('لا توجد سجلات'));
  });

  await t('audit details: readable Arabic, only changes when a before state exists, ids and nulls hidden', async () => {
    const { auditDetailRows, formatAuditValue } = await mod('/src/components/feature/audit/auditDetails.ts');
    assert.deepEqual(auditDetailRows(null, { mustChangePassword: false }), [{ label: 'يلزم تغيير كلمة المرور', after: 'لا' }]);
    assert.deepEqual(auditDetailRows(null, { amount: 215, method: 'CASH', status: 'PENDING', bookingId: 'bk-1' }),
      [{ label: 'المبلغ', after: '215 ر.س' }, { label: 'طريقة الدفع', after: 'نقداً' }, { label: 'الحالة', after: 'بانتظار التأكيد' }]);
    assert.deepEqual(auditDetailRows({ shifts: [] }, { shifts: [{ weekday: 0, startTime: '09:00', endTime: '17:00' }] }),
      [{ label: 'الجدول الأسبوعي', before: 'لا توجد مناوبات', after: 'الأحد 09:00–17:00' }]);
    assert.deepEqual(auditDetailRows({ active: true, nameAr: 'س' }, { active: false, nameAr: 'س' }), [{ label: 'فعّال', before: 'نعم', after: 'لا' }], 'unchanged fields skipped');
    const staff = auditDetailRows(null, { nameAr: 'ريم', branchId: 'br-1', serviceIds: ['a', 'b', 'c'], commissionRate: 30, role: 'CLIENT', emailVerified: false });
    assert.deepEqual(staff.map((r) => r.label), ['الاسم', 'عدد الخدمات', 'نسبة العمولة', 'نوع الحساب', 'البريد مؤكد']);
    assert.equal(staff[1].after, '3'); assert.equal(staff[2].after, '30%'); assert.equal(staff[3].after, 'عميلة');
    assert.match(formatAuditValue('startsAt', '2026-12-01T10:00:00.000Z'), /13:00|1:00/);
    assert.deepEqual(auditDetailRows(null, null), []);
  });

  await t('routes and sidebar: holidays and audit log reachable and listed in real mode', () => {
    for (const url of ['/admin/holidays', '/admin/audit-log']) {
      const leaf = matchRoutes(adminRoutes, url)?.at(-1)?.route;
      assert.ok(leaf && leaf.element.type !== SimulatedDataPage, url);
    }
    const nav = visibleAdminNavGroups().flatMap((g) => g.items.map((i) => i.to));
    assert.ok(nav.includes('/admin/holidays') && nav.includes('/admin/audit-log'));
  });
  await server.close();
}

console.log('Mock mode');
{
  const server = await startVite(false);
  const mod = (p) => server.ssrLoadModule(p);
  const { AdminHolidaysPage } = await mod('/src/pages/admin/AdminHolidaysPage.tsx');
  const { adminRoutes } = await mod('/src/router/routes/admin.tsx');
  const { visibleAdminNavGroups, ADMIN_NAV_GROUPS } = await mod('/src/components/layout/Sidebar.tsx');

  await t('holidays page keeps the existing mock screen and calls no API', () => {
    const html = render(AdminHolidaysPage);
    assert.ok(html.includes(MOCK_PAGE_MARKER), 'mock screen');
    assert.deepEqual(calls, []);
  });

  await t('no audit-log route or sidebar item; sidebar identical to before', () => {
    const shell = adminRoutes.find((r) => r.path === '/admin');
    assert.ok(!shell.children.some((r) => r.path === 'audit-log'));
    assert.equal(shell.children.length, 38);
    assert.deepEqual(visibleAdminNavGroups(), ADMIN_NAV_GROUPS);
  });
  await server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
