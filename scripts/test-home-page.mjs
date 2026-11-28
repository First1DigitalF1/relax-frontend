// Home page catalog tests (S7-4): hero built from the first popular active service, catalog-driven counts, and the
// loading / error-retry / empty states of the services and packages sections. The page is rendered on the server with
// a pre-set React Query cache. Mock mode, in-memory localStorage; no network, no DB.
// No test framework/dependency: loaded through the project's own Vite (ssrLoadModule).   npm run test:home-page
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
// zustand persist storage; libraries that see a window during server rendering may also register listeners.
globalThis.window ??= { localStorage: globalThis.localStorage, addEventListener() {}, removeEventListener() {} };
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
const BUSY = 'aria-busy="true"';
const HERO = 'data-testid="home-hero-service"';

try {
  const mod = (p) => server.ssrLoadModule(p);
  const { HomePage } = await mod('/src/pages/public/HomePage.tsx');
  const { api } = await mod('/src/lib/api.ts');
  const P = await mod('/src/lib/pricing.ts');
  const React = (await import('react')).default; // same instances as the loaded page (node_modules are external)
  const { renderToString } = await import('react-dom/server');
  const { MemoryRouter } = await import('react-router-dom');
  const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
  const h = React.createElement;

  const seedServices = await api.getServices();
  const seedPackages = await api.getPackages();
  const cities = await api.getCitiesAndBranches();

  /** cache value: undefined = loading, 'error' = failed with no data, { staleThenFailed } = old data + failed refetch. */
  const render = async (opts) => {
    const { services } = opts;
    const packages = 'packages' in opts ? opts.packages : seedPackages; // explicit undefined = still loading
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false, retryOnMount: false } } });
    const fill = async (key, value) => {
      if (value === 'error') {
        await client.prefetchQuery({ queryKey: [key], queryFn: () => Promise.reject(new Error('API down')), retry: false });
      } else if (value && value.staleThenFailed) {
        client.setQueryData([key], value.staleThenFailed);
        await client.fetchQuery({ queryKey: [key], queryFn: () => Promise.reject(new Error('API down')), staleTime: 0, retry: false }).catch(() => {});
      } else if (value !== undefined) {
        client.setQueryData([key], value);
      }
    };
    await fill('services', services);
    await fill('packages', packages);
    client.setQueryData(['cities-branches'], cities);
    return renderToString(h(QueryClientProvider, { client }, h(MemoryRouter, null, h(HomePage))));
  };
  /** The complete hero card: from its opening <div data-testid=…> to the matching </div> (balanced), or null. */
  const heroHtml = (html) => {
    const marker = html.indexOf(HERO);
    if (marker < 0) return null;
    const start = html.lastIndexOf('<div', marker);
    const tag = /<div\b|<\/div>/g;
    tag.lastIndex = start;
    let depth = 0;
    for (let m = tag.exec(html); m; m = tag.exec(html)) {
      depth += m[0] === '</div>' ? -1 : 1;
      if (depth === 0) return html.slice(start, m.index + '</div>'.length);
    }
    return null;
  };

  // Fixtures: display order = array order. The first popular service is inactive, so the hero must skip it.
  const mk = (id, over = {}) => ({ ...seedServices[0], id, slug: `slug-${id}`, nameAr: `خدمة ${id}`, popular: false, active: true, ...over });
  const inactivePopular = mk('a', { popular: true, active: false, nameAr: 'خدمة موقوفة شائعة' });
  const plain = mk('b', { nameAr: 'خدمة عادية' });
  const firstPopular = mk('c', { popular: true, nameAr: 'الخدمة الشائعة الأولى', price: 299.5, rating: 4.8, shortDescription: 'وصف قصير' });
  const secondPopular = mk('d', { popular: true, nameAr: 'الخدمة الشائعة الثانية' });
  const catalog = [inactivePopular, plain, firstPopular, secondPopular];

  // ── Hero ──
  await t('hero: first ACTIVE popular service in display order (inactive popular skipped), with its live details', async () => {
    const html = await render({ services: catalog });
    const hero = heroHtml(html);
    assert.ok(hero, 'hero shown');
    assert.ok(hero.includes('الخدمة الشائعة الأولى'));
    assert.ok(!hero.includes('خدمة موقوفة شائعة') && !hero.includes('الخدمة الشائعة الثانية'));
    // Scoped to the hero card: the same service also appears in the services grid below.
    assert.ok(hero.includes(P.formatPrice(299.5)), 'live price in the hero, not rounded');
    assert.ok(hero.includes('4.8'), 'live rating in the hero');
    assert.ok(hero.includes('وصف قصير'), 'live description in the hero');
    assert.ok(!hero.includes('خدمة عادية') && !hero.includes('عرض جميع الخدمات'), 'hero chunk ends at the card');
  });
  await t('hero: hidden when no active popular service exists (only an inactive one)', async () => {
    const html = await render({ services: [inactivePopular, plain] });
    assert.ok(!html.includes(HERO));
    assert.ok(!html.includes('خدمة موقوفة شائعة'));
  });
  await t('hero: hidden while loading, after a failed request, and when only older cached data remains after a failed refetch', async () => {
    assert.ok(!(await render({ services: undefined })).includes(HERO));
    assert.ok(!(await render({ services: 'error' })).includes(HERO));
    assert.ok(!(await render({ services: { staleThenFailed: catalog } })).includes(HERO));
  });
  await t('hero: no hard-coded service, price, rating, slug or count left in the page source', () => {
    const s = src('src/pages/public/HomePage.tsx');
    for (const bad of ['4.96', '349 ر.س', 'moroccan-royal-bath', 'الحمام المغربي الملكي الفاخر', 'عرض جميع الخدمات (8)']) {
      assert.ok(!s.includes(bad), `still contains ${bad}`);
    }
    assert.match(s, /navigate\(`\/services\/\$\{heroService\.slug\}`\)/);
  });

  // ── Services section ──
  await t('services: "view all" count is the number of active public services; first 6 shown', async () => {
    const many = Array.from({ length: 8 }, (_, i) => mk(`m${i}`, { nameAr: `جلسة رقم ${i}` }));
    const html = await render({ services: [...many, inactivePopular] });
    assert.ok(html.includes('عرض جميع الخدمات (8)'), 'inactive one not counted');
    assert.ok(html.includes('جلسة رقم 5') && !html.includes('جلسة رقم 6'), 'first 6 only');
  });
  await t('services: loading skeleton, no count yet', async () => {
    const html = await render({ services: undefined });
    assert.ok(html.includes(BUSY));
    assert.ok(html.includes('عرض جميع الخدمات') && !/عرض جميع الخدمات \(\d+\)/.test(html));
  });
  await t('services: error state with Arabic retry (no empty grid)', async () => {
    const html = await render({ services: 'error' });
    assert.ok(html.includes('تعذّر تحميل الخدمات') && html.includes('إعادة المحاولة'));
  });
  await t('services: empty catalog message', async () => {
    const html = await render({ services: [] });
    assert.ok(html.includes('لا توجد خدمات متاحة حالياً'));
    assert.ok(html.includes('عرض جميع الخدمات (0)'));
  });

  // ── Packages section ──
  await t('packages: visible packages with live prices and the S4 disabled booking button; hidden ones excluded', async () => {
    const hidden = { ...seedPackages[0], id: 'pkg-hidden', nameAr: 'باقة مخفية', hasUnavailableServices: true };
    const html = await render({ services: catalog, packages: [...seedPackages, hidden] });
    const visible = seedPackages.filter((p) => p.active && !p.hasUnavailableServices);
    assert.ok(visible.length > 0);
    for (const p of visible) assert.ok(html.includes(p.nameAr), p.nameAr);
    assert.ok(!html.includes('باقة مخفية'));
    assert.equal(html.split('>حجز الباقات قريباً<').length - 1, visible.length);
  });
  await t('packages: loading skeleton, error with retry, and empty message', async () => {
    assert.ok((await render({ services: catalog, packages: undefined })).includes(BUSY));
    const err = await render({ services: catalog, packages: 'error' });
    assert.ok(err.includes('تعذّر تحميل الباقات') && err.includes('إعادة المحاولة'));
    assert.ok((await render({ services: catalog, packages: [] })).includes('لا توجد باقات متاحة حالياً'));
  });

  // ── Wiring ──
  await t('retry buttons refetch their own query; no mode-specific branches', () => {
    const s = src('src/pages/public/HomePage.tsx');
    assert.ok(s.includes('onRetry={() => void servicesQuery.refetch()}'));
    assert.ok(s.includes('onRetry={() => void packagesQuery.refetch()}'));
    assert.ok(!/USE_REAL_API|ORDER_CREATION_AVAILABLE/.test(s));
  });

  // ── /reviews (public): seeded demo reviews only in mock mode ──
  await t('reviews page (mock mode): seeded demo reviews shown unchanged', async () => {
    const { ReviewsPage } = await mod('/src/pages/public/ReviewsPage.tsx');
    const { SEED_REVIEWS } = await mod('/src/data/reviews.ts');
    const html = renderToString(React.createElement(MemoryRouter, null, React.createElement(ReviewsPage)));
    for (const r of SEED_REVIEWS) assert.ok(html.includes(r.clientName), r.clientName);
    assert.ok(html.includes('آراء وتقييمات ضيفاتنا') && html.includes('920+'));
    assert.ok(!html.includes('سيتم عرض التقييمات هنا'));
  });

  await t('contact page (mock mode): demo form unchanged; inbox nav keeps its demo badge', async () => {
    const { ContactPage } = await mod('/src/pages/public/ContactPage.tsx');
    const html = renderToString(React.createElement(MemoryRouter, null, React.createElement(ContactPage)));
    assert.ok(html.includes('إرسال الرسالة') && html.includes('رقم الجوال') && !html.includes('استقبال الرسائل عبر الموقع قريبًا'));
    const { visibleAdminNavGroups } = await mod('/src/components/layout/Sidebar.tsx');
    const inbox = visibleAdminNavGroups(false).flatMap((g) => g.items).find((i) => i.to === '/admin/inbox');
    assert.equal(inbox?.badge, '3', 'mock mode unchanged');
  });
} finally {
  await server.close();
}

// ── /reviews in REAL API mode: no invented reviews, ratings or counts; honest placeholder ──
{
  process.env.VITE_USE_REAL_API = 'true';
  const real = await createServer({
    root,
    configFile: path.join(root, 'vite.config.ts'),
    envDir: mkdtempSync(path.join(tmpdir(), 'relax-env-')),
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
  });
  try {
    const { ReviewsPage } = await real.ssrLoadModule('/src/pages/public/ReviewsPage.tsx');
    const { SEED_REVIEWS } = await real.ssrLoadModule('/src/data/reviews.ts');
    const React = (await import('react')).default;
    const { renderToString } = await import('react-dom/server');
    const { MemoryRouter } = await import('react-router-dom');
    await t('reviews page (real mode): no seeded names, ratings or counts; real reviews load from the API', async () => {
      const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const html = renderToString(React.createElement(QueryClientProvider, { client: qc }, React.createElement(MemoryRouter, null, React.createElement(ReviewsPage))));
      for (const r of SEED_REVIEWS) {
        assert.ok(!html.includes(r.clientName), `seed name shown: ${r.clientName}`);
        assert.ok(!html.includes(r.comment), 'seed comment shown');
      }
      for (const fake of ['4.9', '920+', 'تقييمات حقيقية موثقة']) assert.ok(!html.includes(fake), fake);
      assert.ok(html.includes('آراء العميلات') && html.includes('جارٍ تحميل التقييمات'), 'title + loading state (published reviews come from GET /public/reviews)');
    });

    await t('contact page (real mode, A.5): no fake "message received" form; honest coming-soon notice', async () => {
      const { ContactPage } = await real.ssrLoadModule('/src/pages/public/ContactPage.tsx');
      const html = renderToString(React.createElement(MemoryRouter, null, React.createElement(ContactPage)));
      assert.ok(html.includes('استقبال الرسائل عبر الموقع قريبًا') && html.includes('href="/booking"'));
      for (const s of ['إرسال الرسالة', 'رقم الجوال', 'كيف يمكننا مساعدتك اليوم؟']) assert.ok(!html.includes(s), `no form: ${s}`);
      assert.ok(html.includes('تواصل معنا') && html.includes('البريد الإلكتروني'), 'contact details still shown');
    });

    await t('admin nav (real mode): the demo inbox is listed as "تجريبي" without its hard-coded "3" badge', async () => {
      const { visibleAdminNavGroups } = await real.ssrLoadModule('/src/components/layout/Sidebar.tsx');
      const items = visibleAdminNavGroups(true).flatMap((g) => g.items);
      const inbox = items.find((i) => i.to === '/admin/inbox');
      assert.ok(inbox && inbox.simulated === true, 'inbox shown, marked as demo data');
      assert.ok(!items.some((i) => i.badge), 'no hard-coded badges in real mode');
    });
  } finally {
    await real.close();
  }
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
