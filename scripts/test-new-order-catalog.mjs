// Admin New Order picker tests (catalog stabilization S2): src/components/feature/orders/newOrderCatalog.ts and its
// use in NewOrderModal. Mock mode only, in-memory localStorage; no network, no DB.
// No test framework/dependency: loaded through the project's own Vite (ssrLoadModule).   npm run test:new-order-catalog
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

try {
  const mod = (p) => server.ssrLoadModule(p);
  const C = await mod('/src/components/feature/orders/newOrderCatalog.ts');
  const { api } = await mod('/src/lib/api.ts');
  const http = await mod('/src/lib/http.ts');

  await t('mode: mock (VITE_USE_REAL_API off)', () => assert.equal(http.USE_REAL_API, false));

  // ── Fixtures (in-memory mock only) ──
  const pkgBody = (slug, serviceIds, active) => ({
    slug, nameAr: `باقة ${slug}`, nameEn: null, descriptionAr: 'وصف', descriptionEn: null, badgeAr: null, badgeEn: null,
    price: 300, originalPrice: null, durationMinutes: 120, serviceIds, featured: false, active,
  });
  const pkgVisible = await api.createPackage(pkgBody('s2-visible', ['srv-1', 'srv-3'], true));
  const pkgInactive = await api.createPackage(pkgBody('s2-inactive', ['srv-1', 'srv-3'], false));
  const pkgUnavailable = await api.createPackage(pkgBody('s2-unavailable', ['srv-1', 'srv-2'], true));

  // Deactivate srv-2 (its package stays active but now contains an unavailable service).
  const s2 = (await api.getServices()).find((s) => s.id === 'srv-2');
  const categoryId = (await api.getServiceCategories()).find((c) => c.id === s2.categoryId || c.nameAr === s2.category).id;
  await api.updateService('srv-2', {
    slug: s2.slug, categoryId, nameAr: s2.nameAr, nameEn: s2.nameEn || null,
    shortDescriptionAr: s2.shortDescription, shortDescriptionEn: s2.shortDescriptionEn ?? null,
    descriptionAr: s2.description, descriptionEn: s2.descriptionEn ?? null,
    price: s2.price, originalPrice: s2.originalPrice ?? null, durationMinutes: s2.durationMinutes,
    popular: s2.popular, active: false, accentColor: s2.accentColor, sortOrder: s2.sortOrder ?? 0,
  });
  // Deactivate one add-on of an active service.
  const srv1Addons = await api.getServiceAddonsAdmin('srv-1');
  const offAddon = srv1Addons[0];
  await api.updateServiceAddon('srv-1', offAddon.id, { active: false });

  const adminServices = await api.getServices();
  const adminPackages = await api.getPackages();

  await t('admin sources stay unfiltered: inactive service and inactive / unavailable packages still returned', () => {
    assert.equal(adminServices.find((s) => s.id === 'srv-2')?.active, false);
    assert.equal(adminPackages.find((p) => p.id === pkgInactive.id)?.active, false);
    const u = adminPackages.find((p) => p.id === pkgUnavailable.id);
    assert.equal(u?.active, true);
    assert.equal(u?.hasUnavailableServices, true);
  });

  const { services, packages } = C.selectNewOrderSources(adminServices, adminPackages);
  const catalog = C.buildNewOrderCatalog(services, packages);
  const keys = new Set(catalog.map((e) => e.key));

  await t('services: active ones selectable, the inactive one is not', () => {
    assert.ok(services.length > 0 && services.every((s) => s.active));
    assert.equal(services.length, adminServices.filter((s) => s.active).length);
    assert.ok(keys.has('SRV:srv-1') && keys.has('SRV:srv-3'));
    assert.ok(!keys.has('SRV:srv-2'));
  });

  await t('packages: active with all services available is selectable', () => {
    assert.ok(keys.has(`PKG:${pkgVisible.id}`));
  });
  await t('packages: inactive package is not selectable', () => {
    assert.ok(!keys.has(`PKG:${pkgInactive.id}`));
  });
  await t('packages: active package containing an unavailable service is not selectable', () => {
    assert.ok(!keys.has(`PKG:${pkgUnavailable.id}`));
  });
  await t('packages: every admin package is selectable exactly when it is visitor-visible', () => {
    for (const p of adminPackages) {
      const expected = p.active && !p.hasUnavailableServices;
      assert.equal(keys.has(`PKG:${p.id}`), expected, p.id);
    }
  });

  await t('add-ons: only from active services (none from the inactive srv-2)', () => {
    const addonEntries = catalog.filter((e) => e.itemType === 'ADDON');
    assert.ok(addonEntries.length > 0);
    assert.ok(addonEntries.every((e) => services.some((s) => s.id === e.parentServiceId)));
    assert.ok(!addonEntries.some((e) => e.parentServiceId === 'srv-2'));
    const srv2Addons = adminServices.find((s) => s.id === 'srv-2').addons;
    assert.ok(srv2Addons.length > 0, 'fixture: srv-2 has add-ons that must be hidden');
  });
  await t('add-ons: an inactive add-on of an active service is not offered; its active siblings are', () => {
    assert.ok(!keys.has(`ADD:srv-1:${offAddon.id}`));
    for (const a of srv1Addons.slice(1).filter((x) => x.active)) assert.ok(keys.has(`ADD:srv-1:${a.id}`), a.id);
  });

  await t('valid items keep their picker fields (key, type, price, duration, parent)', () => {
    const s1 = adminServices.find((s) => s.id === 'srv-1');
    assert.deepEqual(catalog.find((e) => e.key === 'SRV:srv-1'), {
      key: 'SRV:srv-1', itemType: 'SERVICE', itemId: 'srv-1', name: s1.nameAr, categoryLabel: s1.category,
      price: s1.price, originalPrice: s1.originalPrice, durationMinutes: s1.durationMinutes,
    });
    const p = catalog.find((e) => e.key === `PKG:${pkgVisible.id}`);
    assert.equal(p.itemType, 'PACKAGE');
    assert.equal(p.price, 300);
    assert.equal(p.categoryLabel, 'باقة متكاملة');
    const a = catalog.find((e) => e.itemType === 'ADDON' && e.parentServiceId === 'srv-1');
    assert.ok(a.key.startsWith('ADD:srv-1:'));
  });

  await t('order: services, then packages, then add-ons', () => {
    const types = catalog.map((e) => e.itemType);
    const last = (x) => types.lastIndexOf(x);
    const first = (x) => types.indexOf(x);
    assert.ok(last('SERVICE') < first('PACKAGE') && last('PACKAGE') < first('ADDON'));
  });

  await t('empty sources give an empty picker (no throw)', () => {
    const empty = C.selectNewOrderSources([], []);
    assert.deepEqual(C.buildNewOrderCatalog(empty.services, empty.packages), []);
    const allOff = C.selectNewOrderSources(adminServices.map((s) => ({ ...s, active: false })), adminPackages.map((p) => ({ ...p, active: false })));
    assert.deepEqual(C.buildNewOrderCatalog(allOff.services, allOff.packages), []);
  });

  await t('NewOrderModal builds its picker, default line and add-on suggestions from the filtered sources (source check)', () => {
    const src = readFileSync(path.join(root, 'src/components/feature/orders/NewOrderModal.tsx'), 'utf8');
    assert.match(src, /selectNewOrderSources\(servicesData \?\? \[\], packagesData \?\? \[\]\)/);
    assert.match(src, /buildNewOrderCatalog\(services, packages\)/);
    // The raw admin lists are only read by that one call; everything else uses the filtered `services`/`packages`.
    assert.equal(src.match(/servicesData/g).length, 3, 'servicesData: hook result + the filtered call + memo deps');
    assert.equal(src.match(/packagesData/g).length, 3, 'packagesData: hook result + the filtered call + memo deps');
    assert.ok(!/interface CatalogEntry/.test(src), 'CatalogEntry comes from newOrderCatalog.ts');
  });
} finally {
  await server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
