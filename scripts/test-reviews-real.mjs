// W2-F2 reviews in the frontend (real API mode): customer review section in the booking drawer, admin moderation
// panel (/admin/reviews), public /reviews from GET /public/reviews. Mock mode unchanged.
// No network (fetch is mocked), no DB, no files written.   npm run test:reviews-real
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
const API = 'http://api.test/api/v1';
globalThis.fetch = async (url, init = {}) => {
  calls.push({ url: String(url).replace(API, ''), method: init.method, body: init.body ? JSON.parse(init.body) : undefined });
  const r = respond(String(url), init);
  return { ok: r.status < 400, status: r.status, json: async () => r.body };
};
const seen = () => calls.map((c) => `${c.method} ${c.url}`);

async function startVite(realApi) {
  process.env.VITE_USE_REAL_API = realApi ? 'true' : 'false';
  process.env.VITE_API_URL = API;
  return createServer({
    root, configFile: path.join(root, 'vite.config.ts'), envDir: mkdtempSync(path.join(tmpdir(), 'relax-env-')),
    logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom',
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
function render(Component, { cache = [], props = {}, url = '/' } = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  for (const [key, value] of cache) qc.setQueryData(key, value);
  return renderToString(h(QueryClientProvider, { client: qc }, h(MemoryRouter, { initialEntries: [url] }, h(Component, props)))).replaceAll('<!-- -->', '');
}

const booking = (over = {}) => ({
  id: 'bk-1', status: 'COMPLETED', paymentStatus: 'PAID', paidAmount: 400.5, date: '2026-11-20', startTime: '10:00', endTime: '11:30',
  startsAt: '2026-11-20T07:00:00.000Z', endsAt: '2026-11-20T08:30:00.000Z', durationMinutes: 90, serviceId: 'srv-1', serviceNameAr: 'مساج ملكي',
  branchId: 'br-1', addons: [], pricing: { discountableAmount: 375.5, discountAmount: 0, discountSource: null, deliveryFee: 25, vatRate: 0.15, vatAmount: 52.24, totalPayable: 400.5 },
  customerNotes: null, cancelledAt: null, cancellationFeePercent: null, createdAt: '2026-11-18T06:00:00.000Z', ...over,
});
const myReview = (over = {}) => ({
  id: 'rev-1', bookingId: 'bk-1', serviceId: 'srv-1', rating: 4, comment: 'جلسة مريحة', status: 'PENDING',
  createdAt: '2026-11-21T08:00:00.000Z', updatedAt: '2026-11-21T08:00:00.000Z', editable: true, ...over,
});
const adminReview = (over = {}) => ({
  ...myReview(), customerId: 'cust-1', customerName: 'نورة عبدالله القحطاني', serviceNameAr: 'مساج ملكي', moderatedAt: null, moderatedByUserId: null, ...over,
});
const publicReview = (over = {}) => ({
  id: 'rev-p1', serviceId: 'srv-1', serviceNameAr: 'مساج ملكي', customerFirstName: 'نورة', rating: 5, comment: 'ممتازة', createdAt: '2026-11-21T08:00:00.000Z', ...over,
});

console.log('Real API mode');
{
  const server = await startVite(true);
  const mod = (p) => server.ssrLoadModule(p);
  try {
    const realApi = await mod('/src/lib/realApi.ts');
    const { ApiError } = await mod('/src/lib/http.ts');
    const section = await mod('/src/components/feature/reviews/CustomerReviewSection.tsx');
    const panel = await mod('/src/components/feature/reviews/RealReviewsPanel.tsx');
    const { AdminReviewsPage } = await mod('/src/pages/admin/AdminReviewsPage.tsx');
    const publicPage = await mod('/src/pages/public/ReviewsPage.tsx');
    const { isAdminPageAvailable } = await mod('/src/router/adminBetaPages.ts');

    await t('a. customer: form on a COMPLETED + PAID booking without a review (stars required, optional comment, counter)', () => {
      const html = render(section.CustomerReviewSection, { props: { booking: booking() }, cache: [[['my-reviews'], []]] });
      for (const s of ['قيّمي الجلسة', 'إرسال التقييم', 'role="radiogroup"', 'تعليقك', '0 / 1000', 'maxLength="1000"']) assert.ok(html.includes(s), s);
      assert.ok(/<button[^>]*disabled[^>]*>.*?إرسال التقييم/s.test(html) || html.includes('disabled=""'), 'submit disabled until a star is chosen');
      assert.equal(section.reviewSectionMode(booking(), undefined), 'form');
    });

    await t('b. customer: submit sends rating (+ trimmed comment only when given) to POST /me/bookings/:id/review; edit uses PATCH', async () => {
      respond = () => ({ status: 201, body: myReview() });
      await realApi.reviewsApi.create('bk-1', { rating: 5, comment: 'رائعة' });
      await realApi.reviewsApi.create('bk/2', { rating: 3 });
      await realApi.reviewsApi.update('rev-1', { rating: 4, comment: '' });
      await realApi.reviewsApi.mine();
      assert.deepEqual(seen(), ['POST /me/bookings/bk-1/review', 'POST /me/bookings/bk%2F2/review', 'PATCH /me/reviews/rev-1', 'GET /me/reviews']);
      assert.deepEqual(calls[0].body, { rating: 5, comment: 'رائعة' });
      assert.deepEqual(calls[1].body, { rating: 3 });
      assert.deepEqual(calls[2].body, { rating: 4, comment: '' });
    });

    await t('b2. customer: Arabic messages for each review error, generic otherwise', () => {
      const m = (code, status = 409) => section.reviewErrorMessage(new ApiError(code, status));
      assert.equal(m('REVIEW_ALREADY_EXISTS'), 'لقد قيّمتِ هذه الجلسة من قبل.');
      assert.equal(m('REVIEW_BOOKING_NOT_COMPLETED'), 'يمكن التقييم بعد إتمام الجلسة ودفع قيمتها.');
      assert.equal(m('REVIEW_BOOKING_NOT_PAID'), 'يمكن التقييم بعد إتمام الجلسة ودفع قيمتها.');
      assert.equal(m('REVIEW_EDIT_WINDOW_CLOSED'), 'انتهت مدة تعديل التقييم (7 أيام).');
      assert.equal(m('INTERNAL_ERROR', 500), 'تعذّر إرسال التقييم، حاولي مجدداً.');
      assert.equal(section.reviewErrorMessage(new Error('network')), 'تعذّر إرسال التقييم، حاولي مجدداً.');
    });

    await t('c. customer: nothing rendered when not eligible (not completed, not fully paid, cancelled) and no review', () => {
      for (const b of [booking({ status: 'CONFIRMED' }), booking({ paymentStatus: 'PARTIALLY_PAID' }), booking({ paymentStatus: 'UNPAID' }), booking({ status: 'CANCELLED' })]) {
        assert.equal(section.reviewSectionMode(b, undefined), 'none');
        assert.equal(render(section.CustomerReviewSection, { props: { booking: b }, cache: [[['my-reviews'], []]] }), '', `${b.status}/${b.paymentStatus}`);
      }
      assert.equal(render(section.CustomerReviewSection, { props: { booking: booking() } }), '', 'nothing while my reviews load');
    });

    await t('d. customer: existing review shows stars, comment, status; "عدّلي التقييم" only while editable and not published', () => {
      const view = (r) => render(section.CustomerReviewSection, { props: { booking: booking() }, cache: [[['my-reviews'], [r]]] });
      const pending = view(myReview());
      for (const s of ['4 من 5 نجوم', 'جلسة مريحة', 'بانتظار المراجعة', 'عدّلي التقييم']) assert.ok(pending.includes(s), s);
      assert.ok(!pending.includes('إرسال التقييم'), 'no second form');
      const hidden = view(myReview({ status: 'HIDDEN' }));
      assert.ok(hidden.includes('مخفي') && hidden.includes('عدّلي التقييم') && hidden.includes('للمراجعة مجدداً'));
      assert.ok(!view(myReview({ status: 'PUBLISHED', editable: false })).includes('عدّلي التقييم'), 'published: no edit');
      assert.ok(view(myReview({ status: 'PUBLISHED', editable: false })).includes('منشور'));
      assert.ok(!view(myReview({ editable: false })).includes('عدّلي التقييم'), 'after 7 days: no edit');
      assert.equal(section.reviewSectionMode(booking({ paymentStatus: 'UNPAID' }), myReview()), 'view', 'an existing review is always shown');
    });

    await t('e. admin: panel lists reviews (booking ref, service, first name only, stars, excerpt, status, date) with publish/hide', () => {
      const html = render(panel.RealReviewsPanel, { cache: [
        [['real-reviews', { status: 'PENDING', serviceId: undefined }], [adminReview(), adminReview({ id: 'rev-2', bookingId: 'bk_zz9999', status: 'HIDDEN', comment: 'x'.repeat(300) })]],
        [['services'], []],
      ] });
      for (const s of ['#BK-1', '#ZZ9999', 'مساج ملكي', 'نورة', '4 من 5 نجوم', 'جلسة مريحة', 'بانتظار المراجعة', 'مخفي', '>نشر<', '>إخفاء<']) assert.ok(html.includes(s), s);
      assert.ok(!html.includes('القحطاني'), 'first name only in the table');
      assert.ok(html.includes('…') && !html.includes('x'.repeat(200)), 'comment excerpt');
      assert.equal(html.split('>إخفاء<').length - 1, 1, 'hide only for the non-hidden review');
      assert.equal(html.split('>نشر<').length - 1, 2, 'publish for pending and hidden');
      assert.ok(render(panel.RealReviewsPanel, { cache: [[['services'], []]] }).includes('جارٍ تحميل التقييمات'));
      assert.ok(render(panel.RealReviewsPanel, { cache: [[['real-reviews', { status: 'PENDING', serviceId: undefined }], []], [['services'], []]] }).includes('لا توجد تقييمات'));
      assert.equal(panel.firstName('  سارة  محمد '), 'سارة');
      assert.equal(panel.firstName(null), 'عميلة');
    });

    await t('e2. admin: list filters and publish / hide hit GET /reviews and PATCH /reviews/:id/status', async () => {
      respond = (url) => ({ status: 200, body: url.includes('/status') ? adminReview({ status: 'PUBLISHED' }) : [] });
      await realApi.reviewsApi.list({});
      await realApi.reviewsApi.list({ status: 'PENDING', serviceId: 'srv-1' });
      await realApi.reviewsApi.setStatus('rev-1', 'PUBLISHED');
      await realApi.reviewsApi.setStatus('rev-1', 'HIDDEN');
      assert.deepEqual(seen(), ['GET /reviews', 'GET /reviews?status=PENDING&serviceId=srv-1', 'PATCH /reviews/rev-1/status', 'PATCH /reviews/rev-1/status']);
      assert.deepEqual(calls[2].body, { status: 'PUBLISHED' });
      assert.deepEqual(calls[3].body, { status: 'HIDDEN' });
      assert.match(new ApiError('REVIEW_INVALID_TRANSITION', 409).message, /مسبقاً/);
    });

    await t('e3. admin: /admin/reviews is a real-mode page and renders the real panel', () => {
      assert.ok(isAdminPageAvailable('/admin/reviews', true));
      const html = render(AdminReviewsPage, { cache: [[['services'], []]] });
      assert.ok(html.includes('آراء العميلات') && html.includes('جارٍ تحميل التقييمات'));
      assert.ok(!html.includes('آراء وتقييمات العميلات'), 'not the mock page');
    });

    await t('f. public: published reviews only, first name, stars, comment, date; average and count from the list', async () => {
      const list = [publicReview(), publicReview({ id: 'rev-p2', customerFirstName: 'سارة', rating: 4, comment: null })];
      const html = render(publicPage.RealReviewsPage, { url: '/reviews', cache: [[['public-reviews', null], list]] });
      for (const s of ['نورة', 'سارة', 'ممتازة', '5 من 5 نجوم', '4 من 5 نجوم', '4.5', 'من 2 تقييمات', 'مساج ملكي']) assert.ok(html.includes(s), s);
      for (const fake of ['920+', 'تقييمات حقيقية موثقة']) assert.ok(!html.includes(fake), fake);
      assert.deepEqual(publicPage.publishedSummary([{ rating: 5 }, { rating: 4 }, { rating: 4 }]), { average: '4.3', count: 3 });
      respond = () => ({ status: 200, body: [] });
      await realApi.reviewsApi.published();
      await realApi.reviewsApi.published({ serviceId: 'srv-1' });
      assert.deepEqual(seen(), ['GET /public/reviews', 'GET /public/reviews?serviceId=srv-1']);
      const filtered = render(publicPage.RealReviewsPage, { url: '/reviews?serviceId=srv-1', cache: [[['public-reviews', 'srv-1'], [list[0]]]] });
      assert.ok(filtered.includes('نورة') && !filtered.includes('سارة'));
    });

    await t('g. public: empty state with no average; loading skeleton', () => {
      const empty = render(publicPage.RealReviewsPage, { url: '/reviews', cache: [[['public-reviews', null], []]] });
      assert.ok(empty.includes('لا توجد تقييمات منشورة بعد.') && empty.includes('احجزي الآن'));
      assert.ok(!empty.includes('تقييمات<') && !/\d\.\d<\/span>/.test(empty), 'no average or count');
      assert.equal(publicPage.publishedSummary([]), null);
      const loading = render(publicPage.ReviewsPage, { url: '/reviews' });
      assert.ok(loading.includes('جارٍ تحميل التقييمات') && loading.includes('aria-busy="true"'));
    });
  } finally {
    await server.close();
  }
}

console.log('Mock mode');
{
  store.clear();
  const server = await startVite(false);
  const mod = (p) => server.ssrLoadModule(p);
  try {
    const { AdminReviewsPage } = await mod('/src/pages/admin/AdminReviewsPage.tsx');
    const { ReviewsPage } = await mod('/src/pages/public/ReviewsPage.tsx');
    const { isAdminPageAvailable } = await mod('/src/router/adminBetaPages.ts');
    const { ClientBookingsPage } = await mod('/src/pages/client/ClientBookingsPage.tsx');
    await t('h. mock mode unchanged: demo reviews pages, no review form, no review requests', () => {
      const pub = render(ReviewsPage);
      assert.ok(pub.includes('آراء وتقييمات ضيفاتنا') && pub.includes('4.9'), 'mock public page');
      const admin = render(AdminReviewsPage);
      assert.ok(admin.includes('آراء وتقييمات العميلات'), 'mock admin page');
      assert.ok(isAdminPageAvailable('/admin/reviews', false));
      const client = render(ClientBookingsPage, { url: '/client/bookings' });
      assert.ok(!client.includes('قيّمي الجلسة') && !client.includes('إرسال التقييم'));
      assert.ok(!seen().some((c) => c.includes('review')), 'no review API calls');
    });
  } finally {
    await server.close();
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
