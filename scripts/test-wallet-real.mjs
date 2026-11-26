// F6: wallet and points payments in the frontend. Customer: GET /me/wallet card, WALLET / LOYALTY_POINTS in the
// existing payment form (points sent as whole points only; no client SAR for points), immediate confirmation shown.
// Admin: GET /customers/:id/wallet + manual credit (POST .../wallet/credits) in client details; no confirm/reject for
// internal payments. Mock mode unchanged. No network (fetch is mocked), no DB, no files written.
//   npm run test:wallet-real  (or node scripts/test-wallet-real.mjs)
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

const wallet = {
  balance: 30,
  entries: [
    { id: 'wal-2', type: 'DEBIT_PAYMENT', amount: -20, paymentId: 'pay-abc123', reason: null, createdAt: '2026-11-24T10:00:00.000Z' },
    { id: 'wal-1', type: 'CREDIT_ADMIN', amount: 50, paymentId: null, reason: 'تعويض عن تأخير', createdAt: '2026-11-23T10:00:00.000Z' },
  ],
};
const booking = {
  id: 'bk-1', status: 'CONFIRMED', date: '2026-12-01', startTime: '10:00', endTime: '11:00', startsAt: '2026-12-01T07:00:00.000Z', endsAt: '2026-12-01T08:00:00.000Z',
  durationMinutes: 60, serviceId: 'srv', serviceNameAr: 'مساج', branchId: 'br', addons: [],
  pricing: { discountableAmount: 375.5, discountAmount: 0, discountSource: null, deliveryFee: 25, vatRate: 0.15, vatAmount: 52.24, totalPayable: 400.5 },
  customerNotes: null, cancelledAt: null, cancellationFeePercent: null, paymentStatus: 'PARTIALLY_PAID', paidAmount: 20, createdAt: '2026-11-20T08:00:00.000Z',
};
const payment = (over = {}) => ({
  id: 'pay-1', bookingId: 'bk-1', method: 'WALLET', amount: 20, reference: null, status: 'CONFIRMED', rejectionReason: null,
  submittedAt: '2026-11-24T10:00:00.000Z', reviewedAt: '2026-11-24T10:00:00.000Z', ...over,
});
const NO_TOPUP = ['شحن المحفظة', 'إيداع', 'استرداد', 'بوابة الدفع'];

console.log('Real API mode');
{
  const server = await startVite(true);
  const mod = (p) => server.ssrLoadModule(p);
  const realApi = await mod('/src/lib/realApi.ts');
  const { ApiError } = await mod('/src/lib/http.ts');
  const w = await mod('/src/components/feature/wallet/WalletViews.tsx');
  const pay = await mod('/src/components/feature/client/RealCustomerBookings.tsx');
  const { LoyaltySummaryView } = await mod('/src/components/feature/loyalty/LoyaltyViews.tsx');
  const { PaymentRow } = await mod('/src/components/feature/bookings/RealBookingsPanel.tsx');
  const { RealCustomerPortal } = await mod('/src/components/feature/client/RealCustomerPortal.tsx');

  await t('API: wallet reads and admin credit; WALLET sends an amount, LOYALTY_POINTS sends whole points only', async () => {
    respond = () => ({ status: 200, body: wallet });
    await realApi.walletApi.mine();
    await realApi.walletApi.forCustomer('cust/1');
    await realApi.walletApi.credit('cust-1', 50, 'تعويض عن تأخير');
    respond = () => ({ status: 201, body: payment() });
    await realApi.customerPaymentsApi.submit('bk-1', pay.paymentRequestBody('WALLET', '20', '', ''));
    await realApi.customerPaymentsApi.submit('bk-1', pay.paymentRequestBody('LOYALTY_POINTS', '999', ' 250 ', ''));
    assert.deepEqual(seen(), ['GET /me/wallet', 'GET /customers/cust%2F1/wallet', 'POST /customers/cust-1/wallet/credits', 'POST /me/bookings/bk-1/payments', 'POST /me/bookings/bk-1/payments']);
    assert.deepEqual(calls[2].body, { amount: 50, reason: 'تعويض عن تأخير' });
    assert.deepEqual(calls[3].body, { method: 'WALLET', amount: 20 });
    assert.deepEqual(calls[4].body, { method: 'LOYALTY_POINTS', points: 250 }, 'no SAR amount for points, even if one was typed');
    assert.deepEqual(Object.keys(realApi.walletApi).sort(), ['credit', 'forCustomer', 'mine'], 'no top-up or refund calls');
  });

  await t('request bodies: cash and bank transfer unchanged', () => {
    assert.deepEqual(pay.paymentRequestBody('CASH', '100.5', '', 'x'), { method: 'CASH', amount: 100.5 });
    assert.deepEqual(pay.paymentRequestBody('BANK_TRANSFER', '50', '', ' TRX-1234 '), { method: 'BANK_TRANSFER', amount: 50, reference: 'TRX-1234' });
  });

  await t('methods: cash + wallet + points; with a pending cash record only wallet and points (mixed / partial payments)', () => {
    // Wave 2 (approved): bank transfer is a customer method next to cash; it is blocked like cash while one is pending.
    assert.deepEqual(pay.availablePaymentMethods(false), ['CASH', 'BANK_TRANSFER', 'WALLET', 'LOYALTY_POINTS']);
    assert.deepEqual(pay.availablePaymentMethods(true), ['WALLET', 'LOYALTY_POINTS']);
    assert.ok(realApi.isInternalPaymentMethod('WALLET') && realApi.isInternalPaymentMethod('LOYALTY_POINTS'));
    assert.ok(!realApi.isInternalPaymentMethod('CASH') && !realApi.isInternalPaymentMethod('BANK_TRANSFER'));
    assert.deepEqual([realApi.PAYMENT_METHOD_AR.WALLET, realApi.PAYMENT_METHOD_AR.LOYALTY_POINTS], ['المحفظة', 'نقاط الولاء']);
  });

  await t('points input: whole points, at least 100, Arabic messages', () => {
    for (const ok of ['100', '250', ' 1000 ']) assert.equal(pay.pointsInputError(ok), null, ok);
    for (const bad of ['', 'abc', '150.5', '-100']) assert.match(pay.pointsInputError(bad), /عدداً صحيحاً/, bad);
    assert.match(pay.pointsInputError('99'), /الحد الأدنى للدفع بالنقاط 100 نقطة/);
  });

  await t('payment form: internal payments shown as confirmed at once; with pending cash, wallet/points still offered', () => {
    const html = render(pay.CustomerPayments, [
      [['customer-payments', 'bk-1'], [payment(), payment({ id: 'pay-2', method: 'CASH', amount: 100, status: 'PENDING', reviewedAt: null })]],
    ], { booking });
    assert.ok(html.includes('المحفظة') && html.includes('تأكيد فوري'), 'wallet payment confirmed immediately');
    assert.ok(html.includes('يمكنك دفع الباقي من المحفظة أو بالنقاط'), 'mixed payment beside the pending cash');
    assert.ok(html.includes('تُخصم من رصيدك وتُؤكَّد الدفعة فوراً'), 'internal method explanation');
    assert.ok(html.includes('ادفعي الآن'));
    assert.ok(html.includes('280.5'), 'remaining = 400.50 - 20 confirmed - 100 pending (display only)');
    const cashOnly = render(pay.CustomerPayments, [[['customer-payments', 'bk-1'], []]], { booking });
    assert.ok(cashOnly.includes('ادفعي نقداً للأخصائية') && cashOnly.includes('إرسال الدفعة'), 'cash flow unchanged by default');
  });

  await t('Arabic errors: insufficient wallet, insufficient points, below minimum', () => {
    assert.match(new ApiError('WALLET_INSUFFICIENT_BALANCE', 409).message, /رصيد المحفظة غير كافٍ/);
    assert.match(new ApiError('LOYALTY_INSUFFICIENT_POINTS', 409).message, /رصيد النقاط غير كافٍ/);
    assert.match(new ApiError('LOYALTY_BELOW_MINIMUM_REDEMPTION', 400).message, /100 نقطة/);
  });

  await t('wallet views: server balance; credits with reason, debits with payment reference; empty state', () => {
    const html = render(w.WalletSummaryView, [], { summary: wallet, emptyText: 'فارغ' });
    for (const s of ['30', '+', '50', 'تعويض عن تأخير', 'إضافة من الإدارة', 'دفع حجز', '#ABC123', '−', '20']) assert.ok(html.includes(s), s);
    assert.ok(render(w.WalletSummaryView, [], { summary: { balance: 0, entries: [] }, emptyText: 'لا توجد حركات' }).includes('لا توجد حركات'));
  });

  await t('customer wallet card: loading, data, empty; on account home and profile; no top-up, refund or gateway', () => {
    assert.ok(render(w.CustomerWalletCard).includes('جارٍ تحميل المحفظة'));
    const html = render(w.CustomerWalletCard, [[['my-wallet'], wallet]]);
    assert.ok(html.includes('المحفظة') && html.includes('تعويض عن تأخير'));
    assert.ok(render(w.CustomerWalletCard, [[['my-wallet'], { balance: 0, entries: [] }]]).includes('لا توجد حركات في محفظتك بعد'));
    for (const s of NO_TOPUP) assert.ok(!html.includes(s), s);
    const cache = [[['my-wallet'], wallet], [['my-loyalty'], { balance: 0, entries: [] }]];
    assert.ok(render(RealCustomerPortal, cache).includes('سجل المحفظة'));
    assert.ok(render(RealCustomerPortal, cache, { section: 'profile' }).includes('سجل المحفظة'));
  });

  await t('loyalty history shows points spent on payments (negative, with SAR value from the server)', () => {
    const html = render(LoyaltySummaryView, [], {
      summary: { balance: 750, entries: [{ id: 'l2', type: 'REDEEMED', points: -250, bookingId: null, eligibleAmount: null, paymentId: 'pay-xyz789', amountSar: 12.5, createdAt: '2026-11-24T10:00:00.000Z' }] },
      emptyText: '',
    });
    assert.ok(html.includes('-250') && html.includes('دفع بالنقاط') && html.includes('#XYZ789') && html.includes('12.5'));
  });

  await t('admin credit validation: positive amount (2 decimals, max 100,000) and a mandatory reason (3–500)', () => {
    assert.deepEqual(w.walletCreditErrors('50', 'تعويض'), {});
    for (const bad of ['', '0', '-1', '1.234', 'abc']) assert.match(w.walletCreditErrors(bad, 'سبب كافٍ').amount, /أكبر من صفر/, bad);
    assert.match(w.walletCreditErrors('100001', 'سبب كافٍ').amount, /100,000/);
    assert.match(w.walletCreditErrors('10', ' ').reason, /مطلوب/);
    assert.match(w.walletCreditErrors('10', 'ab').reason, /مطلوب/);
    assert.match(w.walletCreditErrors('10', 'x'.repeat(501)).reason, /طويل/);
  });

  await t('admin client details: wallet balance, audit-friendly history and the manual credit form', () => {
    assert.ok(render(w.AdminCustomerWallet, [], { customerId: 'cust-1' }).includes('جارٍ تحميل المحفظة'));
    const html = render(w.AdminCustomerWallet, [[['customer-wallet', 'cust-1'], wallet]], { customerId: 'cust-1' });
    for (const s of ['المحفظة', '30', 'تعويض عن تأخير', 'إضافة رصيد يدوياً', 'المبلغ (ر.س)', 'السبب', 'سجل التدقيق', 'إضافة الرصيد']) assert.ok(html.includes(s), s);
  });

  await t('admin payments: no confirm/reject for wallet or points payments; cash review unchanged', () => {
    const admin = (over) => ({ ...payment(over), customerId: 'cust-1', reviewedByUserId: null, bookingTotal: 400.5, bookingPaidAmount: 20, bookingStatus: 'CONFIRMED' });
    for (const method of ['WALLET', 'LOYALTY_POINTS']) {
      for (const status of ['CONFIRMED', 'PENDING']) {
        const html = render(PaymentRow, [], { payment: admin({ method, status }) });
        assert.ok(!html.includes('تأكيد الاستلام') && !html.includes('>رفض<'), `${method} ${status}`);
        assert.ok(html.includes('تأكيد تلقائي من الرصيد'));
      }
    }
    const cash = render(PaymentRow, [], { payment: admin({ method: 'CASH', status: 'PENDING', reviewedAt: null }) });
    assert.ok(cash.includes('تأكيد الاستلام') && cash.includes('رفض'));
  });
  await server.close();
}

console.log('Mock mode');
{
  const server = await startVite(false);
  const mod = (p) => server.ssrLoadModule(p);
  const { ClientPortalPage } = await mod('/src/pages/client/ClientPortalPage.tsx');

  await t('mock customer area unchanged; no wallet or payment requests', () => {
    render(ClientPortalPage);
    assert.ok(!seen().some((c) => c.includes('wallet') || c.includes('payments')), 'no real API calls');
  });
  await server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
