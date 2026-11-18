import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SEED_USERS } from '@/src/data/users';
import { ApiError, configureHttpAuth, http, USE_REAL_API } from '@/src/lib/http';
import type { UserAccount, UserRole } from '@/src/types/domain';

interface LoginResponse {
  accessToken: string;
  user: { id: string; name: string; email: string | null; phone: string | null; role: UserRole };
}

interface AuthState {
  user: UserAccount | null;
  /** JWT from the real API (only when VITE_USE_REAL_API=true). */
  accessToken: string | null;
  /** Real backend login (admin). Used by AdminLoginPage when USE_REAL_API is on. */
  loginWithEmailRemote: (email: string, password: string, expectedRole?: UserRole) => Promise<{ ok: boolean; error?: string }>;
  loginWithEmail: (email: string, password: string, expectedRole?: UserRole) => { ok: boolean; error?: string };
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
          const res = await http<LoginResponse>('POST', '/auth/login', { email: email.trim(), password });
          if (expectedRole && res.user.role !== expectedRole) {
            return { ok: false, error: new ApiError('FORBIDDEN', 403).message };
          }
          const user: UserAccount = {
            id: res.user.id,
            name: res.user.name,
            email: res.user.email ?? '',
            phone: res.user.phone ?? '',
            role: res.user.role,
          };
          set({ user, accessToken: res.accessToken });
          return { ok: true };
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : undefined };
        }
      },

      loginWithEmail(email, password, expectedRole) {
        const normalized = email.trim().toLowerCase();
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
        // Demo shortcut must not bypass real authentication for admin.
        if (USE_REAL_API && role === 'ADMIN') return;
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
      // With the real API, drop a persisted mock admin session that has no token.
      merge: (persisted, current) => {
        const merged = { ...current, ...(persisted as Partial<AuthState>) };
        if (USE_REAL_API && merged.user?.role === 'ADMIN' && !merged.accessToken) {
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
});
