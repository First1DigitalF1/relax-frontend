/** Pure helpers for category management (no runtime imports, so they can be checked in isolation). */

export interface CategoryFormValues {
  slug: string;
  nameAr: string;
  nameEn: string;
  active: boolean;
}

export const CATEGORY_MSG = {
  required: 'هذا الحقل مطلوب',
  slug: 'حروف إنجليزية صغيرة وأرقام وشرطات فقط، مثال: royal-bath',
  tooLong: 'النص أطول من المسموح (100 حرف)',
  invalid: 'قيمة غير صالحة',
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function validateCategoryForm(v: CategoryFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  const slug = v.slug.trim();
  if (!slug) errors.slug = CATEGORY_MSG.required;
  else if (!SLUG.test(slug) || slug.length > 100) errors.slug = CATEGORY_MSG.slug;
  if (!v.nameAr.trim()) errors.nameAr = CATEGORY_MSG.required;
  else if (v.nameAr.trim().length > 100) errors.nameAr = CATEGORY_MSG.tooLong;
  if (v.nameEn.trim().length > 100) errors.nameEn = CATEGORY_MSG.tooLong;
  return errors;
}

/** API constraint codes for a category field -> Arabic message. */
export function categoryConstraintMessage(field: string, codes: string[]): string {
  if (field === 'slug') return CATEGORY_MSG.slug;
  if (codes.some((c) => c === 'minLength' || c === 'isNotEmpty' || c === 'isString')) return CATEGORY_MSG.required;
  if (codes.includes('maxLength')) return CATEGORY_MSG.tooLong;
  return CATEGORY_MSG.invalid;
}

/** Only the fields that changed (all fields for a new category). */
export function categoryPatch(v: CategoryFormValues, before?: { slug: string; nameAr: string; nameEn: string | null; active: boolean }) {
  const body = { slug: v.slug.trim(), nameAr: v.nameAr.trim(), nameEn: v.nameEn.trim() || null, active: v.active };
  if (!before) return body;
  const patch: Partial<typeof body> = {};
  if (before.slug !== body.slug) patch.slug = body.slug;
  if (before.nameAr !== body.nameAr) patch.nameAr = body.nameAr;
  if ((before.nameEn ?? null) !== body.nameEn) patch.nameEn = body.nameEn;
  if (before.active !== body.active) patch.active = body.active;
  return patch;
}

/** Moves item `index` by `delta` (returns a new array; out-of-range moves return the same order). */
export function moveItem<T>(items: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target]!, next[index]!];
  return next;
}

export function sameOrder(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}
