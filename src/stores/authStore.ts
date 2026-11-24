import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SEED_USERS } from '@/src/data/users';
import { cleanEmail } from '@/src/lib/email';
import { ApiError, configureHttpAuth, http, USE_REAL_API } from '@/src/lib/http';
import type { UserAccount, UserRole } from '@/src/types/domain';

interface LoginResponse {
  accessToken: string;
  user: { id: string; name: string; email: string | null; phone: string | null; role: UserRole; mustChangePassword?: boolean };
}

interface AuthState {
  user: UserAccount | null;
  /** JWT from the real API (only when VITE_USE_REAL_API=true). */
  accessToken: string | null;
  /** Real backend login (admin). Used by AdminLoginPage when USE_REAL_API is on. */
  loginWithEmailRemote: (email: string, password: string, expectedRole?: UserRole) => Promise<{ ok: boolean; error?: string }>;
  loginWithEmail: (email: string, password: string, expectedRole?: UserRole) => { ok: boolean; error?: string };
  /** P6: store a session returned by the API (e.g. the fresh token after a password change). */
  applySession: (res: LoginResponse) => void;
  /** P6: mark the current account as needing a password change (after a 403 PASSWORD_CHANGE_REQUIRED). */
  requirePasswordChange: () => void;
  loginClientByPhone: (phone: string) => { ok: boolean; user?: UserAccount; error?: string };
  quickSignInAs: (role: UserRole, emailOrPhone?: string) => void;
  logout: () => void;
  updateProfile: (patch: Partial<UserAccount>) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      // With the real API nobody is signed in by default; the mock keeps the demo admin.
      user: USE_REAL_API ? null : (SEED_USERS[0] ?? null),
      accessToken: null,

      async loginWithEmailRemote(email, password, expectedRole) {
        try {
          const res = await http<LoginResponse>('POST', '/auth/login', { email: cleanEmail(email), password });
          if (expectedRole && res.user.role !== expectedRole) {
            return { ok: false, error: new ApiError('FORBIDDEN', 403).message };
          }
          get().applySession(res);
          return { ok: true };
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : undefined };
        }
      },

      applySession(res) {
        const user: UserAccount = {
          id: res.user.id,
          name: res.user.name,
          email: res.user.email ?? '',
          phone: res.user.phone ?? '',
          role: res.user.role,
          mustChangePassword: res.user.mustChangePassword === true,
        };
        set({ user, accessToken: res.accessToken });
      },

      requirePasswordChange() {
        const current = get().user;
        if (current && !current.mustChangePassword) set({ user: { ...current, mustChangePassword: true } });
      },

      loginWithEmail(email, password, expectedRole) {
        const normalized = cleanEmail(email);
        const found = SEED_USERS.find(
          (u) =>
            u.email.toLowerCase() === normalized &&
            u.password === password &&
            (!expectedRole || u.role === expectedRole)
        );
        if (!found) {
          return { ok: false, error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' };
        }
        set({ user: found });
        return { ok: true };
      },

      loginClientByPhone(phone) {
        // P8: real customers sign in with email + password (loginWithEmailRemote); the mock phone login is mock-only.
        if (USE_REAL_API) return { ok: false, error: 'سجّلي الدخول بالبريد الإلكتروني وكلمة المرور' };
        const digits = phone.replace(/\D/g, '');
        const normalized = digits.startsWith('966') ? `0${digits.slice(3)}` : digits.startsWith('5') ? `0${digits}` : digits;
        const found = SEED_USERS.find((u) => u.role === 'CLIENT' && u.phone === normalized);
        if (found) {
          set({ user: found });
          return { ok: true, user: found };
        }
        const guestClient: UserAccount = {
          id: `usr-client-${normalized}`,
          name: 'ضيفة ليتس ريلاكس',
          email: `${normalized}@client.relax.sa`,
          phone: normalized,
          role: 'CLIENT',
          cityId: 'city-riyadh',
          loyaltyPoints: 100,
        };
        set({ user: guestClient });
        return { ok: true, user: guestClient };
      },

      quickSignInAs(role, emailOrPhone) {
        // Demo shortcuts never bypass real authentication (P6 admin/staff, P8 customers).
        if (USE_REAL_API) return;
        const match =
          SEED_USERS.find(
            (u) => u.role === role && (!emailOrPhone || u.email === emailOrPhone || u.phone === emailOrPhone)
          ) ?? SEED_USERS.find((u) => u.role === role);
        if (match) {
          set({ user: match });
        }
      },

      logout() {
        set({ user: null, accessToken: null });
      },

      updateProfile(patch) {
        const current = get().user;
        if (!current) return;
        set({ user: { ...current, ...patch } });
      },
    }),
    {
      name: 'lets_relax_auth_v1',
      // With the real API, drop any persisted mock session (admin, staff or customer) that has no token.
      merge: (persisted, current) => {
        const merged = { ...current, ...(persisted as Partial<AuthState>) };
        if (USE_REAL_API && merged.user && !merged.accessToken) {
          merged.user = null;
        }
        return merged;
      },
    }
  )
);

configureHttpAuth({
  getToken: () => useAuthStore.getState().accessToken,
  onUnauthenticated: () => useAuthStore.getState().logout(),
  onPasswordChangeRequired: () => useAuthStore.getState().requirePasswordChange(),
});
