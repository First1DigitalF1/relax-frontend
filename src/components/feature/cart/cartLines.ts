import { isValidPrice } from '@/src/lib/pricing';

/**
 * S7-1: cart line identity.
 * - `id` (the lineId) is the unique, stable identity of a cart line ("cart-<time>-<rand>"). It never changes once set:
 *   incrementing a line keeps it, and booking selection/removal always targets it.
 * - The merge key (service id + sorted add-on ids, or package id) only decides whether adding an item increments an
 *   existing line. It is never used to identify a line.
 */

/** Minimal shape needed for identity (works for legacy saved lines too). */
export interface CartLineLike {
  id?: string;
  type: 'SERVICE' | 'PACKAGE';
  itemId: string;
  addons?: { id: string }[];
}

/** Merge key: same service + exactly the same set of add-on ids (order irrelevant), or the same package. */
export function cartMergeKey(type: 'SERVICE' | 'PACKAGE', itemId: string, addonIds: string[] = []): string {
  if (type === 'PACKAGE') return `PACKAGE:${itemId}`;
  const ids = [...new Set(addonIds)].sort();
  return `SERVICE:${itemId}|${ids.join(',')}`;
}

export function cartLineMergeKey(line: CartLineLike): string {
  return cartMergeKey(line.type, line.itemId, (line.addons ?? []).map((a) => a.id));
}

/** New unique line id in the existing "cart-…" format, guaranteed not to collide with `taken`. */
export function newCartLineId(taken: Iterable<string | undefined> = []): string {
  const used = new Set(taken);
  let id: string;
  do {
    id = `cart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  } while (used.has(id));
  return id;
}

/**
 * Legacy safety for saved carts: give lines without a usable id a new unique one. Every other line, its id and its
 * contents are returned untouched; nothing is merged, deduplicated or removed. Returns the same array when nothing
 * was missing (so callers can tell whether anything changed).
 */
export function ensureCartLineIds<T extends CartLineLike>(items: T[]): T[] {
  const hasId = (i: T) => typeof i.id === 'string' && i.id.length > 0;
  // A repeated id (should never happen) would make exact selection ambiguous: the first keeps it, later ones get new ids.
  const seen = new Set<string>();
  const needsId = items.map((i) => {
    if (!hasId(i) || seen.has(i.id!)) return true;
    seen.add(i.id!);
    return false;
  });
  if (!needsId.some(Boolean)) return items;
  const taken = new Set(seen);
  return items.map((i, idx) => {
    if (!needsId[idx]) return i;
    const id = newCartLineId(taken);
    taken.add(id);
    return { ...i, id };
  });
}

// ───────────── S7-2: reconciliation with the current public catalog ─────────────

/**
 * Status of a saved cart line against the current public catalog (S1-filtered services, D1-visible packages).
 * Only OK and PRICE_CHANGED lines are payable; every other line stays visible in the cart and is excluded.
 */
export type CartLineStatus =
  | 'OK'
  | 'PRICE_CHANGED'
  | 'SERVICE_UNAVAILABLE'
  | 'ADDON_UNAVAILABLE'
  | 'PACKAGE_NOT_BOOKABLE'
  | 'INVALID'
  | 'CHECKING';

export const CART_PRICE_CHANGED_LABEL = 'تغيّر السعر';
export const CART_STATUS_LABELS: Record<'SERVICE_UNAVAILABLE' | 'ADDON_UNAVAILABLE' | 'INVALID', string> = {
  SERVICE_UNAVAILABLE: 'الخدمة غير متاحة حالياً',
  ADDON_UNAVAILABLE: 'إحدى الإضافات لم تعد متاحة',
  INVALID: 'لا يمكن حساب سعر هذا العنصر حالياً',
};
export const CART_REMOVE_HINT = 'يمكنكِ حذفها من السلة';

/** Saved cart line fields used by reconciliation (the store's CartItem satisfies this). */
export interface ReconcilableCartLine extends CartLineLike {
  unitPrice: number;
  durationMinutes: number;
  quantity: number;
}
interface CatalogAddon {
  id: string;
  price: number;
  durationMinutes: number;
}
interface CatalogService {
  id: string;
  price: number;
  durationMinutes: number;
  addons: CatalogAddon[];
}
interface CatalogPackage {
  id: string;
  price: number;
  durationMinutes: number;
}

export interface ReconciledCartLine<T extends ReconcilableCartLine = ReconcilableCartLine> {
  /** The saved line, untouched (id, quantity, add-ons, saved price). */
  item: T;
  status: CartLineStatus;
  payable: boolean;
  /** Current catalog price of one unit (service + its saved add-ons at today's prices); null when unknown. */
  currentUnitPrice: number | null;
  currentDurationMinutes: number | null;
  /** currentUnitPrice × quantity for payable lines, 0 otherwise. */
  lineTotal: number;
}

export interface ReconciledCart<T extends ReconcilableCartLine = ReconcilableCartLine> {
  lines: ReconciledCartLine<T>[];
  /** True once the services list is known; until then no service line is payable. */
  ready: boolean;
  payableTotal: number;
  payableCount: number;
  payableDurationMinutes: number;
  hasExcluded: boolean;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const isPositiveInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0;

function notPayable<T extends ReconcilableCartLine>(
  item: T,
  status: CartLineStatus,
  currentUnitPrice: number | null = null,
  currentDurationMinutes: number | null = null
): ReconciledCartLine<T> {
  return { item, status, payable: false, currentUnitPrice, currentDurationMinutes, lineTotal: 0 };
}

/** Pure: never changes the line. `services`/`packages` undefined = not loaded (or failed with no data). */
export function reconcileCartLine<T extends ReconcilableCartLine>(
  item: T,
  services: CatalogService[] | undefined,
  packages: CatalogPackage[] | undefined
): ReconciledCartLine<T> {
  if (item.type === 'PACKAGE') {
    // S4: packages are never bookable from the cart; shown, never payable.
    const pkg = packages?.find((p) => p.id === item.itemId);
    return notPayable(item, 'PACKAGE_NOT_BOOKABLE', pkg && isValidPrice(pkg.price) ? pkg.price : null, pkg?.durationMinutes ?? null);
  }
  if (!services) return notPayable(item, 'CHECKING');
  const service = services.find((s) => s.id === item.itemId);
  if (!service) return notPayable(item, 'SERVICE_UNAVAILABLE');
  // Any saved add-on that the service no longer offers makes the WHOLE line unavailable (never repriced without it).
  const currentAddons = (item.addons ?? []).map((a) => service.addons.find((x) => x.id === a.id));
  if (currentAddons.some((a) => !a)) return notPayable(item, 'ADDON_UNAVAILABLE');
  const addons = currentAddons as CatalogAddon[];
  if (!isValidPrice(service.price) || addons.some((a) => !isValidPrice(a.price)) || !isPositiveInt(item.quantity)) {
    return notPayable(item, 'INVALID');
  }
  const unit = round2(service.price + addons.reduce((s, a) => s + a.price, 0));
  const duration = service.durationMinutes + addons.reduce((s, a) => s + a.durationMinutes, 0);
  const changed = !isValidPrice(item.unitPrice) || Math.abs(round2(item.unitPrice) - unit) > 0.005;
  return {
    item,
    status: changed ? 'PRICE_CHANGED' : 'OK',
    payable: true,
    currentUnitPrice: unit,
    currentDurationMinutes: duration,
    lineTotal: round2(unit * item.quantity),
  };
}

/** Pure reconciliation of the whole cart. Payable total = current prices of payable lines only. */
export function reconcileCart<T extends ReconcilableCartLine>(
  items: T[],
  services: CatalogService[] | undefined,
  packages: CatalogPackage[] | undefined
): ReconciledCart<T> {
  const lines = items.map((i) => reconcileCartLine(i, services, packages));
  const payable = lines.filter((l) => l.payable);
  return {
    lines,
    ready: services !== undefined,
    payableTotal: round2(payable.reduce((s, l) => s + l.lineTotal, 0)),
    payableCount: payable.reduce((s, l) => s + l.item.quantity, 0),
    payableDurationMinutes: payable.reduce((s, l) => s + (l.currentDurationMinutes ?? 0) * l.item.quantity, 0),
    hasExcluded: lines.some((l) => !l.payable),
  };
}
