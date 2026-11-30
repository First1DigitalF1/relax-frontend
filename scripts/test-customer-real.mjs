// P8 customer journey in real-API mode: account, booking, booking management, manual payments and notifications
// wiring against the backend contracts (fetch mocked), plus unchanged mock mode. No network, no DB, no files written.
// Loaded through the project's own Vite (ssrLoadModule).   npm run test:customer-real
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
  calls.push({ url: String(url).replace('http://api.test/api/v1', ''), method: init.method, headers: init.headers ?? {}, credentials: init.credentials, body: init.body ? JSON.parse(init.body) : undefined });
  const r = respond(String(url), init);
  return { ok: r.status < 400, status: r.status, json: async () => r.body };
};
const startVite = (realApi) => {
  process.env.VITE_USE_REAL_API = realApi ? 'true' : 'false';
  process.env.VITE_API_URL = 'http://api.test/api/v1';
  return createServer({
    root, configFile: path.join(root, 'vite.config.ts'), envDir: mkdtempSync(path.join(tmpdir(), 'relax-env-')),
    logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom',
  });
};

let passed = 0;
let failed = 0;
const t = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e?.stack ?? e}`); }
};
const React = (await import('react')).default;
const { renderToString } = await import('react-dom/server');
const { MemoryRouter } = await import('react-router-dom');
const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
const h = React.createElement;
const render = (Component, { cache = {}, url = '/', props = {} } = {}) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  for (const [k, v] of Object.entries(cache)) qc.setQueryData(JSON.parse(k), v);
  return renderToString(h(QueryClientProvider, { client: qc }, h(MemoryRouter, { initialEntries: [url] }, h(Component, props)))).replaceAll('<!-- -->', '');
};
const seen = () => calls.map((c) => `${c.method} ${c.url}`);

const booking = (over = {}) => ({
  id: 'bk-1', status: 'CONFIRMED', date: '2026-12-01', startTime: '10:00', endTime: '11:30', startsAt: '2099-12-01T07:00:00.000Z', endsAt: '2099-12-01T08:30:00.000Z',
  durationMinutes: 90, serviceId: 'srv-1', serviceNameAr: 'مساج ملكي', branchId: 'br-1', addons: [],
  pricing: { discountableAmount: 375.5, discountAmount: 0, discountSource: null, deliveryFee: 25, vatRate: 0.15, vatAmount: 52.24, totalPayable: 400.5 },
  customerNotes: null, cancelledAt: null, cancellationFeePercent: null, paymentStatus: 'UNPAID', paidAmount: 0, createdAt: '2026-11-22T06:00:00.000Z', ...over,
});

// ───────────── Real API mode ─────────────
let server = await startVite(true);
try {
  const mod = (p) => server.ssrLoadModule(p);
  const real = await mod('/src/lib/realApi.ts');
  const { useAuthStore } = await mod('/src/stores/authStore.ts');
  const { useCartStore } = await mod('/src/stores/cartStore.ts');
  const { CLIENT_AREA_ROLES, clientRoutes } = await mod('/src/router/routes/client.tsx');
  const authUi = await mod('/src/components/feature/client/RealCustomerAuth.tsx');
  const { RealBookingFlow } = await mod('/src/components/feature/booking/RealBookingFlow.tsx');
  const { RealCustomerBookings, CustomerPayments } = await mod('/src/components/feature/client/RealCustomerBookings.tsx');
  const { BookingPage } = await mod('/src/pages/public/BookingPage.tsx');
  const { ClientLoginPage } = await mod('/src/pages/client/ClientLoginPage.tsx');
  const { ApiError } = await mod('/src/lib/http.ts');

  await t('account API: register, verify, resend, reset request and confirm use the P2 routes and bodies', async () => {
    calls.length = 0;
    respond = () => ({ status: 200, body: { accepted: true } });
    await real.customerAuthApi.register('سارة', 'sara@example.com', 'Customer-Pass-2026');
    await real.customerAuthApi.verifyEmail('T'.repeat(43));
    await real.customerAuthApi.resendVerification('sara@example.com');
    await real.customerAuthApi.requestPasswordReset('sara@example.com');
    await real.customerAuthApi.confirmPasswordReset('T'.repeat(43), 'New-Pass-2027');
    assert.deepEqual(seen(), ['POST /auth/register', 'POST /auth/verify-email', 'POST /auth/verify-email/resend', 'POST /auth/password-reset/request', 'POST /auth/password-reset/confirm']);
    assert.deepEqual(calls[0].body, { name: 'سارة', email: 'sara@example.com', password: 'Customer-Pass-2026' });
    assert.deepEqual(calls[4].body, { token: 'T'.repeat(43), newPassword: 'New-Pass-2027' });
  });

  await t('session: customer login stores the token; mock phone login and quick sign-in are disabled; unverified error is clear', async () => {
    useAuthStore.getState().logout();
    assert.equal(useAuthStore.getState().loginClientByPhone('0501234567').ok, false);
    useAuthStore.getState().quickSignInAs('CLIENT');
    assert.equal(useAuthStore.getState().user, null);
    respond = () => ({ status: 403, body: { error: { code: 'AUTH_EMAIL_NOT_VERIFIED' } } });
    const blocked = await useAuthStore.getState().loginWithEmailRemote('sara@example.com', 'x', 'CLIENT');
    assert.equal(blocked.ok, false);
    assert.equal(blocked.error, new ApiError('AUTH_EMAIL_NOT_VERIFIED', 403).message);
    assert.match(blocked.error, /تأكيد بريدك/);
    respond = () => ({ status: 200, body: { expiresIn: '12h', user: { id: 'cust-1', name: 'سارة', email: 'sara@example.com', phone: null, role: 'CLIENT', mustChangePassword: false } } });
    assert.deepEqual(await useAuthStore.getState().loginWithEmailRemote('sara@example.com', 'pw', 'CLIENT'), { ok: true });
    assert.equal(useAuthStore.getState().session, true);
    assert.ok(!JSON.stringify(useAuthStore.getState()).includes('tok'), 'no token kept in the page state');
  });

  await t('routes: customer area is CLIENT-only; register / verify-email / reset-password pages exist; post-login redirect is same-site only', () => {
    assert.deepEqual([...CLIENT_AREA_ROLES], ['CLIENT']);
    const paths = clientRoutes.flatMap((r) => [r.path, ...(r.children ?? []).map((c) => c.path)]).filter(Boolean);
    for (const p of ['/client/register', '/verify-email', '/reset-password']) assert.ok(paths.includes(p), p);
    assert.equal(authUi.safeNext('/client/bookings'), '/client/bookings');
    assert.equal(authUi.safeNext('//evil.example'), '/client');
    assert.equal(authUi.safeNext('https://evil.example'), '/client');
    assert.equal(authUi.safeNext(null), '/client');
    assert.equal(authUi.safeNext('/\\evil.example'), '/client', 'backslash variant of //');
    assert.equal(authUi.safeNext('/client/bookings?booking=bk-1'), '/client/bookings?booking=bk-1');
  });

  await t('account pages: login form (no phone/demo), verify page states, reset request vs new-password form', () => {
    const login = render(ClientLoginPage);
    assert.ok(login.includes('البريد الإلكتروني') && login.includes('إنشاء حساب جديد') && login.includes('نسيت كلمة المرور'));
    assert.ok(!login.includes('رقم الجوال') && !login.includes('1234'));
    calls.length = 0;
    assert.ok(render(authUi.RealVerifyEmail, { url: '/verify-email' }).includes('الرابط غير صالح'));
    assert.ok(render(authUi.RealVerifyEmail, { url: '/verify-email?token=abc' }).includes('جارٍ التأكيد'));
    assert.equal(calls.length, 0, 'rendering never submits the single-use token by itself');
    assert.ok(render(authUi.RealResetPassword, { url: '/reset-password' }).includes('إرسال الرابط'));
    assert.ok(render(authUi.RealResetPassword, { url: '/reset-password?token=abc' }).includes('كلمة المرور الجديدة'));
    assert.ok(render(authUi.RealCustomerRegister).includes('إنشاء الحساب'));
  });

  await t('booking API: slots query carries service, branch, date and add-ons; create sends ids/time only (no prices)', async () => {
    calls.length = 0;
    respond = () => ({ status: 200, body: { slots: [] } });
    await real.availabilityApi.slots({ serviceId: 'srv-1', branchId: 'br-1', date: '2026-12-01', addonIds: ['a1', 'a2'] });
    await real.availabilityApi.slots({ serviceId: 'srv-1', branchId: 'br-1', date: '2026-12-01', addonIds: [] });
    await real.customerBookingsApi.create({ serviceId: 'srv-1', branchId: 'br-1', date: '2026-12-01', startTime: '10:00', addonIds: ['a1'] });
    await real.customerBookingsApi.cancel('bk-1', 'ظرف');
    await real.customerBookingsApi.list();
    assert.deepEqual(seen(), [
      'GET /availability/slots?serviceId=srv-1&branchId=br-1&date=2026-12-01&addonIds=a1%2Ca2',
      'GET /availability/slots?serviceId=srv-1&branchId=br-1&date=2026-12-01',
      'POST /bookings', 'POST /me/bookings/bk-1/cancel', 'GET /me/bookings',
    ]);
    assert.deepEqual(calls[2].body, { serviceId: 'srv-1', branchId: 'br-1', date: '2026-12-01', startTime: '10:00', addonIds: ['a1'] });
    assert.ok(calls.every((c) => !c.headers.Authorization && c.credentials === 'include' && (c.method === 'GET' || c.headers['X-Relax-CSRF'] === '1')), 'cookie session: credentials included, CSRF header on writes, no token header');
  });

  await t('booking page (real): real flow, starts from a cart line, asks to sign in, no local totals as final price', () => {
    const items = [{ id: 'L1', type: 'SERVICE', itemId: 'srv-1', name: 'مساج ملكي', unitPrice: 300, durationMinutes: 60, quantity: 1, addons: [] }];
    useCartStore.setState({ items });
    Object.assign(useCartStore.getInitialState(), { items });
    const html = render(BookingPage, {
      url: '/booking?line=L1',
      cache: {
        '["services"]': [{ id: 'srv-1', nameAr: 'مساج ملكي', price: 300, active: true, categoryActive: true, addons: [{ id: 'a1', nameAr: 'إضافة', price: 75.5, durationMinutes: 30, descriptionAr: '' }] }],
        '["cities-branches"]': { cities: [{ id: 'c1', active: true }], branches: [{ id: 'br-1', nameAr: 'فرع الرياض', active: true, cityId: 'c1' }] },
      },
    });
    assert.ok(html.includes('احجزي جلستك') && html.includes('سجّلي الدخول لإتمام الحجز'));
    assert.ok(html.includes('يُحسب الإجمالي النهائي') && html.includes('على الخادم'));
    assert.ok(!html.includes('الحجز الإلكتروني غير متاح'), 'no S3 "unavailable" banner in the real flow');
    assert.ok(/disabled=""[^>]*>تأكيد الحجز|تأكيد الحجز/.test(html));
  });

  await t('booking (real): city step before branch; branches filtered by city; single bookable city auto-selected', async () => {
    const services = [{ id: 'srv-1', nameAr: 'مساج ملكي', price: 300, active: true, categoryActive: true, addons: [] }];
    const twoCities = render(BookingPage, { url: '/booking', cache: { '["services"]': services, '["cities-branches"]': {
      cities: [{ id: 'c1', nameAr: 'الرياض', active: true }, { id: 'c2', nameAr: 'جدة', active: true }, { id: 'c3', nameAr: 'مدينة موقوفة', active: false }, { id: 'c4', nameAr: 'مدينة بلا فروع', active: true }],
      branches: [{ id: 'br-1', nameAr: 'فرع الرياض', active: true, cityId: 'c1' }, { id: 'br-2', nameAr: 'فرع جدة', active: true, cityId: 'c2' }, { id: 'br-3', nameAr: 'فرع موقوف', active: true, cityId: 'c3' }],
    } } });
    assert.ok(twoCities.indexOf('المدينة') < twoCities.indexOf('الفرع'), 'city field comes before branch');
    assert.ok(twoCities.includes('اختاري المدينة') && twoCities.includes('اختاري المدينة أولاً'), 'two cities: nothing pre-selected; branch waits for a city');
    // Option lists (the Select renders them only when open): the pure selection logic used by the component.
    const { bookingLocations } = await mod('/src/components/feature/booking/RealBookingFlow.tsx');
    const data = { cities: [{ id: 'c1', active: true }, { id: 'c2', active: true }, { id: 'c3', active: false }, { id: 'c4', active: true }],
      branches: [{ id: 'br-1', active: true, cityId: 'c1' }, { id: 'br-1b', active: false, cityId: 'c1' }, { id: 'br-2', active: true, cityId: 'c2' }, { id: 'br-3', active: true, cityId: 'c3' }] };
    const none = bookingLocations(data, '');
    assert.deepEqual(none.cityOptions.map((c) => c.id), ['c1', 'c2'], 'inactive city and city without active branches hidden');
    assert.deepEqual([none.selectedCityId, none.branches.length], ['', 0]);
    assert.deepEqual(bookingLocations(data, 'c2').branches.map((b) => b.id), ['br-2'], 'branches filtered by the chosen city');
    assert.deepEqual(bookingLocations(data, 'c1').branches.map((b) => b.id), ['br-1'], 'inactive branch hidden');
    assert.deepEqual(bookingLocations(data, 'c3').selectedCityId, '', 'an inactive city cannot be selected');
    const oneCity = render(BookingPage, { url: '/booking', cache: { '["services"]': services, '["cities-branches"]': {
      cities: [{ id: 'c1', nameAr: 'مدينة تجريبية (DEMO)', active: true }, { id: 'c3', nameAr: 'مدينة موقوفة', active: false }],
      branches: [{ id: 'br-1', nameAr: 'فرع تجريبي (DEMO)', active: true, cityId: 'c1' }, { id: 'br-3', nameAr: 'فرع موقوف', active: true, cityId: 'c3' }],
    } } });
    assert.ok(oneCity.includes('مدينة تجريبية (DEMO)') && oneCity.includes('اختاري الفرع') && !oneCity.includes('اختاري المدينة أولاً'), 'single city auto-selected; branch selectable');
  });

  await t('packages (slice 2): real mode links each package to the booking page; slots and bookings send packageId; retry key format', async () => {
    const { PackageBookingUnavailable, packageBookingPath } = await mod('/src/components/feature/packages/PackageBookingUnavailable.tsx');
    const html = render(PackageBookingUnavailable, { props: { packageId: 'pkg 1' } });
    assert.ok(html.includes('احجزي الباقة') && html.includes('href="/booking?package=pkg%201"'));
    assert.ok(!html.includes('قريب'), 'no "coming soon" in real mode');
    assert.equal(packageBookingPath('p'), '/booking?package=p');
    const { availabilityApi, customerBookingsApi } = await mod('/src/lib/realApi.ts');
    calls.length = 0;
    respond = () => ({ status: 200, body: { slots: [] } });
    await availabilityApi.slots({ packageId: 'pkg-1', branchId: 'br-1', date: '2026-12-01', addonIds: [] });
    assert.equal(calls[0].url, '/availability/slots?packageId=pkg-1&branchId=br-1&date=2026-12-01');
    respond = () => ({ status: 201, body: {} });
    await customerBookingsApi.create({ packageId: 'pkg-1', branchId: 'br-1', date: '2026-12-01', startTime: '10:00', requestId: 'abc-12345678' });
    assert.deepEqual(calls[1].body, { packageId: 'pkg-1', branchId: 'br-1', date: '2026-12-01', startTime: '10:00', requestId: 'abc-12345678' });
    const { newRequestId } = await mod('/src/components/feature/booking/RealBookingFlow.tsx');
    const a = newRequestId(), b = newRequestId();
    assert.match(a, /^[A-Za-z0-9-]{8,64}$/, 'accepted by the API');
    assert.notEqual(a, b);
  });

  await t('session (slice 1): only the account and a session flag are persisted; logout clears the cookie on the server; a dead session is detected on load', async () => {
    const { useAuthStore } = await mod('/src/stores/authStore.ts');
    useAuthStore.getState().applySession({ user: { id: 'cust-9', name: 'هند', email: 'h@x.sa', phone: null, role: 'CLIENT', mustChangePassword: false } });
    const saved = JSON.parse(globalThis.localStorage.getItem('lets_relax_auth_v1'));
    assert.deepEqual(Object.keys(saved.state).sort(), ['session', 'user']);
    assert.ok(!('accessToken' in saved.state));
    calls.length = 0;
    respond = () => ({ status: 401, body: { error: { code: 'UNAUTHENTICATED' } } });
    await useAuthStore.getState().restoreSession();
    assert.equal(useAuthStore.getState().user, null, 'expired cookie: signed out locally');
    assert.ok(calls.some((c) => c.method === 'GET' && c.url.endsWith('/auth/me')));
    assert.ok(calls.some((c) => c.method === 'POST' && c.url.endsWith('/auth/logout') && c.headers['X-Relax-CSRF'] === '1'), 'server cookie cleared');
    calls.length = 0;
    await useAuthStore.getState().restoreSession();
    assert.equal(calls.length, 0, 'no session: no request');
  });

  await t('email (real): invisible format characters stripped before submit; ASCII addresses preserved', async () => {
    const { cleanEmail } = await mod('/src/lib/email.ts');
    assert.equal(cleanEmail('‪mohamedsaber5168ali@gmail.com‬‏'), 'mohamedsaber5168ali@gmail.com');
    assert.equal(cleanEmail(' ​Sara.O+Tag@Example.CO﻿ '), 'sara.o+tag@example.co');
    assert.equal(cleanEmail('sara@example.com'), 'sara@example.com');
    calls.length = 0;
    respond = () => ({ status: 202, body: { accepted: true } });
    const { useAuthStore } = await mod('/src/stores/authStore.ts');
    respond = () => ({ status: 401, body: { error: { code: 'AUTH_INVALID_CREDENTIALS' } } });
    await useAuthStore.getState().loginWithEmailRemote('‪ali@example.com‏', 'x', 'CLIENT');
    assert.equal(calls.find((c) => c.url.endsWith('/auth/login')).body.email, 'ali@example.com', 'login sends the cleaned address');
  });

  await t('my bookings (real): booking status and payment status shown separately; server total; empty state', () => {
    const html = render(RealCustomerBookings, { cache: { '["customer-bookings"]': [booking({ paymentStatus: 'PARTIALLY_PAID', paidAmount: 100 })] } });
    assert.ok(html.includes('مساج ملكي') && html.includes('مؤكد') && html.includes('مدفوع جزئياً') && html.includes('400.50'));
    assert.ok(render(RealCustomerBookings, { cache: { '["customer-bookings"]': [] } }).includes('لا توجد حجوزات بعد'));
  });

  await t('payments (real): form for unpaid bookings (outstanding from server amounts); pending / paid / cancelled hide it; no admin actions', async () => {
    const pay = (b, list) => render(CustomerPayments, { props: { booking: b }, cache: { [`["customer-payments","${b.id}"]`]: list } });
    const unpaid = pay(booking(), []);
    assert.ok(unpaid.includes('إرسال الدفعة') && unpaid.includes('400.50') && unpaid.includes('ادفعي نقداً'));
    assert.ok(!unpaid.includes('رقم مرجع التحويل'), 'reference field only once bank transfer is chosen (cash is the default)');
    const pending = pay(booking(), [{ id: 'p1', bookingId: 'bk-1', method: 'BANK_TRANSFER', amount: 400.5, reference: 'TRX-1', status: 'PENDING', rejectionReason: null, submittedAt: '', reviewedAt: null }]);
    assert.ok(pending.includes('بانتظار المراجعة') && !pending.includes('إرسال الدفعة'));
    const rejected = pay(booking(), [{ id: 'p2', bookingId: 'bk-1', method: 'CASH', amount: 50, reference: null, status: 'REJECTED', rejectionReason: 'لم يصل', submittedAt: '', reviewedAt: '' }]);
    assert.ok(rejected.includes('مرفوضة') && rejected.includes('لم يصل') && rejected.includes('إرسال الدفعة'));
    assert.ok(!pay(booking({ paymentStatus: 'PAID', paidAmount: 400.5 }), []).includes('إرسال الدفعة'));
    assert.ok(!pay(booking({ status: 'CANCELLED' }), []).includes('إرسال الدفعة'));
    for (const html of [unpaid, pending, rejected]) assert.ok(!html.includes('تأكيد الاستلام') && !html.includes('>رفض<'));
    calls.length = 0;
    respond = () => ({ status: 201, body: {} });
    await real.customerPaymentsApi.submit('bk-1', { method: 'BANK_TRANSFER', amount: 400.5, reference: 'TRX-1' });
    await real.customerPaymentsApi.list('bk-1');
    assert.deepEqual(seen(), ['POST /me/bookings/bk-1/payments', 'GET /me/bookings/bk-1/payments']);
    assert.deepEqual(calls[0].body, { method: 'BANK_TRANSFER', amount: 400.5, reference: 'TRX-1' });
  });

  await t('bank transfer (real): offered next to cash; blocked like cash while a manual payment is pending', async () => {
    const m = await mod('/src/components/feature/client/RealCustomerBookings.tsx');
    assert.deepEqual(m.availablePaymentMethods(false), ['CASH', 'BANK_TRANSFER', 'WALLET', 'LOYALTY_POINTS']);
    assert.deepEqual(m.availablePaymentMethods(true), ['WALLET', 'LOYALTY_POINTS']);
    const html = render(CustomerPayments, { props: { booking: booking() }, cache: { '["customer-payments","bk-1"]': [] } });
    // The Select renders its options only when opened; the closed form shows cash as the default method.
    assert.ok(html.includes('نقداً') && html.includes('ادفعي نقداً') && !html.includes('رقم مرجع التحويل'), 'cash stays the default');
  });

  await t('bank transfer (real): request body carries method and trimmed reference; reference rules match the server', async () => {
    const m = await mod('/src/components/feature/client/RealCustomerBookings.tsx');
    assert.deepEqual(m.paymentRequestBody('BANK_TRANSFER', '400.5', '', '  TRX-1001 '), { method: 'BANK_TRANSFER', amount: 400.5, reference: 'TRX-1001' });
    assert.deepEqual(m.paymentRequestBody('CASH', '400.5', '', 'ignored'), { method: 'CASH', amount: 400.5 });
    for (const ok of ['TRX-1001', '12345678', 'حوالة 55/7#', 'ab.c_d']) assert.equal(m.transferReferenceError(ok), null, ok);
    assert.equal(m.transferReferenceError(''), '4 أحرف على الأقل', 'required for a bank transfer (server rejects a missing reference)');
    assert.equal(m.transferReferenceError('ab1'), '4 أحرف على الأقل');
    assert.match(m.transferReferenceError('TRX<1001>'), /الأحرف والأرقام/);
    calls.length = 0;
    respond = () => ({ status: 201, body: {} });
    await real.customerPaymentsApi.submit('bk-1', m.paymentRequestBody('BANK_TRANSFER', '100', '', 'TRX-1001'));
    assert.deepEqual(calls[0].body, { method: 'BANK_TRANSFER', amount: 100, reference: 'TRX-1001' });
  });

  await t('payment link (real): ?booking=<own id> opens that booking over the list', async () => {
    const m = await mod('/src/components/feature/client/RealCustomerBookings.tsx');
    const cache = { '["customer-bookings"]': [booking(), booking({ id: 'bk-2', serviceNameAr: 'حمام مغربي' })] };
    assert.deepEqual(m.linkedBooking('bk-2', cache['["customer-bookings"]']), { id: 'bk-2', found: true });
    const html = render(RealCustomerBookings, { url: '/client/bookings?booking=bk-2', cache });
    assert.ok(html.includes('مساج ملكي') && html.includes('حمام مغربي'), 'list still rendered');
    assert.ok(html.includes('role="dialog"') && html.includes('aria-label="حمام مغربي"'), 'details drawer open on the linked booking');
    assert.ok(!html.includes('aria-label="مساج ملكي"'), 'only the linked booking is opened');
  });

  await t('payment link (real): unknown / other customer id -> not found (toast), list only; no param -> list only', async () => {
    const m = await mod('/src/components/feature/client/RealCustomerBookings.tsx');
    const list = [booking()];
    assert.deepEqual(m.linkedBooking('bk-someone-else', list), { id: 'bk-someone-else', found: false });
    assert.equal(m.linkedBooking(null, list), null);
    assert.equal(m.linkedBooking('', list), null);
    assert.equal(m.linkedBooking('bk-1', undefined), null, 'waits for the list before deciding');
    const cache = { '["customer-bookings"]': list };
    const plain = render(RealCustomerBookings, { url: '/client/bookings', cache });
    const unknown = render(RealCustomerBookings, { url: '/client/bookings?booking=bk-someone-else', cache });
    assert.equal(unknown, plain, 'unknown id renders exactly the plain list');
    assert.ok(plain.includes('مساج ملكي') && !plain.includes('role="dialog"'));
    const compact = render(RealCustomerBookings, { url: '/client?booking=bk-1', cache, props: { compact: true } });
    assert.equal(compact, render(RealCustomerBookings, { url: '/client', cache, props: { compact: true } }), 'home card ignores the param');
  });

  await t('payment link (real): signed-out visitor goes to login with ?next= and returns to the linked booking', async () => {
    const { loginRedirect } = await mod('/src/router/guards.tsx');
    const url = loginRedirect('/client/login', { pathname: '/client/bookings', search: '?booking=bk-1' }, true);
    assert.equal(url, '/client/login?next=%2Fclient%2Fbookings%3Fbooking%3Dbk-1');
    assert.equal(authUi.safeNext(new URLSearchParams(url.split('?')[1]).get('next')), '/client/bookings?booking=bk-1', 'login returns to the link');
    assert.equal(loginRedirect('/client/login', { pathname: '/client', search: '' }, false), '/client/login', 'off by default');
    const { RoleGuard } = await mod('/src/router/guards.tsx');
    const { Routes, Route, useLocation } = await import('react-router-dom');
    const Where = () => h('span', null, `at:${useLocation().pathname}${useLocation().search}`);
    useAuthStore.getState().logout?.();
    const html = render(() => h(Routes, null,
      h(Route, { path: '/client/login', element: h(Where) }),
      h(Route, { path: '/client/bookings', element: h(RoleGuard, { allowedRoles: ['CLIENT'], redirectTo: '/client/login', keepNext: true }, h('span', null, 'secret')) })),
    { url: '/client/bookings?booking=bk-1' });
    assert.ok(!html.includes('secret'), 'guarded content not rendered while signed out');
  });

  await t('conflict and errors map to clear Arabic messages (slot taken, payment pending, amount too high, invalid link)', () => {
    for (const [code, re] of [['BOOKING_SLOT_UNAVAILABLE', /لم يعد متاحاً/], ['PAYMENT_PENDING_EXISTS', /بانتظار المراجعة/],
      ['PAYMENT_AMOUNT_EXCEEDS_OUTSTANDING', /أكبر من المتبقي/], ['AUTH_TOKEN_INVALID', /غير صالح/], ['BOOKING_CANNOT_CANCEL', /لا يمكن إلغاء/],
      ['BOOKING_CUSTOMER_OVERLAP', /حجز آخر في نفس الوقت/], ['BOOKING_LIMIT_REACHED', /الحد الأقصى للحجوزات/],
      ['STAFF_BOOKING_CONFLICT', /أعيدي إسناد الحجز أو ألغيه أولاً/]]) {
      assert.match(new ApiError(code, 409).message, re, code);
    }
  });

  await t('notifications: customer card APIs (list, read, read-all) on the customer routes', async () => {
    calls.length = 0;
    respond = () => ({ status: 200, body: [] });
    await real.customerNotificationsApi.list();
    await real.customerNotificationsApi.markRead('n1');
    await real.customerNotificationsApi.markAllRead();
    assert.deepEqual(seen(), ['GET /me/customer-notifications?take=20', 'POST /me/customer-notifications/n1/read', 'POST /me/customer-notifications/read-all']);
  });
} finally {
  await server.close();
}

// ───────────── Mock mode (unchanged) ─────────────
store.clear();
server = await startVite(false);
try {
  const mod = (p) => server.ssrLoadModule(p);
  const { useAuthStore } = await mod('/src/stores/authStore.ts');
  const { CLIENT_AREA_ROLES, clientRoutes } = await mod('/src/router/routes/client.tsx');
  const { ClientLoginPage } = await mod('/src/pages/client/ClientLoginPage.tsx');

  await t('mock mode: phone login screen, demo customer sign-in, ADMIN access and no real-only routes', () => {
    calls.length = 0;
    const html = render(ClientLoginPage);
    assert.ok(html.includes('رقم الجوال') && !html.includes('إنشاء حساب جديد'));
    assert.equal(useAuthStore.getState().loginClientByPhone('0501234567').ok, true);
    assert.deepEqual([...CLIENT_AREA_ROLES], ['CLIENT', 'ADMIN']);
    const paths = clientRoutes.flatMap((r) => [r.path, ...(r.children ?? []).map((c) => c.path)]).filter(Boolean);
    assert.ok(!paths.includes('/client/register') && !paths.includes('/verify-email'));
    assert.equal(clientRoutes.find((r) => r.path === '/client').element.props.keepNext, false, 'mock login redirect has no ?next=');
    assert.equal(calls.length, 0, 'no network in mock mode');
  });

  await t('mock mode: my bookings page unchanged (mock screen, ?booking= ignored, no bank-transfer form, no network)', async () => {
    useAuthStore.getState().quickSignInAs('CLIENT');
    const { ClientBookingsPage } = await mod('/src/pages/client/ClientBookingsPage.tsx');
    calls.length = 0;
    const plain = render(ClientBookingsPage, { url: '/client/bookings' });
    const linked = render(ClientBookingsPage, { url: '/client/bookings?booking=bk-1' });
    assert.equal(linked, plain, '?booking= has no effect in mock mode');
    assert.ok(!plain.includes('تحويل بنكي') && !plain.includes('رقم مرجع التحويل') && !plain.includes('role="dialog"'));
    assert.equal(calls.length, 0, 'no network in mock mode');
  });
} finally {
  await server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
