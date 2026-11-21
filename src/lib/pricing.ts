/**
 * S6: customer-facing price display rules (services and packages, mock and real-API mode alike).
 *
 * Source of truth (backend `services` / `service_packages`, mirrored by the mock):
 * - `price`: the VAT-inclusive SAR selling price. It is the amount every total is built from.
 * - `originalPrice` (optional): a "before discount" price shown struck through. Packages already refuse
 *   originalPrice <= price on write (D2); services do not validate it yet, so the display must not trust it.
 *
 * Rules:
 * 1. A price is usable only when it is a finite number >= 0; anything else is shown as "—", never NaN/Infinity.
 * 2. The original price is shown only when both prices are usable and originalPrice > price.
 * 3. Discount amount = originalPrice - price (rounded to halalas) and percentage = amount / originalPrice,
 *    both 0 whenever rule 2 does not hold. Nothing else (coupons, fees, VAT) is applied here.
 * 4. Amounts are never rounded to whole riyals for display: whole amounts show no decimals, others show 2.
 */

export const PRICE_UNAVAILABLE = '—';

export function isValidPrice(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export interface PriceDisplay {
  /** The selling price, or null when the data is unusable. */
  price: number | null;
  /** Only set when it is a usable price strictly greater than `price`. */
  originalPrice?: number;
  /** originalPrice - price in SAR (0 when there is no valid original price). */
  discountAmount: number;
  /** Whole percent off the original price (0 when there is no valid original price). */
  discountPercent: number;
}

export function priceDisplay(price: unknown, originalPrice?: unknown): PriceDisplay {
  if (!isValidPrice(price)) return { price: null, discountAmount: 0, discountPercent: 0 };
  if (!isValidPrice(originalPrice) || originalPrice <= price) {
    return { price, discountAmount: 0, discountPercent: 0 };
  }
  const discountAmount = round2(originalPrice - price);
  return {
    price,
    originalPrice,
    discountAmount,
    discountPercent: Math.round((discountAmount / originalPrice) * 100),
  };
}

/** "499 ر.س", "499.50 ر.س", or "—" for unusable data. */
export function formatPrice(amount: unknown): string {
  if (!isValidPrice(amount)) return PRICE_UNAVAILABLE;
  const value = round2(amount);
  const whole = Number.isInteger(value);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(value);
  return `${formatted} ر.س`;
}
