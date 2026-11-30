// Batch D: admin Profile on the real API. Password change through POST /auth/change-password (validation, Arabic
// errors, fresh session stored), signed-in account shown, no demo portal switching or data reset in real mode, and an
// unchanged mock screen. No network (fetch is mocked), no DB, no files written. Loaded through Vite, once per mode.
//   npm run test:admin-profile  (or node scripts/test-admin-profile.mjs)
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
  calls.push({ url: String(url), method: init.method, headers: init.headers ?? {}, credentials: init.credentials, body: init.body ? JSON.parse(init.body) : undefined });
  const r = respond(String(url), init);
  return { ok: r.status < 400, status: r.status, json: async () => r.body };
};
const API = 'http://api.test/api/v1';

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
const render = (Component) =>
  renderToString(h(QueryClientProvider, { client: new QueryClient() }, h(MemoryRouter, null, h(Component)))).replaceAll('<!-- -->', '');

const DEMO_ACTIONS = ['الدخول كبوابة الأخصائية', 'الدخول كبوابة العميلة', 'استعادة البيانات الافتراضية', 'التبديل السريع بين البوابات'];
const admin = { id: 'usr-admin', name: 'مديرة حقيقية', email: 'admin@example.test', phone: null, role: 'ADMIN', mustChangePassword: false };
const STRONG = 'NewPassw0rd2026';

console.log('Real API mode');
{
  const server = await startVite(true);
  const mod = (p) => server.ssrLoadModule(p);
  const { passwordFormState, changeAdminPassword } = await mod('/src/components/feature/profile/RealAdminProfile.tsx');
  const { AdminProfilePage } = await mod('/src/pages/admin/AdminProfilePage.tsx');
  const { useAuthStore } = await mod('/src/stores/authStore.ts');
  const { ApiError } = await mod('/src/lib/http.ts');
  const { topBarFeatures } = await mod('/src/components/layout/TopBar.tsx');
  const signIn = () => useAuthStore.getState().applySession({ user: admin });

  await t('validation: backend password policy, must differ from the current one, confirmation must match', () => {
    assert.deepEqual(passwordFormState({ current: '', next: '', repeat: '' }), { nextError: undefined, repeatError: undefined, valid: false });
    assert.match(passwordFormState({ current: 'old', next: 'short1', repeat: '' }).nextError, /10 أحرف/);
    assert.match(passwordFormState({ current: 'old', next: 'onlyletterspassword', repeat: '' }).nextError, /حرف ورقم/);
    assert.match(passwordFormState({ current: STRONG, next: STRONG, repeat: STRONG }).nextError, /مختلفة عن الحالية/);
    assert.equal(passwordFormState({ current: STRONG, next: STRONG, repeat: STRONG }).valid, false);
    assert.match(passwordFormState({ current: 'old', next: STRONG, repeat: STRONG + 'x' }).repeatError, /غير متطابقتين/);
    assert.equal(passwordFormState({ current: '', next: STRONG, repeat: STRONG }).valid, false, 'current password required');
    assert.deepEqual(passwordFormState({ current: 'Old-pass-1', next: STRONG, repeat: STRONG }), { nextError: undefined, repeatError: undefined, valid: true });
    assert.equal(passwordFormState({ current: 'x', next: 'كلمةمرور123', repeat: 'كلمةمرور123' }).valid, true, 'Arabic letters count');
  });

  await t('success: POST /auth/change-password with the cookie session (CSRF header, no token in the page), session kept', async () => {
    signIn();
    respond = () => ({ status: 200, body: { expiresIn: '12h', user: admin } });
    await changeAdminPassword({ current: 'Old-pass-1', next: STRONG, repeat: STRONG });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'POST');
    assert.equal(calls[0].url, `${API}/auth/change-password`);
    assert.deepEqual(calls[0].body, { currentPassword: 'Old-pass-1', newPassword: STRONG }, 'confirmation is not sent');
    assert.equal(calls[0].headers['X-Relax-CSRF'], '1');
    assert.equal(calls[0].credentials, 'include');
    assert.ok(!JSON.stringify(calls[0].headers).includes('Bearer'), 'no token header from the page');
    assert.equal(useAuthStore.getState().session, true);
    assert.equal(useAuthStore.getState().user.name, 'مديرة حقيقية');
  });

  await t('errors: wrong current password, reused password and rate limit give Arabic messages; session unchanged', async () => {
    for (const [code, status, re] of [['AUTH_CURRENT_PASSWORD_INVALID', 400, /الحالية غير صحيحة/], ['AUTH_PASSWORD_REUSED', 400, /مختلفة عن الحالية/], ['RATE_LIMITED', 429, /محاولات كثيرة/]]) {
      signIn();
      respond = () => ({ status, body: { error: { code } } });
      await assert.rejects(changeAdminPassword({ current: 'wrong-pass-1', next: STRONG, repeat: STRONG }), (e) => e instanceof ApiError && re.test(e.message), code);
      assert.equal(useAuthStore.getState().session, true, `${code}: session kept`);
    }
  });

  // Server rendering reads the auth store's initial (signed-out) state, so the account name/email are not asserted here.
  await t('screen: account card and password form; no demo portal switching, data reset, demo save or demo names', () => {
    signIn();
    const html = render(AdminProfilePage);
    for (const text of ['الملف الشخصي', 'مديرة النظام', 'تغيير كلمة المرور', 'كلمة المرور الحالية', 'تأكيد كلمة المرور الجديدة', 'حفظ كلمة المرور', 'غير متاح في نسخة Beta']) {
      assert.ok(html.includes(text), text);
    }
    for (const text of [...DEMO_ACTIONS, 'حفظ التغييرات', 'سارة المنصور']) assert.ok(!html.includes(text), `absent: ${text}`);
  });

  await t('profile link in the top-bar user menu is available again in real mode', () => {
    assert.equal(topBarFeatures().profile, true);
    assert.equal(topBarFeatures().settings, true, 'settings shown as a demo-data page (banner, no real writes)');
  });
  await server.close();
}

console.log('Mock mode');
{
  const server = await startVite(false);
  const mod = (p) => server.ssrLoadModule(p);
  const { AdminProfilePage } = await mod('/src/pages/admin/AdminProfilePage.tsx');

  await t('profile keeps the existing mock screen (demo switching, reset, local save) and calls no API', () => {
    const html = render(AdminProfilePage);
    for (const text of [...DEMO_ACTIONS, 'حفظ التغييرات']) assert.ok(html.includes(text), text);
    assert.ok(!html.includes('حفظ كلمة المرور'));
    assert.deepEqual(calls, []);
  });
  await server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
