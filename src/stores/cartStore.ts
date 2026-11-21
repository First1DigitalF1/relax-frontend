import { create } from 'zustand';
import { persist } from 'zustand/middleware';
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
  addService: (service: SpaService, addons?: ServiceAddon[]) => void;
  addPackage: (pkg: SpaPackage) => void;
  removeItem: (cartItemId: string) => void;
  updateQuantity: (cartItemId: string, quantity: number) => void;
  setCouponCode: (code: string) => void;
  clearCart: () => void;
  /** S4: after a single-service booking, remove one unit of that service only; packages and other items stay. */
  completeServiceBooking: (serviceId: string) => void;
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
        const existing = get().items.find(
          (i) => i.type === 'SERVICE' && i.itemId === service.id && i.addons.length === addons.length
        );
        if (existing) {
          set({
            items: get().items.map((i) =>
              i.id === existing.id ? { ...i, quantity: i.quantity + 1 } : i
            ),
            drawerOpen: true,
          });
          return;
        }
        const addonsTotal = addons.reduce((s, a) => s + a.price, 0);
        const addonsDur = addons.reduce((s, a) => s + a.durationMinutes, 0);
        set({
          items: [
            ...get().items,
            {
              id: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
              id: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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

      completeServiceBooking(serviceId) {
        const line = get().items.find((i) => i.type === 'SERVICE' && i.itemId === serviceId);
        if (line) get().updateQuantity(line.id, line.quantity - 1);
      },
    }),
    {
      name: 'lets_relax_cart_v1',
    }
  )
);
