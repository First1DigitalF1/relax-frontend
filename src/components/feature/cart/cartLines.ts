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
