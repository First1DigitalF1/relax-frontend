import type { SpaService } from '@/src/types/domain';

/**
 * Visitors (storefront, booking, cart) only see active services. The real API already filters for anonymous
 * callers; this also covers mock mode and admins browsing the storefront with an admin token.
 * `active` is enough: the backend and the mock both refuse an active service in an inactive category.
 */
export function isServiceVisibleToVisitors(service: Pick<SpaService, 'active'>): boolean {
  return service.active;
}

/** React Query `select` for visitor-facing service lists (shares the ['services'] cache with admin screens). */
export function selectPublicServices<T extends Pick<SpaService, 'active'>>(services: T[]): T[] {
  return services.filter(isServiceVisibleToVisitors);
}
