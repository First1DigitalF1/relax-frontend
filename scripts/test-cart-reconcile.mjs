// Cart reconciliation tests (S7-2): saved cart lines vs the current public catalog, payable totals, and the cart drawer.
// Mock mode, in-memory localStorage; no network, no DB. The drawer renders in place (no portal), so it is rendered on
// the server with a pre-set React Query cache.
// No test framework/dependency: loaded through the project's own Vite (ssrLoadModule).   npm run test:cart-reconcile
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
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

// ── Fixtures (a small explicit catalog; prices chosen to exercise rounding) ──
const A = { id: 'add-a', nameAr: 'إضافة أ', price: 75, durationMinutes: 15, descriptionAr: '' };
const B = { id: 'add-b', nameAr: 'إضافة ب', price: 55.5, durationMinutes: 15, descriptionAr: '' };
const svc1 = { id: 'srv-a', nameAr: 'خدمة أ', price: 300, durationMinutes: 60, addons: [A, B], active: true };
const svc2 = { id: 'srv-b', nameAr: 'خدمة ب', price: 0.1, durationMinutes: 30, addons: [], active: true };
const services = [svc1, svc2];
const pkgVisible = { id: 'pkg-v', nameAr: 'باقة', price: 450, durationMinutes: 120 };
const packages = [pkgVisible];
const line = (over) => ({
  id: `cart-${Math.random().toString(36).slice(2, 8)}`, type: 'SERVICE', itemId: 'srv-a', name: 'خدمة أ',
  unitPrice: 300, durationMinutes: 60, quantity: 1, addons: [], ...over,
});

try {
  const mod = (p) => server.ssrLoadModule(p);
  const L = await mod('/src/components/feature/cart/cartLines.ts');
  const { CartDrawer } = await mod('/src/components/feature/cart/CartDrawer.tsx');
  const { useCartStore } = await mod('/src/stores/cartStore.ts');
  const React = (await import('react')).default; // same instances as the loaded modules (node_modules are external)
  const { renderToString } = await import('react-dom/server');
  const { MemoryRouter } = await import('react-router-dom');
  const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
  const h = React.createElement;

  // ── Pure reconciliation ──
  await t('OK: unchanged price -> payable at the current price × quantity', () => {
    const r = L.reconcileCartLine(line({ unitPrice: 375, addons: [A], quantity: 2 }), services, packages);
    assert.equal(r.status, 'OK');
    assert.equal(r.payable, true);
    assert.equal(r.currentUnitPrice, 375);
    assert.equal(r.lineTotal, 750);
    assert.equal(r.currentDurationMinutes, 75);
  });
  await t('PRICE_CHANGED: service or add-on price differs from the saved one -> current price used', () => {
    const r1 = L.reconcileCartLine(line({ unitPrice: 280 }), services, packages);
    assert.equal(r1.status, 'PRICE_CHANGED');
    assert.equal(r1.payable, true);
    assert.equal(r1.lineTotal, 300);
    const r2 = L.reconcileCartLine(line({ unitPrice: 375, addons: [{ ...B, price: 50 }] }), services, packages); // saved B at 50
    assert.equal(r2.status, 'PRICE_CHANGED', 'saved total 375 vs current 300 + 55.5');
    assert.equal(r2.currentUnitPrice, 355.5);
    const r3 = L.reconcileCartLine(line({ unitPrice: 355.5, addons: [B] }), services, packages);
    assert.equal(r3.status, 'OK', 'differences under half a halala are not a change');
  });
  await t('PRICE_CHANGED when the saved price itself is invalid (NaN) -> still payable at the current price', () => {
    const r = L.reconcileCartLine(line({ unitPrice: NaN }), services, packages);
    assert.equal(r.status, 'PRICE_CHANGED');
    assert.equal(r.lineTotal, 300);
  });
  await t('SERVICE_UNAVAILABLE: service missing from the public list -> excluded, line untouched', () => {
    const item = line({ itemId: 'srv-gone', unitPrice: 999 });
    const r = L.reconcileCartLine(item, services, packages);
    assert.equal(r.status, 'SERVICE_UNAVAILABLE');
    assert.equal(r.payable, false);
    assert.equal(r.lineTotal, 0);
    assert.equal(r.item, item);
  });
  await t('ADDON_UNAVAILABLE: any saved add-on no longer offered -> the WHOLE line excluded, add-ons kept as saved', () => {
    const gone = { id: 'add-gone', nameAr: 'قديمة', price: 20, durationMinutes: 10, descriptionAr: '' };
    const item = line({ unitPrice: 395, addons: [A, gone] });
    const r = L.reconcileCartLine(item, services, packages);
    assert.equal(r.status, 'ADDON_UNAVAILABLE');
    assert.equal(r.payable, false);
    assert.equal(r.currentUnitPrice, null, 'not repriced without the missing add-on');
    assert.deepEqual(item.addons.map((a) => a.id), ['add-a', 'add-gone']);
  });
  await t('PACKAGE_NOT_BOOKABLE: always excluded; current price known only while the package is visible', () => {
    const r1 = L.reconcileCartLine(line({ type: 'PACKAGE', itemId: 'pkg-v', unitPrice: 400 }), services, packages);
    assert.equal(r1.status, 'PACKAGE_NOT_BOOKABLE');
    assert.equal(r1.payable, false);
    assert.equal(r1.currentUnitPrice, 450);
    const r2 = L.reconcileCartLine(line({ type: 'PACKAGE', itemId: 'pkg-hidden' }), services, packages);
    assert.equal(r2.currentUnitPrice, null);
    const r3 = L.reconcileCartLine(line({ type: 'PACKAGE', itemId: 'pkg-v' }), undefined, undefined);
    assert.equal(r3.status, 'PACKAGE_NOT_BOOKABLE', 'packages never wait for the services list');
  });
  await t('INVALID: bad quantity (0, negative, fraction, NaN) or invalid current price -> excluded, never NaN', () => {
    for (const quantity of [0, -1, 1.5, NaN]) {
      const r = L.reconcileCartLine(line({ quantity }), services, packages);
      assert.equal(r.status, 'INVALID', String(quantity));
      assert.equal(r.lineTotal, 0);
    }
    const badSvc = [{ ...svc1, price: NaN }];
    assert.equal(L.reconcileCartLine(line(), badSvc, packages).status, 'INVALID');
    const badAddon = [{ ...svc1, addons: [{ ...A, price: -5 }] }];
    assert.equal(L.reconcileCartLine(line({ addons: [A] }), badAddon, packages).status, 'INVALID');
  });
  await t('CHECKING: services not loaded (or failed) -> no service line payable, cart not ready', () => {
    const r = L.reconcileCart([line(), line({ itemId: 'srv-b', unitPrice: 0.1 })], undefined, packages);
    assert.equal(r.ready, false);
    assert.ok(r.lines.every((l) => l.status === 'CHECKING' && !l.payable));
    assert.equal(r.payableTotal, 0);
    assert.equal(r.payableCount, 0);
  });
  await t('cart totals: payable lines only, current prices, rounded to halalas, counts and durations from payable lines', () => {
    const items = [
      line({ unitPrice: 300, quantity: 2 }), // OK 600
      line({ itemId: 'srv-b', unitPrice: 0.2, quantity: 3, durationMinutes: 30 }), // changed: 0.1 × 3 = 0.3
      line({ itemId: 'srv-gone' }), // excluded
      line({ type: 'PACKAGE', itemId: 'pkg-v', unitPrice: 450 }), // excluded
    ];
    const r = L.reconcileCart(items, services, packages);
    assert.equal(r.payableTotal, 600.3);
    assert.equal(r.payableCount, 5);
    assert.equal(r.payableDurationMinutes, 2 * 60 + 3 * 30);
    assert.equal(r.hasExcluded, true);
    assert.ok(Number.isFinite(r.payableTotal));
    assert.equal(L.reconcileCart([], services, packages).payableTotal, 0);
    assert.equal(L.reconcileCart([line()], services, packages).hasExcluded, false);
  });
  await t('reconciliation is pure: saved lines (ids, quantities, add-ons, saved prices) are not changed', () => {
    const items = [line({ addons: [A], unitPrice: 1 }), line({ itemId: 'srv-gone' }), line({ type: 'PACKAGE', itemId: 'pkg-v' })];
    const snapshot = JSON.stringify(items);
    const r = L.reconcileCart(items, services, packages);
    assert.equal(JSON.stringify(items), snapshot);
    r.lines.forEach((l, i) => assert.equal(l.item, items[i]));
  });

  // ── Cart drawer (server-rendered) ──
  const render = async ({ items, services: sv, packages: pk = packages }) => {
    // Server rendering reads zustand's *server snapshot*, which is the store's initial state (not setState). The
    // harness therefore puts the cart into both; the app code is unchanged.
    useCartStore.setState({ items, drawerOpen: true });
    Object.assign(useCartStore.getInitialState(), { items, drawerOpen: true });
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false, retryOnMount: false } } });
    if (sv === 'error') {
      await client.prefetchQuery({ queryKey: ['services'], queryFn: () => Promise.reject(new Error('API down')), retry: false });
    } else if (sv && sv.staleThenFailed) {
      // Older list cached, then a refetch fails: React Query keeps the old data and marks the query as errored.
      client.setQueryData(['services'], sv.staleThenFailed);
      await client
        .fetchQuery({ queryKey: ['services'], queryFn: () => Promise.reject(new Error('API down')), staleTime: 0, retry: false })
        .catch(() => {});
      const state = client.getQueryState(['services']);
      assert.equal(state.status, 'error');
      assert.ok(state.data !== undefined, 'old data still cached');
      if (sv.thenRecovered) await client.fetchQuery({ queryKey: ['services'], queryFn: async () => sv.thenRecovered, staleTime: 0 });
    } else if (sv !== undefined) {
      client.setQueryData(['services'], sv);
    }
    if (pk !== undefined) client.setQueryData(['packages'], pk);
    return renderToString(h(QueryClientProvider, { client }, h(MemoryRouter, null, h(CartDrawer))));
  };
  const lineHtml = (html, id) => {
    const start = html.indexOf(`data-cart-line="${id}"`);
    assert.ok(start > 0, `line ${id} rendered`);
    const next = html.indexOf('data-cart-line="', start + 10);
    return html.slice(start, next > 0 ? next : undefined);
  };
  const plusDisabled = (chunk) => /<button[^>]*aria-label="زيادة الكمية"[^>]*disabled=""|<button[^>]*disabled=""[^>]*aria-label="زيادة الكمية"/.test(chunk);
  const total = (html) => html.match(/data-testid="cart-payable-total"[^>]*>([^<]*)</)?.[1];

  const ok = line({ id: 'cart-ok', unitPrice: 300, quantity: 2 });
  const changed = line({ id: 'cart-changed', itemId: 'srv-b', unitPrice: 0.5, durationMinutes: 30 });
  const goneSvc = line({ id: 'cart-gone', itemId: 'srv-gone', name: 'خدمة محذوفة' });
  const goneAddon = line({ id: 'cart-addon', addons: [{ ...A, id: 'add-gone' }], unitPrice: 375 });
  const pkgLine = line({ id: 'cart-pkg', type: 'PACKAGE', itemId: 'pkg-v', name: 'باقة', unitPrice: 450 });
  const mixed = [ok, changed, goneSvc, goneAddon, pkgLine];

  await t('drawer (catalog loaded): statuses, current prices, "تغيّر السعر", "—" for excluded lines, payable total + note', async () => {
    const html = await render({ items: mixed, services });
    assert.equal(total(html), '600.10 ر.س', 'payable = 300 × 2 + 0.1');
    assert.ok(html.includes('الإجمالي المستحق'));
    assert.ok(html.includes('لا يشمل الإجمالي الخدمات غير المتاحة والباقات'));
    assert.ok(lineHtml(html, 'cart-ok').includes('600 ر.س'));
    const ch = lineHtml(html, 'cart-changed');
    assert.ok(ch.includes('تغيّر السعر') && ch.includes('0.10 ر.س') && !ch.includes('0.50'), 'current price only, no old price');
    assert.ok(lineHtml(html, 'cart-gone').includes('الخدمة غير متاحة حالياً'));
    assert.ok(lineHtml(html, 'cart-addon').includes('إحدى الإضافات لم تعد متاحة'));
    for (const id of ['cart-gone', 'cart-addon', 'cart-pkg']) assert.ok(lineHtml(html, id).includes('>—<'), `${id} shows —`);
    assert.ok(lineHtml(html, 'cart-pkg').includes('حجز الباقات قريباً') && lineHtml(html, 'cart-pkg').includes('href="/contact"'));
  });
  await t('drawer: increase disabled on non-payable lines (C2), enabled on payable ones; decrease and delete always available', async () => {
    const html = await render({ items: mixed, services });
    for (const id of ['cart-gone', 'cart-addon', 'cart-pkg']) assert.ok(plusDisabled(lineHtml(html, id)), `${id}: + disabled`);
    for (const id of ['cart-ok', 'cart-changed']) assert.ok(!plusDisabled(lineHtml(html, id)), `${id}: + enabled`);
    for (const id of ['cart-ok', 'cart-gone', 'cart-addon', 'cart-pkg']) {
      const chunk = lineHtml(html, id);
      assert.ok(/aria-label="إنقاص الكمية"/.test(chunk) && /aria-label="حذف /.test(chunk), `${id}: decrease + delete`);
      assert.ok(!/<button[^>]*aria-label="إنقاص الكمية"[^>]*disabled/.test(chunk));
    }
  });
  await t('drawer subtitle counts payable sessions only (C1)', async () => {
    const html = await render({ items: mixed, services });
    assert.ok(html.includes('3 جلسات متاحة'), 'ok × 2 + changed × 1');
    const none = await render({ items: [goneSvc, pkgLine], services });
    assert.ok(none.includes('لا توجد جلسات متاحة للحجز حالياً'));
    assert.equal(total(none), '0 ر.س');
  });
  await t('drawer while the services list loads: no total, no line treated as available', async () => {
    const html = await render({ items: mixed, services: undefined });
    assert.equal(total(html), '—');
    assert.ok(html.includes('جارٍ التحقق من الأسعار الحالية'));
    assert.ok(html.includes('جارٍ التحقق من السلة'));
    assert.ok(!html.includes('الخدمة غير متاحة حالياً'), 'nothing declared unavailable before checking');
    assert.ok(plusDisabled(lineHtml(html, 'cart-ok')));
  });
  await t('drawer when the services request failed: Arabic error + retry, no confirmed total, nothing assumed available', async () => {
    const html = await render({ items: mixed, services: 'error' });
    assert.equal(total(html), '—');
    assert.ok(html.includes('role="alert"') && html.includes('تعذّر التحقق من الأسعار الحالية'));
    assert.ok(html.includes('إعادة المحاولة'));
    assert.ok(!html.includes('600'), 'no payable amount anywhere');
    assert.ok(plusDisabled(lineHtml(html, 'cart-ok')));
  });
  await t('stale cache + failed refetch: the old list is not trusted -> no payable line, total not confirmed, error + retry', async () => {
    // The cached list still contains srv-a, which (for this scenario) was deactivated before the failed refetch.
    const html = await render({ items: [ok], services: { staleThenFailed: services } });
    assert.equal(total(html), '—');
    assert.ok(html.includes('role="alert"') && html.includes('تعذّر التحقق من الأسعار الحالية') && html.includes('إعادة المحاولة'));
    const chunk = lineHtml(html, 'cart-ok');
    assert.ok(chunk.includes('data-cart-status="CHECKING"'), 'stale service is not payable');
    assert.ok(chunk.includes('>—<') && !html.includes('600'), 'no amount for the stale line or the cart');
    assert.ok(plusDisabled(chunk));
  });
  await t('after a successful retry, normal reconciliation and the payable total resume', async () => {
    const html = await render({ items: [ok], services: { staleThenFailed: services, thenRecovered: services } });
    assert.equal(total(html), '600 ر.س');
    assert.ok(!html.includes('role="alert"'));
    assert.ok(lineHtml(html, 'cart-ok').includes('data-cart-status="OK"'));
  });
  await t('rendering never changes the saved cart (no automatic removal)', async () => {
    useCartStore.setState({ items: mixed });
    const before = JSON.stringify(useCartStore.getState().items);
    await render({ items: mixed, services });
    await render({ items: mixed, services: 'error' });
    assert.equal(JSON.stringify(useCartStore.getState().items), before);
  });
} finally {
  await server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
