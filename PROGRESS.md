# PROGRESS (frontend)

The project-wide status and backlog live in `../backend/PROGRESS.md`. This file tracks frontend-only slices.

## W0: CLOSED (2026-11-18)
- **Branch hours editor:** verified by Mohamed's manual click-test on 2026-11-18 (passed).
- **Claude's browser verification: blocked.** `preview_start` with name `frontend` failed with: `No .claude/launch.json found. Create F:\let's-relax-—-سبا-منزلي-فاخر-للسيدات\.claude\launch.json …`. The browser tool resolves its config from the old Arabic-named folder, not `F:\relax`, and that folder must not be written to. Earlier attempts to open `http://localhost:3000` and `http://127.0.0.1:3000` directly were also refused. No workaround was attempted.

## W1 Slice 5B: CLOSED (2026-11-19)
Admin package management is done across Steps 1–4: backend `6035782`; frontend `c76510f`, `42ac3d4` and the Step 4 fix.

## W1 Slice 5B, Step 4: integration verification (2026-11-19)
- **Fix:** `useSaveService` and `useSaveServiceCategory` now also refresh `['packages']`.
  - Before: after stopping a service or category on the admin services page, the package tab kept showing "ظاهرة في المتجر" with no stopped mark until a reload. The backend already hid the package correctly.
  - Found by the end-to-end browser run below (failed before the fix, passes after).
- **End-to-end headless Chrome run against the real API (12/12):**
  - Admin flows through the UI: create; edit (name and service order); reorder (only the two fixtures swap); refused activation with an Arabic toast; valid activation.
  - Q1: stopping the included service through the service form hides the package (admin badge, public list, public detail 404) without deactivating it.
  - Storefront as a visitor.
- **Fixture:** `zz-step4-package` was created through the UI and left inactive. Cleanup restores the order and `zz-smoke-service`'s state.
- **Known:** each `npm run test:smoke` run moves `updated_at` on every category row through the Slice 4 category-reorder check; their values are unchanged.

## W1 Slice 5B, Step 3: admin package management UI (2026-11-19)
- **Where:** the "باقات السبا" tab of "الخدمات والباقات" (`src/pages/admin/AdminServicesPage.tsx`), plus a header button "إضافة باقة".
- **`PackagesPanel.tsx`** lists every package, inactive ones included:
  - visibility badge: "غير نشطة", "مخفية: تحتوي خدمة غير متاحة" or "ظاهرة في المتجر"; also featured and badge text;
  - slug and duration, and service chips that mark a stopped service or a stopped category;
  - price, original price and savings, plus the services' total for information;
  - a quick active switch (a backend refusal shows as an Arabic toast) and up/down ordering with an explicit save/undo bar;
  - loading, error and empty states. There is no delete.
- **`PackageFormModal.tsx`** creates and edits a package:
  - all fields; an ordered services picker (search, add/remove, up/down) with status badges; informational totals;
  - a discard-changes prompt; edits send only the changed fields;
  - API errors are mapped back onto their fields.
- **`packageForm.ts`** (pure): form ↔ input/patch conversion, client validation built on `packageRules.ts` (Q1/Q3 included) and error mapping.
- **Tests:**
  - `npm run test:package-form`: 11/11. `test:packages-data`: 23/23. `tsc` and `build` both pass.
  - A headless Chrome run against the real API passed 14/14 at desktop and 375 px. It saved nothing and left seeded rows unchanged, `updated_at` included.
- **Known:**
  - At 375 px the existing admin TopBar search makes every admin page 543 px wide. This was not changed.
  - A real create, edit save or reorder was not clicked through in the browser; the data-layer tests cover them.

## W1 Slice 5B, Step 2: package data layer and mock parity (2026-11-19)
- **API** (`src/lib/api.ts`), each working against the real API and the mock:
  - `createPackage(input)` → `POST /packages`.
  - `updatePackage(id, patch)` → `PATCH /packages/:id` (any subset; `serviceIds` replaces the ordered list).
  - `reorderPackages(ids)` → `PUT /packages/order`.
  - Types `PackageInput` and `PackagePatch`. All responses go through `fromApiPackage` (admin shape).
- **Hooks** (`src/hooks/useServices.ts`): `useSavePackage()` (create when no id, otherwise patch) and `useReorderPackages()`. Both refresh `['packages']`, which the admin list and visitor pages share.
- **Rules** (`src/components/feature/packages/packageRules.ts`, pure): mirrors the backend DTO validation (same field names and constraint codes) and `package-rules.ts` (D2 original price > price; D3 at least 2 unique existing services; Q1/Q3 activation checks; `optionalText`).
- **Mock behaviour**, in the same order as the backend:
  1. Field validation → `VALIDATION_FAILED` with `details.fields`.
  2. PATCH: `null` on required fields → `isNotEmpty`.
  3. Not found → `PACKAGE_NOT_FOUND` (404).
  4. Slug taken → `PACKAGE_SLUG_TAKEN` (409; on create, checked after services/activation).
  5. D2 on the final values → `PACKAGE_ORIGINAL_PRICE_INVALID`.
  6. D3 → `PACKAGE_MIN_SERVICES` / `PACKAGE_SERVICE_NOT_FOUND` (listing `missingServiceIds`).
  7. Activation → `PACKAGE_HAS_INACTIVE_SERVICES` (listing `unavailableServiceIds`).
  - Reorder needs the exact id set (`PACKAGE_ORDER_MISMATCH`) and writes only changed positions. Text is trimmed; `null`/'' clears optional text.
  - Mock packages without `sortOrder` get their current position once. No delete function exists.
- **Tests:** `npm run test:packages-data` (`scripts/test-packages-data.mjs`; no test framework or dependency; loads `src/lib/api.ts` through the project's Vite):
  - **Mock: 14/14.**
  - **Real API: 9/9**, run with `ADMIN_EMAIL`/`ADMIN_PASSWORD` set and the backend running. It edits only `zz-smoke-package` (restored in `finally`) and sends only creates the backend must refuse. A read-only DB snapshot showed seeded package, link and service rows identical including `updated_at`; the fixture was restored; the package count stayed at 4.
  - Without credentials or a reachable backend, the real-API suite is skipped and reported as such.
- **Not changed:** UI, pages, cart, booking, orders, backend. **Not verified:** browser (no UI in this step).

## W1 Slice 5A: packages read path (2026-11-18)
- **`api.getPackages()`:**
  - Real API: reads `GET /api/v1/packages` and maps it with `fromApiPackage` (missing English name → '', like services). Anonymous callers get visitor-visible packages only; an admin token gets all packages with admin fields.
  - Mock: returns all packages through `mockPackageView` (`components/feature/packages/packages.ts`), matching the admin API shape: service names read from the current mock services (D6), `savings` derived (D2), plus `services[]`, totals and `hasUnavailableServices` worked out from mock services and categories (D1).
- **Visitor rule in both modes:** the new `usePublicPackages()` hook keeps only active packages with all services available (`isPackageVisibleToVisitors`). `PackagesPage`, `PackageDetailPage` and `HomePage` use it. This also covers an admin browsing the storefront with a token. Admin screens and the order modal keep `usePackages()` (all packages).
- **D2:** `SpaPackage.originalPrice` is now optional. The struck-through original price and the savings line render only when present / greater than 0. Same look for the seeded packages, which all have an original price.
- **Admin packages tab:** still read-only (writes are S5B). Its status badge now also shows "مخفية: تحتوي خدمة غير متاحة" for active packages hidden by an unavailable service.
- **Not changed:** the cart, the order modal, mock order creation and pricing, and `src/data/packages.ts`.
- **Intentional visible change:** pkg-1's third service now shows the current `srv-8` name, "مساج لافندر استرخائي", instead of the stale "لمسة عطرية باللافندر".
- **Verified:**
  - `npx tsc --noEmit` and `npm run build` (exit 0).
  - A scratchpad script loaded the real `src/lib/api.ts` through the project's Vite:
    - **Mock mode: 7/7.** Consumer contract, `pkg-1` order/names/savings/badge, all 3 visible initially, deactivating `srv-8` hides `pkg-1` from visitors only, inactive package and inactive-category cases hidden, optional original price.
    - **Real-API mode against the running backend: 4/4.** Anonymous list is visitor-visible only, has no admin fields, keeps the consumer contract, preserves ids and order.
- **Not verified:** clicking through in a browser (the tool is blocked, see W0).

## W1 Slice 4: service category management (2026-11-18)
- **AdminServicesPage** has a new **"التصنيفات"** tab (`CategoriesPanel`), between services and packages:
  - Lists all categories, inactive included (dimmed, "غير مفعّل" badge), each with its slug and "N مفعّلة من M خدمات".
  - A quick activate/deactivate switch per row. It is disabled while a toggle is saving. A refusal shows the Arabic `CATEGORY_HAS_ACTIVE_SERVICES` message.
  - Up/down ordering with an explicit "حفظ الترتيب" / "تراجع" bar, so nothing is saved by accident and repeated saves are blocked.
  - "الخدمات" opens the services tab filtered to that category, which lets admins inspect services in inactive categories too.
  - "تعديل" opens `CategoryFormModal`.
- **CategoryFormModal** (add and edit):
  - Arabic name (required), English name (optional), slug (kebab hint), active switch. When the category has active services, the switch explains it cannot be deactivated yet.
  - Client checks and API codes give Arabic field messages: `VALIDATION_FAILED`, `CATEGORY_SLUG_TAKEN` on the slug, `CATEGORY_HAS_ACTIVE_SERVICES` on the switch.
  - Only changed fields are sent. Loading state, Arabic toasts, discard confirmation, and the categories and services lists refresh after saving.
  - **Not included:** descriptions (no schema columns) and images (a separate media slice).
- **Service form:** a `CATEGORY_INACTIVE` error (an active service in an inactive category) is shown on the category field.
- **Data layer:**
  - `api.createServiceCategory`, `api.updateServiceCategory` and `api.reorderServiceCategories` work against the real API and the mock. Hooks: `useSaveServiceCategory` and `useReorderServiceCategories`.
  - The mock now stores `serviceCategories` in the localStorage db. It is derived from the mock services with the backend seed slugs and English names; older saved states derive it from their saved services. The mock applies the same rules as the API: slug unique, refuse deactivation with active services, refuse an active service in an inactive category, full-list reorder. Renaming a category updates the name shown on its services; the link is kept by id.
- **Storefront:** unchanged. It reads `/services`, which now also hides services in inactive categories. The service filters on the public pages and in admin still group by the service's category name.
- **Verified:**
  - `npx tsc --noEmit` and `npm run build` (exit 0).
  - **Mock-mode check: 11 passed, 0 failed.** A scratchpad script loaded the real `src/lib/api.ts` through the project's own Vite (`ssrLoadModule`), with an in-memory localStorage and the real-API flag off. It covered: category helpers (validation messages, patch diff, ordering), seeded categories and counts, create and duplicate slug, refused deactivation with no service changes, deactivating an empty category, `CATEGORY_INACTIVE` for an active service, rename propagation without reassignment, reorder and mismatch, unknown id, and an S3B add-on regression.
  - The backend smoke test covers the real API (40/40).
- **Not verified:** clicking through in a browser (the tool is blocked, see W0).

## W1 Slice 3B: add-ons management (2026-11-18)
- **ServiceFormModal** has a new "الإضافات الاختيارية" section (`AddonsEditor`). For each add-on:
  - Arabic name and description (required); English name and description (optional).
  - Price in SAR, VAT-inclusive, max 2 decimals; extra minutes 0–600.
  - Move up/down to change the order.
  - Saved add-ons have an active switch and are **never deleted**. Unsaved new rows can be removed.
  - Inactive add-ons stay visible, dimmed, with a "غير مفعّلة" badge; new rows show "جديدة".
- **Loading:** when editing, existing add-ons load from `GET /services/:id/addons` (inactive included) and the section shows a skeleton meanwhile. If loading fails, the section is locked and **add-on changes are not sent**, so data the admin never saw can't be overwritten.
- **Saving:** one save button stores the service, then benefits/includes, then add-ons (`syncAddons.ts`: create → patch changed fields only → full order if it changed).
  - Loading state on the button; repeated submits are ignored.
  - Arabic messages per field, from client checks and from API codes (an API validation error is shown on the add-on row that caused it).
  - Arabic toasts. The services and add-ons queries refresh afterwards. Add-on edits count as unsaved changes.
  - **Partial failure:** the service is kept, created ids are remembered, and saving again retries without duplicates.
- **Mock mode:** `api.getServiceAddonsAdmin`, `createServiceAddon`, `updateServiceAddon` and `reorderServiceAddons` use a per-service `addonItems` list, derived once from the mock `addons`. The public `addons` list (active only, in order, mock shape) is kept in sync, so the storefront, booking page and mock orders see the same add-ons.
- **Storefront unchanged:** `ServiceDetailPage` and `BookingPage` show `service.addons`, which the API (and mock) return as active add-ons only, with Arabic names and prices.
- **Verified:**
  - `npx tsc --noEmit` and `npm run build` (exit 0).
  - A throwaway script checked the add-on logic: inactive rows kept and sorted, order change detected, only changed fields patched (including reactivation), input normalisation, Arabic validation messages, API code mapping.
  - The backend endpoints are covered by the backend smoke test (35/35).
- **Not verified:** clicking through in a browser (the tool is blocked, see W0). The mock-mode api functions were not run in isolation, because `api.ts` depends on Vite and the browser.

## W1 Slice 3A: benefits & includes management (2026-11-18)
- **ServiceFormModal** has two new sections built from the new `HighlightsEditor`: "الفوائد والمزايا" (BENEFIT) and "محتويات التجهيز المنزلي" (INCLUDE). For each item:
  - Arabic text (required, max 300 characters) and English text (optional).
  - Move up/down to change the display order.
  - Saved items have an active switch: deactivating hides them from the storefront, and they are **never deleted**. New unsaved rows can be removed.
  - Inactive items stay listed, dimmed, with a "غير مفعّل" badge.
- **Saving:** the service fields are saved first, then `syncServiceHighlights` creates new rows, patches changed rows and sends the full order for a kind when it changed (`syncHighlights.ts`).
  - The save button shows a loading state and repeated submits are ignored.
  - Toasts are in Arabic, and the services list refreshes afterwards. Any change to an item counts as unsaved for the discard confirmation.
  - **Partial failure:** the service is kept, created ids are remembered, and saving again retries only what is left. A new service is never created twice.
- **Language:**
  - `localizedHighlights(service, kind, locale)` in `highlights.ts`: Arabic shows `textAr`; English shows `textEn` when non-empty, otherwise `textAr`. Inactive items are excluded and order follows `sortOrder`.
  - Used by `ServiceDetailPage` (storefront) and the admin service detail modal. Those are the only places that display benefits/includes.
  - The locale comes from the existing `uiStore.locale` (`'ar' | 'en'`, default `'ar'`). **No UI sets it to `'en'` today** (`toggleLocale` exists but no switcher calls it), so the English path is wired but dormant until a language switcher ships.
- **Data layer:**
  - `api.createServiceHighlight`, `api.updateServiceHighlight` and `api.reorderServiceHighlights` work against the real API and the mock. In the mock, a service's `highlights` list is derived once from `benefits`/`includes`, and those Arabic arrays are kept in sync.
  - `SpaService.highlights?` added, plus the `ServiceHighlight` type and new error messages (`HIGHLIGHT_NOT_FOUND`, `HIGHLIGHT_ORDER_MISMATCH`).
- **Verified:**
  - `npx tsc --noEmit` and `npm run build` (exit 0).
  - A throwaway script checked the language logic: Arabic, English, empty/null English falling back to Arabic, inactive excluded, order respected, mock-derived fallback.
  - The backend endpoints the editor calls are covered by the backend smoke test (29/29).
- **Not verified:** clicking through in a browser (the tool is blocked, see W0). The form's save sequence against the real API has not run end to end in a browser.

## W1 Slice 2: service add/edit forms (2026-11-18)
- **AdminServicesPage:**
  - An "إضافة خدمة" button opens the new `ServiceFormModal`; "تعديل الخدمة" in the detail modal opens it prefilled. The modal lives in `src/components/feature/services/`, following the feature-folder convention.
  - Fields:
    - Arabic name (required) and English name.
    - Slug (manual, kebab-case hint).
    - Category (`Select` fed by `GET /service-categories`).
    - Price and price-before-discount. An empty price-before-discount sends `null`, which removes the strike-through.
    - Duration (5–600 minutes) and display order (optional).
    - Short and full descriptions in Arabic and English (full ones in a `Textarea`).
    - Accent colour as a hex input with a swatch preview.
    - Popular and active switches.
  - Client-side checks run first. API errors map to Arabic per-field messages: `VALIDATION_FAILED` details, `SERVICE_SLUG_TAKEN` on the slug, `CATEGORY_NOT_FOUND` on the category.
  - Success and error toasts; the list refreshes after saving; leaving with unsaved changes asks for confirmation.
  - Inactive services now show a "غير نشطة" badge, since admins also see them.
- **Data layer:**
  - `api.getServiceCategories`, `api.createService` and `api.updateService` work against the real API and the mock. In the mock, categories are derived from the mock services, with the Arabic name as the id.
  - New hooks `useServiceCategories` and `useSaveService`.
  - `SpaService` gains optional `shortDescriptionEn`, `descriptionEn` and `sortOrder`; new type `ServiceCategory`.
- **Still read-only:** benefits, includes and add-ons, shown in the detail view.
- **Verified:** `npx tsc --noEmit` and `npm run build` (exit 0).
- **Not verified:** clicking through in a browser (the tool is blocked, see W0).

## W1 Slice 1: services catalog read path (2026-11-18)
- With `VITE_USE_REAL_API=true`, `api.getServices()` reads `GET /api/v1/services` through `fromApiService` (missing English name → ''). The mock path is unchanged.
- `getServices` is the only services read method: there is no detail method, since detail pages find the service by slug in the list. `ServicesPage`, `ServiceDetailPage`, `BookingPage` and `AdminServicesPage` all use it.
- `SpaService` gains only the optional `categoryId` and `categoryEn` fields. The `addons`, `benefits` and `includes` shapes are unchanged.
- Nothing about the catalog is editable yet: no service, add-on or category forms in this slice.
- **Verified:** `npx tsc --noEmit` (exit 0) and `npm run build` (exit 0). The backend smoke test confirms the API list deep-equals the mock data for all 8 services.
- **Not verified:** clicking through in a browser (the tool is blocked, see W0).
- **Known effect:** when an admin token is present (admin logged in, same browser), the storefront pages also list inactive services, because the API returns them to admins. Today that is only the test service `zz-smoke-service`.

## Done
### Structured branch business hours (2026-11-18)
- `src/components/feature/branches/BusinessHoursEditor.tsx` + `businessHours.ts` replace the two free-text hours inputs in the branch add/edit modals.
- **Editor:** each day Sat..Fri has an open/closed switch plus from/to times in 30-minute steps. A top-level "تحديد ساعات العمل" switch turns hours off, which saves `null` for both strings. One button copies the first open day's hours to the other open days. A live Arabic + English preview sits under the grid.
- **Defaults** for a new branch: Sat–Thu 9:00 AM–11:00 PM, Friday closed.
- **Validation:** an open day must close strictly after it opens (same day only, no overnight). The error shows under that day's row and blocks saving.
- **Hours strings are now standardized.** Both strings are always generated, never typed:
  - Arabic: `السبت - الخميس: 9:00 ص - 11:00 م، الجمعة: مغلق`
  - English: `Sat - Thu: 9:00 AM - 11:00 PM, Fri: Closed`
  - The grammar is documented in `businessHours.ts`. Existing seed/mock strings parse into the editor, and days a string doesn't mention count as closed. Unrecognised text shows as "النص الحالي: …" and is replaced on save.
- A later availability slice can parse these strings (`parseHoursSummary`) into structured storage, such as a per-branch weekly hours table.

**Verified:**
- `npx tsc --noEmit` (exit 0) and `npm run build` (exit 0).
- A throwaway script checked the hours logic: formatting, parsing every seed string, round trips, validation, and worst-case length (190/180 characters, under the API limit of 200).
- Sending the exact "hours off" payload to the real API saved `null` (PATCH 200); the original text was then restored.

**Click-through:** done by Mohamed on 2026-11-18 (passed). Claude could not do it (see W0 above).
