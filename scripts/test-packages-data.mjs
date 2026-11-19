// Package data-layer tests (W1 S5B Step 2): mock-mode parity with the backend contract + real-API path.
// No test framework/dependency: loads src/lib/api.ts through the project's own Vite (ssrLoadModule).
//
//   npm run test:packages-data                       # mock mode only
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run test:packages-data   # also real API (backend on VITE_API_URL)
//
// Real-API mode never creates records: it only edits the inactive fixture `zz-smoke-package` (restored in finally)
// and sends creates that the backend must refuse (taken slug / unavailable services).
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const emptyEnvDir = mkdtempSync(path.join(tmpdir(), 'relax-env-')); // ignore .env.local; mode comes from process.env

let passed = 0;
let failed = 0;
let skipped = 0;
async function t(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`  FAIL ${name}\n       ${String(e?.message ?? e).split('\n')[0]}`);
  }
}
/** Asserts the promise rejects with an ApiError of the given code (and optional status). */
async function rejectsWith(promise, code, status) {
  try {
    await promise;
  } catch (e) {
    assert.equal(e?.code, code, `expected ${code}, got ${e?.code} ${JSON.stringify(e?.details ?? '')}`);
    if (status !== undefined) assert.equal(e.status, status);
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
  const server = await createServer({
    root,
    configFile: path.join(root, 'vite.config.ts'),
    envDir: emptyEnvDir,
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
  });
  const mod = (p) => server.ssrLoadModule(p);
  return {
    server,
    store,
    http: await mod('/src/lib/http.ts'),
    api: (await mod('/src/lib/api.ts')).api,
    auth: (await mod('/src/stores/authStore.ts')).useAuthStore,
    rules: await mod('/src/components/feature/packages/packageRules.ts'),
    view: await mod('/src/components/feature/packages/packages.ts'),
  };
}

const validBody = (over = {}) => ({
  slug: 'test-package',
  nameAr: '  باقة تجربة  ',
  nameEn: null,
  descriptionAr: ' وصف ',
  descriptionEn: null,
  badgeAr: null,
  badgeEn: null,
  price: 400,
  originalPrice: 500,
  durationMinutes: 120,
  serviceIds: ['srv-1', 'srv-2'],
  featured: false,
  active: true,
  ...over,
});

// ───────────────────────── Mock mode ─────────────────────────
console.log('Mock mode');
{
  const { server, store, http, api, view } = await loadApp(false);
  try {
    await t('mode: mock (VITE_USE_REAL_API off)', () => assert.equal(http.USE_REAL_API, false));

    const before = await api.getPackages();
    await t('reads unchanged: seeded pkg-1..3 in order, sortOrder 1..3, all visible to visitors', () => {
      assert.deepEqual(before.map((p) => p.id), ['pkg-1', 'pkg-2', 'pkg-3']);
      assert.deepEqual(before.map((p) => p.sortOrder), [1, 2, 3]);
      assert.ok(before.every(view.isPackageVisibleToVisitors));
    });

    let created;
    await t('createPackage: trims text, derives savings/names, sortOrder after the last, visible to visitors', async () => {
      created = await api.createPackage(validBody());
      assert.equal(created.slug, 'test-package');
      assert.equal(created.nameAr, 'باقة تجربة');
      assert.equal(created.description, 'وصف');
      assert.equal(created.savings, 100);
      assert.equal(created.sortOrder, 4);
      assert.equal(created.serviceNames.length, 2);
      assert.equal(created.badgeText, '');
      const list = await api.getPackages();
      assert.deepEqual(list.map((p) => p.id).slice(-1), [created.id]);
      assert.ok(view.isPackageVisibleToVisitors(list.at(-1)));
    });

    await t('field validation codes match the backend DTO (VALIDATION_FAILED + field/constraint)', async () => {
      const cases = [
        [{ slug: 'Bad Slug' }, 'slug', ['matches']],
        [{ nameAr: '   ' }, 'nameAr', ['minLength']],
        [{ descriptionAr: '' }, 'descriptionAr', ['minLength']],
        [{ price: 10.555 }, 'price', ['isNumber']],
        [{ price: -1 }, 'price', ['min']],
        [{ originalPrice: 1.234 }, 'originalPrice', ['isNumber']],
        [{ durationMinutes: 10 }, 'durationMinutes', ['min']],
        [{ durationMinutes: 1500 }, 'durationMinutes', ['max']],
        [{ durationMinutes: 90.5 }, 'durationMinutes', ['isInt']],
        [{ serviceIds: ['srv-1', 'srv-1'] }, 'serviceIds', ['arrayUnique']],
        [{ badgeAr: 'x'.repeat(61) }, 'badgeAr', ['maxLength']],
      ];
      for (const [over, field, codes] of cases) {
        const e = await rejectsWith(api.createPackage(validBody({ slug: 'other', ...over })), 'VALIDATION_FAILED', 400);
        assert.deepEqual(e.fieldErrors[field], codes, `${field} for ${JSON.stringify(over)}`);
      }
    });

    await t('DTO validation runs before the slug check (bad price + taken slug -> VALIDATION_FAILED)', async () => {
      await rejectsWith(api.createPackage(validBody({ slug: 'relax-escape', price: 1.234 })), 'VALIDATION_FAILED');
    });

    await t('slug: kebab-case unique on create (409) and on update; same slug on itself is fine', async () => {
      await rejectsWith(api.createPackage(validBody({ slug: 'relax-escape' })), 'PACKAGE_SLUG_TAKEN', 409);
      await rejectsWith(api.updatePackage(created.id, { slug: 'full-spa-day' }), 'PACKAGE_SLUG_TAKEN', 409);
      assert.equal((await api.updatePackage(created.id, { slug: ' test-package ' })).slug, 'test-package');
    });

    await t('D2: originalPrice must be > price, checked on the final values (stored price/originalPrice)', async () => {
      await rejectsWith(api.createPackage(validBody({ slug: 'p2', originalPrice: 400 })), 'PACKAGE_ORIGINAL_PRICE_INVALID', 400);
      await rejectsWith(api.updatePackage(created.id, { price: 600 }), 'PACKAGE_ORIGINAL_PRICE_INVALID'); // stored orig 500
      await rejectsWith(api.updatePackage(created.id, { originalPrice: 300 }), 'PACKAGE_ORIGINAL_PRICE_INVALID'); // stored price 400
      const cleared = await api.updatePackage(created.id, { originalPrice: null });
      assert.equal(cleared.originalPrice, undefined);
      assert.equal(cleared.savings, 0);
      const back = await api.updatePackage(created.id, { originalPrice: 500 });
      assert.equal(back.savings, 100);
    });

    await t('D3: at least 2 existing services; missing ids are listed', async () => {
      await rejectsWith(api.createPackage(validBody({ slug: 'p3', serviceIds: ['srv-1'] })), 'PACKAGE_MIN_SERVICES', 400);
      const e = await rejectsWith(api.updatePackage(created.id, { serviceIds: ['srv-1', 'srv-nope'] }), 'PACKAGE_SERVICE_NOT_FOUND');
      assert.deepEqual(e.details.missingServiceIds, ['srv-nope']);
    });

    await t('PATCH: explicit null on required fields -> VALIDATION_FAILED/isNotEmpty; omitted fields kept; unknown id 404', async () => {
      const e = await rejectsWith(api.updatePackage(created.id, { nameAr: null, serviceIds: null }), 'VALIDATION_FAILED');
      assert.deepEqual(e.fieldErrors, { nameAr: ['isNotEmpty'], serviceIds: ['isNotEmpty'] });
      const kept = await api.updatePackage(created.id, { durationMinutes: 100 });
      assert.equal(kept.nameAr, 'باقة تجربة');
      assert.equal(kept.durationMinutes, 100);
      await rejectsWith(api.updatePackage('nope', { nameAr: 'اسم' }), 'PACKAGE_NOT_FOUND', 404);
    });

    await t('serviceIds replaces the ordered list; names follow the new order', async () => {
      const u = await api.updatePackage(created.id, { serviceIds: ['srv-5', 'srv-1', 'srv-2'] });
      assert.deepEqual(u.serviceIds, ['srv-5', 'srv-1', 'srv-2']);
      assert.equal(u.serviceNames.length, 3);
    });

    // Make srv-3 unavailable (mock DB only) for the Q1/Q3 cases.
    const srv3 = (await api.getServices()).find((s) => s.id === 'srv-3');
    const svcInput = (s, active) => ({
      slug: s.slug, categoryId: s.categoryId ?? s.category, nameAr: s.nameAr, nameEn: s.nameEn || null,
      shortDescriptionAr: s.shortDescription, shortDescriptionEn: null, descriptionAr: s.description, descriptionEn: null,
      price: s.price, originalPrice: s.originalPrice ?? null, durationMinutes: s.durationMinutes, popular: s.popular, active,
      accentColor: s.accentColor,
    });

    await t('Q3: inactive draft may contain an unavailable service; creating it active is refused (no record)', async () => {
      await api.updateService('srv-3', svcInput(srv3, false));
      const countBefore = (await api.getPackages()).length;
      const e = await rejectsWith(api.createPackage(validBody({ slug: 'p-active', serviceIds: ['srv-3', 'srv-1'] })), 'PACKAGE_HAS_INACTIVE_SERVICES');
      assert.deepEqual(e.details.unavailableServiceIds, ['srv-3']);
      assert.equal((await api.getPackages()).length, countBefore, 'nothing created');
      const draft = await api.createPackage(validBody({ slug: 'p-draft', serviceIds: ['srv-3', 'srv-1'], active: false }));
      assert.equal(draft.active, false);
      assert.equal(draft.hasUnavailableServices, true);
      await rejectsWith(api.updatePackage(draft.id, { active: true }), 'PACKAGE_HAS_INACTIVE_SERVICES');
      const fixed = await api.updatePackage(draft.id, { serviceIds: ['srv-1', 'srv-2'], active: true });
      assert.equal(fixed.active, true);
    });

    await t('Q1: active package whose service becomes unavailable stays active, hidden, editable; service change re-checked', async () => {
      await api.updateService('srv-3', svcInput(srv3, true));
      const pkg = await api.updatePackage(created.id, { serviceIds: ['srv-3', 'srv-1'] });
      assert.equal(pkg.active, true);
      await api.updateService('srv-3', svcInput(srv3, false));
      const hidden = (await api.getPackages()).find((p) => p.id === created.id);
      assert.equal(hidden.active, true, 'not auto-deactivated');
      assert.equal(view.isPackageVisibleToVisitors(hidden), false, 'hidden from visitors');
      assert.equal((await api.updatePackage(created.id, { nameAr: 'اسم جديد' })).nameAr, 'اسم جديد', 'other edits allowed');
      await rejectsWith(api.updatePackage(created.id, { serviceIds: ['srv-3', 'srv-2'] }), 'PACKAGE_HAS_INACTIVE_SERVICES');
      assert.equal((await api.updatePackage(created.id, { active: false })).active, false, 'deactivation never blocked');
    });

    await t('reorder: exact id set required; real reorder moves packages; same-order PUT writes nothing', async () => {
      const ids = (await api.getPackages()).map((p) => p.id);
      await rejectsWith(api.reorderPackages(ids.slice(1)), 'PACKAGE_ORDER_MISMATCH', 400);
      await rejectsWith(api.reorderPackages([...ids.slice(1), 'nope']), 'PACKAGE_ORDER_MISMATCH');
      await rejectsWith(api.reorderPackages([ids[0], ...ids]), 'VALIDATION_FAILED');
      const reversed = [...ids].reverse();
      const out = await api.reorderPackages(reversed);
      assert.deepEqual(out.map((p) => [p.id, p.sortOrder]), reversed.map((id, i) => [id, i + 1]));
      assert.deepEqual((await api.getPackages()).map((p) => p.id), reversed, 'list follows the new order');
      const savedBefore = store.get('lets_relax_saas_db_v1');
      await api.reorderPackages(reversed);
      assert.equal(store.get('lets_relax_saas_db_v1'), savedBefore, 'no write for an unchanged order');
    });

    await t('no hard delete in the data layer', () => {
      assert.equal(typeof api.deletePackage, 'undefined');
    });
  } finally {
    await server.close();
  }
}

// ───────────────────────── Real API ─────────────────────────
console.log('\nReal API');
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
const apiUrl = process.env.VITE_API_URL ?? 'http://localhost:4000/api/v1';
let backendUp = false;
try {
  backendUp = (await fetch(`${apiUrl}/packages`)).ok;
} catch {}
if (!email || !password || !backendUp) {
  skipped++;
  console.log(`  skip real-API suite (${!backendUp ? `backend not reachable at ${apiUrl}` : 'ADMIN_EMAIL/ADMIN_PASSWORD not set'})`);
} else {
  const { server, http, api, auth } = await loadApp(true);
  try {
    await t('mode: real API (VITE_USE_REAL_API on)', () => assert.equal(http.USE_REAL_API, true));
    const login = await auth.getState().loginWithEmailRemote(email, password, 'ADMIN');
    await t('admin login through the data layer', () => assert.equal(login.ok, true, login.error));

    const all = await api.getPackages();
    const fixture = all.find((p) => p.slug === 'zz-smoke-package');
    const smokeSvc = (await api.getServices()).find((s) => s.slug === 'zz-smoke-service');
    if (!fixture || !smokeSvc) {
      skipped++;
      console.log('  skip write tests (run the backend smoke test once to create zz-smoke-package / zz-smoke-service)');
    } else {
      // Exact restore body built from the fixture as it is now.
      const restoreBody = {
        nameAr: fixture.nameAr, nameEn: fixture.nameEn || null, descriptionAr: fixture.description,
        descriptionEn: fixture.descriptionEn ?? null, badgeAr: fixture.badgeText || null, badgeEn: fixture.badgeEn ?? null,
        price: fixture.price, originalPrice: fixture.originalPrice ?? null, durationMinutes: fixture.durationMinutes,
        featured: fixture.featured, active: false, serviceIds: fixture.serviceIds,
      };
      try {
        await t('real: admin read includes the inactive fixture with admin fields', () => {
          assert.equal(fixture.active, false);
          assert.ok(Array.isArray(fixture.services));
        });
        await t('real: updatePackage round-trip through fromApiPackage (nameEn null -> "", money, savings, order)', async () => {
          const u = await api.updatePackage(fixture.id, { nameAr: 'باقة اختبار البيانات', nameEn: null, price: 250.5, originalPrice: 300.75,
            serviceIds: ['srv-2', 'srv-1'] });
          assert.equal(u.nameEn, '');
          assert.equal(u.price, 250.5);
          assert.equal(u.savings, 50.25);
          assert.deepEqual(u.serviceIds, ['srv-2', 'srv-1']);
        });
        await t('real: error codes reach the UI as ApiError (code, status, fieldErrors, details)', async () => {
          const v = await rejectsWith(api.updatePackage(fixture.id, { price: 10.555 }), 'VALIDATION_FAILED', 400);
          assert.deepEqual(v.fieldErrors.price, ['isNumber']);
          await rejectsWith(api.updatePackage(fixture.id, { originalPrice: 100 }), 'PACKAGE_ORIGINAL_PRICE_INVALID', 400);
          await rejectsWith(api.updatePackage(fixture.id, { serviceIds: ['srv-1'] }), 'PACKAGE_MIN_SERVICES', 400);
          const nf = await rejectsWith(api.updatePackage(fixture.id, { serviceIds: ['srv-1', 'srv-nope'] }), 'PACKAGE_SERVICE_NOT_FOUND');
          assert.deepEqual(nf.details.missingServiceIds, ['srv-nope']);
          const nul = await rejectsWith(api.updatePackage(fixture.id, { nameAr: null }), 'VALIDATION_FAILED');
          assert.deepEqual(nul.fieldErrors.nameAr, ['isNotEmpty']);
          await rejectsWith(api.updatePackage('nope', { nameAr: 'اسم' }), 'PACKAGE_NOT_FOUND', 404);
        });
        await t('real: refused creates never create records (unavailable services; taken slug)', async () => {
          const count = (await api.getPackages()).length;
          const body = validBody({ slug: 'zz-smoke-package', serviceIds: [smokeSvc.id, 'srv-1'] });
          await rejectsWith(api.createPackage(body), 'PACKAGE_HAS_INACTIVE_SERVICES', 400);
          await rejectsWith(api.createPackage({ ...body, active: false }), 'PACKAGE_SLUG_TAKEN', 409);
          assert.equal((await api.getPackages()).length, count);
        });
        await t('real: activation refused with an unavailable service (mock and API agree)', async () => {
          const e = await rejectsWith(api.updatePackage(fixture.id, { serviceIds: [smokeSvc.id, 'srv-1'], active: true }), 'PACKAGE_HAS_INACTIVE_SERVICES');
          assert.deepEqual(e.details.unavailableServiceIds, [smokeSvc.id]);
        });
        await t('real: reorder mismatch -> PACKAGE_ORDER_MISMATCH; same-order PUT returns the current order', async () => {
          const ids = (await api.getPackages()).map((p) => p.id);
          await rejectsWith(api.reorderPackages(ids.slice(1)), 'PACKAGE_ORDER_MISMATCH', 400);
          const current = await api.getPackages();
          if (current.every((p, i) => p.sortOrder === i + 1)) {
            const same = await api.reorderPackages(ids);
            assert.deepEqual(same.map((p) => [p.id, p.sortOrder]), current.map((p) => [p.id, p.sortOrder]));
          }
        });
      } finally {
        const r = await api.updatePackage(fixture.id, restoreBody).catch((e) => e);
        await t('real: fixture restored to its previous values (inactive)', () => {
          assert.ok(!(r instanceof Error), `restore failed: ${r?.code}`);
          assert.equal(r.active, false);
          assert.deepEqual(r.serviceIds, fixture.serviceIds);
          assert.equal(r.price, fixture.price);
        });
      }
    }
  } finally {
    await server.close();
  }
}

console.log(`\n${passed} passed, ${failed} failed, ${skipped} skipped`);
process.exit(failed ? 1 : 0);
