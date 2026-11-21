import { isValidPrice } from '@/src/lib/pricing';

/**
 * S7-3: storefront booking totals, shared by BookingPage and the mock storefront order (api.createOrder with
 * source 'STOREFRONT'), so the confirm button and the order confirmation always agree.
 *
 * Storefront coupons are a FIXED approved table. Known limitation (approved): editing or deactivating these codes in
 * the admin marketing screen does not change storefront coupons; admin orders keep their own database lookup.
 */
export const STOREFRONT_COUPONS: Readonly<Record<string, { type: 'PERCENTAGE' | 'FIXED'; value: number }>> = {
  RELAX20: { type: 'PERCENTAGE', value: 20 },
  WELCOME50: { type: 'FIXED', value: 50 },
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Discount on the eligible amount (services + add-ons only; never the delivery fee).
 * RELAX20: 20% rounded to whole riyals (same rounding the mock order always used). WELCOME50: 50, capped at the
 * eligible amount. Any other code: 0.
 */
export function storefrontCouponDiscount(code: string | undefined | null, eligibleAmount: number): number {
  const eligible = isValidPrice(eligibleAmount) ? eligibleAmount : 0;
  const coupon = STOREFRONT_COUPONS[(code ?? '').trim().toUpperCase()];
  if (!coupon || eligible === 0) return 0;
  const discount = coupon.type === 'PERCENTAGE' ? Math.round((eligible * coupon.value) / 100) : coupon.value;
  return Math.min(discount, eligible);
}

export interface BookingTotals {
  /** Service + selected add-ons at current catalog prices. */
  eligibleAmount: number;
  couponDiscount: number;
  deliveryFee: number;
  /** max(0, eligible - coupon) + delivery fee. */
  total: number;
}

/** The single storefront booking calculation (same shape as the mock order total). Invalid inputs count as 0. */
export function bookingTotals(input: {
  servicePrice: number;
  addonPrices: number[];
  deliveryFee: number;
  couponCode?: string | null;
}): BookingTotals {
  const safe = (n: number) => (isValidPrice(n) ? n : 0);
  const eligibleAmount = round2(safe(input.servicePrice) + input.addonPrices.reduce((s, p) => s + safe(p), 0));
  const couponDiscount = storefrontCouponDiscount(input.couponCode, eligibleAmount);
  const deliveryFee = round2(safe(input.deliveryFee));
  return {
    eligibleAmount,
    couponDiscount,
    deliveryFee,
    total: round2(Math.max(0, eligibleAmount - couponDiscount) + deliveryFee),
  };
}
