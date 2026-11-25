// F3: real coupons in the frontend. Customer booking: POST /bookings/quote preview, couponCode on POST /bookings,
// Arabic messages for COUPON_NOT_APPLICABLE reasons. Admin: GET/POST/PATCH /coupons list, filters, create, edit,
// deactivate/reactivate, usage display. Mock mode unchanged. No network (fetch is mocked), no DB, no files written.
//   npm run test:coupons-real  (or node scripts/test-coupons-real.mjs)
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.window ??= { localStorage: globalThis.localStorage, addEventListener() {}, removeEventListener() {} };
const calls = [];
let respond = () => ({ status: 200, body: {} });
globalThis.fetch = async (url, init = {}) => {
  calls.push({ url: String(url), method: init.method, body: init.body ? JSON.parse(init.body) : undefined });
  const r = respond(String(url), init);
  return { ok: r.status < 400, status: r.status, json: async () => r.body };
};
const API = 'http://api.test/api/v1';
const seen = () => calls.map((c) => `${c.method} ${c.url.replace(API, '')}`);

async function startVite(realApi) {
  process.env.VITE_USE_REAL_API = realApi ? 'true' : 'false';
  process.env.VITE_API_URL = API;
  return createServer({
    root,
    configFile: path.join(root, 'vite.config.ts'),
    envDir: mkdtempSync(path.join(tmpdir(), 'relax-env-')),
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
  });
}

let passed = 0;
let failed = 0;
const t = async (name, fn) => {
  calls.length = 0;
  respond = () => ({ status: 200, body: {} });
  try { await fn(); passed++; console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e?.stack ?? e}`); }
};

const React = (await import('react')).default;
const { renderToString } = await import('react-dom/server');
const { MemoryRouter } = await import('react-router-dom');
const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
const h = React.createElement;
function render(Component, cache = [], props = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  for (const [key, value] of cache) qc.setQueryData(key, value);
  return renderToString(h(QueryClientProvider, { client: qc }, h(MemoryRouter, null, h(Component, props)))).replaceAll('<!-- -->', '');
}

const coupon = (over = {}) => ({
  id: 'cpn-1', code: 'WELCOME10', kind: 'PERCENTAGE', value: 10, active: true, startDate: '2026-12-01', endDate: '2026-12-31',
  minEligibleAmount: 100, maxDiscountAmount: 50, totalUsageLimit: 100, perCustomerUsageLimit: 1, redemptionsCount: 2,
  createdAt: '2026-11-24T08:00:00.000Z', updatedAt: '2026-11-24T08:00:00.000Z', ...over,
});
const request = { serviceId: 'srv', branchId: 'br', date: '2026-12-01', startTime: '10:00', couponCode: 'WELCOME10' };
const pricing = { discountableAmount: 300, discountAmount: 30, discountSource: 'COUPON', couponCode: 'WELCOME10', deliveryFee: 25, vatRate: 0.15, vatAmount: 38.48, totalPayable: 295 };

console.log('Real API mode');
{
  const server = await startVite(true);
  const mod = (p) => server.ssrLoadModule(p);
  const realApi = await mod('/src/lib/realApi.ts');
  const { ApiError } = await mod('/src/lib/http.ts');
  const { couponRejectionMessage } = await mod('/src/components/feature/booking/couponMessages.ts');
  const { CouponQuoteSummary, RealBookingFlow } = await mod('/src/components/feature/booking/RealBookingFlow.tsx');
  const panel = await mod('/src/components/feature/coupons/RealCouponsPanel.tsx');
  const { AdminMarketingPage } = await mod('/src/pages/admin/AdminMarketingPage.tsx');
  const { visibleAdminNavGroups } = await mod('/src/components/layout/Sidebar.tsx');

  await t('booking API: quote and create send couponCode to the server; no client amounts', async () => {
    respond = (url) => ({ status: 200, body: url.endsWith('/quote') ? { endTime: '11:00', durationMinutes: 60, pricing } : { id: 'bk-1', pricing } });
    await realApi.customerBookingsApi.quote(request);
    await realApi.customerBookingsApi.create(request);
    assert.deepEqual(seen(), ['POST /bookings/quote', 'POST /bookings']);
    for (const c of calls) {
      assert.deepEqual(c.body, request);
      assert.ok(!('discountAmount' in c.body) && !('totalPayable' in c.body));
    }
    assert.equal(realApi.normalizeCouponCode('  welcome10 '), 'WELCOME10');
    assert.ok(realApi.COUPON_CODE_PATTERN.test('RAMADAN-15') && !realApi.COUPON_CODE_PATTERN.test('خصم') && !realApi.COUPON_CODE_PATTERN.test('AB'));
  });

  await t('Arabic messages for every COUPON_NOT_APPLICABLE reason; other errors are not coupon messages', () => {
    const msg = (reason, extra = {}) => couponRejectionMessage(new ApiError('COUPON_NOT_APPLICABLE', 400, { reason, ...extra }));
    assert.match(msg('NOT_FOUND'), /غير صحيح/);
    assert.match(msg('INACTIVE'), /غير مفعّل/);
    assert.match(msg('NOT_STARTED'), /لم يبدأ/);
    assert.match(msg('EXPIRED'), /انتهت صلاحية/);
    assert.match(msg('USAGE_LIMIT_REACHED'), /نفدت/);
    assert.match(msg('CUSTOMER_USAGE_LIMIT_REACHED'), /الحد الأقصى/);
    assert.match(msg('BELOW_MINIMUM', { minEligibleAmount: 500 }), /500/);
    assert.match(msg('ZERO_AMOUNT'), /لا يمكن تطبيق/);
    assert.equal(couponRejectionMessage(new ApiError('BOOKING_SLOT_UNAVAILABLE', 409)), null);
    assert.equal(couponRejectionMessage(new Error('x')), null);
    assert.match(new ApiError('COUPON_NOT_APPLICABLE', 400).message, /رمز الخصم/);
  });

  await t('booking screen: server price preview shows discount, delivery fee, VAT and total exactly as returned', () => {
    const html = render(CouponQuoteSummary, [], { pricing, code: 'WELCOME10' });
    for (const text of ['تم تطبيق رمز الخصم', 'WELCOME10', '300', '30', '25', '295', '38.48']) assert.ok(html.includes(text), text);
    assert.ok(html.includes('−'), 'discount shown as a deduction');
  });

  await t('booking screen: coupon field present; signed out it is disabled; no quote request without a coupon', () => {
    const html = render(RealBookingFlow);
    assert.ok(html.includes('رمز الخصم') && html.includes('سجّلي الدخول لاستخدام رمز الخصم'));
    assert.ok(!html.includes('تم تطبيق رمز الخصم'));
    assert.ok(!seen().some((c) => c.includes('/bookings/quote')), 'no quote while no coupon is applied');
  });

  await t('coupons API: list with filters, create, edit, deactivate on the real endpoints only (no DELETE)', async () => {
    respond = () => ({ status: 200, body: [] });
    await realApi.couponsApi.list({});
    await realApi.couponsApi.list({ active: false, q: ' ram ' });
    respond = () => ({ status: 200, body: coupon() });
    const fields = panel.couponFormToFields({ ...panel.EMPTY_COUPON_FORM, value: '15' });
    await realApi.couponsApi.create({ code: 'RAMADAN15', ...fields });
    await realApi.couponsApi.update('cpn/1', { active: false });
    assert.deepEqual(seen(), ['GET /coupons', 'GET /coupons?active=false&q=ram', 'POST /coupons', 'PATCH /coupons/cpn%2F1']);
    assert.deepEqual(calls[2].body, {
      code: 'RAMADAN15', kind: 'PERCENTAGE', value: 15, active: true, startDate: null, endDate: null,
      minEligibleAmount: null, maxDiscountAmount: null, totalUsageLimit: null, perCustomerUsageLimit: null,
    });
    assert.deepEqual(calls[3].body, { active: false });
    assert.ok(!calls.some((c) => c.method === 'DELETE'));
  });

  await t('coupon form: round trip from a coupon; empty optional fields clear to null; Arabic save errors', () => {
    const c = coupon();
    assert.deepEqual(panel.couponFormToFields(panel.couponToForm(c)), {
      kind: 'PERCENTAGE', value: 10, active: true, startDate: '2026-12-01', endDate: '2026-12-31',
      minEligibleAmount: 100, maxDiscountAmount: 50, totalUsageLimit: 100, perCustomerUsageLimit: 1,
    });
    const cleared = panel.couponFormToFields({ ...panel.couponToForm(c), maxDiscountAmount: '', endDate: '' });
    assert.equal(cleared.maxDiscountAmount, null);
    assert.equal(cleared.endDate, null);
    const v = new ApiError('VALIDATION_FAILED', 400, { fields: [{ field: 'value', errors: ['PERCENT_ABOVE_100'] }, { field: 'perCustomerUsageLimit', errors: ['EXCEEDS_TOTAL_USAGE_LIMIT'] }] });
    assert.equal(panel.couponSaveError(v), 'تحققي من: القيمة، حد الاستخدام لكل عميلة');
    assert.match(panel.couponSaveError(new ApiError('COUPON_CODE_TAKEN', 409)), /بنفس الرمز/);
    assert.match(panel.couponSaveError(new ApiError('INVALID_DATE_RANGE', 400)), /نطاق التاريخ/);
  });

  await t('coupons list: codes, discount, limits, usage "used / limit", status and deactivate / reactivate actions', () => {
    const html = render(panel.RealCouponsPanel, [[['real-coupons', {}], [
      coupon(),
      coupon({ id: 'cpn-2', code: 'FLAT50', kind: 'FIXED', value: 50, active: false, totalUsageLimit: null, perCustomerUsageLimit: null, redemptionsCount: 0, minEligibleAmount: null, maxDiscountAmount: null, startDate: null, endDate: null }),
    ]]]);
    for (const text of ['WELCOME10', 'FLAT50', '10٪', 'بحد أقصى', 'لطلبات من', '2 / 100', '0 / بلا حد', '1 لكل عميلة', 'فعّال', 'موقوف', 'إيقاف', 'إعادة تفعيل', 'تعديل', 'كوبون جديد', 'الحجوزات غير الملغاة']) {
      assert.ok(html.includes(text), text);
    }
    assert.equal(panel.couponUsageLabel({ redemptionsCount: 3, totalUsageLimit: null }), '3 / بلا حد');
    assert.equal(panel.couponValueLabel({ kind: 'PERCENTAGE', value: 15 }), '15٪');
  });

  await t('coupons: loading and empty states from the API (never mock coupons)', () => {
    assert.ok(render(panel.RealCouponsPanel).includes('جارٍ تحميل الكوبونات'));
    assert.ok(render(panel.RealCouponsPanel, [[['real-coupons', {}], []]]).includes('لا توجد كوبونات'));
  });

  await t('Marketing page in real mode: coupons, automatic offers (F4) and loyalty settings (F5), the rest unavailable; sidebar label updated', () => {
    const html = render(AdminMarketingPage);
    assert.ok(html.includes('الكوبونات') && html.includes('غير متاحة في نسخة Beta'));
    for (const mock of ['التسويق والولاء', 'أكواد الخصم', 'مصمم بطاقة المحفظة']) assert.ok(!html.includes(mock), mock);
    const items = visibleAdminNavGroups().flatMap((g) => g.items);
    assert.equal(items.find((i) => i.to === '/admin/marketing')?.label, 'الكوبونات والعروض والولاء');
  });
  await server.close();
}

console.log('Mock mode');
{
  const server = await startVite(false);
  const mod = (p) => server.ssrLoadModule(p);
  const { AdminMarketingPage } = await mod('/src/pages/admin/AdminMarketingPage.tsx');
  const { visibleAdminNavGroups } = await mod('/src/components/layout/Sidebar.tsx');

  await t('Marketing keeps the existing mock screen and label, and calls no API', () => {
    const html = render(AdminMarketingPage);
    assert.ok(html.includes('التسويق والولاء') && !html.includes('غير متاحة في نسخة Beta'));
    const items = visibleAdminNavGroups().flatMap((g) => g.items);
    assert.equal(items.find((i) => i.to === '/admin/marketing')?.label, 'التسويق والولاء');
    assert.deepEqual(calls, []);
  });
  await server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
