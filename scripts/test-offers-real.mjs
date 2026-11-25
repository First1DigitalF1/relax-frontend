// F4: automatic offers in the frontend. Admin: GET/POST/PATCH /automatic-discounts (list, filter, create, edit,
// activate/deactivate) next to the real coupons. Customer: public GET /offers shown on the booking page with their
// conditions; server preview labels; Arabic NOT_SELECTED message. Mock mode unchanged.
// No network (fetch is mocked), no DB, no files written.   npm run test:offers-real  (or node scripts/test-offers-real.mjs)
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
  calls.push({ url: String(url), method: init.method, headers: init.headers ?? {}, body: init.body ? JSON.parse(init.body) : undefined });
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

const discount = (over = {}) => ({
  id: 'auto-1', nameAr: 'عرض الشتاء', kind: 'PERCENTAGE', value: 10, active: true, startDate: '2026-12-01', endDate: '2026-12-31',
  minEligibleAmount: 200, maxDiscountAmount: 50, createdAt: '2026-11-24T08:00:00.000Z', updatedAt: '2026-11-24T08:00:00.000Z', ...over,
});
const offer = { nameAr: 'عرض الشتاء', kind: 'PERCENTAGE', value: 10, minEligibleAmount: 200, maxDiscountAmount: 50, endDate: '2026-12-31' };

console.log('Real API mode');
{
  const server = await startVite(true);
  const mod = (p) => server.ssrLoadModule(p);
  const realApi = await mod('/src/lib/realApi.ts');
  const { ApiError } = await mod('/src/lib/http.ts');
  const text = await mod('/src/components/feature/offers/offerText.ts');
  const panel = await mod('/src/components/feature/offers/RealAutomaticDiscountsPanel.tsx');
  const { CouponQuoteSummary, CurrentOffers, RealBookingFlow } = await mod('/src/components/feature/booking/RealBookingFlow.tsx');
  const { couponRejectionMessage } = await mod('/src/components/feature/booking/couponMessages.ts');
  const { AdminMarketingPage } = await mod('/src/pages/admin/AdminMarketingPage.tsx');

  await t('API: admin /automatic-discounts list/create/edit/deactivate; public GET /offers without a token; no DELETE', async () => {
    respond = () => ({ status: 200, body: [] });
    await realApi.automaticDiscountsApi.list({});
    await realApi.automaticDiscountsApi.list({ active: true });
    respond = () => ({ status: 200, body: discount() });
    const fields = panel.automaticDiscountFormToFields({ ...panel.EMPTY_AUTOMATIC_DISCOUNT_FORM, nameAr: ' عرض ', value: '15' });
    await realApi.automaticDiscountsApi.create(fields);
    await realApi.automaticDiscountsApi.update('auto/1', { active: false });
    respond = () => ({ status: 200, body: [offer] });
    await realApi.offersApi.list();
    assert.deepEqual(seen(), ['GET /automatic-discounts', 'GET /automatic-discounts?active=true', 'POST /automatic-discounts', 'PATCH /automatic-discounts/auto%2F1', 'GET /offers']);
    assert.deepEqual(calls[2].body, { nameAr: 'عرض', kind: 'PERCENTAGE', value: 15, active: true, startDate: null, endDate: null, minEligibleAmount: null, maxDiscountAmount: null });
    assert.deepEqual(calls[3].body, { active: false });
    assert.ok(!JSON.stringify(calls[4].headers).includes('Bearer'), 'public offers need no sign-in');
    assert.ok(!calls.some((c) => c.method === 'DELETE'));
  });

  await t('conditions text: discount, services + add-ons only (no delivery fee), maximum, minimum, period', () => {
    assert.equal(text.offerConditions(offer).length, 3);
    const [first, max, min] = text.offerConditions(offer);
    assert.match(first, /خصم 10٪ على الخدمات والإضافات \(لا يشمل رسوم التوصيل\)/);
    assert.match(max, /^بحد أقصى .*50/);
    assert.match(min, /^عندما تبلغ قيمة الخدمات .*200.* أو أكثر$/);
    assert.equal(text.offerConditions({ kind: 'FIXED', value: 30, minEligibleAmount: null, maxDiscountAmount: null }).length, 1);
    assert.match(text.offerDiscountLabel({ kind: 'FIXED', value: 30 }), /^خصم .*30/);
    assert.equal(panel.offerPeriodLabel({ startDate: '2026-12-01', endDate: '2026-12-31' }), 'من 2026-12-01 إلى 2026-12-31');
    assert.equal(panel.offerPeriodLabel({ startDate: null, endDate: '2026-12-31' }), 'حتى 2026-12-31');
    assert.equal(panel.offerPeriodLabel({ startDate: '2026-12-01', endDate: null }), 'من 2026-12-01');
    assert.equal(panel.offerPeriodLabel({ startDate: null, endDate: null }), 'بدون تاريخ انتهاء');
  });

  await t('admin form: round trip, empty optional fields clear to null; Arabic save errors', () => {
    const d = discount();
    assert.deepEqual(panel.automaticDiscountFormToFields(panel.automaticDiscountToForm(d)), {
      nameAr: 'عرض الشتاء', kind: 'PERCENTAGE', value: 10, active: true, startDate: '2026-12-01', endDate: '2026-12-31', minEligibleAmount: 200, maxDiscountAmount: 50,
    });
    const cleared = panel.automaticDiscountFormToFields({ ...panel.automaticDiscountToForm(d), minEligibleAmount: '', startDate: '' });
    assert.deepEqual([cleared.minEligibleAmount, cleared.startDate], [null, null]);
    const v = new ApiError('VALIDATION_FAILED', 400, { fields: [{ field: 'value', errors: ['PERCENT_ABOVE_100'] }, { field: 'nameAr', errors: ['minLength'] }] });
    assert.equal(panel.automaticDiscountSaveError(v), 'تحققي من: القيمة، الاسم');
    assert.match(panel.automaticDiscountSaveError(new ApiError('AUTOMATIC_DISCOUNT_NOT_FOUND', 404)), /العرض غير موجود/);
  });

  await t('admin list: names, conditions, dates, status, activate / deactivate, one-discount rule stated', () => {
    const html = render(panel.RealAutomaticDiscountsPanel, [[['real-automatic-discounts', {}], [
      discount(),
      discount({ id: 'auto-2', nameAr: 'عرض الافتتاح', kind: 'FIXED', value: 30, active: false, startDate: null, endDate: null, minEligibleAmount: null, maxDiscountAmount: null }),
    ]]]);
    for (const s of ['عرض الشتاء', 'عرض الافتتاح', 'خصم 10٪', 'لا يشمل رسوم التوصيل', 'بحد أقصى', 'عندما تبلغ قيمة الخدمات', 'من 2026-12-01 إلى 2026-12-31',
      'بدون تاريخ انتهاء', 'فعّال', 'موقوف', 'إيقاف', 'تفعيل', 'تعديل', 'عرض جديد', 'لكل حجز خصم واحد فقط']) {
      assert.ok(html.includes(s), s);
    }
    assert.ok(render(panel.RealAutomaticDiscountsPanel).includes('جارٍ تحميل العروض'));
    assert.ok(render(panel.RealAutomaticDiscountsPanel, [[['real-automatic-discounts', {}], []]]).includes('لا توجد عروض تلقائية'));
  });

  await t('Marketing (real): automatic offers and coupons sections side by side', () => {
    const html = render(AdminMarketingPage);
    for (const s of ['الكوبونات والعروض', 'العروض التلقائية', 'رموز الخصم (الكوبونات)', 'جارٍ تحميل العروض', 'جارٍ تحميل الكوبونات']) assert.ok(html.includes(s), s);
  });

  await t('booking page: current offers with conditions and end date; nothing shown when there are none', () => {
    const html = render(CurrentOffers, [], { offers: [offer, { ...offer, nameAr: 'عرض دائم', endDate: null, maxDiscountAmount: null, minEligibleAmount: null }] });
    for (const s of ['العروض الحالية', 'عرض الشتاء', 'عرض دائم', 'لا يشمل رسوم التوصيل', 'حتى', '2026-12-31', 'يُطبّق العرض تلقائياً', 'ولا يُجمعان']) assert.ok(html.includes(s), s);
    assert.equal(render(CurrentOffers, [], { offers: [] }), '');
    const page = render(RealBookingFlow, [[['public-offers'], [offer]]]);
    assert.ok(page.includes('العروض الحالية') && page.includes('عرض الشتاء'));
    assert.ok(!render(RealBookingFlow, [[['public-offers'], []]]).includes('العروض الحالية'));
  });

  await t('price preview labels: coupon, automatic offer, or no discount (all amounts from the server)', () => {
    const base = { discountableAmount: 300, deliveryFee: 25, vatRate: 0.15, couponCode: null };
    const auto = render(CouponQuoteSummary, [], { pricing: { ...base, discountAmount: 30, discountSource: 'AUTOMATIC', vatAmount: 38.48, totalPayable: 295 }, code: '' });
    assert.ok(auto.includes('تم تطبيق العرض تلقائياً') && auto.includes('الخصم:') && auto.includes('295'));
    const none = render(CouponQuoteSummary, [], { pricing: { ...base, discountAmount: 0, discountSource: null, vatAmount: 42.39, totalPayable: 325 }, code: '' });
    assert.ok(none.includes('السعر النهائي') && !none.includes('الخصم:') && none.includes('325'));
  });

  await t('NOT_SELECTED: a coupon losing to a better automatic offer gets its own Arabic message with the offer amount', () => {
    const msg = couponRejectionMessage(new ApiError('COUPON_NOT_APPLICABLE', 400, { reason: 'NOT_SELECTED', appliedDiscountAmount: 30 }));
    assert.match(msg, /يوجد عرض تلقائي أفضل/);
    assert.match(msg, /30/);
    assert.match(msg, /لا يُجمع مع رمز الخصم/);
    assert.match(couponRejectionMessage(new ApiError('COUPON_NOT_APPLICABLE', 400, { reason: 'NOT_SELECTED' })), /^يوجد عرض تلقائي أفضل لهذا الحجز/);
  });
  await server.close();
}

console.log('Mock mode');
{
  const server = await startVite(false);
  const mod = (p) => server.ssrLoadModule(p);
  const { AdminMarketingPage } = await mod('/src/pages/admin/AdminMarketingPage.tsx');

  await t('Marketing keeps the existing mock screen; no automatic-discount or offers requests', () => {
    const html = render(AdminMarketingPage);
    assert.ok(html.includes('التسويق والولاء') && !html.includes('العروض التلقائية'));
    assert.deepEqual(calls, []);
  });
  await server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
