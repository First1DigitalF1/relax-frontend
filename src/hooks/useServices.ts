import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isPackageVisibleToVisitors } from '@/src/components/feature/packages/packages';
import { selectPublicServices } from '@/src/components/feature/services/services';
import { api, type PackageInput, type PackagePatch, type ServiceCategoryInput, type ServiceInput } from '@/src/lib/api';

/** All services the caller may see (admin: inactive included). For admin screens; storefront uses usePublicServices. */
export function useServices() {
  return useQuery({
    queryKey: ['services'],
    queryFn: () => api.getServices(),
  });
}

/** Visitor-facing pages: active services only, in mock and real mode (same ['services'] cache as useServices). */
export function usePublicServices() {
  return useQuery({
    queryKey: ['services'],
    queryFn: () => api.getServices(),
    select: selectPublicServices,
  });
}

/** All packages the caller may see (admin: every package with admin fields). For admin screens and order entry. */
export function usePackages() {
  return useQuery({
    queryKey: ['packages'],
    queryFn: () => api.getPackages(),
  });
}

/**
 * Admin: create a package when `id` is undefined, otherwise PATCH it (send only the changed fields; `serviceIds`
 * replaces the ordered list). Refreshes every package query (admin list and visitor pages share ['packages']).
 */
export function useSavePackage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: PackageInput | PackagePatch }) =>
      id ? api.updatePackage(id, input) : api.createPackage(input as PackageInput),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['packages'] });
    },
  });
}

/** Admin: save the full package order (every package id exactly once). */
export function useReorderPackages() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => api.reorderPackages(ids),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['packages'] });
    },
  });
}

/** Visitor-facing pages: only active packages whose services are all available (D1), in mock and real mode. */
export function usePublicPackages() {
  return useQuery({
    queryKey: ['packages'],
    queryFn: () => api.getPackages(),
    select: (packages) => packages.filter(isPackageVisibleToVisitors),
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
      // A category's active state decides package availability (admin badges, visitor visibility).
      void queryClient.invalidateQueries({ queryKey: ['packages'] });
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
      // Packages show their services' names and availability.
      void queryClient.invalidateQueries({ queryKey: ['packages'] });
    },
  });
}
