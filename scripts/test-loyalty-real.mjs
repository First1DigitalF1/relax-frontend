// F5: loyalty in the frontend (earning only). Customer: GET /me/loyalty card in the real customer area. Admin:
// GET /customers/:id/loyalty in the client details, GET/PATCH /loyalty/settings on the Marketing page. No redemption
// or wallet. Mock mode unchanged. No network (fetch is mocked), no DB, no files written.
//   npm run test:loyalty-real  (or node scripts/test-loyalty-real.mjs)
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
const { MemoryRouter } = await import('react-router-dom');
const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
const h = React.createElement;
function render(Component, cache = [], props = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  for (const [key, value] of cache) qc.setQueryData(key, value);
  return renderToString(h(QueryClientProvider, { client: qc }, h(MemoryRouter, null, h(Component, props)))).replaceAll('<!-- -->', '');
}

const summary = {
  balance: 560,
  entries: [
    { id: 'loy-2', type: 'EARNED', points: 234, bookingId: 'cmwufcame000008jsjs3p4tbv', eligibleAmount: 234.78, createdAt: '2026-11-24T10:00:00.000Z' },
    { id: 'loy-1', type: 'EARNED', points: 326, bookingId: 'bk-older-abc123', eligibleAmount: 326.52, createdAt: '2026-11-20T10:00:00.000Z' },
  ],
};
const empty = { balance: 0, entries: [] };
const NO_REDEMPTION = ['استبدال النقاط', 'استبدلي', 'المحفظة', 'الدفع بالنقاط', 'رصيد المحفظة'];

console.log('Real API mode');
{
  const server = await startVite(true);
  const mod = (p) => server.ssrLoadModule(p);
  const realApi = await mod('/src/lib/realApi.ts');
  const v = await mod('/src/components/feature/loyalty/LoyaltyViews.tsx');
  const { RealCustomerPortal } = await mod('/src/components/feature/client/RealCustomerPortal.tsx');
  const { AdminMarketingPage } = await mod('/src/pages/admin/AdminMarketingPage.tsx');
  const { visibleAdminNavGroups } = await mod('/src/components/layout/Sidebar.tsx');

  await t('API: GET /me/loyalty, GET /customers/:id/loyalty, GET + PATCH /loyalty/settings; nothing else', async () => {
    respond = (url) => ({ status: 200, body: url.endsWith('/settings') ? { pointsPerSar: 2, updatedAt: null } : summary });
    await realApi.loyaltyApi.mine();
    await realApi.loyaltyApi.forCustomer('cust/1');
    await realApi.loyaltyApi.getSettings();
    await realApi.loyaltyApi.updateSettings(2);
    assert.deepEqual(seen(), ['GET /me/loyalty', 'GET /customers/cust%2F1/loyalty', 'GET /loyalty/settings', 'PATCH /loyalty/settings']);
    assert.deepEqual(calls[3].body, { pointsPerSar: 2 });
    assert.deepEqual(Object.keys(realApi.loyaltyApi).sort(), ['forCustomer', 'getSettings', 'mine', 'updateSettings'], 'no redemption calls');
  });

  await t('summary view: server balance, points, booking reference (#last-6), basis and date; empty text', () => {
    const html = render(v.LoyaltySummaryView, [], { summary, emptyText: 'لا شيء' });
    for (const s of ['560', '+234', '+326', '#3P4TBV', '#ABC123', 'نقطة', '2026']) assert.ok(html.includes(s), s);
    assert.ok(html.includes('234.78'), 'basis amount shown');
    assert.equal(v.bookingRef('cmwufcame000008jsjs3p4tbv'), '#3P4TBV');
    assert.ok(render(v.LoyaltySummaryView, [], { summary: empty, emptyText: 'لا توجد نقاط بعد' }).includes('لا توجد نقاط بعد'));
  });

  await t('customer card: loading, data, empty; explains earning; no redemption or wallet', () => {
    assert.ok(render(v.CustomerLoyaltyCard).includes('جارٍ تحميل النقاط'));
    const html = render(v.CustomerLoyaltyCard, [[['my-loyalty'], summary]]);
    assert.ok(html.includes('نقاط الولاء') && html.includes('560') && html.includes('#3P4TBV'));
    assert.ok(html.includes('بعد اكتمال الحجز وسداده بالكامل') && html.includes('دون الضريبة ورسوم التوصيل'));
    assert.ok(render(v.CustomerLoyaltyCard, [[['my-loyalty'], empty]]).includes('لا توجد نقاط بعد'));
    for (const s of NO_REDEMPTION) assert.ok(!html.includes(s), s);
  });

  await t('customer area: loyalty card on the account home and profile; not on the bookings page', () => {
    const cache = [[['my-loyalty'], summary]];
    assert.ok(render(RealCustomerPortal, cache).includes('نقاط الولاء'));
    assert.ok(render(RealCustomerPortal, cache, { section: 'profile' }).includes('نقاط الولاء'));
    assert.ok(!render(RealCustomerPortal, cache, { section: 'bookings' }).includes('نقاط الولاء'));
  });

  await t('admin client details: customer balance and recent entries from GET /customers/:id/loyalty', () => {
    assert.ok(render(v.AdminCustomerLoyalty, [], { customerId: 'cust-1' }).includes('جارٍ تحميل النقاط'));
    const html = render(v.AdminCustomerLoyalty, [[['customer-loyalty', 'cust-1'], summary]], { customerId: 'cust-1' });
    assert.ok(html.includes('نقاط الولاء') && html.includes('560') && html.includes('+234'));
    assert.ok(render(v.AdminCustomerLoyalty, [[['customer-loyalty', 'cust-1'], empty]], { customerId: 'cust-1' }).includes('لا توجد نقاط لهذه العميلة بعد'));
  });

  await t('rate validation: 0–100, at most 2 decimals, Arabic messages', () => {
    for (const ok of ['0', '1', '0.5', '2.25', '100']) assert.equal(v.pointsPerSarError(ok), null, ok);
    for (const bad of ['', '-1', '1.234', 'abc', '1e2']) assert.match(v.pointsPerSarError(bad), /رقماً من 0 إلى 100/, bad);
    assert.match(v.pointsPerSarError('101'), /بين 0 و 100/);
  });

  await t('settings card: current rate from the server; states that changes affect future earnings only', () => {
    assert.ok(render(v.LoyaltySettingsCard).includes('جارٍ تحميل الإعدادات'));
    const html = render(v.LoyaltySettingsCard, [[['loyalty-settings'], { pointsPerSar: 1, updatedAt: null }]]);
    assert.ok(html.includes('النقاط لكل ريال') && html.includes('value="1"'));
    assert.ok(html.includes('بعد الحفظ فقط') && html.includes('ولا يغيّر النقاط المكتسبة سابقاً'));
    assert.ok(html.includes('القيمة 0 توقف اكتساب النقاط'));
  });

  await t('Marketing (real): loyalty settings section next to offers and coupons; sidebar label; no redemption', () => {
    const html = render(AdminMarketingPage);
    for (const s of ['الكوبونات والعروض والولاء', 'العروض التلقائية', 'رموز الخصم (الكوبونات)', 'نقاط الولاء', 'جارٍ تحميل الإعدادات']) assert.ok(html.includes(s), s);
    assert.ok(html.includes('استبدال النقاط والمحفظة') && html.includes('غير متاحة'), 'redemption and wallet stated as unavailable');
    assert.equal(visibleAdminNavGroups().flatMap((g) => g.items).find((i) => i.to === '/admin/marketing')?.label, 'الكوبونات والعروض والولاء');
  });
  await server.close();
}

console.log('Mock mode');
{
  const server = await startVite(false);
  const mod = (p) => server.ssrLoadModule(p);
  const { AdminMarketingPage } = await mod('/src/pages/admin/AdminMarketingPage.tsx');
  const { ClientPortalPage } = await mod('/src/pages/client/ClientPortalPage.tsx');
  const { visibleAdminNavGroups } = await mod('/src/components/layout/Sidebar.tsx');

  await t('mock screens unchanged; no loyalty requests', () => {
    assert.ok(render(AdminMarketingPage).includes('التسويق والولاء'));
    render(ClientPortalPage);
    assert.equal(visibleAdminNavGroups().flatMap((g) => g.items).find((i) => i.to === '/admin/marketing')?.label, 'التسويق والولاء');
    assert.ok(!seen().some((c) => c.includes('loyalty')), 'no loyalty API calls');
  });
  await server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
