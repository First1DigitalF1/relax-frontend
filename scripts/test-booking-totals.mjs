// Booking from the cart + storefront totals (S7-3): exact cart-line selection, consumption of exactly one unit of the
// selected line, the shared storefront coupon/delivery calculation (page == mock order), and the unchanged admin
// coupon path. Mock mode, in-memory localStorage; no network, no DB.
// No test framework/dependency: loaded through the project's own Vite (ssrLoadModule).   npm run test:booking-totals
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

try {
  const mod = (p) => server.ssrLoadModule(p);
  const T = await mod('/src/lib/orderTotals.ts');
  const L = await mod('/src/components/feature/cart/cartLines.ts');
  const { api } = await mod('/src/lib/api.ts');
  const { useCartStore } = await mod('/src/stores/cartStore.ts');
  const { BookingPage } = await mod('/src/pages/public/BookingPage.tsx');
  const React = (await import('react')).default; // same instances as the loaded modules (node_modules are external)
  const { renderToString } = await import('react-dom/server');
  const { MemoryRouter, Routes, Route } = await import('react-router-dom');
  const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
  const h = React.createElement;

  // ── Storefront coupon + totals (pure) ──
  await t('RELAX20: 20% of services + add-ons, rounded to whole riyals; code is trimmed and case-insensitive', () => {
    assert.equal(T.storefrontCouponDiscount('RELAX20', 349), 70); // 69.8
    assert.equal(T.storefrontCouponDiscount(' relax20 ', 349.75), 70); // 69.95
    assert.equal(T.storefrontCouponDiscount('RELAX20', 302.4), 60); // 60.48
  });
  await t('WELCOME50: flat 50, capped at the eligible amount', () => {
    assert.equal(T.storefrontCouponDiscount('WELCOME50', 300), 50);
    assert.equal(T.storefrontCouponDiscount('welcome50', 30), 30);
    assert.equal(T.storefrontCouponDiscount('WELCOME50', 0), 0);
  });
  await t('other codes (incl. admin-only VIP100), empty, or invalid amounts give no storefront discount', () => {
    for (const code of ['VIP100', 'SPA100', 'BOGUS', '', null, undefined]) assert.equal(T.storefrontCouponDiscount(code, 300), 0, String(code));
    assert.equal(T.storefrontCouponDiscount('RELAX20', NaN), 0);
    assert.equal(T.storefrontCouponDiscount('RELAX20', -10), 0);
  });
  await t('bookingTotals: coupon never touches the delivery fee; total = max(0, eligible − coupon) + fee', () => {
    assert.deepEqual(T.bookingTotals({ servicePrice: 300, addonPrices: [75], deliveryFee: 30, couponCode: 'RELAX20' }), {
      eligibleAmount: 375, couponDiscount: 75, deliveryFee: 30, total: 330,
    });
    assert.deepEqual(T.bookingTotals({ servicePrice: 40, addonPrices: [], deliveryFee: 25, couponCode: 'WELCOME50' }), {
      eligibleAmount: 40, couponDiscount: 40, deliveryFee: 25, total: 25,
    });
    assert.equal(T.bookingTotals({ servicePrice: 300, addonPrices: [], deliveryFee: NaN }).total, 300, 'invalid fee counts as 0');
    assert.equal(T.bookingTotals({ servicePrice: 0.1, addonPrices: [0.2], deliveryFee: 0 }).total, 0.3);
  });

  // ── Page calculation == mock storefront order ──
  const services = await api.getServices();
  const svc = services.find((s) => s.active && s.addons.length > 0);
  const addon = svc.addons[0];
  const base = { clientId: 'cli-noura', branchId: 'branch-riyadh', staffId: 'staff-mariam', date: '2026-11-20', startTime: '16:00' };
  await t('mock storefront order total equals the booking page calculation (coupons × delivery fees × add-ons)', async () => {
    for (const couponCode of [undefined, 'RELAX20', ' relax20', 'WELCOME50', 'VIP100', 'BOGUS']) {
      for (const deliveryFee of [0, 30]) {
        for (const addonIds of [[], [addon.id]]) {
          const expected = T.bookingTotals({
            servicePrice: svc.price,
            addonPrices: addonIds.length ? [addon.price] : [],
            deliveryFee,
            couponCode,
          });
          const { order } = await api.createOrder({ ...base, serviceId: svc.id, addonIds, couponCode, deliveryFee, source: 'STOREFRONT' });
          const label = `${couponCode}/${deliveryFee}/${addonIds.length}`;
          assert.equal(order.total, expected.total, `total ${label}`);
          assert.equal(order.deliveryFee, expected.deliveryFee, `delivery ${label}`);
        }
      }
    }
  });

  // ── Admin coupon path unchanged ──
  const adminLine = (unitPrice) => ({ itemType: 'SERVICE', itemId: svc.id, name: svc.nameAr, quantity: 1, unitPrice, discount: 0 });
  const marketing = async () => (await api.getMarketingData()).coupons;
  await t('admin orders keep the database coupon lookup + fallbacks (fixed expected values)', async () => {
    const r20 = await api.createOrder({ ...base, source: 'ADMIN', items: [adminLine(400)], couponCode: 'RELAX20', deliveryFee: 30 });
    assert.equal(r20.order.total, 400 - 80 + 30);
    const vip = await api.createOrder({ ...base, source: 'ADMIN', items: [adminLine(400)], couponCode: 'VIP100' });
    assert.equal(vip.order.total, 300, 'admin VIP100 still applies (storefront does not)');
    const w50 = await api.createOrder({ ...base, source: 'ADMIN', items: [adminLine(30)], couponCode: 'WELCOME50', deliveryFee: 10 });
    assert.equal(w50.order.total, 10, 'admin path: max(0, 30 − 50) + 10, as before');
  });
  await t('an admin-created coupon applies to admin orders only; usage counts move only on the admin path', async () => {
    await api.createCoupon({ code: 'ADMIN15', type: 'PERCENTAGE', value: 15, maxUsage: 10, active: true, startDate: '2026-11-01', endDate: '2026-12-31' });
    const admin = await api.createOrder({ ...base, source: 'ADMIN', items: [adminLine(200)], couponCode: 'ADMIN15' });
    assert.equal(admin.order.total, 170);
    const usageBefore = (await marketing()).find((c) => c.code === 'RELAX20').usageCount;
    const front = await api.createOrder({ ...base, serviceId: svc.id, couponCode: 'ADMIN15', source: 'STOREFRONT' });
    assert.equal(front.order.total, svc.price, 'storefront ignores admin marketing coupons');
    await api.createOrder({ ...base, serviceId: svc.id, couponCode: 'RELAX20', source: 'STOREFRONT' });
    assert.equal((await marketing()).find((c) => c.code === 'RELAX20').usageCount, usageBefore, 'storefront does not count admin usage');
    await api.createOrder({ ...base, source: 'ADMIN', items: [adminLine(200)], couponCode: 'RELAX20' });
    assert.equal((await marketing()).find((c) => c.code === 'RELAX20').usageCount, usageBefore + 1, 'admin usage still counted');
  });

  // ── Line selection (pure) ──
  const svcB = services.find((s) => s.active && s.id !== svc.id);
  const mk = (id, over = {}) => ({
    id, type: 'SERVICE', itemId: svc.id, name: svc.nameAr, unitPrice: svc.price, durationMinutes: 60, quantity: 1, addons: [], ...over,
  });
  const cartA = mk('cart-a', { addons: [addon], unitPrice: svc.price + addon.price });
  const cartA2 = mk('cart-a2', { addons: [addon], unitPrice: svc.price + addon.price, quantity: 3 }); // duplicate variant
  const cartB = mk('cart-b', { itemId: svcB.id, name: svcB.nameAr, unitPrice: svcB.price });
  const cartGone = mk('cart-gone', { itemId: 'srv-gone' });
  const cartAddonGone = mk('cart-addon-gone', { addons: [{ ...addon, id: 'add-gone' }] });
  const cartPkg = mk('cart-pkg', { type: 'PACKAGE', itemId: 'pkg-1', addons: [] });
  const recon = (items) => L.reconcileCart(items, services.filter((s) => s.active), []).lines;

  await t('selectBookingLine: requested payable line -> exactly that line (also the second of two same-variant lines)', () => {
    const lines = recon([cartA, cartA2, cartB]);
    assert.equal(L.selectBookingLine(lines, 'cart-b').line.item.id, 'cart-b');
    const dup = L.selectBookingLine(lines, 'cart-a2');
    assert.equal(dup.reason, 'SELECTED');
    assert.equal(dup.line.item.id, 'cart-a2');
  });
  await t('selectBookingLine: unknown id -> LINE_MISSING; unavailable service / add-on / package -> LINE_UNAVAILABLE; never another line', () => {
    const lines = recon([cartA, cartGone, cartAddonGone, cartPkg]);
    assert.deepEqual(L.selectBookingLine(lines, 'cart-nope'), { line: null, reason: 'LINE_MISSING' });
    assert.equal(L.selectBookingLine(lines, 'cart-gone').unavailableStatus, 'SERVICE_UNAVAILABLE');
    assert.equal(L.selectBookingLine(lines, 'cart-addon-gone').unavailableStatus, 'ADDON_UNAVAILABLE');
    const pkg = L.selectBookingLine(lines, 'cart-pkg');
    assert.equal(pkg.reason, 'LINE_UNAVAILABLE');
    assert.equal(pkg.line, null);
  });
  await t('selectBookingLine without an id: first payable service line (skips packages/unavailable), else NONE', () => {
    assert.equal(L.selectBookingLine(recon([cartPkg, cartGone, cartB, cartA]), null).line.item.id, 'cart-b');
    assert.deepEqual(L.selectBookingLine(recon([cartPkg, cartGone]), null), { line: null, reason: 'NONE' });
    assert.deepEqual(L.selectBookingLine([], null), { line: null, reason: 'NONE' });
  });
  await t('lineToConsumeAfterBooking: only the selected line, and only if the booked variant still matches it', () => {
    const items = [cartA, cartA2, cartB, cartPkg];
    assert.equal(L.lineToConsumeAfterBooking(items, 'cart-a2', svc.id, [addon.id]), 'cart-a2');
    assert.equal(L.lineToConsumeAfterBooking(items, 'cart-a2', svc.id, []), null, 'add-ons changed');
    assert.equal(L.lineToConsumeAfterBooking(items, 'cart-a2', svcB.id, []), null, 'service changed');
    assert.equal(L.lineToConsumeAfterBooking(items, null, svc.id, [addon.id]), null, 'no selected line');
    assert.equal(L.lineToConsumeAfterBooking(items, 'cart-pkg', 'pkg-1', []), null, 'package line');
    assert.equal(L.lineToConsumeAfterBooking(items, 'cart-removed', svc.id, [addon.id]), null, 'line gone');
  });
  await t('consuming the selected duplicate: 3 -> 2 on that line only; the other same-variant line and the rest untouched', () => {
    useCartStore.setState({ items: [cartA, cartA2, cartB, cartPkg] });
    const id = L.lineToConsumeAfterBooking(useCartStore.getState().items, 'cart-a2', svc.id, [addon.id]);
    useCartStore.getState().completeServiceBooking(id);
    assert.deepEqual(useCartStore.getState().items.map((i) => [i.id, i.quantity]), [['cart-a', 1], ['cart-a2', 2], ['cart-b', 1], ['cart-pkg', 1]]);
  });

  // ── BookingPage (server-rendered with the cart and catalog in place) ──
  const cities = await api.getCitiesAndBranches();
  const staff = await api.getStaff();
  const render = (items, url) => {
    // Server rendering reads zustand's initial state (server snapshot), so the cart is put there too.
    useCartStore.setState({ items });
    Object.assign(useCartStore.getInitialState(), { items });
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
    client.setQueryData(['services'], services);
    client.setQueryData(['packages'], []);
    client.setQueryData(['cities-branches'], cities);
    client.setQueryData(['staff'], staff);
    return renderToString(
      h(QueryClientProvider, { client }, h(MemoryRouter, { initialEntries: [url] }, h(Routes, null, h(Route, { path: '/booking', element: h(BookingPage) }))))
    );
  };
  const pressedServices = (html) => [...html.matchAll(/<button[^>]*aria-pressed="true"[^>]*>.*?<span[^>]*>([^<]+)<\/span>/g)].map((m) => m[1]);
  // The summary's final amount ("الإجمالي شامل الضريبة").
  const summaryTotal = (html) => html.match(/الإجمالي شامل الضريبة<\/span><span[^>]*>([^<]*)</)?.[1] ?? null;
  const P = await mod('/src/lib/pricing.ts');
  const riyadhFee = cities.cities.find((c) => c.id === 'city-riyadh').deliveryFee; // the page's default city

  await t('/booking?line=<id>: preselects exactly that service and its saved add-ons; total from current prices', () => {
    const html = render([cartB, cartA], '/booking?line=cart-a');
    const pressed = pressedServices(html);
    assert.ok(pressed.includes(svc.nameAr), 'service card pressed');
    assert.ok(pressed.includes(addon.nameAr), 'saved add-on preselected');
    assert.ok(!pressed.includes(svcB.nameAr), 'other cart service not selected');
    assert.ok(!html.includes('لم نجد هذا العنصر'));
    const expected = T.bookingTotals({ servicePrice: svc.price, addonPrices: [addon.price], deliveryFee: riyadhFee });
    assert.equal(summaryTotal(html), P.formatPrice(expected.total));
  });
  await t('stale saved prices are not trusted: the page total uses the current catalog price', () => {
    const stale = { ...cartA, unitPrice: 1 };
    const html = render([stale], '/booking?line=cart-a');
    const expected = T.bookingTotals({ servicePrice: svc.price, addonPrices: [addon.price], deliveryFee: riyadhFee });
    assert.equal(summaryTotal(html), P.formatPrice(expected.total));
    assert.notEqual(summaryTotal(html), P.formatPrice(1 + riyadhFee));
  });
  await t('/booking?line=<missing>: Arabic notice, no service selected (no substitute)', () => {
    const html = render([cartA, cartB], '/booking?line=cart-nope');
    assert.ok(html.includes('لم نجد هذا العنصر في سلتك'));
    assert.deepEqual(pressedServices(html), []);
  });
  await t('/booking?line=<unavailable>: Arabic notice naming why, no service selected, line kept in the cart', () => {
    const html = render([cartAddonGone, cartB], '/booking?line=cart-addon-gone');
    assert.ok(html.includes('العنصر المحدد من السلة غير متاح للحجز حالياً') && html.includes('إحدى الإضافات لم تعد متاحة'));
    assert.deepEqual(pressedServices(html), []);
    assert.ok(useCartStore.getState().items.some((i) => i.id === 'cart-addon-gone'));
  });
  await t('/booking without line: the first bookable cart line; empty cart: nothing selected (no srv-1 default)', () => {
    const first = render([cartPkg, cartGone, cartB], '/booking');
    assert.ok(pressedServices(first).includes(svcB.nameAr));
    const empty = render([], '/booking');
    assert.deepEqual(pressedServices(empty), []);
    assert.ok(!/'srv-1'/.test(src('src/pages/public/BookingPage.tsx')), 'no hard-coded srv-1');
    assert.ok(!/services\[0\]/.test(src('src/pages/public/BookingPage.tsx')), 'no first-service fallback');
  });

  // ── Wiring (source checks) ──
  await t('booking page: S3 block first; shared totals; deliveryFee sent; consumes only the selected line after success', () => {
    const s = src('src/pages/public/BookingPage.tsx');
    const h1 = s.slice(s.indexOf('const handleConfirmBooking'));
    const guard = h1.indexOf('if (!ORDER_CREATION_AVAILABLE)');
    assert.ok(guard > 0 && guard < h1.indexOf('api.createClient') && guard < h1.indexOf('api.createOrder'));
    assert.match(s, /const totals = bookingTotals\(/);
    assert.match(s, /deliveryFee, \/\/ S7-3/);
    const consume = h1.indexOf('lineToConsumeAfterBooking(');
    assert.ok(consume > h1.indexOf('await api.createOrder(') && consume < h1.indexOf('} catch'), 'only after a successful order');
    assert.ok(!h1.slice(h1.indexOf('} catch'), h1.indexOf('} finally')).includes('completeServiceBooking'), 'failure keeps the cart');
  });
  await t('confirm: S3 check first, then the catalog-readiness guard, both before createClient / createOrder / cart changes', () => {
    const s = src('src/pages/public/BookingPage.tsx');
    const h1 = s.slice(s.indexOf('const handleConfirmBooking'), s.indexOf('} catch', s.indexOf('const handleConfirmBooking')));
    const firstIf = h1.indexOf('if (');
    const s3 = h1.indexOf('if (!ORDER_CREATION_AVAILABLE)');
    const ready = h1.indexOf("if (reconciledCart.servicesState !== 'ready')");
    assert.equal(firstIf, s3, 'the S3 check is the first check');
    assert.ok(ready > s3, 'readiness guard follows the S3 check');
    const between = h1.slice(h1.indexOf('return;', s3) + 'return;'.length, ready);
    assert.ok(!/if \(/.test(between), 'no other check between them');
    const guardBody = h1.slice(ready, h1.indexOf('return;', ready));
    assert.ok(guardBody.includes("toast.error('تعذّر التحقق من الخدمات والأسعار الحالية، يرجى المحاولة مرة أخرى')"));
    for (const later of ['api.createClient', 'api.createOrder', 'completeServiceBooking', 'setConfirmedResult']) {
      assert.ok(h1.indexOf('return;', ready) < h1.indexOf(later), `guard returns before ${later}`);
    }
  });
  await t('"book now" opens /booking?line=<the added line id>', () => {
    assert.match(src('src/pages/public/ServiceDetailPage.tsx'), /const lineId = addService\(service, chosenAddons\);\s*navigate\(`\/booking\?line=\$\{encodeURIComponent\(lineId\)\}`\);/);
  });
} finally {
  await server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
