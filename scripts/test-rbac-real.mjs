// W2-F4 RBAC in the frontend (real API mode): roles page (/admin/roles) with permissions, role assignments of an admin
// account (add / change branch / remove), the signed-in admin's roles and permissions on the profile. Mock mode
// unchanged. No network (fetch is mocked), no DB, no files written.   npm run test:rbac-real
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
function render(Component, { cache = [], props = {}, url = '/', errors = [] } = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false, staleTime: Infinity } } });
  for (const [key, value] of cache) qc.setQueryData(key, value);
  // Queries that already failed (server rendering never runs a request).
  for (const key of errors) {
    qc.getQueryCache().build(qc, { queryKey: key }).setState({ status: 'error', error: new Error('failed'), fetchStatus: 'idle', data: undefined });
  }
  return renderToString(h(QueryClientProvider, { client: qc }, h(MemoryRouter, { initialEntries: [url] }, h(Component, props)))).replaceAll('<!-- -->', '');
}
const count = (html, s) => html.split(s).length - 1;

const catalog = [
  { resource: 'bookings', permissions: [{ key: 'bookings:read', descriptionAr: 'عرض الحجوزات' }, { key: 'bookings:update', descriptionAr: 'تعديل الحجوزات' }] },
  { resource: 'payments', permissions: [{ key: 'payments:read', descriptionAr: 'عرض المدفوعات' }, { key: 'payments:confirm', descriptionAr: 'تأكيد المدفوعات' }] },
  { resource: 'reviews', permissions: [{ key: 'reviews:moderate', descriptionAr: 'نشر وإخفاء التقييمات' }] },
];
const roles = [
  { id: 'role_system_admin', key: 'SYSTEM_ADMIN', nameAr: 'مدير النظام', system: true, permissions: ['bookings:read', 'bookings:update', 'payments:confirm', 'payments:read', 'reviews:moderate'] },
  { id: 'role_accountant', key: 'ACCOUNTANT', nameAr: 'المحاسب', system: true, permissions: ['bookings:read', 'payments:confirm', 'payments:read'] },
  { id: 'role_customer_service', key: 'CUSTOMER_SERVICE', nameAr: 'خدمة العملاء', system: true, permissions: ['bookings:read', 'bookings:update', 'reviews:moderate'] },
  { id: 'role_branch_manager', key: 'BRANCH_MANAGER', nameAr: 'مدير الفرع', system: true, permissions: ['bookings:read', 'bookings:update'] },
];
const assignment = (over = {}) => ({
  id: 'ra-1', userId: 'adm-2', roleId: 'role_accountant', roleKey: 'ACCOUNTANT', roleNameAr: 'المحاسب', branchId: null, branchNameAr: null,
  assignedByUserId: 'adm-root', createdAt: '2026-11-26T08:00:00.000Z', ...over,
});
const cities = { cities: [], branches: [{ id: 'br-a', nameAr: 'فرع الشمال', active: true, cityId: 'c1' }] };

console.log('Real API mode');
{
  const server = await startVite(true);
  const mod = (p) => server.ssrLoadModule(p);
  try {
    const realApi = await mod('/src/lib/realApi.ts');
    const { ApiError } = await mod('/src/lib/http.ts');
    const { useAuthStore } = await mod('/src/stores/authStore.ts');
    const utils = await mod('/src/components/feature/rbac/rbacUtils.ts');
    const { RealRolesPanel, AccountRolesSection } = await mod('/src/components/feature/rbac/RealRolesPanel.tsx');
    const panel = await mod('/src/components/feature/rbac/UserRolesPanel.tsx');
    const { MyAccessCard } = await mod('/src/components/feature/rbac/MyAccessCard.tsx');
    const { AdminRolesPage } = await mod('/src/pages/admin/AdminRolesPage.tsx');
    const { AdminProfilePage } = await mod('/src/pages/admin/AdminProfilePage.tsx');
    const { isAdminPageAvailable } = await mod('/src/router/adminBetaPages.ts');
    const signIn = (id) => useAuthStore.setState({ user: { id, name: 'مديرة', email: 'a@x', phone: null, role: 'ADMIN', mustChangePassword: false } });

    await t('a. roles page: roles with key, Arabic name, system flag, permission count; permissions grouped by resource; read-only', () => {
      const html = render(RealRolesPanel, { cache: [[['rbac-roles'], roles], [['rbac-permissions'], catalog]] });
      for (const s of ['مدير النظام', 'SYSTEM_ADMIN', 'المحاسب', 'ACCOUNTANT', 'مدير الفرع', 'دور نظام', '5 صلاحية', '3 صلاحية', '2 صلاحية', '<details', 'الحجوزات', 'المدفوعات', 'عرض الحجوزات', 'تأكيد المدفوعات', 'نشر وإخفاء التقييمات']) {
        assert.ok(html.includes(s), s);
      }
      assert.equal(count(html, '<details'), 4, 'one expandable row per role');
      for (const s of ['دور جديد', 'تعديل الدور', 'حذف الدور', 'type="checkbox"']) assert.ok(!html.includes(s), `no role editing: ${s}`);
      assert.ok(html.includes('أدوار حسابات الإدارة') && html.includes('حسابي') === false, 'account picker (no session yet: no "my account")');
      assert.ok(render(RealRolesPanel).includes('جارٍ تحميل الأدوار'));
      assert.ok(render(RealRolesPanel, { cache: [[['rbac-roles'], []], [['rbac-permissions'], catalog]] }).includes('لا توجد أدوار'));
    });

    await t('b. user roles: lists assignments (role, branch, date); add / change branch / remove hit the right endpoints', async () => {
      const html = render(panel.UserRolesPanel, { props: { userId: 'adm-2' }, cache: [
        [['user-roles', 'adm-2'], { userId: 'adm-2', legacyFullAccess: false, assignments: [assignment(), assignment({ id: 'ra-2', roleId: 'role_branch_manager', roleKey: 'BRANCH_MANAGER', roleNameAr: 'مدير الفرع', branchId: 'br-a', branchNameAr: 'فرع الشمال' })] }],
      ] });
      for (const s of ['المحاسب', 'كل الفروع', 'مدير الفرع', 'فرع الشمال', 'أُسند', 'إضافة دور', 'تعديل الفرع', 'حذف الدور']) assert.ok(html.includes(s), s);
      assert.equal(count(html, '>تعديل الفرع<'), 2);
      const sys = render(panel.UserRolesPanel, { props: { userId: 'adm-3' }, cache: [[['user-roles', 'adm-3'], { userId: 'adm-3', legacyFullAccess: false, assignments: [assignment({ id: 'ra-9', userId: 'adm-3', roleKey: 'SYSTEM_ADMIN', roleNameAr: 'مدير النظام' })] }]] });
      assert.ok(!sys.includes('>تعديل الفرع<'), 'SYSTEM_ADMIN cannot be branch-limited');
      const legacy = render(panel.UserRolesPanel, { props: { userId: 'adm-root' }, cache: [[['user-roles', 'adm-root'], { userId: 'adm-root', legacyFullAccess: true, assignments: [] }]] });
      assert.ok(legacy.includes('يملك كل الصلاحيات') && legacy.includes('لا توجد أدوار'));
      assert.ok(render(panel.UserRolesPanel, { props: { userId: 'x' } }).includes('جارٍ تحميل أدوار الحساب'));
      respond = () => ({ status: 200, body: {} });
      await realApi.rbacApi.roles();
      await realApi.rbacApi.permissions();
      await realApi.rbacApi.userRoles('adm/2');
      await realApi.rbacApi.assign('adm-2', { roleId: 'role_branch_manager', branchId: 'br-a' });
      await realApi.rbacApi.updateBranch('adm-2', 'ra-1', null);
      await realApi.rbacApi.remove('adm-2', 'ra-1');
      assert.deepEqual(seen(), ['GET /roles', 'GET /permissions', 'GET /users/adm%2F2/roles', 'POST /users/adm-2/roles', 'PATCH /users/adm-2/roles/ra-1', 'DELETE /users/adm-2/roles/ra-1']);
      assert.deepEqual(calls[3].body, { roleId: 'role_branch_manager', branchId: 'br-a' });
      assert.deepEqual(calls[4].body, { branchId: null });
    });

    await t('c. branch rules: BRANCH_MANAGER needs a branch, SYSTEM_ADMIN cannot have one, others optional', () => {
      assert.equal(panel.assignFormError(undefined, null), 'اختاري الدور.');
      assert.equal(panel.assignFormError('BRANCH_MANAGER', null), 'اختاري الفرع لدور مدير الفرع.');
      assert.equal(panel.assignFormError('BRANCH_MANAGER', 'br-a'), null);
      assert.equal(panel.assignFormError('SYSTEM_ADMIN', 'br-a'), 'لا يمكن تقييد مدير النظام بفرع.');
      assert.equal(panel.assignFormError('SYSTEM_ADMIN', null), null);
      for (const k of ['ACCOUNTANT', 'CUSTOMER_SERVICE', 'MANAGEMENT', 'SUPERVISOR']) {
        assert.equal(panel.assignFormError(k, null), null, k);
        assert.equal(panel.assignFormError(k, 'br-a'), null, k);
      }
      assert.deepEqual(['SYSTEM_ADMIN', 'BRANCH_MANAGER', 'SUPERVISOR'].map(realApi.roleBranchRule), ['forbidden', 'required', 'optional']);
    });

    await t('d. Arabic messages: last role, last SYSTEM_ADMIN and other RBAC errors; generic otherwise', () => {
      const m = (code, status = 409) => utils.rbacErrorMessage(new ApiError(code, status));
      assert.equal(m('ROLE_LAST_ASSIGNMENT'), 'لا يمكن حذف آخر دور — قد يفقد المستخدم صلاحياته.');
      assert.equal(m('ROLE_LAST_SYSTEM_ADMIN'), 'لا يمكن تقييد آخر مدير نظام.');
      assert.equal(m('ROLE_ALREADY_ASSIGNED'), 'هذا الدور مُسند مسبقاً بنفس الفرع.');
      assert.equal(m('ROLE_BRANCH_REQUIRED', 400), 'اختاري الفرع لدور مدير الفرع.');
      assert.equal(m('USER_NOT_ADMIN'), 'هذا الحساب ليس حساب إدارة.');
      assert.equal(m('INTERNAL_ERROR', 500), 'تعذّر إتمام العملية، حاولي مجدداً.');
      assert.equal(utils.rbacErrorMessage(new Error('offline')), 'تعذّر إتمام العملية، حاولي مجدداً.');
      assert.equal(new ApiError('BRANCH_SCOPE_FORBIDDEN', 403).message, 'هذا السجل يتبع فرعاً خارج صلاحياتك.');
    });

    await t('e/m. profile card (GET /me/permissions): limited admin sees its roles and its permissions grouped by resource, read-only', () => {
      const mine = { userId: 'adm-multi', role: 'ADMIN', roles: ['ACCOUNTANT', 'BRANCH_MANAGER'], permissions: ['bookings:read', 'bookings:update', 'payments:confirm', 'payments:read'] };
      const html = render(MyAccessCard, { props: { userId: 'adm-multi' }, cache: [[['my-permissions'], mine]] });
      for (const s of ['الأدوار', 'المحاسب', 'مدير الفرع', 'الصلاحيات', 'الحجوزات', 'المدفوعات', 'عرض الحجوزات', 'تعديل الحجوزات', 'تأكيد المدفوعات', 'عرض المدفوعات']) assert.ok(html.includes(s), s);
      assert.ok(!html.includes('نشر وإخفاء التقييمات') && !html.includes('كل الصلاحيات'), 'only its own permissions');
      for (const s of ['إضافة دور', 'حذف الدور', 'تعديل الفرع']) assert.ok(!html.includes(s), `read-only: ${s}`);
      assert.equal(utils.describePermission('commissions:pay'), 'تسجيل دفع العمولات');
      assert.equal(utils.describePermission('roles:assign'), 'إسناد الأدوار والصلاحيات');
      assert.deepEqual(utils.permissionsOf(['ACCOUNTANT', 'BRANCH_MANAGER'], roles), ['bookings:read', 'bookings:update', 'payments:confirm', 'payments:read']);
    });

    await t('f/l. full administrator (permissions ["*"]): "لديك كل الصلاحيات (مدير نظام)."; uses /me/permissions only', async () => {
      const html = render(MyAccessCard, { props: { userId: 'adm-root' }, cache: [[['my-permissions'], { userId: 'adm-root', role: 'ADMIN', roles: ['SYSTEM_ADMIN'], permissions: ['*'] }]] });
      assert.ok(html.includes('لديك كل الصلاحيات (مدير نظام).') && html.includes('مدير النظام'));
      // Without a signed-in admin (server render: the store's initial state) the card asks to sign in instead of failing.
      assert.ok(render(MyAccessCard).includes('سجّلي الدخول لعرض أدوارك.'));
      assert.ok(render(MyAccessCard, { props: { userId: 'adm-x' }, errors: [['my-permissions']] }).includes('تعذّر تحميل أدوارك.'));
      respond = () => ({ status: 200, body: { userId: 'adm-root', role: 'ADMIN', roles: ['SYSTEM_ADMIN'], permissions: ['*'] } });
      await realApi.rbacApi.myPermissions();
      assert.deepEqual(seen(), ['GET /me/permissions'], 'no /roles or /users/:id/roles (they need roles:read)');
    });

    await t('j. account picker: searchable list from GET /users?role=ADMIN (no manual id field); "حسابي" kept', async () => {
      const html = render(AccountRolesSection, { cache: [[['admin-users'], [{ id: 'adm-2', name: 'مديرة ثانية', email: 'b@relax.test', role: 'ADMIN', active: true, createdAt: '' }]]] });
      assert.ok(html.includes('حساب الإدارة') && html.includes('اختاري الحساب'), 'picker');
      assert.ok(!html.includes('معرّف حساب الإدارة') && !html.includes('تعذّر تحميل قائمة الحسابات.'), 'no manual id field');
      assert.ok(render(AccountRolesSection).includes('جارٍ تحميل الحسابات'), 'loading');
      respond = () => ({ status: 200, body: [] });
      await realApi.rbacApi.adminUsers({ limit: 200 });
      await realApi.rbacApi.adminUsers({ q: 'نورة', page: 2, limit: 50 });
      assert.deepEqual(seen(), ['GET /users?role=ADMIN&limit=200', `GET /users?role=ADMIN&q=${encodeURIComponent('نورة').replace(/%20/g, '+')}&page=2&limit=50`]);
      const src = (await import('node:fs')).readFileSync(path.join(root, 'src/components/feature/rbac/RealRolesPanel.tsx'), 'utf8');
      assert.ok(src.includes('searchable') && src.includes('>حسابي<'), 'searchable select and the "my account" shortcut');
    });

    await t('k. picker fallback: when GET /users fails, the manual id field returns with a note', () => {
      const html = render(AccountRolesSection, { errors: [['admin-users']] });
      assert.ok(html.includes('معرّف حساب الإدارة') && html.includes('تعذّر تحميل قائمة الحسابات.') && html.includes('عرض الأدوار'));
    });

    await t('pages: /admin/roles is a real-mode page with the real panel; profile shows the card; grouping helper', () => {
      assert.ok(isAdminPageAvailable('/admin/roles', true));
      signIn('adm-root');
      const page = render(AdminRolesPage, { cache: [[['rbac-roles'], roles], [['rbac-permissions'], catalog]] });
      assert.ok(page.includes('ستة أدوار للإدارة') && page.includes('أدوار حسابات الإدارة') && page.includes('حساب الإدارة'));
      const profile = render(AdminProfilePage);
      assert.ok(profile.includes('الملف الشخصي') && profile.includes('>الأدوار</h2>'), 'profile page mounts the roles card');
      const sections = utils.groupPermissions(['payments:read', 'bookings:read', 'unknown:x'], catalog);
      assert.deepEqual(sections.map((s) => [s.resource, s.labelAr, s.items.map((i) => i.key)]), [
        ['bookings', 'الحجوزات', ['bookings:read']], ['payments', 'المدفوعات', ['payments:read']], ['unknown', 'unknown', ['unknown:x']],
      ]);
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
    const { AdminRolesPage } = await mod('/src/pages/admin/AdminRolesPage.tsx');
    const { AdminProfilePage } = await mod('/src/pages/admin/AdminProfilePage.tsx');
    await t('g. mock mode unchanged: demo roles and profile pages, no RBAC requests', () => {
      calls.length = 0;
      const rolesPage = render(AdminRolesPage);
      assert.ok(rolesPage.includes('الأدوار والصلاحيات'));
      assert.ok(!rolesPage.includes('ستة أدوار للإدارة') && !rolesPage.includes('أدوار حسابات الإدارة'), 'not the real page');
      const profile = render(AdminProfilePage);
      assert.ok(!profile.includes('لديك كل الصلاحيات') && !profile.includes('لا يتيح دورك'));
      assert.ok(!seen().some((c) => c.includes('/roles') || c.includes('/permissions')), 'no RBAC API calls');
    });
  } finally {
    await server.close();
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
