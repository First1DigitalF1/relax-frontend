import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type ServiceInput } from '@/src/lib/api';

export function useServices() {
  return useQuery({
    queryKey: ['services'],
    queryFn: () => api.getServices(),
  });
}

export function usePackages() {
  return useQuery({
    queryKey: ['packages'],
    queryFn: () => api.getPackages(),
  });
}

/** Read-only until category management (W1 S5). */
export function useServiceCategories() {
  return useQuery({
    queryKey: ['service-categories'],
    queryFn: () => api.getServiceCategories(),
  });
}

/** Creates a service when `id` is undefined, otherwise updates it. */
export function useSaveService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ServiceInput }) =>
      id ? api.updateService(id, input) : api.createService(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['services'] });
    },
  });
}
