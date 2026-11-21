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

// ───────────── S7-3: booking from a cart line ─────────────

export type BookingLineReason = 'SELECTED' | 'FIRST_BOOKABLE' | 'LINE_MISSING' | 'LINE_UNAVAILABLE' | 'NONE';

export interface BookingLineSelection<T extends ReconcilableCartLine = ReconcilableCartLine> {
  /** The cart line the booking starts from (payable service line), or null = the customer must choose a service. */
  line: ReconciledCartLine<T> | null;
  reason: BookingLineReason;
  /** For LINE_UNAVAILABLE: the status that made the requested line unbookable. */
  unavailableStatus?: CartLineStatus;
}

/**
 * Which cart line a booking starts from. `requestedLineId` (the `?line=` URL value) is only a selector: it is matched
 * against the current cart and the current reconciliation; nothing else is read from the URL.
 * 1. requested id found and payable -> SELECTED;
 * 2. requested id given but missing / not payable -> no selection (LINE_MISSING / LINE_UNAVAILABLE), never another line;
 * 3. no id -> the first payable service line (FIRST_BOOKABLE), else NONE.
 */
export function selectBookingLine<T extends ReconcilableCartLine>(
  lines: ReconciledCartLine<T>[],
  requestedLineId: string | null | undefined
): BookingLineSelection<T> {
  if (requestedLineId) {
    const requested = lines.find((l) => l.item.id === requestedLineId);
    if (!requested) return { line: null, reason: 'LINE_MISSING' };
    // Packages are never payable, so a package line id also ends here (S4: packages cannot be booked).
    if (!requested.payable || requested.item.type !== 'SERVICE') {
      return { line: null, reason: 'LINE_UNAVAILABLE', unavailableStatus: requested.status };
    }
    return { line: requested, reason: 'SELECTED' };
  }
  const first = lines.find((l) => l.item.type === 'SERVICE' && l.payable);
  return first ? { line: first, reason: 'FIRST_BOOKABLE' } : { line: null, reason: 'NONE' };
}

/**
 * After a successful booking: the id of the cart line to consume, or null. Only the selected line, and only if what was
 * booked is still exactly that line's variant (same service + same add-on set); a changed selection consumes nothing.
 */
export function lineToConsumeAfterBooking(
  items: ReconcilableCartLine[],
  selectedLineId: string | null,
  bookedServiceId: string,
  bookedAddonIds: string[]
): string | null {
  if (!selectedLineId) return null;
  const line = items.find((i) => i.id === selectedLineId && i.type === 'SERVICE');
  if (!line) return null;
  return cartLineMergeKey(line) === cartMergeKey('SERVICE', bookedServiceId, bookedAddonIds) ? (line.id ?? null) : null;
}
