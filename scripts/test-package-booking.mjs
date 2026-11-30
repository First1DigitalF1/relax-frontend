// Package booking tests (catalog stabilization S4): disabled package booking buttons with "حجز الباقات قريباً",
// contact link to the existing /contact page, and cart preservation. Mock mode, in-memory localStorage; no network/DB.
// No test framework/dependency: loaded through the project's own Vite (ssrLoadModule).   npm run test:package-booking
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
const LABEL = 'حجز الباقات قريباً';
const CONTACT_LABEL = 'تواصلي معنا للحجز';

try {
  const mod = (p) => server.ssrLoadModule(p);
  const P = await mod('/src/components/feature/packages/packages.ts');
  const { PackageBookingUnavailable } = await mod('/src/components/feature/packages/PackageBookingUnavailable.tsx');
  const { PackagesPage } = await mod('/src/pages/public/PackagesPage.tsx');
  const { PackageDetailPage } = await mod('/src/pages/public/PackageDetailPage.tsx');
  // zustand's persist reads window.localStorage when the store is created: expose the in-memory stub first.
  globalThis.window ??= { localStorage: globalThis.localStorage };
  const { useCartStore } = await mod('/src/stores/cartStore.ts');
  const { api } = await mod('/src/lib/api.ts');
  // node_modules are external in Vite SSR: same React / router / query instances as the loaded components.
  const React = (await import('react')).default;
  const { renderToString } = await import('react-dom/server');
  const { MemoryRouter, Routes, Route } = await import('react-router-dom');
  const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
  const h = React.createElement;

  const packages = await api.getPackages();
  const visible = packages.filter(P.isPackageVisibleToVisitors);
  const render = (element, url = '/') => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
    client.setQueryData(['packages'], packages);
    return renderToString(h(QueryClientProvider, { client }, h(MemoryRouter, { initialEntries: [url] }, element)));
  };
  const count = (html, s) => html.split(s).length - 1;

  await t('label and contact constants: Arabic message and the existing /contact route', () => {
    assert.equal(P.PACKAGE_BOOKING_UNAVAILABLE_LABEL, LABEL);
    assert.equal(P.PACKAGE_BOOKING_CONTACT_PATH, '/contact');
    assert.match(src('src/router/routes/public.tsx'), /path: 'contact', element: <ContactPage \/>/);
    assert.match(src('src/components/layout/PublicFooter.tsx'), /to="\/contact"/, 'same route the footer already links to');
  });

  await t('PackageBookingUnavailable renders a disabled button with the message and a /contact link', () => {
    const html = render(h(PackageBookingUnavailable));
    assert.match(html, /<button[^>]*disabled[^>]*>/);
    assert.ok(html.includes(LABEL));
    assert.match(html, /<a[^>]*href="\/contact"[^>]*>تواصلي معنا للحجز<\/a>/);
  });

  await t('/packages: every visible package shows the disabled button + contact link; no booking button', () => {
    assert.ok(visible.length > 0);
    const html = render(h(PackagesPage), '/packages');
    assert.equal(count(html, `>${LABEL}<`), visible.length);
    assert.equal(count(html, '>تواصلي معنا للحجز</a>'), visible.length);
    assert.ok(!html.includes('احجزي الباقة'));
    assert.ok(html.includes('التفاصيل'), 'details button kept');
  });

  await t('/packages/:slug: disabled button + contact link; no "book now" or "add to cart"', () => {
    const pkg = visible[0];
    const html = render(
      h(Routes, null, h(Route, { path: '/packages/:slug', element: h(PackageDetailPage) })),
      `/packages/${pkg.slug}`
    );
    assert.ok(html.includes(pkg.nameAr));
    assert.equal(count(html, `>${LABEL}<`), 1);
    assert.match(html, /<button[^>]*disabled[^>]*>حجز الباقات قريباً<\/button>/);
    assert.match(html, /href="\/contact"/);
    assert.ok(!html.includes('احجزي الباقة الآن') && !html.includes('أضيفي للسلة'));
  });

  await t('no customer page adds a package to the cart or sends one to /booking (source check, HomePage included)', () => {
    for (const f of ['src/pages/public/PackagesPage.tsx', 'src/pages/public/PackageDetailPage.tsx', 'src/pages/public/HomePage.tsx']) {
      const s = src(f);
      assert.ok(!/addPackage/.test(s), `${f}: still uses addPackage`);
      assert.match(s, /<PackageBookingUnavailable/, `${f}: missing the disabled package button`);
    }
    assert.ok(!src('src/pages/public/HomePage.tsx').includes('اختاري الباقة'));
    const usesAddPackage = execSync('git grep -l "addPackage" -- src', { cwd: root, encoding: 'utf8' }).trim().split('\n');
    assert.deepEqual(usesAddPackage, ['src/stores/cartStore.ts'], 'only the store defines it; nothing calls it');
  });

  await t('package pages branch only through the S4 component (slice 2: real mode books packages, mock stays "قريباً")', () => {
    for (const f of ['src/pages/public/PackagesPage.tsx', 'src/pages/public/PackageDetailPage.tsx']) {
      assert.ok(!/USE_REAL_API|ORDER_CREATION_AVAILABLE/.test(src(f)), f);
      assert.ok(src(f).includes('packageId={pkg.id}'), `${f} passes the package id`);
    }
    const c = src('src/components/feature/packages/PackageBookingUnavailable.tsx');
    assert.ok(c.includes('USE_REAL_API && packageId') && c.includes('/booking?package='));
  });

  // ── Cart preservation ──
  const cart = () => useCartStore.getState();
  const services = await api.getServices();
  const [s1, s2] = services;
  const pkg = visible[0];

  await t('completeServiceBooking removes one unit of the booked line only; packages and other items stay', () => {
    cart().clearCart();
    const s1Line = cart().addService(s1);
    cart().addService(s1); // quantity 2, same line
    cart().addService(s2);
    cart().addPackage(pkg); // e.g. a package kept from before S4
    cart().completeServiceBooking(s1Line); // S7-1: by line id
    const items = cart().items;
    assert.equal(items.find((i) => i.itemId === s1.id)?.quantity, 1);
    assert.ok(items.some((i) => i.type === 'SERVICE' && i.itemId === s2.id));
    assert.ok(items.some((i) => i.type === 'PACKAGE' && i.itemId === pkg.id));
    cart().completeServiceBooking(s1Line);
    assert.ok(!cart().items.some((i) => i.itemId === s1.id), 'line removed at quantity 0');
    assert.deepEqual(cart().items.map((i) => i.itemId).sort(), [s2.id, pkg.id].sort());
  });
  await t('completeServiceBooking with a line id that is not in the cart changes nothing', () => {
    const before = JSON.stringify(cart().items);
    cart().completeServiceBooking('cart-not-in-cart');
    cart().completeServiceBooking(s2.id); // a service id is not a line id
    assert.equal(JSON.stringify(cart().items), before);
  });
  await t('the kept package is still persisted in the cart (lets_relax_cart_v1)', () => {
    const saved = JSON.parse(store.get('lets_relax_cart_v1')).state.items;
    assert.ok(saved.some((i) => i.type === 'PACKAGE' && i.itemId === pkg.id));
  });

  await t('BookingPage: no clearCart; only the booked service is removed; packages in the cart get a notice', () => {
    const s = src('src/pages/public/BookingPage.tsx');
    assert.ok(!/clearCart/.test(s), 'clearCart must not be used');
    assert.match(s, /if \(lineToConsume\) completeServiceBooking\(lineToConsume\);/);
    assert.ok(s.indexOf('completeServiceBooking(lineToConsume)') > s.indexOf('await api.createOrder('), 'only after a successful order');
    assert.match(s, /\{cartPackages\.length > 0 && \(\s*<AlertBanner variant="info" title=\{PACKAGE_BOOKING_UNAVAILABLE_LABEL\}>/);
    assert.match(s, /<Link to=\{PACKAGE_BOOKING_CONTACT_PATH\}/);
  });
  await t('CartDrawer: package items stay listed with the message and a contact link (no removal)', () => {
    const s = src('src/components/feature/cart/CartDrawer.tsx');
    assert.match(s, /item\.type === 'PACKAGE' && \(/);
    assert.match(s, /\{PACKAGE_BOOKING_UNAVAILABLE_LABEL\}/);
    assert.match(s, /to=\{PACKAGE_BOOKING_CONTACT_PATH\}/);
    assert.ok(!/clearCart/.test(s));
  });

  await t('admin package management and visibility rules are untouched by S4', () => {
    const unchanged = (f) => execSync(`git diff --quiet HEAD -- ${f} && echo same || echo changed`, { cwd: root, encoding: 'utf8' }).trim();
    for (const f of [
      'src/components/feature/packages/PackagesPanel.tsx',
      'src/components/feature/packages/PackageFormModal.tsx',
      'src/components/feature/packages/packageForm.ts',
      'src/components/feature/packages/packageRules.ts',
      'src/pages/admin/AdminServicesPage.tsx',
      'src/hooks/useServices.ts',
      // src/lib/api.ts is not listed: later slices legitimately edit it (S6 service price rule); package API parity
      // is covered by test:packages-data.
    ]) {
      assert.equal(unchanged(f), 'same', f);
    }
    assert.equal(P.isPackageVisibleToVisitors({ active: true, hasUnavailableServices: false }), true);
    assert.equal(P.isPackageVisibleToVisitors({ active: true, hasUnavailableServices: true }), false);
    assert.equal(P.isPackageVisibleToVisitors({ active: false, hasUnavailableServices: false }), false);
  });
} finally {
  await server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
