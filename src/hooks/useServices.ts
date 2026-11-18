import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type ServiceCategoryInput, type ServiceInput } from '@/src/lib/api';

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

/** Admin: create a category when `id` is undefined, otherwise patch it. Refreshes categories and services. */
export function useSaveServiceCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ServiceCategoryInput | Partial<ServiceCategoryInput> }) =>
      id ? api.updateServiceCategory(id, input) : api.createServiceCategory(input as ServiceCategoryInput),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['service-categories'] });
      // Category names are shown on services.
      void queryClient.invalidateQueries({ queryKey: ['services'] });
    },
  });
}

/** Admin: save the full category order. */
export function useReorderServiceCategories() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => api.reorderServiceCategories(ids),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['service-categories'] });
    },
  });
}

/** Admin: all add-ons of a service (inactive included). Disabled until a service id exists. */
export function useServiceAddonsAdmin(serviceId: string | undefined) {
  return useQuery({
    queryKey: ['service-addons', serviceId],
    queryFn: () => api.getServiceAddonsAdmin(serviceId!),
    enabled: Boolean(serviceId),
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
