import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SEED_USERS } from '@/src/data/users';
import type { UserAccount, UserRole } from '@/src/types/domain';

interface AuthState {
  user: UserAccount | null;
  loginWithEmail: (email: string, password: string, expectedRole?: UserRole) => { ok: boolean; error?: string };
  loginClientByPhone: (phone: string) => { ok: boolean; user?: UserAccount; error?: string };
  quickSignInAs: (role: UserRole, emailOrPhone?: string) => void;
  logout: () => void;
  updateProfile: (patch: Partial<UserAccount>) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: SEED_USERS[0] ?? null,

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
        const match =
          SEED_USERS.find(
            (u) => u.role === role && (!emailOrPhone || u.email === emailOrPhone || u.phone === emailOrPhone)
          ) ?? SEED_USERS.find((u) => u.role === role);
        if (match) {
          set({ user: match });
        }
      },

      logout() {
        set({ user: null });
      },

      updateProfile(patch) {
        const current = get().user;
        if (!current) return;
        set({ user: { ...current, ...patch } });
      },
    }),
    {
      name: 'lets_relax_auth_v1',
    }
  )
);
