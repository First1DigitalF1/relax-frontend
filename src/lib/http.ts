/**
 * Minimal HTTP client for the real backend (NestJS, /api/v1).
 * Enabled per call site with `USE_REAL_API` (env `VITE_USE_REAL_API=true`); otherwise the mock in api.ts is used.
 * The API returns error codes, never sentences; this file maps codes to Arabic UI messages.
 */

export const USE_REAL_API = import.meta.env.VITE_USE_REAL_API === 'true';

const API_BASE = String(import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api/v1').replace(/\/+$/, '');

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

let getToken: () => string | null = () => null;
let onUnauthenticated: () => void = () => {};

/** Wired by authStore (avoids a circular import). */
export function configureHttpAuth(options: { getToken: () => string | null; onUnauthenticated: () => void }): void {
  getToken = options.getToken;
  onUnauthenticated = options.onUnauthenticated;
}

export async function http<T>(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('NETWORK_ERROR', 0);
  }

  const payload: unknown = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const error = (payload as { error?: { code?: string; details?: unknown } } | null)?.error;
    const code = error?.code ?? 'INTERNAL_ERROR';
    if (res.status === 401 && token) onUnauthenticated();
    throw new ApiError(code, res.status, error?.details);
  }
  return payload as T;
}
