import { ApiError } from '@/src/lib/http';
import { formatPrice } from '@/src/lib/pricing';

/** F3: Arabic text for each COUPON_NOT_APPLICABLE reason returned by the server (POST /bookings and /bookings/quote). */
const REASONS_AR: Record<string, string> = {
  NOT_FOUND: 'رمز الخصم غير صحيح.',
  INACTIVE: 'رمز الخصم غير مفعّل حالياً.',
  NOT_STARTED: 'لم يبدأ العمل برمز الخصم بعد.',
  EXPIRED: 'انتهت صلاحية رمز الخصم.',
  USAGE_LIMIT_REACHED: 'نفدت مرات استخدام رمز الخصم.',
  CUSTOMER_USAGE_LIMIT_REACHED: 'استخدمتِ رمز الخصم الحد الأقصى من المرات المسموح بها.',
};

/** The Arabic reason a coupon was refused, or null when the error is not a coupon refusal. */
export function couponRejectionMessage(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.code !== 'COUPON_NOT_APPLICABLE') return null;
  const details = (error.details ?? {}) as { reason?: string; minEligibleAmount?: number | null; appliedDiscountAmount?: number };
  if (details.reason === 'NOT_SELECTED') {
    // F4: one discount per booking; an automatic offer gives more than this code, and the two are never combined.
    const amount = typeof details.appliedDiscountAmount === 'number' ? ` (خصم ${formatPrice(details.appliedDiscountAmount)})` : '';
    return `يوجد عرض تلقائي أفضل${amount} لهذا الحجز، ولا يُجمع مع رمز الخصم. أزيلي الرمز ليُطبّق العرض تلقائياً.`;
  }
  if (details.reason === 'BELOW_MINIMUM') {
    return typeof details.minEligibleAmount === 'number'
      ? `يتطلب رمز الخصم أن تكون قيمة الخدمات ${formatPrice(details.minEligibleAmount)} على الأقل.`
      : 'قيمة الخدمات أقل من الحد الأدنى لرمز الخصم.';
  }
  return (details.reason && REASONS_AR[details.reason]) || 'لا يمكن تطبيق رمز الخصم على هذا الحجز.';
}
