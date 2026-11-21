import { isOriginalPriceValid } from '@/src/components/feature/packages/packageRules';

/**
 * S6: services follow the package rule (D2): an optional "before discount" price must be strictly greater than the
 * selling price. Same rule as the backend (SERVICE_ORIGINAL_PRICE_INVALID) and the mock API.
 */
export const SERVICE_ORIGINAL_PRICE_MSG = 'السعر قبل الخصم يجب أن يكون أعلى من سعر الخدمة';

/** Form-level check on already-parsed numbers; `null` = no original price (always allowed). */
export function serviceOriginalPriceError(price: number, originalPrice: number | null): string | undefined {
  return isOriginalPriceValid(price, originalPrice) ? undefined : SERVICE_ORIGINAL_PRICE_MSG;
}
