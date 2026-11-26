// Batch A: Real API mode must never show mock/demo data as real admin data. Mock-only admin pages are hidden from the
// sidebar and their routes render "not available in Beta"; real-API pages stay reachable; mock mode is unchanged.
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
const UNAVAILABLE = 'غير متاح في نسخة Beta حاليًا';

async function load(realApi) {
  const server = await startVite(realApi);
  const mod = (p) => server.ssrLoadModule(p);
  const React = (await import('react')).default;
  const { renderToString } = await import('react-dom/server');
  const { MemoryRouter, matchRoutes } = await import('react-router-dom');
  const sidebar = await mod('/src/components/layout/Sidebar.tsx');
  const topBar = await mod('/src/components/layout/TopBar.tsx');
  const { adminRoutes } = await mod('/src/router/routes/admin.tsx');
  const { AdminBetaUnavailablePage } = await mod('/src/pages/admin/AdminBetaUnavailablePage.tsx');
  const h = React.createElement;
  const render = (el, url = '/admin') => renderToString(h(MemoryRouter, { initialEntries: [url] }, el)).replaceAll('<!-- -->', '');
  /** The element the router would render for a URL inside the admin shell. */
  const leaf = (url) => matchRoutes(adminRoutes, url)?.at(-1)?.route;
  const navPaths = (groups) => groups.flatMap((g) => g.items.map((i) => i.to));
  return { server, h, render, leaf, sidebar, topBar, adminRoutes, AdminBetaUnavailablePage, navPaths };
}

console.log('Real API mode');
{
  const x = await load(true);
  const allNav = x.navPaths(x.sidebar.ADMIN_NAV_GROUPS);
  const shell = x.adminRoutes.find((r) => r.path === '/admin');

  await t('sidebar lists only real-API pages (overview, calendar, bookings, clients, services, staff, cities, holidays, coupons, audit log, reviews, commissions, roles)', () => {
    assert.deepEqual(x.navPaths(x.sidebar.visibleAdminNavGroups()).sort(), REAL_PAGES.filter((p) => !NOT_IN_SIDEBAR.includes(p)).sort());
    assert.ok(x.sidebar.visibleAdminNavGroups().every((g) => g.items.length > 0), 'no empty group headings');
  });

  await t('rendered sidebar shows the real pages and none of the mock-only ones', () => {
    const html = x.render(x.h(x.sidebar.Sidebar));
    for (const label of ['الحجوزات', 'الخدمات والباقات', 'مزودات الخدمة', 'المدن والفروع', 'أيام الإجازة الرسمية', 'سجل التدقيق', 'العميلات', 'الكوبونات', 'آراء العميلات', 'الأدوار والصلاحيات']) assert.ok(html.includes(label), label);
    for (const label of ['الطلبات', 'التسويق والولاء', 'الإعدادات', 'التحليلات والتقارير', 'صندوق الوارد', 'التذاكر والدعم']) {
      assert.ok(!html.includes(label), `hidden: ${label}`);
    }
  });

  await t('direct URL to every hidden page renders "not available in Beta", never the mock page', () => {
    const hidden = shell.children.filter((r) => !r.index).map((r) => `/admin/${r.path}`).filter((p) => !REAL_PAGES.includes(p));
    assert.equal(hidden.length, shell.children.filter((r) => !r.index).length - REAL_PAGES.filter((p) => p !== '/admin').length, 'every non-real route is hidden');
    assert.ok(!hidden.includes('/admin/profile') && hidden.includes('/admin/orders') && !hidden.includes('/admin/clients') && !hidden.includes('/admin/calendar') && !hidden.includes('/admin/holidays'));
    for (const url of hidden) assert.equal(x.leaf(url).element.type, x.AdminBetaUnavailablePage, url);
    const html = x.render(x.h(x.AdminBetaUnavailablePage), '/admin/orders');
    assert.ok(html.includes(UNAVAILABLE));
    assert.ok(html.includes('href="/admin/bookings"'), 'links to the real bookings page');
  });

  await t('the overview (/admin) is a real page now (Batch C): no redirect, its own component', () => {
    const index = x.leaf('/admin');
    assert.equal(index.index, true);
    assert.equal(index.element.props.to, undefined, 'no redirect');
    assert.notEqual(index.element.type, x.AdminBetaUnavailablePage);
  });

  await t('real-API pages keep their own page component; admin shell and login unchanged', () => {
    for (const url of REAL_PAGES) assert.notEqual(x.leaf(url).element.type, x.AdminBetaUnavailablePage, url);
    assert.equal(shell.element.props.allowedRoles.join(), 'ADMIN', 'still ADMIN-only');
    assert.ok(x.adminRoutes.some((r) => r.path === '/admin/login'), 'login route kept');
    assert.equal(allNav.length, 37, 'full nav definition untouched');
  });

  await t('top bar: demo search, demo notifications, mock blocked time and settings hidden; profile is real (Batch D)', () => {
    assert.deepEqual(x.topBar.topBarFeatures(), { search: false, notifications: false, blockedTime: false, profile: true, settings: false });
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
      assert.notEqual(r.element.type, x.AdminBetaUnavailablePage, r.path ?? 'index');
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
