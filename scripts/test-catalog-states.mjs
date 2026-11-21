// Catalog page states tests (catalog stabilization S5): loading, API error + retry, genuine not-found and ready states
// on /services, /services/:slug, /packages and /packages/:slug. Pages are rendered with a pre-set React Query cache
// (no fetch happens during server rendering). Mock mode, in-memory localStorage; no network, no DB.
// No test framework/dependency: loaded through the project's own Vite (ssrLoadModule).   npm run test:catalog-states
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
globalThis.window ??= { localStorage: globalThis.localStorage }; // zustand persist (cart/ui stores)
globalThis.fetch = async (url) => {
  throw new Error(`unexpected network call: ${url}`);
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

const SERVICE_NOT_FOUND = 'الخدمة غير متوفرة';
const PACKAGE_NOT_FOUND = 'الباقة غير موجودة';
const SERVICES_ERROR = 'تعذّر تحميل الخدمات';
const PACKAGES_ERROR = 'تعذّر تحميل الباقات';
const RETRY = 'إعادة المحاولة';
const BUSY = 'aria-busy="true"';

try {
  const mod = (p) => server.ssrLoadModule(p);
  const S = await mod('/src/components/feature/catalog/catalogState.ts');
  const C = await mod('/src/components/feature/catalog/CatalogStates.tsx');
  const { ServicesPage } = await mod('/src/pages/public/ServicesPage.tsx');
  const { ServiceDetailPage } = await mod('/src/pages/public/ServiceDetailPage.tsx');
  const { PackagesPage } = await mod('/src/pages/public/PackagesPage.tsx');
  const { PackageDetailPage } = await mod('/src/pages/public/PackageDetailPage.tsx');
  const { api } = await mod('/src/lib/api.ts');
  const React = (await import('react')).default; // same instances as the loaded pages (node_modules are external)
  const { renderToString } = await import('react-dom/server');
  const { MemoryRouter, Routes, Route } = await import('react-router-dom');
  const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
  const h = React.createElement;

  const services = await api.getServices();
  const packages = await api.getPackages();
  const service = services[0];
  const pkg = packages[0];

  /**
   * cache: undefined = nothing loaded yet (loading), 'error' = the request failed with no data, otherwise the data.
   */
  const render = async (element, url, { services: sv, packages: pk, retryOnMount = false } = {}) => {
    // retryOnMount: false renders the state *after* the page's own request has failed. With the default (true) a
    // mounting page first retries an errored query and correctly shows "loading" meanwhile; server rendering cannot run
    // that retry, so the harness skips it. The pages' hooks themselves are unchanged.
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false, retryOnMount } } });
    const fill = async (key, value) => {
      if (value === 'error') {
        await client.prefetchQuery({ queryKey: [key], queryFn: () => Promise.reject(new Error('API down')), retry: false });
        assert.equal(client.getQueryState([key]).status, 'error');
      } else if (value !== undefined) {
        client.setQueryData([key], value);
      }
    };
    await fill('services', sv);
    await fill('packages', pk);
    return renderToString(
      h(QueryClientProvider, { client }, h(MemoryRouter, { initialEntries: [url] }, h(Routes, null, element)))
    );
  };
  const route = (p, C) => h(Route, { path: p, element: h(C) });

  // ── Pure state rules ──
  await t('catalogListState: data -> ready (even after a failed refetch); error without data -> error; else loading', () => {
    assert.equal(S.catalogListState({ data: undefined, isError: false }), 'loading');
    assert.equal(S.catalogListState({ data: undefined, isError: true }), 'error');
    assert.equal(S.catalogListState({ data: [], isError: false }), 'ready');
    assert.equal(S.catalogListState({ data: [{}], isError: true }), 'ready');
  });
  await t('catalogDetailState: not-found only after data loaded and the item is missing', () => {
    assert.equal(S.catalogDetailState({ data: undefined, isError: false }, false), 'loading');
    assert.equal(S.catalogDetailState({ data: undefined, isError: true }, false), 'error');
    assert.equal(S.catalogDetailState({ data: [], isError: false }, false), 'notFound');
    assert.equal(S.catalogDetailState({ data: [{}], isError: false }, true), 'ready');
  });
  await t('CatalogLoadError: Arabic title per kind, retry action calls onRetry', () => {
    let calls = 0;
    const el = C.CatalogLoadError({ kind: 'services', onRetry: () => calls++ });
    assert.equal(el.props.title, SERVICES_ERROR);
    assert.equal(el.props.actionLabel, RETRY);
    el.props.onAction();
    assert.equal(calls, 1);
    assert.equal(C.CatalogLoadError({ kind: 'packages', onRetry: () => {} }).props.title, PACKAGES_ERROR);
  });

  // ── /services/:slug ──
  const sd = (cache, slug = service.slug) => render(route('/services/:slug', ServiceDetailPage), `/services/${slug}`, { services: cache });
  await t('/services/:slug loading: skeleton, no premature "not found"', async () => {
    const html = await sd(undefined);
    assert.ok(html.includes(BUSY));
    assert.ok(!html.includes(SERVICE_NOT_FOUND));
  });
  await t('/services/:slug API error: Arabic error + retry, no "not found"', async () => {
    const html = await sd('error');
    assert.ok(html.includes(SERVICES_ERROR) && html.includes(RETRY));
    assert.ok(!html.includes(SERVICE_NOT_FOUND));
  });
  await t('/services/:slug re-mounting after an earlier failure retries: shows loading, not error or "not found"', async () => {
    const html = await render(route('/services/:slug', ServiceDetailPage), `/services/${service.slug}`, {
      services: 'error',
      retryOnMount: true, // the library default the pages use
    });
    assert.ok(html.includes(BUSY));
    assert.ok(!html.includes(SERVICE_NOT_FOUND) && !html.includes(SERVICES_ERROR));
  });
  await t('/services/:slug genuine not-found after loading (unknown slug)', async () => {
    const html = await sd(services, 'no-such-service');
    assert.ok(html.includes(SERVICE_NOT_FOUND));
    assert.ok(!html.includes(BUSY) && !html.includes(SERVICES_ERROR));
  });
  await t('/services/:slug ready: shows the service', async () => {
    const html = await sd(services);
    assert.ok(html.includes(service.nameAr));
    assert.ok(!html.includes(SERVICE_NOT_FOUND));
  });
  await t('S1 kept: an inactive service is "not found" for customers even when the cache holds it', async () => {
    const withInactive = services.map((s) => (s.id === service.id ? { ...s, active: false } : s));
    const html = await sd(withInactive);
    assert.ok(html.includes(SERVICE_NOT_FOUND));
  });

  // ── /packages/:slug ──
  const pd = (cache, slug = pkg.slug) => render(route('/packages/:slug', PackageDetailPage), `/packages/${slug}`, { packages: cache });
  await t('/packages/:slug loading: skeleton, no premature "not found"', async () => {
    const html = await pd(undefined);
    assert.ok(html.includes(BUSY));
    assert.ok(!html.includes(PACKAGE_NOT_FOUND));
  });
  await t('/packages/:slug API error: Arabic error + retry, no "not found"', async () => {
    const html = await pd('error');
    assert.ok(html.includes(PACKAGES_ERROR) && html.includes(RETRY));
    assert.ok(!html.includes(PACKAGE_NOT_FOUND));
  });
  await t('/packages/:slug genuine not-found after loading (unknown slug)', async () => {
    const html = await pd(packages, 'no-such-package');
    assert.ok(html.includes(PACKAGE_NOT_FOUND));
  });
  await t('/packages/:slug ready: shows the package, S4 disabled booking button + /contact link kept', async () => {
    const html = await pd(packages);
    assert.ok(html.includes(pkg.nameAr));
    assert.match(html, /<button[^>]*disabled[^>]*>حجز الباقات قريباً<\/button>/);
    assert.match(html, /href="\/contact"/);
  });
  await t('S1/D1 kept: a package with an unavailable service is "not found" for customers', async () => {
    const hidden = packages.map((p) => (p.id === pkg.id ? { ...p, hasUnavailableServices: true } : p));
    assert.ok((await pd(hidden)).includes(PACKAGE_NOT_FOUND));
  });

  // ── /services and /packages lists ──
  const sl = (cache) => render(route('/services', ServicesPage), '/services', { services: cache });
  const pl = (cache) => render(route('/packages', PackagesPage), '/packages', { packages: cache });
  await t('/services: loading skeleton; API error with retry (not an empty search result); empty catalog message', async () => {
    assert.ok((await sl(undefined)).includes(BUSY));
    const err = await sl('error');
    assert.ok(err.includes(SERVICES_ERROR) && err.includes(RETRY));
    assert.ok(!err.includes('لم نجد خدمات مطابقة'));
    const empty = await sl([]);
    assert.ok(empty.includes('لا توجد خدمات متاحة حالياً'));
    assert.ok(!empty.includes('لم نجد خدمات مطابقة'));
  });
  await t('/services ready: active services listed, inactive ones hidden (S1)', async () => {
    const withInactive = services.map((s) => (s.id === service.id ? { ...s, active: false } : s));
    const html = await sl(withInactive);
    assert.ok(!html.includes(service.nameAr));
    assert.ok(html.includes(services[1].nameAr));
  });
  await t('/packages: loading skeleton; API error with retry; empty message', async () => {
    assert.ok((await pl(undefined)).includes(BUSY));
    const err = await pl('error');
    assert.ok(err.includes(PACKAGES_ERROR) && err.includes(RETRY));
    assert.ok((await pl([])).includes('لا توجد باقات متاحة حالياً'));
  });
  await t('/packages ready: visible packages with the S4 disabled button; unavailable ones hidden', async () => {
    const hidden = packages.map((p) => (p.id === pkg.id ? { ...p, hasUnavailableServices: true } : p));
    const html = await pl(hidden);
    assert.ok(!html.includes(pkg.nameAr));
    assert.equal(html.split('>حجز الباقات قريباً<').length - 1, packages.length - 1);
  });

  await t('retry is wired to the page query refetch on all four pages; no mode-specific branches (source check)', () => {
    const files = {
      'src/pages/public/ServicesPage.tsx': 'servicesQuery',
      'src/pages/public/ServiceDetailPage.tsx': 'servicesQuery',
      'src/pages/public/PackagesPage.tsx': 'packagesQuery',
      'src/pages/public/PackageDetailPage.tsx': 'packagesQuery',
    };
    for (const [f, q] of Object.entries(files)) {
      const s = src(f);
      assert.ok(s.includes(`onRetry={() => void ${q}.refetch()}`), `${f}: retry not wired`);
      assert.ok(!/USE_REAL_API|ORDER_CREATION_AVAILABLE/.test(s), `${f}: branches on mode`);
    }
  });
} finally {
  await server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
