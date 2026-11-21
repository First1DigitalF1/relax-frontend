/**
 * S5: what a customer-facing catalog page should show for a query result. Same rules in mock and real-API mode.
 * - data present (even if a later refetch failed) -> show it;
 * - no data and the request failed -> error state with a retry action;
 * - no data yet otherwise -> loading (never a premature "not found").
 */
export type CatalogListState = 'loading' | 'error' | 'ready';
export type CatalogDetailState = CatalogListState | 'notFound';

export function catalogListState(query: { data: unknown; isError: boolean }): CatalogListState {
  if (query.data !== undefined) return 'ready';
  return query.isError ? 'error' : 'loading';
}

/** "notFound" only once the (visitor-filtered) list has loaded and the slug/id is not in it. */
export function catalogDetailState(query: { data: unknown; isError: boolean }, found: boolean): CatalogDetailState {
  const list = catalogListState(query);
  if (list !== 'ready') return list;
  return found ? 'ready' : 'notFound';
}
