import { useMemo } from 'react';
import { catalogListState } from '@/src/components/feature/catalog/catalogState';
import { reconcileCart } from '@/src/components/feature/cart/cartLines';
import { usePublicPackages, usePublicServices } from '@/src/hooks/useServices';
import { useCartStore } from '@/src/stores/cartStore';

/**
 * S7-2: the saved cart reconciled against the current public catalog (shared ['services'] / ['packages'] caches).
 * Read-only: it never changes the store. `servicesState` is 'loading' while the services list has no data, 'error'
 * whenever the services query is in error (even with older cached data), and 'ready' otherwise. Only 'ready' may
 * produce a payable total.
 */
export function useReconciledCart() {
  const items = useCartStore((s) => s.items);
  const servicesQuery = usePublicServices();
  const packagesQuery = usePublicPackages();
  // Any error on the services query makes the catalog unconfirmed, including a failed refetch where React Query keeps
  // the older data: that list may still contain services deactivated since, so it must not produce a payable total.
  // A successful retry clears isError and normal reconciliation resumes.
  const servicesFailed = servicesQuery.isError;
  const reconciled = useMemo(
    () => reconcileCart(items, servicesFailed ? undefined : servicesQuery.data, packagesQuery.data),
    [items, servicesFailed, servicesQuery.data, packagesQuery.data]
  );
  return {
    ...reconciled,
    servicesState: servicesFailed ? ('error' as const) : catalogListState(servicesQuery),
    retryServices: () => void servicesQuery.refetch(),
  };
}
