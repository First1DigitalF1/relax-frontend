// Pricing display tests (catalog stabilization S6): src/lib/pricing.ts rules and their use on the customer pages and
// cart. Mock mode, in-memory localStorage; no network, no DB.
// No test framework/dependency: loaded through the project's own Vite (ssrLoadModule).   npm run test:pricing
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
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
const CUSTOMER_FILES = [
  'src/pages/public/HomePage.tsx',
  'src/pages/public/ServicesPage.tsx',
  'src/pages/public/ServiceDetailPage.tsx',
  'src/pages/public/PackagesPage.tsx',
  'src/pages/public/PackageDetailPage.tsx',
  'src/pages/public/BookingPage.tsx',
  'src/components/feature/cart/CartDrawer.tsx',
];

try {
  const mod = (p) => server.ssrLoadModule(p);
  const P = await mod('/src/lib/pricing.ts');
  const { ServicesPage } = await mod('/src/pages/public/ServicesPage.tsx');
  const { ServiceDetailPage } = await mod('/src/pages/public/ServiceDetailPage.tsx');
  const { PackagesPage } = await mod('/src/pages/public/PackagesPage.tsx');
  const { PackageDetailPage } = await mod('/src/pages/public/PackageDetailPage.tsx');
  const { useCartStore } = await mod('/src/stores/cartStore.ts');
  const { api } = await mod('/src/lib/api.ts');
  const React = (await import('react')).default; // same instances as the loaded pages (node_modules are external)
  const { renderToString } = await import('react-dom/server');
  const { MemoryRouter, Routes, Route } = await import('react-router-dom');
  const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
  const h = React.createElement;

  // ── Rules ──
  await t('isValidPrice: finite numbers >= 0 only', () => {
    for (const ok of [0, 1, 499.5]) assert.equal(P.isValidPrice(ok), true, String(ok));
    for (const bad of [-1, NaN, Infinity, -Infinity, '100', null, undefined, {}]) assert.equal(P.isValidPrice(bad), false, String(bad));
  });
  await t('priceDisplay: valid discount -> original price, amount and whole percent', () => {
    assert.deepEqual(P.priceDisplay(450, 600), { price: 450, originalPrice: 600, discountAmount: 150, discountPercent: 25 });
    assert.deepEqual(P.priceDisplay(299.99, 350), { price: 299.99, originalPrice: 350, discountAmount: 50.01, discountPercent: 14 });
    assert.deepEqual(P.priceDisplay(0, 100), { price: 0, originalPrice: 100, discountAmount: 100, discountPercent: 100 });
  });
  await t('priceDisplay: no original price, or not greater than the price -> no strike-through, no discount', () => {
    for (const orig of [undefined, null, 450, 400, 0]) {
      assert.deepEqual(P.priceDisplay(450, orig), { price: 450, discountAmount: 0, discountPercent: 0 }, String(orig));
    }
  });
  await t('priceDisplay: invalid / negative / NaN / Infinity data never yields a discount or NaN', () => {
    assert.deepEqual(P.priceDisplay(450, -10), { price: 450, discountAmount: 0, discountPercent: 0 });
    assert.deepEqual(P.priceDisplay(450, NaN), { price: 450, discountAmount: 0, discountPercent: 0 });
    assert.deepEqual(P.priceDisplay(450, Infinity), { price: 450, discountAmount: 0, discountPercent: 0 });
    assert.deepEqual(P.priceDisplay(NaN, 600), { price: null, discountAmount: 0, discountPercent: 0 });
    assert.deepEqual(P.priceDisplay(-5, 600), { price: null, discountAmount: 0, discountPercent: 0 });
    assert.deepEqual(P.priceDisplay(undefined, 600), { price: null, discountAmount: 0, discountPercent: 0 });
  });
  await t('formatPrice: whole amounts without decimals, others with 2, never rounded to riyals; invalid -> "—"', () => {
    assert.equal(P.formatPrice(499), '499 ر.س');
    assert.equal(P.formatPrice(1250), '1,250 ر.س');
    assert.equal(P.formatPrice(499.5), '499.50 ر.س');
    assert.equal(P.formatPrice(0.1 + 0.2), '0.30 ر.س');
    assert.equal(P.formatPrice(0), '0 ر.س');
    for (const bad of [NaN, Infinity, -1, undefined, '10']) assert.equal(P.formatPrice(bad), '—', String(bad));
  });
  await t('package savings from the helper match the backend/mock rule max(0, originalPrice - price)', async () => {
    const { packageSavings } = await mod('/src/components/feature/packages/packages.ts');
    for (const [price, orig] of [[400, 500], [400, undefined], [500, 400], [499.99, 650.5]]) {
      assert.equal(P.priceDisplay(price, orig).discountAmount, packageSavings(price, orig), `${price}/${orig}`);
    }
  });

  // ── Customer pages (rendered with a pre-set React Query cache) ──
  const render = (element, url, cache) => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
    for (const [k, v] of Object.entries(cache)) client.setQueryData([k], v);
    return renderToString(h(QueryClientProvider, { client }, h(MemoryRouter, { initialEntries: [url] }, h(Routes, null, element))));
  };
  const route = (p, C) => h(Route, { path: p, element: h(C) });
  const basePkgs = await api.getPackages();
  const pkg = (over) => ({ ...basePkgs[0], ...over });

  await t('/packages: valid original price -> strike-through + savings; invalid (<= price) -> neither', () => {
    const good = pkg({ id: 'p-good', slug: 'p-good', nameAr: 'باقة صحيحة', price: 450, originalPrice: 600, savings: 150 });
    const bad = pkg({ id: 'p-bad', slug: 'p-bad', nameAr: 'باقة بيانات خاطئة', price: 450, originalPrice: 400, savings: 0 });
    const html = render(route('/packages', PackagesPage), '/packages', { packages: [good, bad] });
    assert.ok(html.includes('600 ر.س'), 'struck-through original price of the valid package');
    assert.ok(html.includes('توفير <!-- -->150 ر.س') || html.includes('توفير 150 ر.س'), 'savings formatted');
    assert.ok(!html.includes('400 ر.س'), 'invalid original price not shown');
    assert.equal(html.split('توفير').length - 1, 2, 'heading text + one savings badge only');
  });
  await t('/packages/:slug: "بدلاً من" only for a valid original price; fractional price not rounded', () => {
    const good = pkg({ slug: 'frac', price: 499.5, originalPrice: 650, savings: 150.5 });
    const html = render(route('/packages/:slug', PackageDetailPage), '/packages/frac', { packages: [good] });
    assert.ok(html.includes('499.50 ر.س') && !html.includes('500 ر.س'));
    assert.ok(html.includes('650 ر.س'));
    const bad = pkg({ slug: 'eq', price: 500, originalPrice: 500 });
    const html2 = render(route('/packages/:slug', PackageDetailPage), '/packages/eq', { packages: [bad] });
    assert.ok(!html2.includes('بدلاً من'));
  });

  const services = await api.getServices();
  await t('/services: card price uses the selling price without rounding', () => {
    const list = services.map((s, i) => (i === 0 ? { ...s, price: 349.75 } : s));
    const html = render(route('/services', ServicesPage), '/services', { services: list });
    assert.ok(html.includes('349.75 ر.س'));
    assert.ok(!html.includes('NaN') && !html.includes('Infinity'));
  });
  await t('/services/:slug: total = price + selected add-ons (none selected) and add-on prices formatted', () => {
    const s = { ...services[0], price: 300 };
    const html = render(route('/services/:slug', ServiceDetailPage), `/services/${s.slug}`, { services: [s] });
    assert.ok(html.includes('300 ر.س'));
    for (const a of s.addons) assert.ok(html.includes(`+<!-- -->${P.formatPrice(a.price)}`) || html.includes(`+${P.formatPrice(a.price)}`), a.nameAr);
    assert.ok(!html.includes('NaN'));
  });

  // ── Cart ──
  await t('cart: service line = price + chosen add-ons; package line = package price; total = sum of lines', () => {
    const cart = () => useCartStore.getState();
    cart().clearCart();
    const s = services.find((x) => x.addons.length > 0);
    cart().addService(s, [s.addons[0]]);
    cart().addService(s, [s.addons[0]]); // same line, quantity 2
    cart().addPackage(basePkgs[0]);
    const items = cart().items;
    const svc = items.find((i) => i.type === 'SERVICE');
    assert.equal(svc.unitPrice, s.price + s.addons[0].price);
    assert.equal(svc.quantity, 2);
    assert.equal(items.find((i) => i.type === 'PACKAGE').unitPrice, basePkgs[0].price);
    const total = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    assert.equal(total, 2 * (s.price + s.addons[0].price) + basePkgs[0].price);
    assert.match(P.formatPrice(total), /^[\d,]+(\.\d{2})? ر\.س$/);
    cart().clearCart();
  });

  // ── Wiring / scope ──
  await t('customer pages and the cart drawer use formatPrice/priceDisplay only (no formatCurrency, no raw "ر.س" prices)', () => {
    for (const f of CUSTOMER_FILES) {
      const s = src(f);
      assert.ok(!/formatCurrency/.test(s), `${f}: formatCurrency left`);
      assert.ok(!/\{[\w.]+\} ر\.س/.test(s), `${f}: raw price + "ر.س" left`);
      assert.ok(!/\.savings\b/.test(s), `${f}: uses pkg.savings instead of priceDisplay`);
    }
    assert.ok(!/srv\.originalPrice &&/.test(src('src/pages/public/HomePage.tsx')), 'home strike-through must use priceDisplay');
  });
  await t('admin screens keep their own formatting; package admin files untouched by S6', () => {
    // The customer pricing helper is not used by admin screens (their displays still use formatCurrency). The S6
    // service price rule legitimately edits ServiceFormModal / api.ts, so only package admin files are compared.
    for (const f of [
      'src/components/feature/services/ServiceFormModal.tsx',
      'src/components/feature/packages/PackageFormModal.tsx',
      'src/components/feature/packages/PackagesPanel.tsx',
      'src/pages/admin/AdminServicesPage.tsx',
    ]) {
      assert.ok(!/lib\/pricing/.test(src(f)), `${f} should not use the customer pricing helper`);
    }
    const status = execSync('git status --porcelain -- src/pages/admin src/components/feature/packages', {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    assert.equal(status, '', `admin/package files changed:\n${status}`);
  });
} finally {
  await server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
