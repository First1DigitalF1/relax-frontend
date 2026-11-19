/**
 * Package write rules (W1 S5B), mirroring the backend contract so mock mode behaves like the real API:
 * - field validation = backend `dto/package-write.dto.ts` (same field names and class-validator constraint codes);
 * - business rules = backend `src/packages/package-rules.ts` (D2, D3, Q1/Q3).
 * Pure: no runtime imports, so it can be used by the mock data layer, tests and (later) forms.
 */

export const MIN_PACKAGE_SERVICES = 2;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface PackageFieldError {
  field: string;
  errors: string[];
}

/** Body accepted by POST/PATCH /packages (PATCH: any subset; optional text accepts null to clear). */
export interface PackageWriteBody {
  slug?: string;
  nameAr?: string;
  nameEn?: string | null;
  descriptionAr?: string;
  descriptionEn?: string | null;
  badgeAr?: string | null;
  badgeEn?: string | null;
  price?: number;
  originalPrice?: number | null;
  durationMinutes?: number;
  serviceIds?: string[];
  featured?: boolean;
  active?: boolean;
  sortOrder?: number;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const decimals = (v: number) => (String(v).split('.')[1] ?? '').length;

/** Like class-validator `@IsNumber({ maxDecimalPlaces: 2 }) @Min(min) @Max(max)`. */
function moneyErrors(v: unknown): string[] {
  if (!isNum(v) || decimals(v) > 2) return ['isNumber'];
  const out: string[] = [];
  if (v < 0) out.push('min');
  if (v > 100000) out.push('max');
  return out;
}

/** Like `@IsInt() @Min(min) @Max(max)`. */
function intErrors(v: unknown, min: number, max: number): string[] {
  if (!isNum(v) || !Number.isInteger(v)) return ['isInt'];
  const out: string[] = [];
  if (v < min) out.push('min');
  if (v > max) out.push('max');
  return out;
}

/** Like `@Trim() @IsString() @MinLength(1) @MaxLength(max)` on a required text field. */
function requiredTextErrors(v: unknown, max: number): string[] {
  if (typeof v !== 'string') return ['isString'];
  const t = v.trim();
  if (t.length < 1) return ['minLength'];
  return t.length > max ? ['maxLength'] : [];
}

/** Like `@IsOptional() @IsString() @MaxLength(max)` (null/undefined allowed). */
function optionalTextErrors(v: unknown, max: number): string[] {
  if (v === undefined || v === null) return [];
  if (typeof v !== 'string') return ['isString'];
  return v.length > max ? ['maxLength'] : [];
}

/**
 * DTO-level validation. `create`: required fields must be present. `update`: every field optional; `null` on optional
 * fields is skipped here (like `@IsOptional`), required-field nulls are reported by `nullRequiredFields`.
 */
export function validatePackageFields(body: PackageWriteBody, mode: 'create' | 'update'): PackageFieldError[] {
  const errors: PackageFieldError[] = [];
  const add = (field: string, codes: string[]) => {
    if (codes.length) errors.push({ field, errors: codes });
  };
  // create: required fields are always validated (a missing one fails); update: only fields that were sent.
  const present = (k: keyof PackageWriteBody) => (mode === 'create' ? true : body[k] !== undefined && body[k] !== null);

  if (present('slug')) {
    if (typeof body.slug !== 'string') add('slug', ['matches']);
    else {
      const s = body.slug.trim();
      add('slug', [...(SLUG.test(s) ? [] : ['matches']), ...(s.length > 100 ? ['maxLength'] : [])]);
    }
  }
  if (present('nameAr')) add('nameAr', requiredTextErrors(body.nameAr, 150));
  add('nameEn', optionalTextErrors(body.nameEn, 150));
  if (present('descriptionAr')) add('descriptionAr', requiredTextErrors(body.descriptionAr, 2000));
  add('descriptionEn', optionalTextErrors(body.descriptionEn, 2000));
  add('badgeAr', optionalTextErrors(body.badgeAr, 60));
  add('badgeEn', optionalTextErrors(body.badgeEn, 60));
  if (present('price')) add('price', moneyErrors(body.price));
  if (body.originalPrice !== undefined && body.originalPrice !== null) add('originalPrice', moneyErrors(body.originalPrice));
  if (present('durationMinutes')) add('durationMinutes', intErrors(body.durationMinutes, 15, 1440));
  if (present('serviceIds')) {
    const ids = body.serviceIds;
    if (!Array.isArray(ids)) add('serviceIds', ['isArray']);
    else {
      add('serviceIds', [
        ...(ids.length > 20 ? ['arrayMaxSize'] : []),
        ...(new Set(ids).size !== ids.length ? ['arrayUnique'] : []),
        ...(ids.every((x) => typeof x === 'string') ? [] : ['isString']),
      ]);
    }
  }
  if (body.featured !== undefined && body.featured !== null && typeof body.featured !== 'boolean') add('featured', ['isBoolean']);
  if (body.active !== undefined && body.active !== null && typeof body.active !== 'boolean') add('active', ['isBoolean']);
  if (body.sortOrder !== undefined && body.sortOrder !== null) add('sortOrder', intErrors(body.sortOrder, 0, 10000));
  return errors;
}

/** PATCH: explicit null on a non-nullable field (backend `rejectNullFields` -> VALIDATION_FAILED / isNotEmpty). */
export function nullRequiredFields(body: PackageWriteBody): PackageFieldError[] {
  const required: (keyof PackageWriteBody)[] = [
    'slug', 'nameAr', 'descriptionAr', 'price', 'durationMinutes', 'featured', 'active', 'sortOrder', 'serviceIds',
  ];
  return required.filter((k) => body[k] === null).map((field) => ({ field, errors: ['isNotEmpty'] }));
}

/** D2: when set, originalPrice must be strictly greater than price. */
export function isOriginalPriceValid(price: number, originalPrice: number | null): boolean {
  return originalPrice === null || originalPrice > price;
}

export interface ServiceAvailability {
  id: string;
  active: boolean;
  categoryActive: boolean;
}

/** Ids of services that are inactive or in an inactive category, in the given order. */
export function unavailableServiceIds(services: ServiceAvailability[]): string[] {
  return services.filter((s) => !s.active || !s.categoryActive).map((s) => s.id);
}

/**
 * Q1/Q3: check availability only when activating (created active, or inactive -> active), or when the service list
 * changes on a package that ends up active. Editing other fields of a hidden active package stays allowed.
 */
export function needsAvailabilityCheck(input: { wasActive: boolean; willBeActive: boolean; servicesChanged: boolean }): boolean {
  if (!input.willBeActive) return false;
  return !input.wasActive || input.servicesChanged;
}

/** Backend `optionalText`: undefined = keep, null / '' / whitespace = clear. */
export function optionalText(value: string | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return value.trim() || null;
}
