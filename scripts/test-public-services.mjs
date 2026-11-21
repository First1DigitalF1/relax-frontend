// Public service visibility tests (catalog stabilization S1): isServiceVisibleToVisitors, usePublicServices vs
// useServices, and which screens use which hook. Mock mode only, in-memory localStorage; no network, no DB.
// No test framework/dependency: loaded through the project's own Vite (ssrLoadModule).   npm run test:public-services
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.env.VITE_USE_REAL_API = 'false';
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
const server = await createServer({
  root,
  configFile: path.join(root, 'vite.config.ts'),
  envDir: mkdtempSync(path.join(tmpdir(), 'relax-env-')), // ignore .env.local; mode comes from process.env
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
});
let passed = 0;
let failed = 0;
const t = async (name, fn) => {
  try {
    await fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`  FAIL ${name}\n       ${String(e?.message ?? e).split('\n')[0]}`);
  }
};
const src = (p) => readFileSync(path.join(root, p), 'utf8');

try {
  const mod = (p) => server.ssrLoadModule(p);
  const V = await mod('/src/components/feature/services/services.ts');
  const P = await mod('/src/components/feature/packages/packages.ts');
  const hooks = await mod('/src/hooks/useServices.ts');
  const { api } = await mod('/src/lib/api.ts');
  const http = await mod('/src/lib/http.ts');
  const React = (await import('react')).default; // node_modules are external in Vite SSR: same instances as the hooks
  const { renderToString } = await import('react-dom/server');
  const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');

  /** Renders a hook once with ['services'] pre-filled in the cache and returns its `data` (no fetch happens). */
  const runHook = (useHook, services) => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
    client.setQueryData(['services'], services);
    let data;
    const Probe = () => {
      data = useHook().data;
      return null;
    };
    renderToString(React.createElement(QueryClientProvider, { client }, React.createElement(Probe)));
    return data;
  };

  await t('mode: mock (VITE_USE_REAL_API off)', () => assert.equal(http.USE_REAL_API, false));

  await t('isServiceVisibleToVisitors: active service is visible, inactive is not', () => {
    assert.equal(V.isServiceVisibleToVisitors({ active: true }), true);
    assert.equal(V.isServiceVisibleToVisitors({ active: false }), false);
  });

  await t('selectPublicServices: keeps active services in order, drops inactive ones', () => {
    const list = [{ id: 'a', active: true }, { id: 'b', active: false }, { id: 'c', active: true }];
    assert.deepEqual(V.selectPublicServices(list).map((s) => s.id), ['a', 'c']);
    assert.deepEqual(V.selectPublicServices([]), []);
  });

  // Deactivate one seeded service through the mock admin path (in-memory localStorage only).
  const before = await api.getServices();
  const target = before.find((s) => s.id === 'srv-2') ?? before[0];
  await api.updateService(target.id, {
    slug: target.slug,
    categoryId: (await api.getServiceCategories()).find((c) => c.id === target.categoryId || c.nameAr === target.category).id,
    nameAr: target.nameAr,
    nameEn: target.nameEn || null,
    shortDescriptionAr: target.shortDescription,
    shortDescriptionEn: target.shortDescriptionEn ?? null,
    descriptionAr: target.description,
    descriptionEn: target.descriptionEn ?? null,
    price: target.price,
    originalPrice: target.originalPrice ?? null,
    durationMinutes: target.durationMinutes,
    popular: target.popular,
    active: false,
    accentColor: target.accentColor,
    sortOrder: target.sortOrder ?? 0,
  });
  const all = await api.getServices();

  await t('mock getServices stays unfiltered (admin source): still returns the deactivated service', () => {
    assert.equal(all.length, before.length);
    assert.equal(all.find((s) => s.id === target.id)?.active, false);
  });

  await t('useServices (admin) returns every cached service, inactive included', () => {
    const data = runHook(hooks.useServices, all);
    assert.equal(data.length, all.length);
    assert.ok(data.some((s) => s.id === target.id && !s.active));
  });

  await t('usePublicServices (storefront) returns active services only, from the same ["services"] cache', () => {
    const data = runHook(hooks.usePublicServices, all);
    assert.equal(data.length, all.filter((s) => s.active).length);
    assert.ok(data.length > 0 && data.every((s) => s.active));
    assert.ok(!data.some((s) => s.id === target.id));
  });

  await t('real-API-shaped admin list (active + inactive) is filtered the same way', () => {
    const apiShaped = [
      { id: 'srv-x', active: true, category: 'تجربة', categoryId: 'cat-x', addons: [] },
      { id: 'zz-smoke-service', active: false, category: 'تجربة', categoryId: 'cat-x', addons: [] },
    ];
    assert.deepEqual(runHook(hooks.usePublicServices, apiShaped).map((s) => s.id), ['srv-x']);
    assert.equal(runHook(hooks.useServices, apiShaped).length, 2);
  });

  const PUBLIC = [
    'src/pages/public/ServicesPage.tsx',
    'src/pages/public/ServiceDetailPage.tsx',
    'src/pages/public/HomePage.tsx',
    'src/pages/public/BookingPage.tsx',
    'src/components/feature/cart/CartDrawer.tsx',
  ];
  const ADMIN = [
    'src/pages/admin/AdminServicesPage.tsx',
    'src/components/feature/packages/PackageFormModal.tsx',
    'src/components/feature/orders/NewOrderModal.tsx',
    'src/pages/admin/AdminBookingsPage.tsx',
    'src/pages/admin/AdminOverviewPage.tsx',
    'src/pages/admin/AdminReportsPage.tsx',
    'src/pages/admin/AdminStaffPage.tsx',
  ];
  await t('the five customer-facing screens use usePublicServices and never useServices (source check)', () => {
    for (const f of PUBLIC) {
      const s = src(f);
      assert.ok(/usePublicServices\(\)/.test(s), `${f}: usePublicServices() not called`);
      assert.ok(!/\buseServices\(\)/.test(s), `${f}: still calls useServices()`);
    }
  });
  await t('admin screens keep the unfiltered useServices (source check)', () => {
    for (const f of ADMIN) {
      const s = src(f);
      assert.ok(/\buseServices\(\)/.test(s), `${f}: useServices() not called`);
      assert.ok(!/usePublicServices/.test(s), `${f}: uses usePublicServices`);
    }
  });

  await t('package visibility unchanged: isPackageVisibleToVisitors = active && !hasUnavailableServices', () => {
    assert.equal(P.isPackageVisibleToVisitors({ active: true, hasUnavailableServices: false }), true);
    assert.equal(P.isPackageVisibleToVisitors({ active: true, hasUnavailableServices: true }), false);
    assert.equal(P.isPackageVisibleToVisitors({ active: false, hasUnavailableServices: false }), false);
  });
} finally {
  await server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
