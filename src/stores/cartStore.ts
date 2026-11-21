import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  cartLineMergeKey,
  cartMergeKey,
  ensureCartLineIds,
  newCartLineId,
} from '@/src/components/feature/cart/cartLines';
import type { ServiceAddon, SpaPackage, SpaService } from '@/src/types/domain';

export interface CartItem {
  id: string;
  type: 'SERVICE' | 'PACKAGE';
  itemId: string;
  name: string;
  unitPrice: number;
  durationMinutes: number;
  quantity: number;
  addons: ServiceAddon[];
}

interface CartState {
  items: CartItem[];
  drawerOpen: boolean;
  couponCode: string;
  setDrawerOpen: (open: boolean) => void;
  /** Adds one unit; returns the affected line id (S7-1). */
  addService: (service: SpaService, addons?: ServiceAddon[]) => string;
  addPackage: (pkg: SpaPackage) => void;
  removeItem: (cartItemId: string) => void;
  updateQuantity: (cartItemId: string, quantity: number) => void;
  setCouponCode: (code: string) => void;
  clearCart: () => void;
  /**
   * After a single-service booking: one unit of exactly this line (by line id) is consumed; the line is removed only
   * at quantity 0. Other lines, packages and quantities stay. An unknown id changes nothing (S4, S7-1).
   */
  completeServiceBooking: (lineId: string) => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      drawerOpen: false,
      couponCode: '',

      setDrawerOpen(open) {
        set({ drawerOpen: open });
      },

      addService(service, addons = []) {
        // S7-1: merge only into a line with the same service AND exactly the same add-on set (order irrelevant).
        const key = cartMergeKey('SERVICE', service.id, addons.map((a) => a.id));
        const existing = get().items.find((i) => i.type === 'SERVICE' && cartLineMergeKey(i) === key);
        if (existing) {
          set({
            items: get().items.map((i) =>
              i.id === existing.id ? { ...i, quantity: i.quantity + 1 } : i
            ),
            drawerOpen: true,
          });
          return existing.id; // the line keeps its id
        }
        const addonsTotal = addons.reduce((s, a) => s + a.price, 0);
        const addonsDur = addons.reduce((s, a) => s + a.durationMinutes, 0);
        const id = newCartLineId(get().items.map((i) => i.id));
        set({
          items: [
            ...get().items,
            {
              id,
              type: 'SERVICE',
              itemId: service.id,
              name: service.nameAr,
              unitPrice: service.price + addonsTotal,
              durationMinutes: service.durationMinutes + addonsDur,
              quantity: 1,
              addons,
            },
          ],
          drawerOpen: true,
        });
        return id;
      },

      addPackage(pkg) {
        const existing = get().items.find((i) => i.type === 'PACKAGE' && i.itemId === pkg.id);
        if (existing) {
          set({
            items: get().items.map((i) =>
              i.id === existing.id ? { ...i, quantity: i.quantity + 1 } : i
            ),
            drawerOpen: true,
          });
          return;
        }
        set({
          items: [
            ...get().items,
            {
              id: newCartLineId(get().items.map((i) => i.id)),
              type: 'PACKAGE',
              itemId: pkg.id,
              name: pkg.nameAr,
              unitPrice: pkg.price,
              durationMinutes: pkg.durationMinutes,
              quantity: 1,
              addons: [],
            },
          ],
          drawerOpen: true,
        });
      },

      removeItem(cartItemId) {
        set({ items: get().items.filter((i) => i.id !== cartItemId) });
      },

      updateQuantity(cartItemId, quantity) {
        if (quantity <= 0) {
          get().removeItem(cartItemId);
          return;
        }
        set({
          items: get().items.map((i) => (i.id === cartItemId ? { ...i, quantity } : i)),
        });
      },

      setCouponCode(code) {
        set({ couponCode: code });
      },

      clearCart() {
        set({ items: [], couponCode: '' });
      },

      completeServiceBooking(lineId) {
        // Only service lines are consumed by a booking; a package line id changes nothing (S4).
        const line = get().items.find((i) => i.id === lineId && i.type === 'SERVICE');
        if (line) get().updateQuantity(line.id, line.quantity - 1);
      },
    }),
    {
      name: 'lets_relax_cart_v1',
      // v1 (S7-1): same saved shape. Bumping the version makes zustand run `migrate` once for carts saved before S7-1
      // and save the result, so a legacy line without an id gets its new id exactly once (never on every load).
      version: 1,
      migrate: (persisted) => persisted as CartState,
      // Saved lines keep their ids, order, contents and quantities: nothing is merged, deduplicated or removed.
      // Only a line without a usable (or with a repeated) id receives a new unique one.
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<CartState>;
        return {
          ...current,
          ...saved,
          items: Array.isArray(saved.items) ? ensureCartLineIds(saved.items) : current.items,
        };
      },
    }
  )
);
