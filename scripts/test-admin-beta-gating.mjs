// Real API mode must never pass demo data off as real admin data: every admin page is shown, and pages that still use
// demo data are marked "تجريبي" in the sidebar, wrapped in a "بيانات تجريبية" banner, and cannot write to the real
// backend. Real-API pages are unchanged; mock mode is unchanged.
// No network, no DB, no files written. Loaded through the project's own Vite (ssrLoadModule), once per mode.
//   npm run test:admin-beta-gating  (or node scripts/test-admin-beta-gating.mjs)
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
globalThis.fetch = async () => { throw new Error('no network in this test'); };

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
  try { await fn(); passed++; console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e?.stack ?? e}`); }
};

const REAL_PAGES = ['/admin', '/admin/calendar', '/admin/bookings', '/admin/services', '/admin/staff', '/admin/cities', '/admin/holidays', '/admin/audit-log', '/admin/profile', '/admin/clients', '/admin/marketing',
  // Wave 2 (approved): reviews moderation, commissions ledger, admin roles.
  '/admin/reviews', '/admin/commissions', '/admin/roles'];
const NOT_IN_SIDEBAR = ['/admin/profile']; // reached from the top-bar user menu

async function load(realApi) {
  const server = await startVite(realApi);
  const mod = (p) => server.ssrLoadModule(p);
  const React = (await import('react')).default;
  const { renderToString } = await import('react-dom/server');
  const { MemoryRouter, matchRoutes } = await import('react-router-dom');
  const sidebar = await mod('/src/components/layout/Sidebar.tsx');
  const topBar = await mod('/src/components/layout/TopBar.tsx');
  const { adminRoutes } = await mod('/src/router/routes/admin.tsx');
  const { SimulatedDataPage } = await mod('/src/components/layout/SimulatedDataPage.tsx');
  const h = React.createElement;
  const render = (el, url = '/admin') => renderToString(h(MemoryRouter, { initialEntries: [url] }, el)).replaceAll('<!-- -->', '');
  /** The element the router would render for a URL inside the admin shell. */
  const leaf = (url) => matchRoutes(adminRoutes, url)?.at(-1)?.route;
  const navPaths = (groups) => groups.flatMap((g) => g.items.map((i) => i.to));
  return { server, mod, h, render, leaf, sidebar, topBar, adminRoutes, SimulatedDataPage, navPaths };
}

console.log('Real API mode');
{
  const x = await load(true);
  const allNav = x.navPaths(x.sidebar.ADMIN_NAV_GROUPS);
  const shell = x.adminRoutes.find((r) => r.path === '/admin');

  await t('sidebar lists every page; demo-data pages are marked "تجريبي" with no fake counters, real pages unmarked', () => {
    const groups = x.sidebar.visibleAdminNavGroups();
    const items = groups.flatMap((g) => g.items);
    for (const p of allNav) assert.ok(items.some((i) => i.to === p), `listed: ${p}`);
    for (const i of items) {
      const real = REAL_PAGES.includes(i.to);
      assert.equal(!!i.simulated, !real, i.to);
      if (i.simulated) assert.equal(i.badge, undefined, `no demo badge on ${i.to}`);
    }
    assert.ok(groups.every((g) => g.items.length > 0), 'no empty group headings');
  });

  await t('rendered sidebar shows real and simulated pages, simulated ones labelled', () => {
    const html = x.render(x.h(x.sidebar.Sidebar));
    for (const label of ['الحجوزات', 'الخدمات والباقات', 'مزودات الخدمة', 'المدن والفروع', 'أيام الإجازة الرسمية', 'سجل التدقيق', 'العميلات', 'الكوبونات', 'آراء العميلات', 'الأدوار والصلاحيات',
      'الطلبات', 'التحليلات والتقارير', 'صندوق الوارد', 'التذاكر والدعم']) assert.ok(html.includes(label), label);
    const marks = html.split('>تجريبي<').length - 1;
    assert.equal(marks, allNav.filter((p) => !REAL_PAGES.includes(p)).length, 'one "تجريبي" mark per simulated page');
  });

  await t('direct URL to every demo-data page renders that page inside the "بيانات تجريبية" wrapper; real pages are never wrapped', () => {
    const simulated = shell.children.filter((r) => !r.index).map((r) => `/admin/${r.path}`).filter((p) => !REAL_PAGES.includes(p));
    assert.ok(simulated.includes('/admin/orders') && simulated.includes('/admin/settings') && !simulated.includes('/admin/clients') && !simulated.includes('/admin/calendar'));
    for (const url of simulated) {
      const el = x.leaf(url).element;
      assert.equal(el.type, x.SimulatedDataPage, url);
      assert.ok(el.props.children, `${url} keeps its own page inside`);
    }
    for (const url of REAL_PAGES) assert.notEqual(x.leaf(url).element.type, x.SimulatedDataPage, url);
    const html = x.render(x.h(x.SimulatedDataPage, null, x.h('p', null, 'محتوى الصفحة')));
    assert.ok(html.includes('بيانات تجريبية') && html.includes('لا يُحفظ أي تغيير') && html.includes('محتوى الصفحة'));
  });

  await t('while a demo-data page is open, writes to the real backend are refused (reads and sign-in/out allowed)', async () => {
    const httpMod = await x.mod('/src/lib/http.ts');
    const leave = httpMod.enterSimulatedPage();
    await assert.rejects(() => httpMod.http('POST', '/services', { nameAr: 'x' }), (e) => e.code === 'SIMULATED_READ_ONLY' && e.message.includes('بيانات تجريبية'));
    await assert.rejects(() => httpMod.http('PATCH', '/cities/c1', {}), (e) => e.code === 'SIMULATED_READ_ONLY');
    assert.equal(httpMod.isSimulatedWriteBlocked('GET', '/services'), false, 'reads allowed');
    assert.equal(httpMod.isSimulatedWriteBlocked('POST', '/auth/logout'), false, 'sign-out allowed');
    leave(); leave();
    assert.equal(httpMod.isSimulatedWriteBlocked('POST', '/services'), false, 'guard released once, not below zero');
  });

  await t('the overview (/admin) is a real page now (Batch C): no redirect, its own component', () => {
    const index = x.leaf('/admin');
    assert.equal(index.index, true);
    assert.equal(index.element.props.to, undefined, 'no redirect');
    assert.notEqual(index.element.type, x.SimulatedDataPage);
  });

  await t('real-API pages keep their own page component; admin shell and login unchanged', () => {
    assert.equal(shell.element.props.allowedRoles.join(), 'ADMIN', 'still ADMIN-only');
    assert.ok(x.adminRoutes.some((r) => r.path === '/admin/login'), 'login route kept');
    assert.equal(allNav.length, 37, 'full nav definition untouched');
  });

  await t('top bar: demo search, demo notifications and mock blocked time hidden; profile real; settings shown (demo-data page)', () => {
    assert.deepEqual(x.topBar.topBarFeatures(), { search: false, notifications: false, blockedTime: false, profile: true, settings: true });
    const html = x.render(x.h(x.topBar.TopBar));
    assert.ok(!html.includes('ابحثي عن عميلة'), 'no demo search box');
    assert.ok(!html.includes('aria-label="الإشعارات"'), 'no demo notifications bell');
    assert.ok(html.includes('إنشاء') && html.includes('المتجر'), 'other top-bar actions kept');
  });
  await x.server.close();
}

console.log('Mock mode');
{
  const x = await load(false);
  const shell = x.adminRoutes.find((r) => r.path === '/admin');

  await t('sidebar lists every item, exactly as defined', () => {
    assert.deepEqual(x.sidebar.visibleAdminNavGroups(), x.sidebar.ADMIN_NAV_GROUPS);
    const html = x.render(x.h(x.sidebar.Sidebar));
    for (const label of ['التقويم', 'العميلات', 'أيام الإجازة الرسمية', 'الحجوزات']) assert.ok(html.includes(label), label);
  });

  await t('no route is replaced: overview index and every page keep their own component', () => {
    assert.equal(shell.children.length, 38);
    for (const r of shell.children) {
      assert.notEqual(r.element.type, x.SimulatedDataPage, r.path ?? 'index');
      assert.notEqual(r.element.props?.to, '/admin/bookings', 'no redirect');
    }
  });

  await t('top bar unchanged: search, notifications, blocked time, profile and settings all available', () => {
    assert.deepEqual(x.topBar.topBarFeatures(), { search: true, notifications: true, blockedTime: true, profile: true, settings: true });
    const html = x.render(x.h(x.topBar.TopBar));
    assert.ok(html.includes('ابحثي عن عميلة'), 'search box');
    assert.ok(html.includes('aria-label="الإشعارات"'), 'notifications bell');
  });
  await x.server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
