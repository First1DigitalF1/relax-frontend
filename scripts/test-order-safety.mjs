// Order creation safety tests (catalog stabilization S3): createOrder backstop in real-API mode, unknown id rejection,
// valid mock orders, and the checkout / New Order guards. In-memory localStorage; no network, no DB.
// No test framework/dependency: loaded through the project's own Vite (ssrLoadModule).   npm run test:order-safety
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const emptyEnvDir = mkdtempSync(path.join(tmpdir(), 'relax-env-')); // ignore .env.local; mode comes from process.env
const DB_KEY = 'lets_relax_saas_db_v1';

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
async function rejectsWith(promise, code) {
  try {
    await promise;
  } catch (e) {
    assert.equal(e?.code, code, `expected ${code}, got ${e?.code ?? e?.message}`);
    return e;
  }
  throw new Error(`expected rejection with ${code}, but it resolved`);
}

async function loadApp(realApi) {
  process.env.VITE_USE_REAL_API = realApi ? 'true' : 'false';
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  // Any network call would be a bug in these paths: fail loudly instead of reaching a server.
  globalThis.fetch = async (url) => {
    throw new Error(`unexpected network call: ${url}`);
  };
  const server = await createServer({
    root,
    configFile: path.join(root, 'vite.config.ts'),
    envDir: emptyEnvDir,
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
  });
  const mod = (p) => server.ssrLoadModule(p);
  const apiMod = await mod('/src/lib/api.ts');
  return { server, store, api: apiMod.api, apiMod, http: await mod('/src/lib/http.ts') };
}

const baseOrder = { clientId: 'cli-noura', branchId: 'branch-riyadh', staffId: 'staff-mariam', date: '2026-11-20', startTime: '16:00' };

// ───────────────────────── Real-API mode ─────────────────────────
console.log('Real-API mode');
{
  const { server, store, api, apiMod, http } = await loadApp(true);
  try {
    await t('mode: real (VITE_USE_REAL_API=true) and ORDER_CREATION_AVAILABLE is false', () => {
      assert.equal(http.USE_REAL_API, true);
      assert.equal(apiMod.ORDER_CREATION_AVAILABLE, false);
    });
    await t('ORDERS_NOT_AVAILABLE has an Arabic message', () => {
      const e = new http.ApiError('ORDERS_NOT_AVAILABLE', 503);
      assert.match(e.message, /غير متاح حالياً/);
    });

    const ordersBefore = (await api.getOrders({ pageSize: 1000 })).total;
    const dbBefore = store.get(DB_KEY) ?? null;

    await t('customer-style createOrder (serviceId) is refused with ORDERS_NOT_AVAILABLE (503)', async () => {
      const e = await rejectsWith(api.createOrder({ ...baseOrder, serviceId: 'srv-1', source: 'STOREFRONT' }), 'ORDERS_NOT_AVAILABLE');
      assert.equal(e.status, 503);
    });
    await t('admin-style createOrder (items) is refused with ORDERS_NOT_AVAILABLE', async () => {
      await rejectsWith(
        api.createOrder({
          ...baseOrder,
          source: 'ADMIN',
          items: [{ itemType: 'SERVICE', itemId: 'srv-1', name: 'x', quantity: 1, unitPrice: 100, discount: 0 }],
        }),
        'ORDERS_NOT_AVAILABLE'
      );
    });
    await t('refused before validation: even an unknown service id gets ORDERS_NOT_AVAILABLE', async () => {
      await rejectsWith(api.createOrder({ ...baseOrder, serviceId: 'srv-does-not-exist' }), 'ORDERS_NOT_AVAILABLE');
    });
    await t('no mock success path: no order added and the mock DB in localStorage is untouched', async () => {
      assert.equal((await api.getOrders({ pageSize: 1000 })).total, ordersBefore);
      assert.equal(store.get(DB_KEY) ?? null, dbBefore);
    });
  } finally {
    await server.close();
  }
}

// ───────────────────────── Mock mode ─────────────────────────
console.log('Mock mode');
{
  const { server, api, apiMod, http } = await loadApp(false);
  try {
    await t('mode: mock and ORDER_CREATION_AVAILABLE is true', () => {
      assert.equal(http.USE_REAL_API, false);
      assert.equal(apiMod.ORDER_CREATION_AVAILABLE, true);
    });

    const services = await api.getServices();
    const srv1 = services.find((s) => s.id === 'srv-1');
    const addon = srv1.addons[0];
    const otherAddon = services.find((s) => s.id !== 'srv-1' && s.addons.length > 0).addons[0];
    const count = async () => (await api.getOrders({ pageSize: 1000 })).total;

    await t('valid serviceId + add-on: order created with the service + add-on price and duration', async () => {
      const before = await count();
      const { order, booking } = await api.createOrder({ ...baseOrder, serviceId: 'srv-1', addonIds: [addon.id], source: 'STOREFRONT' });
      assert.equal(await count(), before + 1);
      assert.equal(order.items.length, 1);
      assert.equal(order.items[0].itemId, 'srv-1');
      assert.equal(order.items[0].unitPrice, srv1.price + addon.price);
      assert.equal(order.items[0].durationMinutes, srv1.durationMinutes + addon.durationMinutes);
      assert.deepEqual(order.items[0].addonNames, [addon.nameAr]);
      assert.ok(booking);
    });
    await t('valid items (service, package, add-on): order created', async () => {
      const before = await count();
      const pkg = (await api.getPackages())[0];
      const { order } = await api.createOrder({
        ...baseOrder,
        source: 'ADMIN',
        items: [
          { itemType: 'SERVICE', itemId: 'srv-1', name: srv1.nameAr, quantity: 1, unitPrice: srv1.price, discount: 0 },
          { itemType: 'PACKAGE', itemId: pkg.id, name: pkg.nameAr, quantity: 1, unitPrice: pkg.price, discount: 0 },
          { itemType: 'ADDON', itemId: addon.id, name: addon.nameAr, quantity: 1, unitPrice: addon.price, discount: 0 },
        ],
      });
      assert.equal(await count(), before + 1);
      assert.deepEqual(order.items.map((i) => i.itemType), ['SERVICE', 'PACKAGE', 'ADDON']);
    });

    await t('api.createClient still works in mock mode (Clients page path is unchanged)', async () => {
      const before = (await api.getClients({ pageSize: 1000 })).total;
      const c = await api.createClient({
        firstName: 'اختبار', lastName: 'العميلة', phone: '0555000111', type: 'INDIVIDUAL', tags: [], isSaudi: true,
        cityId: 'city-riyadh', address: 'الرياض',
      });
      assert.ok(c.id);
      assert.equal((await api.getClients({ pageSize: 1000 })).total, before + 1);
    });
    await t('unknown serviceId is rejected (SERVICE_NOT_FOUND), not replaced by another service; no order added', async () => {
      const before = await count();
      const e = await rejectsWith(api.createOrder({ ...baseOrder, serviceId: 'srv-does-not-exist' }), 'SERVICE_NOT_FOUND');
      assert.deepEqual(e.details, { serviceId: 'srv-does-not-exist' });
      assert.equal(await count(), before);
    });
    await t('unknown add-on id is rejected (ADDON_NOT_FOUND), not dropped; no order added', async () => {
      const before = await count();
      const e = await rejectsWith(
        api.createOrder({ ...baseOrder, serviceId: 'srv-1', addonIds: [addon.id, 'add-does-not-exist'] }),
        'ADDON_NOT_FOUND'
      );
      assert.deepEqual(e.details, { addonIds: ['add-does-not-exist'] });
      assert.equal(await count(), before);
    });
    await t("an add-on of another service is rejected for this service (ADDON_NOT_FOUND)", async () => {
      await rejectsWith(api.createOrder({ ...baseOrder, serviceId: 'srv-1', addonIds: [otherAddon.id] }), 'ADDON_NOT_FOUND');
    });
    await t('items with an unknown service / package / add-on id are rejected; no order added', async () => {
      const before = await count();
      const line = (itemType, itemId) => ({ itemType, itemId, name: 'x', quantity: 1, unitPrice: 1, discount: 0 });
      await rejectsWith(api.createOrder({ ...baseOrder, items: [line('SERVICE', 'srv-nope')] }), 'SERVICE_NOT_FOUND');
      await rejectsWith(api.createOrder({ ...baseOrder, items: [line('PACKAGE', 'pkg-nope')] }), 'PACKAGE_NOT_FOUND');
      await rejectsWith(api.createOrder({ ...baseOrder, items: [line('ADDON', 'add-nope')] }), 'ADDON_NOT_FOUND');
      await rejectsWith(
        api.createOrder({ ...baseOrder, items: [line('SERVICE', 'srv-1'), line('ADDON', 'add-nope')] }),
        'ADDON_NOT_FOUND'
      );
      assert.equal(await count(), before);
    });
  } finally {
    await server.close();
  }
}

// ───────────────────────── UI guards (source checks) ─────────────────────────
console.log('UI guards');
{
  const src = (p) => readFileSync(path.join(root, p), 'utf8');
  const body = (s, start) => s.slice(s.indexOf(start), s.indexOf('\n  };', s.indexOf(start)));

  await t('BookingPage: confirm handler returns before creating a client/order when orders are unavailable', () => {
    const s = src('src/pages/public/BookingPage.tsx');
    const h = body(s, 'const handleConfirmBooking');
    const guard = h.indexOf('if (!ORDER_CREATION_AVAILABLE)');
    assert.ok(guard > 0, 'guard missing');
    assert.ok(guard < h.indexOf('api.createClient') && guard < h.indexOf('api.createOrder'), 'guard must come first');
    assert.ok(h.slice(guard, h.indexOf('return;', guard)).includes('toast.error('), 'guard shows an Arabic message');
    assert.ok(guard < h.indexOf('triggerLuxuryConfetti') && guard < h.indexOf('setConfirmedResult'), 'no success state');
  });
  await t('BookingPage: warning banner and disabled confirm button when orders are unavailable', () => {
    const s = src('src/pages/public/BookingPage.tsx');
    assert.match(s, /\{!ORDER_CREATION_AVAILABLE && \(\s*<AlertBanner variant="warning" title="الحجز الإلكتروني غير متاح حالياً">/);
    assert.match(s, /disabled=\{!ORDER_CREATION_AVAILABLE\}/);
  });
  await t('NewOrderModal (all entry points incl. calendar): submit blocked before any mock write', () => {
    const s = src('src/components/feature/orders/NewOrderModal.tsx');
    assert.match(s, /const canSubmit = Boolean\(ORDER_CREATION_AVAILABLE && /);
    const h = body(s, 'const handleSubmitOrder');
    const guard = h.indexOf('if (!ORDER_CREATION_AVAILABLE)');
    assert.ok(guard > 0 && guard < h.indexOf('api.addClientAddress') && guard < h.indexOf('api.createOrder'));
    assert.match(s, /\{!ORDER_CREATION_AVAILABLE && \(\s*<AlertBanner variant="warning"/);
    for (const page of ['src/components/layout/AppShell.tsx', 'src/pages/admin/AdminCalendarPage.tsx']) {
      assert.match(src(page), /<NewOrderModal/, `${page} opens the shared modal`);
    }
  });
  await t('NewOrderModal: "add new client" cannot create a mock client while orders are blocked', () => {
    const s = src('src/components/feature/orders/NewOrderModal.tsx');
    // The handler's first statement is the guard, so nothing (mutation, api.createClient, success toast) runs after it.
    const h = body(s, 'const handleCreateClient');
    const firstStatement = h.slice(h.indexOf('{') + 1).replace(/^\s*(\/\/.*\n\s*)*/, '');
    assert.ok(firstStatement.startsWith('if (!ORDER_CREATION_AVAILABLE) {'), 'guard must be the first statement');
    const guardEnd = h.indexOf('return;', h.indexOf('if (!ORDER_CREATION_AVAILABLE)'));
    assert.ok(guardEnd > 0 && guardEnd < h.indexOf('createClientMutation.mutateAsync'), 'returns before the mutation');
    assert.ok(guardEnd < h.indexOf('toast.success('), 'no success message');
    // The only way into the nested form is disabled too.
    const opener = s.slice(s.lastIndexOf('<Button', s.indexOf('onClick={() => setAddClientOpen(true)}')), s.indexOf('onClick={() => setAddClientOpen(true)}'));
    assert.match(opener, /disabled=\{!ORDER_CREATION_AVAILABLE\}/);
    assert.equal(s.match(/setAddClientOpen\(true\)/g).length, 1, 'single entry point into the nested client form');
    assert.equal(s.match(/onClick=\{handleCreateClient\}/g).length, 1, 'handleCreateClient has a single caller');
  });
  await t('api.createClient is unchanged by S3 (the Clients page still uses it)', () => {
    const fn = (s) => s.slice(s.indexOf('  async createClient('), s.indexOf('\n  },', s.indexOf('  async createClient(')));
    const head = execSync('git show HEAD:src/lib/api.ts', { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    assert.equal(fn(src('src/lib/api.ts')).replace(/\r/g, ''), fn(head).replace(/\r/g, ''));
  });
  await t('every createOrder caller is guarded by the UI or by the createOrder backstop with a visible error', () => {
    const overview = src('src/pages/admin/AdminOverviewPage.tsx');
    const sim = body(overview, 'const simulateLiveBooking');
    assert.ok(sim.includes('api.createOrder') && sim.includes('catch (e)') && sim.includes('toast.error('));
  });
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
