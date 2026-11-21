import { isPackageVisibleToVisitors } from '@/src/components/feature/packages/packages';
import { selectPublicServices } from '@/src/components/feature/services/services';
import type { SpaPackage, SpaService } from '@/src/types/domain';

/** One selectable line in the Admin New Order item picker. */
export interface CatalogEntry {
  key: string;
  itemType: 'SERVICE' | 'PACKAGE' | 'ADDON';
  itemId: string;
  name: string;
  categoryLabel: string;
  price: number;
  originalPrice?: number;
  durationMinutes: number;
  parentServiceId?: string;
}

/**
 * Admin New Order may only sell what a customer could book right now (catalog stabilization S2): active services
 * (S1 rule) and packages visible to visitors (active, every included service available). The admin lists from
 * useServices()/usePackages() stay unfiltered for the management screens; this only narrows the order picker.
 */
export function selectNewOrderSources<S extends SpaService, P extends SpaPackage>(
  services: S[],
  packages: P[]
): { services: S[]; packages: P[] } {
  return { services: selectPublicServices(services), packages: packages.filter(isPackageVisibleToVisitors) };
}

/**
 * Unified picker list: services, then packages, then the add-ons of the given services (services carry only their
 * active add-ons). Pass the output of selectNewOrderSources so add-ons come from active services only.
 */
export function buildNewOrderCatalog(services: SpaService[], packages: SpaPackage[]): CatalogEntry[] {
  const list: CatalogEntry[] = [];
  services.forEach((s) => {
    list.push({
      key: `SRV:${s.id}`,
      itemType: 'SERVICE',
      itemId: s.id,
      name: s.nameAr,
      categoryLabel: s.category,
      price: s.price,
      originalPrice: s.originalPrice,
      durationMinutes: s.durationMinutes,
    });
  });
  packages.forEach((p) => {
    list.push({
      key: `PKG:${p.id}`,
      itemType: 'PACKAGE',
      itemId: p.id,
      name: p.nameAr,
      categoryLabel: 'باقة متكاملة',
      price: p.price,
      originalPrice: p.originalPrice,
      durationMinutes: p.durationMinutes,
    });
  });
  services.forEach((s) => {
    s.addons.forEach((addon) => {
      list.push({
        key: `ADD:${s.id}:${addon.id}`,
        itemType: 'ADDON',
        itemId: addon.id,
        name: addon.nameAr,
        categoryLabel: `إضافة · ${s.nameAr}`,
        price: addon.price,
        durationMinutes: addon.durationMinutes,
        parentServiceId: s.id,
      });
    });
  });
  return list;
}
