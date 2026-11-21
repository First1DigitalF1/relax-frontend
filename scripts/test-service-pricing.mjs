// Service original-price rule tests (S6 approved decision): same rule as packages (D2) in the mock API, the Arabic
// error message and the admin service form. Mock mode, in-memory localStorage; no network, no DB.
// No test framework/dependency: loaded through the project's own Vite (ssrLoadModule).   npm run test:service-pricing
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
async function rejectsWith(promise, code, status) {
  try {
    await promise;
  } catch (e) {
    assert.equal(e?.code, code, `expected ${code}, got ${e?.code ?? e?.message}`);
    if (status !== undefined) assert.equal(e.status, status);
    return e;
  }
  throw new Error(`expected rejection with ${code}, but it resolved`);
}
const src = (p) => readFileSync(path.join(root, p), 'utf8');
const MSG = 'السعر قبل الخصم يجب أن يكون أعلى من سعر الخدمة';

try {
  const mod = (p) => server.ssrLoadModule(p);
  const R = await mod('/src/components/feature/services/servicePricing.ts');
  const PR = await mod('/src/components/feature/packages/packageRules.ts');
  const http = await mod('/src/lib/http.ts');
  const { api } = await mod('/src/lib/api.ts');

  await t('mode: mock', () => assert.equal(http.USE_REAL_API, false));

  // ── Form rule ──
  await t('serviceOriginalPriceError: omitted ok, greater ok, equal / lower -> Arabic message', () => {
    assert.equal(R.serviceOriginalPriceError(300, null), undefined);
    assert.equal(R.serviceOriginalPriceError(300, 350), undefined);
    assert.equal(R.serviceOriginalPriceError(300, 300.01), undefined);
    assert.equal(R.serviceOriginalPriceError(300, 300), MSG);
    assert.equal(R.serviceOriginalPriceError(300, 299.99), MSG);
    assert.equal(R.serviceOriginalPriceError(300, 0), MSG);
  });
  await t('same rule function as packages (D2), package rule unchanged', () => {
    for (const [p, o] of [[300, null], [300, 350], [300, 300], [300, 200]]) {
      assert.equal(R.serviceOriginalPriceError(p, o) === undefined, PR.isOriginalPriceValid(p, o));
    }
    assert.equal(PR.isOriginalPriceValid(300, 300), false);
  });
  await t('SERVICE_ORIGINAL_PRICE_INVALID maps to the same Arabic message; package message unchanged', () => {
    assert.equal(new http.ApiError('SERVICE_ORIGINAL_PRICE_INVALID', 400).message, MSG);
    assert.equal(R.SERVICE_ORIGINAL_PRICE_MSG, MSG);
    assert.equal(new http.ApiError('PACKAGE_ORIGINAL_PRICE_INVALID', 400).message, 'السعر قبل الخصم يجب أن يكون أعلى من سعر الباقة');
  });

  // ── Mock API (create / update) ──
  const categories = await api.getServiceCategories();
  const cat = categories.find((c) => c.active);
  const body = (over = {}) => ({
    slug: `s6-${Math.random().toString(36).slice(2, 8)}`, categoryId: cat.id, nameAr: 'خدمة اختبار', nameEn: null,
    shortDescriptionAr: 'قصير', shortDescriptionEn: null, descriptionAr: 'وصف', descriptionEn: null,
    price: 300, originalPrice: null, durationMinutes: 60, popular: false, active: false, accentColor: '#CF3A69', ...over,
  });
  const count = async () => (await api.getServices()).length;

  await t('mock create: originalPrice omitted / null -> created without a strike-through price', async () => {
    const { originalPrice: _omit, ...withoutOriginal } = body();
    const a = await api.createService(withoutOriginal);
    assert.equal(a.originalPrice, undefined);
    const b = await api.createService(body({ originalPrice: null }));
    assert.equal(b.originalPrice, undefined);
  });
  await t('mock create: originalPrice greater than price -> created with it', async () => {
    const s = await api.createService(body({ price: 300, originalPrice: 350.5 }));
    assert.equal(s.originalPrice, 350.5);
  });
  await t('mock create: equal or lower originalPrice -> 400 SERVICE_ORIGINAL_PRICE_INVALID, nothing added', async () => {
    const before = await count();
    for (const originalPrice of [300, 299.99, 0]) {
      await rejectsWith(api.createService(body({ price: 300, originalPrice })), 'SERVICE_ORIGINAL_PRICE_INVALID', 400);
    }
    assert.equal(await count(), before);
  });
  await t('mock create: price rule is checked first (like the API): bad price + taken slug -> price error', async () => {
    const taken = (await api.getServices())[0].slug;
    await rejectsWith(api.createService(body({ slug: taken, price: 300, originalPrice: 300 })), 'SERVICE_ORIGINAL_PRICE_INVALID');
  });

  const existing = await api.createService(body({ price: 300, originalPrice: 400 }));
  const asInput = (s, over = {}) => body({
    slug: s.slug, price: s.price, originalPrice: s.originalPrice ?? null, ...over,
  });
  await t('mock update: lower price under the existing originalPrice -> ok', async () => {
    const s = await api.updateService(existing.id, asInput(existing, { price: 350 }));
    assert.equal(s.price, 350);
    assert.equal(s.originalPrice, 400);
  });
  await t('mock update: price equal/above originalPrice -> refused, service unchanged', async () => {
    for (const price of [400, 450]) {
      await rejectsWith(api.updateService(existing.id, asInput(existing, { price })), 'SERVICE_ORIGINAL_PRICE_INVALID', 400);
    }
    const now = (await api.getServices()).find((s) => s.id === existing.id);
    assert.equal(now.price, 350);
    assert.equal(now.originalPrice, 400);
  });
  await t('mock update: originalPrice omitted keeps the current one (like the API PATCH) and is still checked', async () => {
    const { originalPrice: _omit, ...withoutOriginal } = asInput(existing, { price: 360 });
    const s = await api.updateService(existing.id, withoutOriginal);
    assert.equal(s.price, 360);
    assert.equal(s.originalPrice, 400);
    const { originalPrice: _omit2, ...tooHigh } = asInput(existing, { price: 410 });
    await rejectsWith(api.updateService(existing.id, tooHigh), 'SERVICE_ORIGINAL_PRICE_INVALID', 400);
    assert.equal((await api.getServices()).find((x) => x.id === existing.id).price, 360);
  });
  await t('mock update: originalPrice null removes it (allowed)', async () => {
    const s = await api.updateService(existing.id, asInput(existing, { price: 350, originalPrice: null }));
    assert.equal(s.originalPrice, undefined);
  });

  // ── Admin form wiring (source checks; the modal itself is not rendered) ──
  await t('admin form: shows the rule before saving and maps the API error to the original-price field', () => {
    const s = src('src/components/feature/services/ServiceFormModal.tsx');
    const fmt = s.indexOf("next.originalPrice = MONEY_MSG");
    const rule = s.indexOf('serviceOriginalPriceError(Number(form.price.trim()), Number(form.originalPrice.trim()))');
    assert.ok(fmt > 0 && rule > fmt, 'rule runs after the number-format checks');
    assert.match(s, /if \(!next\.price && form\.originalPrice\.trim\(\) && !next\.originalPrice\)/);
    assert.match(s, /if \(err\.code === 'SERVICE_ORIGINAL_PRICE_INVALID'\) return \{ originalPrice: SERVICE_ORIGINAL_PRICE_MSG \};/);
  });
} finally {
  await server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
