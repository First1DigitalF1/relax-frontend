import type { PackageServiceInfo, SpaPackage } from '@/src/types/domain';

/**
 * D1: visitors only see active packages whose services are all available.
 * The real API already filters for anonymous callers; this also covers mock mode and admins browsing the storefront.
 */
export function isPackageVisibleToVisitors(pkg: Pick<SpaPackage, 'active' | 'hasUnavailableServices'>): boolean {
  return pkg.active && !pkg.hasUnavailableServices;
}

/**
 * S4 (D3): customers cannot book packages yet (the booking flow books a single service, and real orders wait for W4).
 * Package booking buttons are disabled everywhere on the storefront, in mock and real-API mode alike, with this label
 * and a link to the existing in-app contact page (the same `/contact` route as the footer).
 */
export const PACKAGE_BOOKING_UNAVAILABLE_LABEL = 'حجز الباقات قريباً';
export const PACKAGE_BOOKING_CONTACT_PATH = '/contact';
export const PACKAGE_BOOKING_CONTACT_LABEL = 'تواصلي معنا للحجز';

/** D2: max(0, originalPrice - price), rounded to halalas; 0 without originalPrice. */
export function packageSavings(price: number, originalPrice: number | undefined): number {
  if (originalPrice === undefined || originalPrice === null) return 0;
  return Math.max(0, Math.round((originalPrice - price) * 100) / 100);
}

interface MockService {
  id: string;
  nameAr: string;
  nameEn: string;
  price: number;
  durationMinutes: number;
  active: boolean;
  category: string;
  categoryId?: string;
}

/**
 * Mock-mode read model, matching the admin API shape: current service names (D6), derived savings (D2)
 * and service availability (D1). `categoryActive` looks up the service's category by id.
 */
export function mockPackageView(
  pkg: SpaPackage,
  services: MockService[],
  categories: { id: string; active: boolean }[]
): SpaPackage {
  const serviceById = new Map(services.map((s) => [s.id, s]));
  const categoryActive = new Map(categories.map((c) => [c.id, c.active]));
  const infos: PackageServiceInfo[] = pkg.serviceIds
    .map((id) => serviceById.get(id))
    .filter((s): s is MockService => Boolean(s))
    .map((s) => {
      const catActive = categoryActive.get(s.categoryId ?? s.category) ?? true;
      return {
        id: s.id,
        nameAr: s.nameAr,
        nameEn: s.nameEn || null,
        price: s.price,
        durationMinutes: s.durationMinutes,
        active: s.active,
        categoryActive: catActive,
        available: s.active && catActive,
      };
    });
  const missing = infos.length !== pkg.serviceIds.length;
  return {
    ...pkg,
    serviceIds: infos.map((s) => s.id),
    serviceNames: infos.map((s) => s.nameAr),
    savings: packageSavings(pkg.price, pkg.originalPrice),
    services: infos,
    servicesTotalPrice: Math.round(infos.reduce((a, s) => a + s.price, 0) * 100) / 100,
    servicesTotalDuration: infos.reduce((a, s) => a + s.durationMinutes, 0),
    hasUnavailableServices: missing || infos.some((s) => !s.available),
  };
}
