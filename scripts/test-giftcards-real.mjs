// F7: gift cards in the frontend. Admin: GET/POST/PATCH /gift-cards + cancel on the Marketing page, full code shown
// once after creation, last 4 afterwards. Customer: redeem a code into the wallet (POST /me/gift-cards/redeem).
// Mock mode unchanged. No network (fetch is mocked), no DB, no files written.
//   npm run test:giftcards-real  (or node scripts/test-giftcards-real.mjs)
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

const card = (over = {}) => ({
  id: 'gc-1', codeLast4: 'H8RD', amount: 200, expiresOn: '2027-11-25', status: 'ACTIVE', note: 'هدية عيد',
  redeemedAt: null, redeemedByUserId: null, cancelledAt: null, createdAt: '2026-11-25T08:00:00.000Z', ...over,
});

console.log('Real API mode');
{
  const server = await startVite(true);
  const mod = (p) => server.ssrLoadModule(p);
  const realApi = await mod('/src/lib/realApi.ts');
  const { ApiError } = await mod('/src/lib/http.ts');
  const panel = await mod('/src/components/feature/giftcards/RealGiftCardsPanel.tsx');
  const w = await mod('/src/components/feature/wallet/WalletViews.tsx');
  const { AdminMarketingPage } = await mod('/src/pages/admin/AdminMarketingPage.tsx');

  await t('API: list/filter, create, edit, cancel, customer redeem; no delete', async () => {
    respond = (url) => ({ status: 200, body: url.endsWith('/redeem') ? { balance: 200, entries: [], creditedAmount: 200 } : url.includes('?') || url.endsWith('/gift-cards') ? [] : card() });
    await realApi.giftCardsApi.list({});
    await realApi.giftCardsApi.list({ status: 'REDEEMED' });
    await realApi.giftCardsApi.create({ amount: 200, note: 'هدية' });
    await realApi.giftCardsApi.update('gc/1', { expiresOn: '2027-12-31', note: null });
    await realApi.giftCardsApi.cancel('gc-1');
    await realApi.giftCardsApi.redeem('K7Q2-M9XA-P4TB-H8RD');
    assert.deepEqual(seen(), ['GET /gift-cards', 'GET /gift-cards?status=REDEEMED', 'POST /gift-cards', 'PATCH /gift-cards/gc%2F1', 'POST /gift-cards/gc-1/cancel', 'POST /me/gift-cards/redeem']);
    assert.deepEqual(calls[2].body, { amount: 200, note: 'هدية' });
    assert.deepEqual(calls[5].body, { code: 'K7Q2-M9XA-P4TB-H8RD' });
    assert.ok(!calls.some((c) => c.method === 'DELETE'));
  });

  await t('amount validation: whole riyals 50–5,000, Arabic messages', () => {
    for (const ok of ['50', '200', '5000']) assert.equal(panel.giftCardAmountError(ok), null, ok);
    for (const bad of ['', '50.5', 'abc', '-50']) assert.match(panel.giftCardAmountError(bad), /بالريال الكامل/, bad);
    for (const bad of ['49', '5001']) assert.match(panel.giftCardAmountError(bad), /من 50 إلى 5,000/, bad);
  });

  await t('admin list: last 4 only, amount, status, expiry, note; edit/cancel only for unredeemed active or expired cards', () => {
    const html = render(panel.RealGiftCardsPanel, [[['real-gift-cards', {}], [
      card(),
      card({ id: 'gc-2', codeLast4: 'ZZ22', status: 'REDEEMED', redeemedAt: '2026-11-26T08:00:00.000Z', redeemedByUserId: 'cust-1' }),
      card({ id: 'gc-3', codeLast4: 'YY33', status: 'CANCELLED', cancelledAt: '2026-11-26T08:00:00.000Z' }),
    ]]]);
    for (const s of ['••••-H8RD', '••••-ZZ22', '••••-YY33', '200', 'فعّالة', 'مستخدمة', 'ملغاة', '2027-11-25', 'هدية عيد', 'بطاقة جديدة', 'استُخدمت', 'أُلغيت']) {
      assert.ok(html.includes(s), s);
    }
    assert.equal(html.split('إلغاء البطاقة').length - 1, 1, 'cancel only for the active card');
    assert.equal(html.split('>تعديل<').length - 1, 1, 'edit only for the active card');
    assert.ok(render(panel.RealGiftCardsPanel).includes('جارٍ تحميل بطاقات الهدايا'));
    assert.ok(render(panel.RealGiftCardsPanel, [[['real-gift-cards', {}], []]]).includes('لا توجد بطاقات هدايا'));
  });

  await t('new card: the full code is shown once with a clear warning', () => {
    const html = render(panel.NewGiftCardCode, [], { card: { code: 'K7Q2-M9XA-P4TB-H8RD', amount: 200, expiresOn: '2027-11-25' }, onClose() {} });
    assert.ok(html.includes('K7Q2-M9XA-P4TB-H8RD') && html.includes('مرة واحدة فقط') && html.includes('2027-11-25'));
  });

  await t('customer: wallet card offers gift card redemption; gift card credits labelled in the history', () => {
    const html = render(w.CustomerWalletCard, [[['my-wallet'], { balance: 200, entries: [{ id: 'w1', type: 'CREDIT_GIFT_CARD', amount: 200, paymentId: null, reason: null, createdAt: '2026-11-25T08:00:00.000Z' }] }]]);
    for (const s of ['استخدام بطاقة هدية', 'رمز البطاقة', 'إضافة إلى المحفظة', 'تُضاف قيمة البطاقة كاملة', 'بطاقة هدية', '+']) assert.ok(html.includes(s), s);
    assert.ok(!html.includes('شراء بطاقة'), 'no online sale');
  });

  await t('one generic Arabic error for any unusable code; admin errors', () => {
    assert.match(new ApiError('GIFT_CARD_INVALID', 400).message, /غير صالح أو منتهي الصلاحية أو مستخدم/);
    assert.match(new ApiError('GIFT_CARD_NOT_EDITABLE', 409).message, /لا يمكن تعديل بطاقة مستخدمة أو ملغاة/);
    assert.match(new ApiError('RATE_LIMITED', 429).message, /محاولات كثيرة/);
  });

  await t('Marketing (real): gift cards section next to offers, coupons and loyalty', () => {
    const html = render(AdminMarketingPage);
    assert.ok(html.includes('بطاقات الهدايا') && html.includes('جارٍ تحميل بطاقات الهدايا'));
  });
  await server.close();
}

console.log('Mock mode');
{
  const server = await startVite(false);
  const mod = (p) => server.ssrLoadModule(p);
  const { AdminMarketingPage } = await mod('/src/pages/admin/AdminMarketingPage.tsx');
  await t('mock Marketing unchanged; no gift card requests', () => {
    const html = render(AdminMarketingPage);
    assert.ok(html.includes('التسويق والولاء'));
    assert.ok(!seen().some((c) => c.includes('gift-cards')));
  });
  await server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
