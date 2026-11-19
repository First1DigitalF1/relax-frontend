/**
 * Package form logic (W1 S5B Step 3): form state <-> API body, Arabic field messages, client-side pre-checks.
 * The rules themselves come from `packageRules.ts` (the backend mirror); the backend stays authoritative and its
 * error codes are mapped back onto the same fields by `apiErrorToFieldErrors`.
 */
import type { SpaPackage, SpaService } from '@/src/types/domain';
import {
  isOriginalPriceValid,
  MIN_PACKAGE_SERVICES,
  needsAvailabilityCheck,
  unavailableServiceIds,
  validatePackageFields,
  type PackageWriteBody,
} from './packageRules';

export interface PackageFormValues {
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  badgeAr: string;
  badgeEn: string;
  /** Kept as typed text until submit. */
  price: string;
  originalPrice: string;
  durationMinutes: string;
  featured: boolean;
  active: boolean;
  /** Ordered. */
  serviceIds: string[];
}

export const PACKAGE_MSG = {
  required: 'هذا الحقل مطلوب',
  slug: 'حروف إنجليزية صغيرة وأرقام وشرطات فقط، مثال: relax-escape',
  tooLong: 'النص أطول من المسموح',
  price: 'أدخلي مبلغاً صحيحاً بحد أقصى منزلتين عشريتين',
  priceRange: 'المبلغ يجب أن يكون بين 0 و 100000',
  originalPrice: 'السعر قبل الخصم يجب أن يكون أعلى من سعر الباقة',
  duration: 'المدة بالدقائق رقم صحيح بين 15 و 1440',
  minServices: `اختاري ${MIN_PACKAGE_SERVICES} خدمات على الأقل`,
  duplicateServices: 'لا يمكن تكرار الخدمة نفسها',
  tooManyServices: 'الحد الأقصى 20 خدمة في الباقة',
  serviceNotFound: 'إحدى الخدمات المختارة غير موجودة',
  invalid: 'قيمة غير صالحة',
};

export function emptyPackageForm(): PackageFormValues {
  return {
    slug: '', nameAr: '', nameEn: '', descriptionAr: '', descriptionEn: '', badgeAr: '', badgeEn: '',
    price: '', originalPrice: '', durationMinutes: '120', featured: false, active: true, serviceIds: [],
  };
}

export function packageToForm(pkg: SpaPackage): PackageFormValues {
  return {
    slug: pkg.slug,
    nameAr: pkg.nameAr,
    nameEn: pkg.nameEn ?? '',
    descriptionAr: pkg.description,
    descriptionEn: pkg.descriptionEn ?? '',
    badgeAr: pkg.badgeText ?? '',
    badgeEn: pkg.badgeEn ?? '',
    price: String(pkg.price),
    originalPrice: pkg.originalPrice === undefined || pkg.originalPrice === null ? '' : String(pkg.originalPrice),
    durationMinutes: String(pkg.durationMinutes),
    featured: pkg.featured,
    active: pkg.active,
    serviceIds: [...pkg.serviceIds],
  };
}

const MONEY_TEXT = /^\d+(\.\d+)?$/;
const INT_TEXT = /^-?\d+(\.\d+)?$/;
const toNumber = (text: string, re: RegExp) => (re.test(text.trim()) ? Number(text.trim()) : Number.NaN);
const textOrNull = (s: string) => s.trim() || null;

/** Full API body (create). Non-numeric text becomes NaN, which validation reports. */
export function formToInput(v: PackageFormValues) {
  return {
    slug: v.slug.trim(),
    nameAr: v.nameAr.trim(),
    nameEn: textOrNull(v.nameEn),
    descriptionAr: v.descriptionAr.trim(),
    descriptionEn: textOrNull(v.descriptionEn),
    badgeAr: textOrNull(v.badgeAr),
    badgeEn: textOrNull(v.badgeEn),
    price: toNumber(v.price, MONEY_TEXT),
    originalPrice: v.originalPrice.trim() ? toNumber(v.originalPrice, MONEY_TEXT) : null,
    durationMinutes: toNumber(v.durationMinutes, INT_TEXT),
    serviceIds: [...v.serviceIds],
    featured: v.featured,
    active: v.active,
  };
}

/**
 * PATCH body with only the changed fields. Important for Q1: an active package whose service became unavailable
 * stays editable as long as `active` and `serviceIds` are not re-sent unchanged.
 */
export function formToPatch(v: PackageFormValues, original: PackageFormValues): Partial<ReturnType<typeof formToInput>> {
  const next = formToInput(v);
  const prev = formToInput(original);
  const patch: Record<string, unknown> = {};
  for (const key of Object.keys(next) as (keyof typeof next)[]) {
    const a = next[key];
    const b = prev[key];
    const same = Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => x === b[i]) : a === b;
    if (!same) patch[key] = a;
  }
  return patch as Partial<ReturnType<typeof formToInput>>;
}

/** Field + constraint codes (backend contract) -> Arabic message. */
export function packageFieldMessage(field: string, codes: string[]): string {
  if (field === 'slug') return codes.includes('maxLength') && !codes.includes('matches') ? PACKAGE_MSG.tooLong : PACKAGE_MSG.slug;
  if (field === 'price' || field === 'originalPrice') {
    return codes.includes('min') || codes.includes('max') ? PACKAGE_MSG.priceRange : PACKAGE_MSG.price;
  }
  if (field === 'durationMinutes') return PACKAGE_MSG.duration;
  if (field === 'serviceIds') {
    if (codes.includes('arrayUnique')) return PACKAGE_MSG.duplicateServices;
    if (codes.includes('arrayMaxSize')) return PACKAGE_MSG.tooManyServices;
    return PACKAGE_MSG.minServices;
  }
  if (codes.some((c) => c === 'minLength' || c === 'isNotEmpty' || c === 'isString')) return PACKAGE_MSG.required;
  if (codes.includes('maxLength')) return PACKAGE_MSG.tooLong;
  return PACKAGE_MSG.invalid;
}

export interface ServiceStatus {
  id: string;
  nameAr: string;
  price: number;
  durationMinutes: number;
  active: boolean;
  categoryActive: boolean;
  available: boolean;
}

/** Availability of every service (service active AND its category active). Missing categories count as active. */
export function serviceStatuses(
  services: Pick<SpaService, 'id' | 'nameAr' | 'price' | 'durationMinutes' | 'active' | 'category' | 'categoryId'>[],
  categories: { id: string; nameAr: string; active: boolean }[]
): Map<string, ServiceStatus> {
  const byId = new Map(categories.map((c) => [c.id, c.active]));
  const byName = new Map(categories.map((c) => [c.nameAr, c.active]));
  return new Map(
    services.map((s) => {
      const categoryActive = (s.categoryId ? byId.get(s.categoryId) : undefined) ?? byName.get(s.category) ?? true;
      return [s.id, { id: s.id, nameAr: s.nameAr, price: s.price, durationMinutes: s.durationMinutes, active: s.active, categoryActive, available: s.active && categoryActive }];
    })
  );
}

/** Informational totals of the selected services (never forced onto the package price/duration). */
export function selectedTotals(serviceIds: string[], statuses: Map<string, ServiceStatus>) {
  const selected = serviceIds.map((id) => statuses.get(id)).filter((s): s is ServiceStatus => Boolean(s));
  return {
    price: Math.round(selected.reduce((a, s) => a + s.price, 0) * 100) / 100,
    durationMinutes: selected.reduce((a, s) => a + s.durationMinutes, 0),
  };
}

/**
 * Client-side pre-checks (Arabic messages keyed by field). Mirrors the backend so most mistakes are caught before a
 * request; anything missed is still refused by the API and mapped by `apiErrorToFieldErrors`.
 * `original` = values when the form opened (undefined when creating).
 */
export function validatePackageForm(
  v: PackageFormValues,
  original: PackageFormValues | undefined,
  statuses: Map<string, ServiceStatus>
): Record<string, string> {
  const input = formToInput(v);
  const body: PackageWriteBody = original ? formToPatch(v, original) : input;
  const errors: Record<string, string> = {};
  // Number fields typed as text: report "not a number" before range checks.
  if (!v.price.trim()) errors.price = PACKAGE_MSG.required;
  if (!v.durationMinutes.trim()) errors.durationMinutes = PACKAGE_MSG.required;
  for (const fe of validatePackageFields(original ? { ...body } : input, original ? 'update' : 'create')) {
    errors[fe.field] ??= packageFieldMessage(fe.field, fe.errors);
  }
  if (!errors.price && !errors.originalPrice && !isOriginalPriceValid(input.price, input.originalPrice)) {
    errors.originalPrice = PACKAGE_MSG.originalPrice;
  }
  if (!errors.serviceIds) {
    if (v.serviceIds.length < MIN_PACKAGE_SERVICES) errors.serviceIds = PACKAGE_MSG.minServices;
    else if (v.serviceIds.some((id) => !statuses.has(id))) errors.serviceIds = PACKAGE_MSG.serviceNotFound;
  }
  const servicesChanged = !original || !sameList(v.serviceIds, original.serviceIds);
  if (needsAvailabilityCheck({ wasActive: original?.active ?? false, willBeActive: v.active, servicesChanged })) {
    const unavailable = unavailableServiceIds(
      v.serviceIds.map((id) => statuses.get(id)).filter((s): s is ServiceStatus => Boolean(s))
    );
    if (unavailable.length > 0) errors.active = unavailableMessage(unavailable, statuses);
  }
  return errors;
}

export function unavailableMessage(ids: string[], statuses: Map<string, ServiceStatus>): string {
  const names = ids.map((id) => statuses.get(id)?.nameAr ?? id).join('، ');
  return `لا يمكن تفعيل الباقة وهي تحتوي على خدمة غير متاحة: ${names}. أوقفي الباقة أو استبدلي الخدمة`;
}

/** Backend error -> Arabic messages on the matching fields (backend is authoritative). */
export function apiErrorToFieldErrors(
  err: { code?: string; message?: string; fieldErrors?: Record<string, string[]>; details?: unknown },
  statuses: Map<string, ServiceStatus>
): Record<string, string> {
  switch (err.code) {
    case 'VALIDATION_FAILED':
      return Object.fromEntries(Object.entries(err.fieldErrors ?? {}).map(([f, codes]) => [f, packageFieldMessage(f, codes)]));
    case 'PACKAGE_SLUG_TAKEN':
      return { slug: err.message ?? PACKAGE_MSG.slug };
    case 'PACKAGE_ORIGINAL_PRICE_INVALID':
      return { originalPrice: PACKAGE_MSG.originalPrice };
    case 'PACKAGE_MIN_SERVICES':
      return { serviceIds: PACKAGE_MSG.minServices };
    case 'PACKAGE_SERVICE_NOT_FOUND':
      return { serviceIds: PACKAGE_MSG.serviceNotFound };
    case 'PACKAGE_HAS_INACTIVE_SERVICES': {
      const ids = (err.details as { unavailableServiceIds?: string[] } | undefined)?.unavailableServiceIds ?? [];
      return { active: ids.length ? unavailableMessage(ids, statuses) : (err.message ?? '') };
    }
    default:
      return {};
  }
}

export function sameList(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** Moves item `index` by `delta` (new array; out-of-range moves return the same array). */
export function moveItem<T>(items: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}
