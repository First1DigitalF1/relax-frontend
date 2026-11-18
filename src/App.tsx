import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppToaster } from '@/src/components/ui/Toast';
import { AppRouter } from '@/src/router';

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
  return (
    <QueryClientProvider client={queryClient}>
      <AppRouter />
      <AppToaster />
    </QueryClientProvider>
  );
}
