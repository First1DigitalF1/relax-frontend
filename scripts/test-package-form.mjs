// Package form logic tests (W1 S5B Step 3): src/components/feature/packages/packageForm.ts
// No framework/dependency: loaded through the project's own Vite (ssrLoadModule).   npm run test:package-form
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const server = await createServer({
  root,
  configFile: path.join(root, 'vite.config.ts'),
  envDir: mkdtempSync(path.join(tmpdir(), 'relax-env-')),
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
  const F = await server.ssrLoadModule('/src/components/feature/packages/packageForm.ts');
  const M = F.PACKAGE_MSG;

  // Services: srv-a/srv-b available; srv-off inactive; srv-cat in an inactive category (by id), srv-catname (by name).
  const statuses = F.serviceStatuses(
    [
      { id: 'srv-a', nameAr: 'أ', price: 100, durationMinutes: 60, active: true, category: 'ت1', categoryId: 'cat-1' },
      { id: 'srv-b', nameAr: 'ب', price: 150.5, durationMinutes: 45, active: true, category: 'ت1', categoryId: 'cat-1' },
      { id: 'srv-off', nameAr: 'موقوفة', price: 80, durationMinutes: 30, active: false, category: 'ت1', categoryId: 'cat-1' },
      { id: 'srv-cat', nameAr: 'تصنيف موقوف', price: 90, durationMinutes: 30, active: true, category: 'ت2', categoryId: 'cat-2' },
      { id: 'srv-catname', nameAr: 'تصنيف بالاسم', price: 70, durationMinutes: 20, active: true, category: 'ت2' },
    ],
    [
      { id: 'cat-1', nameAr: 'ت1', active: true },
      { id: 'cat-2', nameAr: 'ت2', active: false },
    ]
  );
  const form = (over = {}) => ({
    ...F.emptyPackageForm(),
    slug: 'my-package', nameAr: 'باقة', descriptionAr: 'وصف', price: '200', originalPrice: '', durationMinutes: '90',
    serviceIds: ['srv-a', 'srv-b'], ...over,
  });

  await t('serviceStatuses: inactive service and inactive category (by id or by name) are unavailable', () => {
    assert.equal(statuses.get('srv-a').available, true);
    assert.deepEqual([statuses.get('srv-off').active, statuses.get('srv-off').available], [false, false]);
    assert.deepEqual([statuses.get('srv-cat').categoryActive, statuses.get('srv-cat').available], [false, false]);
    assert.equal(statuses.get('srv-catname').available, false);
  });

  await t('selectedTotals: informational price/duration of the selected services', () => {
    assert.deepEqual(F.selectedTotals(['srv-a', 'srv-b'], statuses), { price: 250.5, durationMinutes: 105 });
    assert.deepEqual(F.selectedTotals([], statuses), { price: 0, durationMinutes: 0 });
  });

  await t('formToInput: trims, optional text -> null, numbers parsed, order kept', () => {
    const input = F.formToInput(form({ nameAr: '  باقة  ', nameEn: '  ', badgeAr: ' شارة ', originalPrice: '250', serviceIds: ['srv-b', 'srv-a'] }));
    assert.equal(input.nameAr, 'باقة');
    assert.equal(input.nameEn, null);
    assert.equal(input.badgeAr, 'شارة');
    assert.equal(input.price, 200);
    assert.equal(input.originalPrice, 250);
    assert.deepEqual(input.serviceIds, ['srv-b', 'srv-a']);
    assert.equal(F.formToInput(form({ originalPrice: '' })).originalPrice, null);
  });

  await t('packageToForm -> formToPatch: unchanged form gives an empty patch; only changed fields are sent', () => {
    const pkg = { id: 'p', slug: 'p', nameAr: 'باقة', nameEn: '', description: 'وصف', descriptionEn: null, badgeText: '', badgeEn: null,
      price: 300, originalPrice: 400, durationMinutes: 90, featured: false, active: true, serviceIds: ['srv-a', 'srv-b'],
      serviceNames: [], savings: 100 };
    const original = F.packageToForm(pkg);
    assert.deepEqual(F.formToPatch(original, original), {});
    assert.deepEqual(F.formToPatch({ ...original, nameAr: 'جديد' }, original), { nameAr: 'جديد' });
    assert.deepEqual(F.formToPatch({ ...original, serviceIds: ['srv-b', 'srv-a'] }, original), { serviceIds: ['srv-b', 'srv-a'] }, 'order counts');
    assert.deepEqual(F.formToPatch({ ...original, originalPrice: '' }, original), { originalPrice: null }, 'clearing sends null');
    assert.equal(F.packageToForm({ ...pkg, originalPrice: undefined }).originalPrice, '');
  });

  await t('create: empty form reports Arabic messages on every required field', () => {
    const e = F.validatePackageForm(F.emptyPackageForm(), undefined, statuses);
    assert.equal(e.nameAr, M.required);
    assert.equal(e.descriptionAr, M.required);
    assert.equal(e.slug, M.slug);
    assert.equal(e.price, M.required);
    assert.equal(e.serviceIds, M.minServices);
  });

  await t('create: slug, money decimals/range, duration, D2 original price, min services', () => {
    assert.equal(F.validatePackageForm(form({ slug: 'Bad Slug' }), undefined, statuses).slug, M.slug);
    assert.equal(F.validatePackageForm(form({ price: '1.234' }), undefined, statuses).price, M.price);
    assert.equal(F.validatePackageForm(form({ price: 'abc' }), undefined, statuses).price, M.price);
    assert.equal(F.validatePackageForm(form({ price: '100001' }), undefined, statuses).price, M.priceRange);
    assert.equal(F.validatePackageForm(form({ durationMinutes: '10' }), undefined, statuses).durationMinutes, M.duration);
    assert.equal(F.validatePackageForm(form({ durationMinutes: '90.5' }), undefined, statuses).durationMinutes, M.duration);
    assert.equal(F.validatePackageForm(form({ originalPrice: '200' }), undefined, statuses).originalPrice, M.originalPrice);
    assert.equal(F.validatePackageForm(form({ originalPrice: '150' }), undefined, statuses).originalPrice, M.originalPrice);
    assert.equal(F.validatePackageForm(form({ serviceIds: ['srv-a'] }), undefined, statuses).serviceIds, M.minServices);
    assert.equal(F.validatePackageForm(form({ serviceIds: ['srv-a', 'srv-gone'] }), undefined, statuses).serviceIds, M.serviceNotFound);
    assert.deepEqual(F.validatePackageForm(form({ originalPrice: '250' }), undefined, statuses), {}, 'valid form has no errors');
  });

  await t('create active with an unavailable service is blocked; an inactive draft is allowed (Q3)', () => {
    const e = F.validatePackageForm(form({ serviceIds: ['srv-a', 'srv-off'] }), undefined, statuses);
    assert.match(e.active, /موقوفة/);
    assert.deepEqual(F.validatePackageForm(form({ serviceIds: ['srv-a', 'srv-cat'], active: false }), undefined, statuses), {});
  });

  await t('edit (Q1): hidden active package stays editable; service change or activation is re-checked', () => {
    const original = form({ serviceIds: ['srv-a', 'srv-off'], active: true }); // already active, service became unavailable
    assert.deepEqual(F.validatePackageForm({ ...original, nameAr: 'اسم جديد' }, original, statuses), {}, 'other edits allowed');
    assert.ok(F.validatePackageForm({ ...original, serviceIds: ['srv-off', 'srv-b'] }, original, statuses).active, 'service change re-checked');
    assert.deepEqual(F.validatePackageForm({ ...original, active: false }, original, statuses), {}, 'deactivation allowed');
    const draft = form({ serviceIds: ['srv-a', 'srv-cat'], active: false });
    assert.ok(F.validatePackageForm({ ...draft, active: true }, draft, statuses).active, 'activation re-checked');
  });

  await t('apiErrorToFieldErrors maps every package error code onto its field', () => {
    assert.deepEqual(F.apiErrorToFieldErrors({ code: 'VALIDATION_FAILED', fieldErrors: { price: ['isNumber'], nameAr: ['isNotEmpty'] } }, statuses),
      { price: M.price, nameAr: M.required });
    assert.deepEqual(Object.keys(F.apiErrorToFieldErrors({ code: 'PACKAGE_SLUG_TAKEN', message: 'x' }, statuses)), ['slug']);
    assert.deepEqual(F.apiErrorToFieldErrors({ code: 'PACKAGE_ORIGINAL_PRICE_INVALID' }, statuses), { originalPrice: M.originalPrice });
    assert.deepEqual(F.apiErrorToFieldErrors({ code: 'PACKAGE_MIN_SERVICES' }, statuses), { serviceIds: M.minServices });
    assert.deepEqual(F.apiErrorToFieldErrors({ code: 'PACKAGE_SERVICE_NOT_FOUND' }, statuses), { serviceIds: M.serviceNotFound });
    const inactive = F.apiErrorToFieldErrors({ code: 'PACKAGE_HAS_INACTIVE_SERVICES', details: { unavailableServiceIds: ['srv-off'] } }, statuses);
    assert.match(inactive.active, /موقوفة/, 'names the unavailable service');
    assert.deepEqual(F.apiErrorToFieldErrors({ code: 'INTERNAL_ERROR' }, statuses), {});
  });

  await t('packageFieldMessage: service list codes and length codes', () => {
    assert.equal(F.packageFieldMessage('serviceIds', ['arrayUnique']), M.duplicateServices);
    assert.equal(F.packageFieldMessage('serviceIds', ['arrayMaxSize']), M.tooManyServices);
    assert.equal(F.packageFieldMessage('badgeAr', ['maxLength']), M.tooLong);
  });

  await t('moveItem / sameList', () => {
    assert.deepEqual(F.moveItem(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c']);
    assert.deepEqual(F.moveItem(['a', 'b'], 0, -1), ['a', 'b']);
    assert.equal(F.sameList(['a', 'b'], ['a', 'b']), true);
    assert.equal(F.sameList(['a', 'b'], ['b', 'a']), false);
  });
} finally {
  await server.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
