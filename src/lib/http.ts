/**
 * Minimal HTTP client for the real backend (NestJS, /api/v1).
 * Enabled per call site with `USE_REAL_API` (env `VITE_USE_REAL_API=true`); otherwise the mock in api.ts is used.
 * The API returns error codes, never sentences; this file maps codes to Arabic UI messages.
 */

export const USE_REAL_API = import.meta.env.VITE_USE_REAL_API === 'true';

/**
 * Production builds call the API through the site's own origin (/api/v1, a Vercel rewrite), so the httpOnly session
 * cookie is first-party. Development and tests use VITE_API_URL directly (cookie sent with credentials: 'include').
 */
const API_BASE = (import.meta.env.PROD && !import.meta.env.SSR
  ? '/api/v1'
  : String(import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api/v1')
).replace(/\/+$/, '');

const ERROR_MESSAGES_AR: Record<string, string> = {
  VALIDATION_FAILED: 'البيانات المدخلة غير صحيحة',
  UNAUTHENTICATED: 'انتهت الجلسة، يرجى تسجيل الدخول من جديد',
  FORBIDDEN: 'لا تملكين صلاحية لهذا الإجراء',
  NOT_FOUND: 'العنصر المطلوب غير موجود',
  CONFLICT: 'هذا العنصر موجود مسبقاً',
  RATE_LIMITED: 'محاولات كثيرة، يرجى الانتظار دقيقة ثم المحاولة مجدداً',
  INTERNAL_ERROR: 'حدث خطأ غير متوقع، حاولي مرة أخرى',
  NETWORK_ERROR: 'تعذر الاتصال بالخادم',
  AUTH_INVALID_CREDENTIALS: 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
  AUTH_ACCOUNT_DISABLED: 'هذا الحساب موقوف',
  CITY_NOT_FOUND: 'المدينة غير موجودة',
  BRANCH_NOT_FOUND: 'الفرع غير موجود',
  SERVICE_NOT_FOUND: 'الخدمة غير موجودة',
  SERVICE_SLUG_TAKEN: 'هذا الرابط المختصر مستخدم لخدمة أخرى',
  SERVICE_ORIGINAL_PRICE_INVALID: 'السعر قبل الخصم يجب أن يكون أعلى من سعر الخدمة',
  CATEGORY_NOT_FOUND: 'التصنيف غير موجود',
  CATEGORY_SLUG_TAKEN: 'هذا الرابط المختصر مستخدم لتصنيف آخر',
  CATEGORY_HAS_ACTIVE_SERVICES: 'لا يمكن إيقاف التصنيف لأنه يحتوي على خدمات مفعّلة. أوقفي هذه الخدمات أو انقليها لتصنيف آخر أولاً',
  CATEGORY_ORDER_MISMATCH: 'تغيّرت قائمة التصنيفات على الخادم، حدّثي الصفحة ثم رتّبيها من جديد',
  CATEGORY_INACTIVE: 'لا يمكن تفعيل خدمة داخل تصنيف موقوف. فعّلي التصنيف أولاً أو اختاري تصنيفاً آخر',
  HIGHLIGHT_NOT_FOUND: 'العنصر غير موجود في هذه الخدمة',
  PACKAGE_NOT_FOUND: 'الباقة غير موجودة',
  PACKAGE_SLUG_TAKEN: 'هذا الرابط المختصر مستخدم لباقة أخرى',
  PACKAGE_ORIGINAL_PRICE_INVALID: 'السعر قبل الخصم يجب أن يكون أعلى من سعر الباقة',
  PACKAGE_MIN_SERVICES: 'يجب أن تتضمن الباقة خدمتين على الأقل',
  PACKAGE_SERVICE_NOT_FOUND: 'إحدى الخدمات المختارة غير موجودة',
  PACKAGE_HAS_INACTIVE_SERVICES: 'لا يمكن تفعيل الباقة لأنها تحتوي على خدمة غير متاحة. أوقفي الباقة أو استبدلي الخدمة',
  PACKAGE_ORDER_MISMATCH: 'تغيّرت قائمة الباقات على الخادم، حدّثي الصفحة ثم رتّبيها من جديد',
  ADDON_NOT_FOUND: 'الإضافة غير موجودة في هذه الخدمة',
  ADDON_ORDER_MISMATCH: 'تغيّرت قائمة الإضافات على الخادم، أعيدي فتح الخدمة ثم رتّبيها من جديد',
  ORDERS_NOT_AVAILABLE: 'إنشاء الحجوزات والطلبات غير متاح حالياً، وسيتوفر قريباً',
  HIGHLIGHT_ORDER_MISMATCH: 'تغيّرت القائمة على الخادم، أعيدي فتح الخدمة ثم رتّبي العناصر من جديد',
  // P6: staff, bookings and payments
  PASSWORD_CHANGE_REQUIRED: 'يجب تغيير كلمة المرور المؤقتة أولاً',
  AUTH_CURRENT_PASSWORD_INVALID: 'كلمة المرور الحالية غير صحيحة',
  AUTH_PASSWORD_REUSED: 'اختاري كلمة مرور مختلفة عن الحالية',
  EMAIL_TAKEN: 'هذا البريد الإلكتروني مستخدم لحساب آخر',
  STAFF_NOT_FOUND: 'الأخصائية غير موجودة',
  STAFF_INACTIVE: 'ملف الأخصائية موقوف، فعّليه أولاً',
  STAFF_PROFILE_NOT_FOUND: 'لا يوجد ملف أخصائية مرتبط بهذا الحساب',
  STAFF_ACCOUNT_ALREADY_LINKED: 'لهذه الأخصائية حساب مرتبط بالفعل',
  STAFF_ACCOUNT_NOT_LINKED: 'لا يوجد حساب مرتبط بهذه الأخصائية',
  BRANCH_INACTIVE: 'الفرع موقوف',
  SCHEDULE_SHIFT_OVERLAP: 'توجد ورديات متداخلة في نفس اليوم',
  SCHEDULE_INVALID_TIME_RANGE: 'وقت البداية يجب أن يسبق وقت النهاية',
  SCHEDULE_EXCEPTION_DATE_TAKEN: 'يوجد استثناء آخر لهذا التاريخ',
  TIME_OFF_OVERLAP: 'تتداخل هذه الفترة مع إجازة أو وقت محجوز آخر',
  STAFF_BOOKING_CONFLICT: 'لدى الأخصائية حجز قادم يتعارض مع هذا التغيير. أعيدي إسناد الحجز أو ألغيه أولاً',
  ALREADY_CANCELLED: 'تم الإلغاء مسبقاً',
  CSRF_REQUIRED: 'تعذر التحقق من الطلب. حدّثي الصفحة وحاولي مجدداً',
  BLOCKED_PERIOD_NOT_FOUND: 'فترة الحظر غير موجودة',
  SIMULATED_READ_ONLY: 'هذه صفحة ببيانات تجريبية: لا يُحفظ أي تغيير في النظام',
  INVALID_DATE_RANGE: 'نطاق التاريخ غير صحيح',
  HOLIDAY_NOT_FOUND: 'الإجازة غير موجودة',
  COUPON_NOT_FOUND: 'الكوبون غير موجود',
  COUPON_CODE_TAKEN: 'يوجد كوبون آخر بنفس الرمز',
  COUPON_NOT_APPLICABLE: 'لا يمكن تطبيق رمز الخصم على هذا الحجز',
  AUTOMATIC_DISCOUNT_NOT_FOUND: 'العرض غير موجود',
  CUSTOMER_NOT_FOUND: 'العميلة غير موجودة',
  WALLET_INSUFFICIENT_BALANCE: 'رصيد المحفظة غير كافٍ لهذه الدفعة',
  LOYALTY_INSUFFICIENT_POINTS: 'رصيد النقاط غير كافٍ لهذه الدفعة',
  LOYALTY_BELOW_MINIMUM_REDEMPTION: 'الحد الأدنى للدفع بالنقاط 100 نقطة',
  GIFT_CARD_INVALID: 'رمز بطاقة الهدية غير صالح أو منتهي الصلاحية أو مستخدم من قبل',
  GIFT_CARD_NOT_FOUND: 'بطاقة الهدية غير موجودة',
  GIFT_CARD_NOT_EDITABLE: 'لا يمكن تعديل بطاقة مستخدمة أو ملغاة',
  HOLIDAY_OVERLAP: 'تتداخل هذه الفترة مع إجازة رسمية أخرى لنفس الفرع',
  BOOKING_NOT_FOUND: 'الحجز غير موجود',
  BOOKING_INVALID_TRANSITION: 'لا يمكن تغيير حالة الحجز بهذا الشكل',
  BOOKING_SLOT_UNAVAILABLE: 'هذا الموعد لم يعد متاحاً',
  BOOKING_CANNOT_CANCEL: 'لا يمكن إلغاء هذا الحجز',
  BOOKING_CUSTOMER_OVERLAP: 'لديك حجز آخر في نفس الوقت',
  BOOKING_LIMIT_REACHED: 'وصلتِ إلى الحد الأقصى للحجوزات القادمة (3 حجوزات). يمكنك الحجز مجدداً بعد إتمام أو إلغاء أحدها',
  PAYMENT_NOT_FOUND: 'الدفعة غير موجودة',
  PAYMENT_INVALID_TRANSITION: 'تمت مراجعة هذه الدفعة مسبقاً',
  PAYMENT_PENDING_EXISTS: 'توجد دفعة بانتظار المراجعة لهذا الحجز',
  PAYMENT_AMOUNT_EXCEEDS_OUTSTANDING: 'المبلغ أكبر من المتبقي على الحجز',
  BOOKING_NOT_PAYABLE: 'لا يمكن تسجيل دفعة لهذا الحجز',
  // P8: customer accounts and notifications
  AUTH_EMAIL_NOT_VERIFIED: 'يرجى تأكيد بريدك الإلكتروني أولاً من الرابط المرسل إليكِ',
  AUTH_TOKEN_INVALID: 'الرابط غير صالح أو منتهي الصلاحية',
  NOTIFICATION_NOT_FOUND: 'الإشعار غير موجود',
  // W2-F2: reviews
  REVIEW_NOT_FOUND: 'التقييم غير موجود',
  REVIEW_ALREADY_EXISTS: 'لقد قيّمتِ هذه الجلسة من قبل.',
  REVIEW_BOOKING_NOT_COMPLETED: 'يمكن التقييم بعد إتمام الجلسة ودفع قيمتها.',
  REVIEW_BOOKING_NOT_PAID: 'يمكن التقييم بعد إتمام الجلسة ودفع قيمتها.',
  REVIEW_NOT_EDITABLE: 'لا يمكن تعديل تقييم منشور.',
  REVIEW_EDIT_WINDOW_CLOSED: 'انتهت مدة تعديل التقييم (7 أيام).',
  REVIEW_INVALID_TRANSITION: 'تم تغيير حالة هذا التقييم مسبقاً',
  // W2-F3: commissions
  COMMISSION_NOT_FOUND: 'العمولة غير موجودة',
  COMMISSION_ALREADY_PAID: 'هذه العمولة مدفوعة بالفعل.',
  // W2-F4: RBAC
  BRANCH_SCOPE_FORBIDDEN: 'هذا السجل يتبع فرعاً خارج صلاحياتك.',
  ROLE_NOT_FOUND: 'الدور غير موجود',
  ROLE_ASSIGNMENT_NOT_FOUND: 'هذا الدور غير مُسند لهذا الحساب',
  ROLE_ALREADY_ASSIGNED: 'هذا الدور مُسند مسبقاً بنفس الفرع.',
  ROLE_BRANCH_REQUIRED: 'اختاري الفرع لدور مدير الفرع.',
  ROLE_BRANCH_NOT_ALLOWED: 'لا يمكن تقييد مدير النظام بفرع.',
  ROLE_LAST_ASSIGNMENT: 'لا يمكن حذف آخر دور — قد يفقد المستخدم صلاحياته.',
  ROLE_LAST_SYSTEM_ADMIN: 'لا يمكن تقييد آخر مدير نظام.',
  USER_NOT_ADMIN: 'هذا الحساب ليس حساب إدارة.',
  USER_NOT_FOUND: 'الحساب غير موجود',
};

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    public readonly details?: unknown
  ) {
    // `message` is the Arabic text so existing UI that shows `error.message` keeps working.
    super(ERROR_MESSAGES_AR[code] ?? ERROR_MESSAGES_AR.INTERNAL_ERROR);
    this.name = 'ApiError';
  }

  /**
   * For VALIDATION_FAILED: field path -> constraint codes, e.g. { phone: ['matches'], 'neighborhoods.0.nameAr': ['minLength'] }.
   * Pages turn these into their own Arabic messages.
   */
  get fieldErrors(): Record<string, string[]> {
    const fields = (this.details as { fields?: { field: string; errors: string[] }[] } | undefined)?.fields;
    if (!Array.isArray(fields)) return {};
    return Object.fromEntries(fields.map((f) => [f.field, f.errors]));
  }
}

let hasSession: () => boolean = () => false;
let onUnauthenticated: () => void = () => {};
let onPasswordChangeRequired: () => void = () => {};

/** Wired by authStore (avoids a circular import). */
export function configureHttpAuth(options: {
  /** A real session is believed active (the token itself is in an httpOnly cookie the page cannot read). */
  hasSession: () => boolean;
  onUnauthenticated: () => void;
  /** P6: a 403 PASSWORD_CHANGE_REQUIRED (temporary password) sends the user to the password-change screen. */
  onPasswordChangeRequired?: () => void;
}): void {
  hasSession = options.hasSession;
  onUnauthenticated = options.onUnauthenticated;
  onPasswordChangeRequired = options.onPasswordChangeRequired ?? (() => {});
}

/**
 * Simulated (demo-data) admin pages are shown in Real API mode with a "بيانات تجريبية" banner. While one is open, any
 * write to the real backend is refused here, so demo screens can never change real data (sign-in / sign-out excepted).
 */
let simulatedPages = 0;
export function enterSimulatedPage(): () => void {
  simulatedPages++;
  let left = false;
  return () => { if (!left) { left = true; simulatedPages--; } };
}
export const isSimulatedWriteBlocked = (method: string, path: string): boolean =>
  simulatedPages > 0 && method !== 'GET' && !path.startsWith('/auth/');

export async function http<T>(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  if (isSimulatedWriteBlocked(method, path)) throw new ApiError('SIMULATED_READ_ONLY', 0);
  const session = hasSession();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        // CSRF: the API refuses cookie-authenticated writes without this header (a cross-site form cannot send it).
        ...(method !== 'GET' ? { 'X-Relax-CSRF': '1' } : {}),
      },
      credentials: 'include',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('NETWORK_ERROR', 0);
  }

  const payload: unknown = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const error = (payload as { error?: { code?: string; details?: unknown } } | null)?.error;
    const code = error?.code ?? 'INTERNAL_ERROR';
    if (res.status === 401 && session) onUnauthenticated();
    if (res.status === 403 && code === 'PASSWORD_CHANGE_REQUIRED') onPasswordChangeRequired();
    throw new ApiError(code, res.status, error?.details);
  }
  return payload as T;
}
