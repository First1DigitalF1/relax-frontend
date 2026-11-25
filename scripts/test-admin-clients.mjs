// Batch E: admin Clients on the real API (GET /customers: server-side search + pagination, read-only). Checks the
// request, the screens rendered from API data (no mock customers in real mode), the details view and an unchanged
// mock mode. No network (fetch is mocked), no DB, no files written. Loaded through Vite, once per mode.
//   npm run test:admin-clients  (or node scripts/test-admin-clients.mjs)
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
  calls.push({ url: String(url), method: init.method });
  const r = respond(String(url), init);
  return { ok: r.status < 400, status: r.status, json: async () => r.body };
};
const API = 'http://api.test/api/v1';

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

const customer = (over = {}) => ({
  id: 'cust-1', name: 'نورة الحقيقية', email: 'noura@example.test', phone: null, emailVerified: true, active: true,
  createdAt: '2026-11-19T08:00:00.000Z', lastLoginAt: '2026-11-21T10:00:00.000Z', bookingsCount: 2, ...over,
});
const page1 = { items: [customer(), customer({ id: 'cust-2', name: 'سارة', email: 'sara@example.test', phone: '+966500000000', emailVerified: false, bookingsCount: 0, active: false })], total: 45, page: 1, pageSize: 20 };
const MOCK_MARKER = 'ClientProfileModal';

console.log('Real API mode');
{
  const server = await startVite(true);
  const mod = (p) => server.ssrLoadModule(p);
  const realApi = await mod('/src/lib/realApi.ts');
  const { RealClientsPanel, CustomerDetails } = await mod('/src/components/feature/clients/RealClientsPanel.tsx');
  const { AdminClientsPage } = await mod('/src/pages/admin/AdminClientsPage.tsx');
  const { visibleAdminNavGroups } = await mod('/src/components/layout/Sidebar.tsx');
  const { isAdminPageAvailable } = await mod('/src/router/adminBetaPages.ts');

  await t('API: GET /customers with page, page size 20 and trimmed search; blank search not sent; read-only', async () => {
    respond = () => ({ status: 200, body: page1 });
    await realApi.customersApi.list({ page: 1 });
    await realApi.customersApi.list({ q: '  نورة ', page: 3 });
    await realApi.customersApi.list({ q: '   ', page: 2 });
    assert.deepEqual(calls.map((c) => `${c.method} ${c.url.replace(API, '')}`), [
      'GET /customers?page=1&pageSize=20',
      `GET /customers?q=${encodeURIComponent('نورة')}&page=3&pageSize=20`,
      'GET /customers?page=2&pageSize=20',
    ]);
    assert.deepEqual(Object.keys(realApi.customersApi), ['list'], 'no write calls');
  });

  await t('list: real customers with email, phone, verification, status and booking count; total and pagination', () => {
    const html = render(RealClientsPanel, [[['real-customers', { q: '', page: 1 }], page1]]);
    for (const text of ['نورة الحقيقية', 'noura@example.test', 'سارة', '+966500000000', 'البريد مؤكد', 'البريد غير مؤكد', 'موقوف', 'الحجوزات:', 'إجمالي العميلات:', '45', 'الاسم أو البريد الإلكتروني أو الجوال']) {
      assert.ok(html.includes(text), text);
    }
  });

  await t('states: loading, then an empty directory message from the API (never mock customers)', () => {
    assert.ok(render(RealClientsPanel).includes('جارٍ تحميل العميلات'));
    const empty = render(RealClientsPanel, [[['real-customers', { q: '', page: 1 }], { items: [], total: 0, page: 1, pageSize: 20 }]]);
    assert.ok(empty.includes('لا توجد عميلات') && empty.includes('لم تسجّل أي عميلة بعد'));
  });

  await t('details: every field the API provides, Riyadh dates, and a clear note that booking history is not available', () => {
    const html = render(CustomerDetails, [], { customer: customer({ phone: '+966511111111' }) });
    for (const text of ['البريد الإلكتروني', 'noura@example.test', '+966511111111', 'مؤكد', 'فعّال', 'تاريخ التسجيل', 'آخر دخول', 'عدد الحجوزات', 'سجل حجوزات العميلة غير متاح']) {
      assert.ok(html.includes(text), text);
    }
    const never = render(CustomerDetails, [], { customer: customer({ lastLoginAt: null, emailVerified: false }) });
    assert.ok(never.includes('—') && never.includes('غير مؤكد'));
  });

  await t('page and navigation: Clients renders the real panel and is listed in the real-mode sidebar', () => {
    const html = render(AdminClientsPage);
    assert.ok(html.includes('جارٍ تحميل العميلات') && !html.includes(MOCK_MARKER));
    assert.ok(isAdminPageAvailable('/admin/clients'));
    assert.ok(visibleAdminNavGroups().flatMap((g) => g.items.map((i) => i.to)).includes('/admin/clients'));
  });
  await server.close();
}

console.log('Mock mode');
{
  const server = await startVite(false);
  const mod = (p) => server.ssrLoadModule(p);
  const { AdminClientsPage } = await mod('/src/pages/admin/AdminClientsPage.tsx');

  await t('Clients keeps the existing mock screen and calls no API', () => {
    const html = render(AdminClientsPage);
    assert.ok(html.includes('العميلات') && !html.includes('جارٍ تحميل العميلات') && !html.includes('الاسم أو البريد الإلكتروني أو الجوال'), 'mock screen');
    assert.deepEqual(calls, []);
  });
  await server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
