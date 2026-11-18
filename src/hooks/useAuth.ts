import { useAuthStore } from '@/src/stores/authStore';

export function useAuth() {
  const user = useAuthStore((s) => s.user);
  const loginWithEmail = useAuthStore((s) => s.loginWithEmail);
  const loginClientByPhone = useAuthStore((s) => s.loginClientByPhone);
  const quickSignInAs = useAuthStore((s) => s.quickSignInAs);
  const logout = useAuthStore((s) => s.logout);
  const updateProfile = useAuthStore((s) => s.updateProfile);

  return {
    user,
    isAuthenticated: user !== null,
    isAdmin: user?.role === 'ADMIN',
    isStaff: user?.role === 'STAFF',
    isClient: user?.role === 'CLIENT',
    loginWithEmail,
    loginClientByPhone,
    quickSignInAs,
    logout,
    updateProfile,
  };
}
