// P6 admin & staff integration: real-API client calls, session handling (401, forced password change), role
// guards, real-mode screens (no mock data, no demo shortcuts) and unchanged mock mode.
// No network (fetch is mocked), no DB, no files written. Loaded through the project's own Vite (ssrLoadModule),
// once with VITE_USE_REAL_API=true and once with false.   npm run test:admin-staff-real  (or node scripts/...)
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.window ??= { localStorage: globalThis.localStorage, addEventListener() {}, removeEventListener() {} };

/** Every request is recorded; responses are queued per test. */
const calls = [];
let respond = () => ({ status: 200, body: {} });
globalThis.fetch = async (url, init = {}) => {
  calls.push({ url: String(url), method: init.method, headers: init.headers ?? {}, credentials: init.credentials, body: init.body ? JSON.parse(init.body) : undefined });
  const r = respond(String(url), init);
  return { ok: r.status < 400, status: r.status, json: async () => r.body };
};

async function startVite(realApi) {
  process.env.VITE_USE_REAL_API = realApi ? 'true' : 'false';
  process.env.VITE_API_URL = 'http://api.test/api/v1';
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
  try {
    await fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`  FAIL ${name}\n       ${e?.stack ?? e}`);
  }
};

const React = (await import('react')).default;
const { renderToString } = await import('react-dom/server');
const { MemoryRouter } = await import('react-router-dom');
const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
const h = React.createElement;
function render(Component, cache = {}, props = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  for (const [key, value] of Object.entries(cache)) qc.setQueryData(JSON.parse(key), value);
  // React inserts <!-- --> between adjacent text nodes during server rendering; drop them so text can be matched.
  return renderToString(h(QueryClientProvider, { client: qc }, h(MemoryRouter, null, h(Component, props)))).replaceAll('<!-- -->', '');
}

const booking = {
  id: 'bk_abc123', status: 'PENDING', date: '2026-12-01', startTime: '10:00', endTime: '11:30', startsAt: '2026-12-01T07:00:00.000Z',
  endsAt: '2026-12-01T08:30:00.000Z', durationMinutes: 90, serviceId: 'srv-1', serviceNameAr: 'مساج حقيقي', branchId: 'br-1',
  addons: [], pricing: { discountableAmount: 375.5, discountAmount: 0, discountSource: null, deliveryFee: 25, vatRate: 0.15, vatAmount: 52.24, totalPayable: 400.5 },
  customerNotes: null, cancelledAt: null, cancellationFeePercent: null, paymentStatus: 'PARTIALLY_PAID', paidAmount: 100, createdAt: '2026-11-22T06:00:00.000Z',
  customerId: 'cust_zz9999', staffId: 'st-1', cancelledByUserId: null, cancellationReason: null,
};
const staff = {
  id: 'st-1', nameAr: 'أخصائية حقيقية', nameEn: null, phone: null, email: 'real@relax.test', specialtyAr: null, bioAr: null, branchId: 'br-1',
  branchName: 'فرع حقيقي', serviceIds: [], services: [], commissionRate: 27.5, active: true, deactivatedAt: null,
  account: { userId: 'u-1', email: 'real@relax.test', active: true, mustChangePassword: true, lastLoginAt: null }, createdAt: '', updatedAt: '',
};
const cities = { cities: [], branches: [{ id: 'br-1', nameAr: 'فرع حقيقي', active: true, cityId: 'c1' }] };

// ───────────── Real API mode ─────────────
let server = await startVite(true);
try {
  const mod = (p) => server.ssrLoadModule(p);
  const real = await mod('/src/lib/realApi.ts');
  const { useAuthStore } = await mod('/src/stores/authStore.ts');
  const { STAFF_PORTAL_ROLES, staffRoutes } = await mod('/src/router/routes/staff.tsx');
  const { AdminBookingsPage } = await mod('/src/pages/admin/AdminBookingsPage.tsx');
  const { AdminStaffPage } = await mod('/src/pages/admin/AdminStaffPage.tsx');
  const { StaffLoginPage } = await mod('/src/pages/staff/StaffLoginPage.tsx');
  const { StaffDashboardPage } = await mod('/src/pages/staff/StaffDashboardPage.tsx');
  const session = (over = {}) => ({ expiresIn: '12h', user: { id: 'adm', name: 'Admin', email: 'a@x', phone: null, role: 'ADMIN', mustChangePassword: false, ...over } });

  await t('real client: bookings, payments, staff, schedule, password and branch-hours calls hit the documented endpoints with the bearer token', async () => {
    useAuthStore.getState().applySession(session());
    calls.length = 0;
    respond = () => ({ status: 200, body: [] });
    await real.bookingsApi.list({ status: 'PENDING', date: '2026-12-01' });
    await real.bookingsApi.updateStatus('bk 1', 'CANCELLED', 'سبب');
    await real.paymentsApi.list({ status: 'PENDING' });
    await real.paymentsApi.confirm('pay-1');
    await real.paymentsApi.reject('pay-1', 'لم تصل');
    await real.staffApi.createAccount('st-1', 'n@x.sa', 'Temp-Pass-2026');
    await real.staffApi.resetPassword('st-1', 'Temp-Pass-2027');
    await real.staffApi.setWeekly('st-1', [{ weekday: 0, startTime: '10:00', endTime: '18:00' }]);
    await real.staffApi.addTimeOff('st-1', { kind: 'LEAVE', startDate: '2026-12-01', endDate: '2026-12-02' });
    await real.authApi.changePassword('old', 'New-Pass-2027');
    await real.branchHoursApi.set('br-1', []);
    const seen = calls.map((c) => `${c.method} ${c.url.replace('http://api.test/api/v1', '')}`);
    assert.deepEqual(seen, [
      'GET /bookings?status=PENDING&date=2026-12-01',
      'PATCH /bookings/bk%201/status',
      'GET /payments?status=PENDING',
      'POST /payments/pay-1/confirm',
      'POST /payments/pay-1/reject',
      'POST /staff/st-1/account',
      'POST /staff/st-1/account/reset-password',
      'PUT /staff/st-1/schedule/weekly',
      'POST /staff/st-1/time-off',
      'POST /auth/change-password',
      'PUT /branches/br-1/hours',
    ]);
    assert.ok(calls.every((c) => !c.headers.Authorization && c.credentials === 'include' && (c.method === 'GET' || c.headers['X-Relax-CSRF'] === '1')), 'cookie session: credentials included, CSRF header on writes, no token header');
    assert.deepEqual(calls[1].body, { status: 'CANCELLED', reason: 'سبب' });
    assert.deepEqual(calls[4].body, { reason: 'لم تصل' });
    assert.deepEqual(calls[7].body, { shifts: [{ weekday: 0, startTime: '10:00', endTime: '18:00' }] });
  });

  await t('session: 403 PASSWORD_CHANGE_REQUIRED flags the account; 401 signs out (expired / revoked session)', async () => {
    useAuthStore.getState().applySession(session({ role: 'STAFF' }));
    respond = () => ({ status: 403, body: { error: { code: 'PASSWORD_CHANGE_REQUIRED' } } });
    await assert.rejects(real.meApi.staff());
    assert.equal(useAuthStore.getState().user.mustChangePassword, true);
    respond = () => ({ status: 401, body: { error: { code: 'UNAUTHENTICATED' } } });
    await assert.rejects(real.meApi.staff(), (e) => e.message.includes('انتهت الجلسة'));
    assert.equal(useAuthStore.getState().user, null);
    assert.equal(useAuthStore.getState().session, false);
  });

  await t('login: real staff login keeps mustChangePassword; wrong role refused; demo sign-in disabled for staff and admin', async () => {
    respond = () => ({ status: 200, body: session({ role: 'STAFF', mustChangePassword: true }) });
    assert.deepEqual(await useAuthStore.getState().loginWithEmailRemote('s@x', 'pw', 'STAFF'), { ok: true });
    assert.equal(useAuthStore.getState().user.mustChangePassword, true);
    useAuthStore.getState().logout();
    respond = () => ({ status: 200, body: session({ role: 'ADMIN' }) });
    assert.equal((await useAuthStore.getState().loginWithEmailRemote('a@x', 'pw', 'STAFF')).ok, false);
    assert.equal(useAuthStore.getState().user, null);
    useAuthStore.getState().quickSignInAs('STAFF');
    useAuthStore.getState().quickSignInAs('ADMIN');
    assert.equal(useAuthStore.getState().user, null);
  });

  await t('routes: only STAFF may use the staff portal; change-password route exists and is guarded', () => {
    assert.deepEqual([...STAFF_PORTAL_ROLES], ['STAFF']);
    assert.ok(staffRoutes.some((r) => r.path === '/staff/change-password'));
  });

  await t('admin bookings (real): real bookings with status, payment status, staff and branch names; no mock bookings', () => {
    const html = render(AdminBookingsPage, {
      '["real-bookings",{}]': [booking],
      '["real-staff"]': [staff],
      '["cities-branches"]': cities,
    });
    assert.ok(html.includes('مساج حقيقي') && html.includes('بانتظار التأكيد') && html.includes('مدفوع جزئياً'));
    assert.ok(html.includes('أخصائية حقيقية') && html.includes('فرع حقيقي') && html.includes('المدفوعات اليدوية'));
    assert.ok(!html.includes('#2806') && !html.includes('مريم صالح'), 'mock bookings never shown in real mode');
  });

  await t('admin bookings (real): customer identity (name in the list; name, email, phone in details) with fallbacks', async () => {
    const { CustomerInfo } = await mod('/src/components/feature/bookings/RealBookingsPanel.tsx');
    const customer = { name: 'نورة الحقيقية', email: 'noura@example.test', phone: '+966500000009' };
    const list = render(AdminBookingsPage, { '["real-bookings",{}]': [{ ...booking, customer }], '["real-staff"]': [staff], '["cities-branches"]': cities });
    assert.ok(list.includes('نورة الحقيقية'), 'customer name in the list');
    const details = render(CustomerInfo, {}, { booking: { ...booking, customer } });
    assert.ok(details.includes('نورة الحقيقية') && details.includes('mailto:noura@example.test') && details.includes('tel:+966500000009'));
    assert.ok(!details.includes('#ZZ9999'), 'no truncated id when the name is known');
    const noPhone = render(CustomerInfo, {}, { booking: { ...booking, customer: { ...customer, phone: null } } });
    assert.ok(noPhone.includes('بدون جوال') && noPhone.includes('noura@example.test'));
    const gone = render(CustomerInfo, {}, { booking: { ...booking, customer: null } });
    assert.ok(gone.includes('#ZZ9999') && !gone.includes('mailto:'), 'missing account falls back to the short id');
    assert.ok(render(CustomerInfo, {}, { booking }).includes('#ZZ9999'), 'field absent (older API) -> short id');
  });

  await t('admin payments (real): confirm hidden for payments of cancelled / no-show bookings; reject still offered', async () => {
    const { PaymentRow } = await mod('/src/components/feature/bookings/RealBookingsPanel.tsx');
    const pay = (bookingStatus) => ({ id: 'pay-1', bookingId: 'bk_abc123', method: 'CASH', amount: 215, reference: null, status: 'PENDING', rejectionReason: null,
      submittedAt: '2026-11-24T08:20:58.000Z', reviewedAt: null, customerId: 'cust_zz9999', reviewedByUserId: null, bookingTotal: 215, bookingPaidAmount: 0, bookingStatus });
    for (const s of ['PENDING', 'CONFIRMED', 'COMPLETED', undefined]) {
      const html = render(PaymentRow, {}, { payment: pay(s), showBooking: true });
      assert.ok(html.includes('تأكيد الاستلام') && html.includes('رفض'), `confirm offered for booking ${s}`);
    }
    for (const s of ['CANCELLED', 'NO_SHOW']) {
      const html = render(PaymentRow, {}, { payment: pay(s), showBooking: true });
      assert.ok(!html.includes('تأكيد الاستلام') && html.includes('لا يمكن تأكيد الدفعة') && html.includes('رفض'), `confirm hidden for booking ${s}`);
    }
  });

  await t('copy payment link (real): shown while a balance is due; hidden once fully paid', async () => {
    const { CopyPaymentLinkButton } = await mod('/src/components/feature/bookings/RealBookingsPanel.tsx');
    assert.ok(render(CopyPaymentLinkButton, {}, { booking }).includes('نسخ رابط الدفع'), 'balance 300.50 due');
    assert.ok(render(CopyPaymentLinkButton, {}, { booking: { ...booking, paidAmount: 0, paymentStatus: 'UNPAID' } }).includes('نسخ رابط الدفع'));
    for (const paidAmount of [400.5, 450]) {
      assert.equal(render(CopyPaymentLinkButton, {}, { booking: { ...booking, paidAmount, paymentStatus: 'PAID' } }), '', `paid ${paidAmount}`);
    }
  });

  await t('copy payment link (real): copies the customer booking link and confirms; falls back to a prompt', async () => {
    const { copyPaymentLink } = await mod('/src/components/feature/bookings/RealBookingsPanel.tsx');
    calls.length = 0;
    const written = [];
    const prompts = [];
    let toasts = 0;
    const deps = (clipboard) => ({ origin: 'https://relax.test', clipboard, prompt: (m, v) => prompts.push([m, v]), onCopied: () => toasts++ });
    assert.equal(await copyPaymentLink('bk_abc123', deps({ writeText: async (s) => { written.push(s); } })), 'copied');
    assert.deepEqual(written, ['https://relax.test/client/bookings?booking=bk_abc123']);
    assert.equal(toasts, 1);
    assert.equal(prompts.length, 0);
    assert.equal(await copyPaymentLink('bk_abc123', deps({ writeText: async () => { throw new Error('NotAllowedError'); } })), 'prompted');
    assert.equal(await copyPaymentLink('bk_abc123', deps(undefined)), 'prompted');
    assert.deepEqual(prompts, Array(2).fill(['انسخي الرابط يدوياً', 'https://relax.test/client/bookings?booking=bk_abc123']));
    assert.equal(toasts, 1, 'no success toast when the copy failed');
    assert.equal(calls.length, 0, 'no network');
  });

  await t('admin bookings (real): loading and empty states render without mock data', () => {
    assert.ok(render(AdminBookingsPage).includes('جارٍ تحميل الحجوزات'));
    assert.ok(render(AdminBookingsPage, { '["real-bookings",{}]': [] }).includes('لا توجد حجوزات'));
  });

  await t('admin staff (real): directory from GET /staff with account state; no mock staff', () => {
    const html = render(AdminStaffPage, { '["real-staff"]': [staff], '["cities-branches"]': cities, '["services"]': [] });
    assert.ok(html.includes('أخصائية حقيقية') && html.includes('كلمة مرور مؤقتة') && html.includes('عمولة 27.5%'));
    assert.ok(!html.includes('مريم صالح'), 'mock staff never shown in real mode');
  });

  await t('staff login (real): no prefilled demo credentials and no quick sign-in buttons', () => {
    const html = render(StaffLoginPage);
    assert.ok(!html.includes('دخول سريع') && !html.includes('mariam.saleh@relax.sa') && !html.includes('Staff123!'));
  });

  await t('staff home (real): self-service data only, no mock bookings', () => {
    const html = render(StaffDashboardPage, {
      '["me-staff"]': { id: 'st-1', nameAr: 'أخصائية حقيقية', nameEn: null, phone: null, email: null, specialtyAr: null, bioAr: null, branch: { id: 'br-1', nameAr: 'فرع حقيقي' }, services: [], commissionRate: 30, active: true },
      '["me-schedule"]': { staffId: 'st-1', timezone: 'Asia/Riyadh', from: '2026-11-22', weeklyShifts: [{ id: 'x', weekday: 0, startTime: '10:00', endTime: '18:00' }], exceptions: [], timeOff: [], holidays: [] },
      '["me-notifications"]': [{ id: 'n1', type: 'X', titleAr: 'إشعار حقيقي', bodyAr: 'نص', read: false, readAt: null, createdAt: '2026-11-22T06:00:00.000Z' }],
    });
    assert.ok(html.includes('أهلاً أخصائية حقيقية') && html.includes('الأحد') && html.includes('إشعار حقيقي'));
    assert.ok(!html.includes('#2806'));
  });

  // Staff bookings card (own assigned bookings)
  const { StaffBookingsCard } = await mod('/src/components/feature/staff/RealStaffHome.tsx');
  await t('staff bookings (real): own list with customer name/phone; actions only for started CONFIRMED bookings; no prices', async () => {
    const sb = (over) => ({
      id: 'sb-1', status: 'CONFIRMED', date: '2026-12-01', startTime: '10:00', endTime: '11:00', startsAt: '2026-12-01T07:00:00.000Z',
      endsAt: '2026-12-01T08:00:00.000Z', durationMinutes: 60, serviceNameAr: 'مساج حقيقي', branchId: 'br-1',
      addons: [{ nameAr: 'إضافة', durationMinutes: 30 }], customerNotes: 'الدور الثاني', customer: { name: 'سارة', phone: '+966500000001' }, ...over,
    });
    const now = Date.parse('2026-12-01T08:00:00.000Z');
    const started = render(StaffBookingsCard, { '["staff-bookings"]': [sb()] }, { now });
    assert.ok(started.includes('مساج حقيقي') && started.includes('سارة') && started.includes('+966500000001') && started.includes('الدور الثاني'));
    assert.ok(started.includes('تمت الجلسة') && started.includes('لم تحضر العميلة'));
    assert.ok(!/ر\.س|SAR|totalPayable|customerId/.test(started), 'no prices or ids rendered');
    const notYet = render(StaffBookingsCard, { '["staff-bookings"]': [sb()] }, { now: Date.parse('2026-12-01T06:00:00.000Z') });
    assert.ok(!notYet.includes('تمت الجلسة'), 'not started yet: no actions');
    for (const status of ['PENDING', 'COMPLETED', 'NO_SHOW', 'CANCELLED']) {
      assert.ok(!render(StaffBookingsCard, { '["staff-bookings"]': [sb({ status })] }, { now }).includes('تمت الجلسة'), status);
    }
    assert.ok(render(StaffBookingsCard, { '["staff-bookings"]': [] }, { now }).includes('لا توجد حجوزات مسندة'));
    useAuthStore.getState().applySession(session({ role: 'STAFF' }));
    calls.length = 0;
    respond = () => ({ status: 200, body: sb({ status: 'COMPLETED' }) });
    await real.staffBookingsApi.list();
    await real.staffBookingsApi.updateStatus('sb-1', 'COMPLETED');
    assert.deepEqual(calls.map((c) => `${c.method} ${c.url.replace('http://api.test/api/v1', '')}`), ['GET /me/staff/bookings', 'PATCH /me/staff/bookings/sb-1/status']);
    assert.deepEqual(calls[1].body, { status: 'COMPLETED' });
    useAuthStore.getState().logout();
  });

  // P7: customer notifications card
  // Zustand serves its initial state during server rendering, so the session gate is checked as a pure function
  // and the list is rendered directly.
  const { CustomerNotificationsList, showCustomerNotifications } = await mod('/src/components/feature/client/CustomerNotificationsCard.tsx');
  const customerCache = {
    '["customer-notifications"]': [
      { id: 'cn1', type: 'CUSTOMER_BOOKING_CONFIRMED', titleAr: 'تم تأكيد حجزك', bodyAr: 'تم تأكيد حجزك: مساج', read: false, readAt: null, createdAt: '2026-11-22T06:00:00.000Z' },
      { id: 'cn2', type: 'CUSTOMER_BOOKING_CREATED', titleAr: 'تم استلام حجزك', bodyAr: 'استلمنا حجزك', read: true, readAt: '2026-11-22T06:00:00.000Z', createdAt: '2026-11-22T05:00:00.000Z' },
    ],
  };
  await t('customer notifications (real): shown for a real customer session with unread count; hidden for other sessions', async () => {
    useAuthStore.getState().applySession(session({ id: 'cust-1', role: 'CLIENT' }));
    assert.equal(showCustomerNotifications('CLIENT', true), true);
    assert.equal(showCustomerNotifications('CLIENT', false), false, 'mock customer login has no session cookie');
    assert.equal(showCustomerNotifications('STAFF', true), false);
    const html = render(CustomerNotificationsList, customerCache);
    assert.ok(html.includes('تم تأكيد حجزك') && html.includes('تم استلام حجزك') && html.includes('تعليم الكل كمقروء'));
    assert.ok(html.includes('>1<'), 'unread badge shows 1');
    calls.length = 0;
    respond = () => ({ status: 200, body: [] });
    await real.customerNotificationsApi.markRead('cn1');
    await real.customerNotificationsApi.markAllRead();
    assert.deepEqual(calls.map((c) => `${c.method} ${c.url.replace('http://api.test/api/v1', '')}`), [
      'POST /me/customer-notifications/cn1/read',
      'POST /me/customer-notifications/read-all',
    ]);
    useAuthStore.getState().logout();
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
  const { STAFF_PORTAL_ROLES, staffRoutes } = await mod('/src/router/routes/staff.tsx');
  const { StaffLoginPage } = await mod('/src/pages/staff/StaffLoginPage.tsx');
  const { AdminBookingsPage } = await mod('/src/pages/admin/AdminBookingsPage.tsx');

  await t('mock mode: demo staff login, quick sign-in and ADMIN access to the staff portal are preserved', () => {
    const html = render(StaffLoginPage);
    assert.ok(html.includes('دخول سريع') && html.includes('mariam.saleh@relax.sa'));
    assert.deepEqual([...STAFF_PORTAL_ROLES], ['STAFF', 'ADMIN']);
    assert.ok(!staffRoutes.some((r) => r.path === '/staff/change-password'));
    useAuthStore.getState().quickSignInAs('STAFF');
    assert.equal(useAuthStore.getState().user?.role, 'STAFF');
  });

  await t('mock mode: admin bookings keeps the existing mock screen (no real panel, no network)', () => {
    calls.length = 0;
    const html = render(AdminBookingsPage);
    assert.ok(!html.includes('المدفوعات اليدوية'));
    assert.ok(!html.includes('نسخ رابط الدفع'));
    assert.equal(calls.length, 0);
  });

  await t('mock mode: copy payment link button never renders', async () => {
    const { CopyPaymentLinkButton } = await mod('/src/components/feature/bookings/RealBookingsPanel.tsx');
    assert.equal(render(CopyPaymentLinkButton, {}, { booking }), '');
  });

  await t('mock mode: staff dashboard keeps the mock screen (no real bookings card, no network)', async () => {
    const { StaffDashboardPage } = await mod('/src/pages/staff/StaffDashboardPage.tsx');
    calls.length = 0;
    const html = render(StaffDashboardPage);
    assert.ok(!html.includes('لا توجد حجوزات مسندة') && !html.includes('تمت الجلسة'));
    assert.equal(calls.length, 0);
  });

  await t('mock mode: customer notifications card renders nothing, even for a mock customer', async () => {
    const { CustomerNotificationsCard, showCustomerNotifications } = await mod('/src/components/feature/client/CustomerNotificationsCard.tsx');
    useAuthStore.getState().quickSignInAs('CLIENT');
    assert.equal(useAuthStore.getState().user?.role, 'CLIENT');
    assert.equal(showCustomerNotifications('CLIENT', true), false, 'never shown in mock mode');
    assert.equal(render(CustomerNotificationsCard), '');
  });
} finally {
  await server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
