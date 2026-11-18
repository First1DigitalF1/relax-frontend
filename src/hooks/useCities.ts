import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/src/lib/api';

export function useCities() {
  return useQuery({
    queryKey: ['cities-branches'],
    queryFn: () => api.getCitiesAndBranches(),
  });
}

export function useToggleBranchActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.toggleBranchActive(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['cities-branches'] });
    },
  });
}
