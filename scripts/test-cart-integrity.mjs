// Cart identity and integrity tests (S7-1): stable unique line ids, exact add-on-set merging, exact-line consumption,
// and safe loading of saved (pre-S7) carts. In-memory localStorage; no network, no DB.
// No test framework/dependency: loaded through the project's own Vite (ssrLoadModule).   npm run test:cart-integrity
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
globalThis.window ??= { localStorage: globalThis.localStorage }; // zustand persist storage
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
const KEY = 'lets_relax_cart_v1';
const ID = /^cart-\d+-[a-z0-9]{1,4}$/;

try {
  const mod = (p) => server.ssrLoadModule(p);
  const L = await mod('/src/components/feature/cart/cartLines.ts');
  const { useCartStore } = await mod('/src/stores/cartStore.ts');
  const { api } = await mod('/src/lib/api.ts');
  const cart = () => useCartStore.getState();
  const saved = () => JSON.parse(store.get(KEY));

  const services = await api.getServices();
  const svc = services.find((s) => s.addons.length >= 2);
  const other = services.find((s) => s.id !== svc.id);
  const [A, B] = svc.addons;

  // ── Merge key (identity helpers) ──
  await t('merge key: same service + same add-on set in any order is equal; different sets differ; packages separate', () => {
    assert.equal(L.cartMergeKey('SERVICE', 's', ['b', 'a']), L.cartMergeKey('SERVICE', 's', ['a', 'b']));
    assert.equal(L.cartMergeKey('SERVICE', 's', ['a', 'a']), L.cartMergeKey('SERVICE', 's', ['a']));
    assert.notEqual(L.cartMergeKey('SERVICE', 's', ['a']), L.cartMergeKey('SERVICE', 's', ['b']));
    assert.notEqual(L.cartMergeKey('SERVICE', 's', []), L.cartMergeKey('SERVICE', 's', ['a']));
    assert.notEqual(L.cartMergeKey('SERVICE', 's', ['a']), L.cartMergeKey('SERVICE', 't', ['a']));
    assert.equal(L.cartMergeKey('PACKAGE', 'p', ['x']), 'PACKAGE:p');
  });
  await t('newCartLineId: "cart-…" format and never one of the taken ids', () => {
    const taken = new Set();
    for (let i = 0; i < 200; i++) {
      const id = L.newCartLineId(taken);
      assert.match(id, ID);
      assert.ok(!taken.has(id));
      taken.add(id);
    }
  });

  // ── addService ──
  await t('addService: returns the new line id (unique "cart-…" ids for new lines)', () => {
    cart().clearCart();
    const id1 = cart().addService(svc);
    const id2 = cart().addService(other);
    assert.match(id1, ID);
    assert.match(id2, ID);
    assert.notEqual(id1, id2);
    assert.deepEqual(cart().items.map((i) => i.id), [id1, id2]);
  });
  await t('addService: same service + same add-on set (any order) increments the line and keeps its id', () => {
    cart().clearCart();
    const id = cart().addService(svc, [A, B]);
    const again = cart().addService(svc, [B, A]);
    assert.equal(again, id);
    assert.equal(cart().items.length, 1);
    assert.equal(cart().items[0].id, id);
    assert.equal(cart().items[0].quantity, 2);
  });
  await t('addService: different add-on sets of the same service stay separate lines (A vs B, none vs A, A vs A+B)', () => {
    cart().clearCart();
    const none = cart().addService(svc);
    const a = cart().addService(svc, [A]);
    const b = cart().addService(svc, [B]); // same add-on COUNT as A: must not merge into A (pre-S7 bug)
    const ab = cart().addService(svc, [A, B]);
    assert.equal(new Set([none, a, b, ab]).size, 4);
    const byId = Object.fromEntries(cart().items.map((i) => [i.id, i]));
    assert.deepEqual(byId[a].addons.map((x) => x.id), [A.id]);
    assert.deepEqual(byId[b].addons.map((x) => x.id), [B.id]);
    assert.equal(byId[b].unitPrice, svc.price + B.price);
    assert.ok(cart().items.every((i) => i.quantity === 1));
  });

  // ── completeServiceBooking(lineId) ──
  await t('completeServiceBooking(lineId): decrements exactly that line; other variants, services and packages untouched', () => {
    cart().clearCart();
    const a = cart().addService(svc, [A]);
    cart().addService(svc, [A]); // a: qty 2
    const b = cart().addService(svc, [B]);
    const o = cart().addService(other);
    const pkg = { id: 'pkg-x', nameAr: 'باقة', price: 400, durationMinutes: 120 };
    cart().addPackage(pkg);
    const before = Object.fromEntries(cart().items.map((i) => [i.id, i.quantity]));
    cart().completeServiceBooking(b);
    const after = Object.fromEntries(cart().items.map((i) => [i.id, i.quantity]));
    assert.equal(after[b], undefined, 'b (qty 1) removed at 0');
    assert.equal(after[a], before[a]);
    assert.equal(after[o], before[o]);
    assert.ok(cart().items.some((i) => i.type === 'PACKAGE'));
    cart().completeServiceBooking(a);
    assert.equal(cart().items.find((i) => i.id === a).quantity, 1, 'qty 2 -> 1, line kept with the same id');
    cart().completeServiceBooking(a);
    assert.ok(!cart().items.some((i) => i.id === a), 'removed only when quantity reaches 0');
    assert.equal(cart().items.length, 2);
  });
  await t('completeServiceBooking: an unknown line id, a service id or an empty id changes nothing', () => {
    const before = JSON.stringify(cart().items);
    cart().completeServiceBooking('cart-does-not-exist');
    cart().completeServiceBooking(other.id); // a service id is not a line id
    cart().completeServiceBooking('');
    assert.equal(JSON.stringify(cart().items), before);
  });
  await t('completeServiceBooking with a package line id leaves the package line and its quantity unchanged', () => {
    cart().clearCart();
    const pkg = { id: 'pkg-y', nameAr: 'باقة', price: 450, durationMinutes: 120 };
    cart().addPackage(pkg);
    cart().addPackage(pkg); // quantity 2
    const svcLine = cart().addService(other);
    const pkgLine = cart().items.find((i) => i.type === 'PACKAGE');
    const before = JSON.stringify(cart().items);
    cart().completeServiceBooking(pkgLine.id);
    assert.equal(JSON.stringify(cart().items), before, 'nothing changed');
    assert.equal(cart().items.find((i) => i.id === pkgLine.id).quantity, 2);
    assert.equal(cart().items.find((i) => i.id === svcLine).quantity, 1);
  });
  await t('completeServiceBooking with a service line id decrements exactly that line by one and keeps its id', () => {
    cart().clearCart();
    const line = cart().addService(svc, [A]);
    cart().addService(svc, [A]);
    cart().addService(svc, [A]); // quantity 3
    const otherLine = cart().addService(other);
    cart().completeServiceBooking(line);
    const after = cart().items.find((i) => i.id === line);
    assert.ok(after, 'line kept while quantity > 0');
    assert.equal(after.id, line);
    assert.equal(after.quantity, 2);
    assert.equal(cart().items.find((i) => i.id === otherLine).quantity, 1);
    assert.equal(cart().items.length, 2);
  });
  await t('changes are saved under lets_relax_cart_v1 (version 1) with the same line ids', () => {
    const s = saved();
    assert.equal(s.version, 1);
    assert.deepEqual(s.state.items.map((i) => i.id), cart().items.map((i) => i.id));
  });

  // ── Loading saved carts ──
  const legacyLine = (over) => ({
    type: 'SERVICE', itemId: svc.id, name: svc.nameAr, unitPrice: 123, durationMinutes: 60, quantity: 1, addons: [], ...over,
  });
  const loadSaved = async (version, items) => {
    store.set(KEY, JSON.stringify({ state: { items, drawerOpen: false, couponCode: '' }, version }));
    await useCartStore.persist.rehydrate();
  };

  await t('pre-S7 saved cart (version 0): ids, order, contents and quantities kept; duplicates by merge key NOT merged', async () => {
    const items = [
      legacyLine({ id: 'cart-1700000000000-aaaa', quantity: 3, addons: [A] }),
      legacyLine({ id: 'cart-1700000000001-bbbb', addons: [A] }), // same merge key as the first: stays separate
      { id: 'cart-1700000000002-cccc', type: 'PACKAGE', itemId: 'pkg-1', name: 'باقة', unitPrice: 500, durationMinutes: 120, quantity: 1, addons: [] },
    ];
    await loadSaved(0, items);
    assert.deepEqual(cart().items, items);
    assert.deepEqual(saved().state.items, items, 'saved items unchanged');
    assert.equal(saved().version, 1, 'migrated once to version 1');
  });
  await t('booking one of two same-key legacy lines consumes only that line', () => {
    cart().completeServiceBooking('cart-1700000000001-bbbb');
    assert.deepEqual(cart().items.map((i) => [i.id, i.quantity]), [
      ['cart-1700000000000-aaaa', 3],
      ['cart-1700000000002-cccc', 1],
    ]);
  });
  await t('legacy line without an id gets one unique id once; other lines untouched; nothing merged or removed', async () => {
    const withId = legacyLine({ id: 'cart-1700000000003-dddd', addons: [B] });
    const noId = legacyLine({ addons: [B], quantity: 2 }); // same merge key as withId, no id
    await loadSaved(0, [withId, noId]);
    const items = cart().items;
    assert.equal(items.length, 2);
    assert.deepEqual(items[0], withId);
    assert.match(items[1].id, ID);
    assert.notEqual(items[1].id, withId.id);
    const { id: _new, ...rest } = items[1];
    assert.deepEqual(rest, noId, 'contents unchanged');
    assert.deepEqual(saved().state.items.map((i) => i.id), items.map((i) => i.id), 'new id saved');
  });
  await t('the assigned id is stable: reloading the saved cart does not generate a new one', async () => {
    const firstIds = cart().items.map((i) => i.id);
    const savedRaw = store.get(KEY);
    await useCartStore.persist.rehydrate();
    await useCartStore.persist.rehydrate();
    assert.deepEqual(cart().items.map((i) => i.id), firstIds);
    assert.equal(store.get(KEY), savedRaw, 'storage not rewritten on later loads');
  });
  await t('a repeated id in saved data: the first keeps it, the later line gets a new unique id (no merge, no removal)', () => {
    const dup = [legacyLine({ id: 'cart-1-x' }), legacyLine({ id: 'cart-1-x', itemId: other.id })];
    const out = L.ensureCartLineIds(dup);
    assert.equal(out.length, 2);
    assert.equal(out[0], dup[0]);
    assert.notEqual(out[1].id, 'cart-1-x');
    assert.equal(out[1].itemId, other.id);
    const complete = [legacyLine({ id: 'cart-2-y' })];
    assert.equal(L.ensureCartLineIds(complete), complete, 'returns the same array when nothing is missing');
  });
  await t('malformed saved items are ignored on load (first load = empty cart, no crash)', async () => {
    cart().clearCart(); // in-memory state as on a fresh page load
    store.set(KEY, JSON.stringify({ state: { items: 'oops' }, version: 1 }));
    await useCartStore.persist.rehydrate();
    assert.deepEqual(cart().items, []);
  });
} finally {
  await server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
