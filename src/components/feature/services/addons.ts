import type { ServiceAddonAdmin } from '@/src/types/domain';

/** Editable add-on row in the service form. `id` is set once the add-on exists on the server. */
export interface AddonDraft {
  key: string;
  id?: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  /** Kept as typed text until save (validated as SAR with max 2 decimals). */
  price: string;
  durationMinutes: string;
  active: boolean;
}

const MONEY = /^\d+(\.\d{1,2})?$/;
const INTEGER = /^\d+$/;
export const ADDON_MSG = {
  required: 'هذا الحقل مطلوب',
  tooLong: 'النص أطول من المسموح',
  price: 'أدخلي سعراً صحيحاً بحد أقصى منزلتين عشريتين',
  duration: 'المدة بالدقائق بين 0 و 600',
  invalid: 'قيمة غير صالحة',
};

export function toAddonDrafts(items: ServiceAddonAdmin[]): AddonDraft[] {
  return [...items]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((a) => ({
      key: a.id,
      id: a.id,
      nameAr: a.nameAr,
      nameEn: a.nameEn ?? '',
      descriptionAr: a.descriptionAr,
      descriptionEn: a.descriptionEn ?? '',
      price: String(a.price),
      durationMinutes: String(a.durationMinutes),
      active: a.active,
    }));
}

export function newAddonDraft(): AddonDraft {
  return {
    key: `new-addon-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    nameAr: '',
    nameEn: '',
    descriptionAr: '',
    descriptionEn: '',
    price: '',
    durationMinutes: '15',
    active: true,
  };
}

/** Client-side checks. Errors are keyed `<draft key>.<field>` (same keys the API field errors map to). */
export function validateAddonDrafts(drafts: AddonDraft[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const d of drafts) {
    const k = d.key;
    if (!d.nameAr.trim()) errors[`${k}.nameAr`] = ADDON_MSG.required;
    else if (d.nameAr.trim().length > 150) errors[`${k}.nameAr`] = ADDON_MSG.tooLong;
    if (d.nameEn.trim().length > 150) errors[`${k}.nameEn`] = ADDON_MSG.tooLong;
    if (!d.descriptionAr.trim()) errors[`${k}.descriptionAr`] = ADDON_MSG.required;
    else if (d.descriptionAr.trim().length > 500) errors[`${k}.descriptionAr`] = ADDON_MSG.tooLong;
    if (d.descriptionEn.trim().length > 500) errors[`${k}.descriptionEn`] = ADDON_MSG.tooLong;
    const price = d.price.trim();
    if (!MONEY.test(price) || Number(price) > 100000) errors[`${k}.price`] = price ? ADDON_MSG.price : ADDON_MSG.required;
    const duration = d.durationMinutes.trim();
    if (!INTEGER.test(duration) || Number(duration) > 600) errors[`${k}.durationMinutes`] = ADDON_MSG.duration;
  }
  return errors;
}

/** API constraint codes for one add-on field -> Arabic message. */
export function addonConstraintMessage(field: string, codes: string[]): string {
  if (field === 'price') return ADDON_MSG.price;
  if (field === 'durationMinutes') return ADDON_MSG.duration;
  if (codes.some((c) => c === 'minLength' || c === 'isNotEmpty' || c === 'isString')) return ADDON_MSG.required;
  if (codes.includes('maxLength')) return ADDON_MSG.tooLong;
  return ADDON_MSG.invalid;
}

/** Normalised API body for a draft (trimmed; empty English -> null). */
export function addonBody(d: AddonDraft) {
  return {
    nameAr: d.nameAr.trim(),
    nameEn: d.nameEn.trim() || null,
    descriptionAr: d.descriptionAr.trim(),
    descriptionEn: d.descriptionEn.trim() || null,
    price: Number(d.price.trim()),
    durationMinutes: Number(d.durationMinutes.trim()),
    active: d.active,
  };
}

/** Only the fields that changed versus the server copy (all fields when there is no server copy). */
export function addonPatch(d: AddonDraft, before: ServiceAddonAdmin | undefined): Partial<ReturnType<typeof addonBody>> {
  const body = addonBody(d);
  if (!before) return body;
  const patch: Partial<ReturnType<typeof addonBody>> = {};
  if (before.nameAr !== body.nameAr) patch.nameAr = body.nameAr;
  if ((before.nameEn ?? null) !== body.nameEn) patch.nameEn = body.nameEn;
  if (before.descriptionAr !== body.descriptionAr) patch.descriptionAr = body.descriptionAr;
  if ((before.descriptionEn ?? null) !== body.descriptionEn) patch.descriptionEn = body.descriptionEn;
  if (before.price !== body.price) patch.price = body.price;
  if (before.durationMinutes !== body.durationMinutes) patch.durationMinutes = body.durationMinutes;
  if (before.active !== body.active) patch.active = body.active;
  return patch;
}

/** True when the add-on order differs from the server order (or rows were added). */
export function addonOrderChanged(ids: string[], original: ServiceAddonAdmin[]): boolean {
  const before = [...original].sort((a, b) => a.sortOrder - b.sortOrder).map((a) => a.id);
  return ids.length !== before.length || ids.some((id, i) => id !== before[i]);
}
