import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppToaster } from '@/src/components/ui/Toast';
import { AppRouter } from '@/src/router';
import { useAuthStore } from '@/src/stores/authStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  // Several public endpoints answer by role (an admin token also gets inactive cities/branches, packages, services…),
  // while the storefront and admin screens share query keys. Whenever the signed-in identity changes (successful
  // login, logout, account switch, or the automatic logout on a 401), drop every cached result so nothing fetched
  // under the previous identity is shown; active queries refetch under the new session. A failed login changes nothing.
  // Real API: confirm the httpOnly cookie session once per page load (an expired one signs out locally).
  useEffect(() => {
    void useAuthStore.getState().restoreSession();
  }, []);

  useEffect(
    () =>
      useAuthStore.subscribe((state, prev) => {
        if (state.session !== prev.session || state.user?.id !== prev.user?.id) {
          void queryClient.resetQueries();
        }
      }),
    []
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AppRouter />
      <AppToaster />
    </QueryClientProvider>
  );
}
