import { formatPrice } from '@/src/lib/pricing';
import type { CouponKind } from '@/src/lib/realApi';

interface OfferLike {
  kind: CouponKind;
  value: number;
  minEligibleAmount: number | null;
  maxDiscountAmount: number | null;
}

/** "خصم 10٪" or "خصم 50 ر.س". */
export const offerDiscountLabel = (o: Pick<OfferLike, 'kind' | 'value'>) => (o.kind === 'PERCENTAGE' ? `خصم ${o.value}٪` : `خصم ${formatPrice(o.value)}`);

/**
 * F4: the conditions of an automatic offer in plain Arabic, exactly as the server applies them: services and add-ons
 * only (never the delivery fee), optional maximum and minimum. The amount itself is always computed by the server.
 */
export function offerConditions(o: OfferLike): string[] {
  const parts = [`${offerDiscountLabel(o)} على الخدمات والإضافات (لا يشمل رسوم التوصيل)`];
  if (o.maxDiscountAmount !== null) parts.push(`بحد أقصى ${formatPrice(o.maxDiscountAmount)}`);
  if (o.minEligibleAmount !== null && o.minEligibleAmount > 0) parts.push(`عندما تبلغ قيمة الخدمات ${formatPrice(o.minEligibleAmount)} أو أكثر`);
  return parts;
}
