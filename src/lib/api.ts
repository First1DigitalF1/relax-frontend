import { SEED_BOOKINGS, SEED_ORDERS } from '@/src/data/bookings';
import { SEED_BRANCHES, SEED_CITIES } from '@/src/data/cities';
import {
  SEED_BANNERS,
  SEED_BLOG_POSTS,
  SEED_CMS_PAGES,
  SEED_FAQS,
  SEED_HOME_SECTIONS,
  SEED_THEME_CONFIG,
} from '@/src/data/cms';
import {
  SEED_COUPONS,
  SEED_LOYALTY_LOG,
  SEED_MESSAGE_SEQUENCES,
  SEED_META_PRICING,
  SEED_PROMOTIONS,
  SEED_WHATSAPP_CAMPAIGNS,
  SEED_WHATSAPP_CONFIG,
} from '@/src/data/marketing';
import {
  SEED_BILLING_STATE,
  SEED_BLOCKED_TIMES,
  SEED_CHANGELOG,
  SEED_FEATURE_SUGGESTIONS,
  SEED_GALLERY_IMAGES,
  SEED_INBOX,
  SEED_MOBILE_APP_CONFIG,
  SEED_NOTIFICATIONS,
  SEED_OFFICIAL_HOLIDAYS,
  SEED_ONBOARDING,
  SEED_ROLES,
  SEED_SETTINGS,
  SEED_TICKETS,
  SEED_TRACKING_PIXELS,
} from '@/src/data/operations';
import { SEED_PACKAGES } from '@/src/data/packages';
import { SEED_REVIEWS } from '@/src/data/reviews';
import { SEED_SERVICES } from '@/src/data/services';
import { SEED_CLIENTS, SEED_DRIVERS, SEED_STAFF } from '@/src/data/users';
import { getClientSegment } from '@/src/lib/constants';
import { ApiError, http, USE_REAL_API } from '@/src/lib/http';
import { storefrontCouponDiscount } from '@/src/lib/orderTotals';
import { serviceHighlights } from '@/src/components/feature/services/highlights';
import { mockPackageView } from '@/src/components/feature/packages/packages';
import {
  isOriginalPriceValid,
  MIN_PACKAGE_SERVICES,
  needsAvailabilityCheck,
  nullRequiredFields,
  optionalText,
  unavailableServiceIds,
  validatePackageFields,
  type ServiceAvailability,
} from '@/src/components/feature/packages/packageRules';
import { createId, sleep } from '@/src/lib/utils';
import type {
  BookingsFilterParams,
  ClientsFilterParams,
  OrderAssignedRangeFilter,
  OrdersFilterParams,
  PaginatedResult,
  SearchResultGroup,
} from '@/src/types/api';
import {
  SEED_COMMISSION_PAYOUTS,
  SEED_COMMISSION_RULES,
  SEED_COURIER_MISSIONS,
  SEED_EXPENSES,
  SEED_INVENTORY_ITEMS,
  SEED_MARKETPLACE_ADDONS,
  SEED_POS_PRODUCTS,
  SEED_POS_RECEIPTS,
  SEED_PURCHASE_ORDERS,
  SEED_SMART_LOCK_LOGS,
  SEED_SMART_LOCKS,
  SEED_SUPPLIERS,
  SEED_WARRANTY_CLAIMS,
} from '@/src/data/addons';
import type {
  AddonStatus,
  BannerItem,
  BillingPaymentMethod,
  BillingState,
  BlockedTime,
  BlogPost,
  Booking,
  BookingStatus,
  Branch,
  ChangelogEntry,
  City,
  Client,
  ClientAddress,
  ClientDocument,
  ClientNote,
  CmsPage,
  CommissionTierRule,
  Coupon,
  CourierMission,
  CourierMissionStatus,
  DeliveryDriver,
  ExpenseCategory,
  ExpenseEntry,
  FaqItem,
  FeatureSuggestion,
  HomeSection,
  InboxConversation,
  InventoryItem,
  LoyaltyTransaction,
  MarketplaceAddon,
  MessageSequence,
  MetaMessagingRate,
  MobileAppConfig,
  NotificationTemplate,
  OfficialHoliday,
  OnboardingTask,
  Order,
  OrderDocument,
  OrderItem,
  OrderNote,
  OrderPayment,
  OrderStatus,
  PaymentMethod,
  PosOrderReceipt,
  PosReceiptLine,
  PosRetailProduct,
  Promotion,
  PurchaseOrder,
  PurchaseOrderStatus,
  Review,
  RolePermission,
  SmartLockAccessLog,
  SmartLockDevice,
  ServiceAddonAdmin,
  ServiceCategory,
  ServiceHighlight,
  ServiceHighlightKind,
  SpaPackage,
  SpaService,
  StaffCommissionPayout,
  StaffMember,
  StoreSettings,
  StoreThemeConfig,
  SubscriptionPlanId,
  Supplier,
  SupportTicket,
  TrackingPixelConfig,
  WarrantyClaim,
  WarrantyClaimStatus,
  WhatsAppAudienceSegment,
  WhatsAppBusinessConfig,
  WhatsAppCampaign,
} from '@/src/types/domain';

export interface CreateOrderLineInput {
  itemType: 'SERVICE' | 'PACKAGE' | 'ADDON';
  itemId: string;
  name: string;
  staffId?: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  durationMinutes?: number;
  addonNames?: string[];
}

/**
 * S3 (D1/D2): orders can only be created in mock mode. In real-API mode there is no backend order API yet (W4), so
 * customer checkout and admin order entry are blocked; `createOrder` refuses with ORDERS_NOT_AVAILABLE as a backstop.
 */
export const ORDER_CREATION_AVAILABLE = !USE_REAL_API;

export interface DomainAvailabilityOption {
  domain: string;
  tld: string;
  available: boolean;
  priceSar: number;
  recommended?: boolean;
}

interface DatabaseState {
  bookings: Booking[];
  orders: Order[];
  clients: Client[];
  staff: StaffMember[];
  drivers: DeliveryDriver[];
  cities: City[];
  branches: Branch[];
  services: SpaService[];
  /** Mock service categories (W1 S4). */
  serviceCategories: ServiceCategory[];
  packages: SpaPackage[];
  reviews: Review[];
  coupons: Coupon[];
  promotions: Promotion[];
  loyaltyLog: LoyaltyTransaction[];
  blockedTimes: BlockedTime[];
  tickets: SupportTicket[];
  roles: RolePermission[];
  notifications: NotificationTemplate[];
  settings: StoreSettings;
  inbox: InboxConversation[];
  onboarding: OnboardingTask[];
  cmsPages: CmsPage[];
  faqs: FaqItem[];
  banners: BannerItem[];
  themeConfig: StoreThemeConfig;
  homeSections: HomeSection[];
  whatsappConfig: WhatsAppBusinessConfig;
  whatsappCampaigns: WhatsAppCampaign[];
  messageSequences: MessageSequence[];
  blogPosts: BlogPost[];
  officialHolidays: OfficialHoliday[];
  changelog: ChangelogEntry[];
  featureSuggestions: FeatureSuggestion[];
  trackingPixels: TrackingPixelConfig[];
  billingState: BillingState;
  mobileAppConfig: MobileAppConfig;
  marketplaceAddons: MarketplaceAddon[];
  posProducts: PosRetailProduct[];
  posReceipts: PosOrderReceipt[];
  inventoryItems: InventoryItem[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  expenses: ExpenseEntry[];
  courierMissions: CourierMission[];
  warrantyClaims: WarrantyClaim[];
  smartLocks: SmartLockDevice[];
  smartLockLogs: SmartLockAccessLog[];
  commissionRules: CommissionTierRule[];
  commissionPayouts: StaffCommissionPayout[];
}

const STORAGE_KEY = 'lets_relax_saas_db_v1';

function createInitialState(): DatabaseState {
  return {
    bookings: structuredClone(SEED_BOOKINGS),
    orders: structuredClone(SEED_ORDERS),
    clients: structuredClone(SEED_CLIENTS),
    staff: structuredClone(SEED_STAFF),
    drivers: structuredClone(SEED_DRIVERS),
    cities: structuredClone(SEED_CITIES),
    branches: structuredClone(SEED_BRANCHES),
    services: structuredClone(SEED_SERVICES),
    serviceCategories: initialMockCategories(SEED_SERVICES),
    packages: structuredClone(SEED_PACKAGES),
    reviews: structuredClone(SEED_REVIEWS),
    coupons: structuredClone(SEED_COUPONS),
    promotions: structuredClone(SEED_PROMOTIONS),
    loyaltyLog: structuredClone(SEED_LOYALTY_LOG),
    blockedTimes: structuredClone(SEED_BLOCKED_TIMES),
    tickets: structuredClone(SEED_TICKETS),
    roles: structuredClone(SEED_ROLES),
    notifications: structuredClone(SEED_NOTIFICATIONS),
    settings: structuredClone(SEED_SETTINGS),
    inbox: structuredClone(SEED_INBOX),
    onboarding: structuredClone(SEED_ONBOARDING),
    cmsPages: structuredClone(SEED_CMS_PAGES),
    faqs: structuredClone(SEED_FAQS),
    banners: structuredClone(SEED_BANNERS),
    themeConfig: structuredClone(SEED_THEME_CONFIG),
    homeSections: structuredClone(SEED_HOME_SECTIONS),
    whatsappConfig: structuredClone(SEED_WHATSAPP_CONFIG),
    whatsappCampaigns: structuredClone(SEED_WHATSAPP_CAMPAIGNS),
    messageSequences: structuredClone(SEED_MESSAGE_SEQUENCES),
    blogPosts: structuredClone(SEED_BLOG_POSTS),
    officialHolidays: structuredClone(SEED_OFFICIAL_HOLIDAYS),
    changelog: structuredClone(SEED_CHANGELOG),
    featureSuggestions: structuredClone(SEED_FEATURE_SUGGESTIONS),
    trackingPixels: structuredClone(SEED_TRACKING_PIXELS),
    billingState: structuredClone(SEED_BILLING_STATE),
    mobileAppConfig: structuredClone(SEED_MOBILE_APP_CONFIG),
    marketplaceAddons: structuredClone(SEED_MARKETPLACE_ADDONS),
    posProducts: structuredClone(SEED_POS_PRODUCTS),
    posReceipts: structuredClone(SEED_POS_RECEIPTS),
    inventoryItems: structuredClone(SEED_INVENTORY_ITEMS),
    suppliers: structuredClone(SEED_SUPPLIERS),
    purchaseOrders: structuredClone(SEED_PURCHASE_ORDERS),
    expenses: structuredClone(SEED_EXPENSES),
    courierMissions: structuredClone(SEED_COURIER_MISSIONS),
    warrantyClaims: structuredClone(SEED_WARRANTY_CLAIMS),
    smartLocks: structuredClone(SEED_SMART_LOCKS),
    smartLockLogs: structuredClone(SEED_SMART_LOCK_LOGS),
    commissionRules: structuredClone(SEED_COMMISSION_RULES),
    commissionPayouts: structuredClone(SEED_COMMISSION_PAYOUTS),
  };
}

function loadState(): DatabaseState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialState();
    }
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      Array.isArray(parsed.bookings) &&
      Array.isArray(parsed.orders)
    ) {
      const initial = createInitialState();
      const seedBookingById = new Map(SEED_BOOKINGS.map((b) => [b.id, b]));
      const seedOrderById = new Map(SEED_ORDERS.map((o) => [o.id, o]));
      const mergedBookings: Booking[] = parsed.bookings.map((bk: Booking) => {
        if (typeof bk.locationSent === 'boolean') return bk;
        const seedMatch = seedBookingById.get(bk.id);
        return {
          ...bk,
          locationSent: seedMatch ? seedMatch.locationSent : Boolean(bk.address && bk.address.trim().length > 0),
          locationUrl: bk.locationUrl ?? seedMatch?.locationUrl,
        };
      });
      const mergedOrders: Order[] = parsed.orders.map((ord: Order) => {
        if (ord.assignedAt !== undefined || ord.status === 'PENDING') return ord;
        const seedMatch = seedOrderById.get(ord.id);
        return {
          ...ord,
          assignedAt: seedMatch ? seedMatch.assignedAt : ord.createdAt,
        };
      });
      const existingClients: Client[] = Array.isArray(parsed.clients)
        ? parsed.clients
        : initial.clients;
      const existingClientIds = new Set(existingClients.map((c) => c.id));
      const missingSeedClients = SEED_CLIENTS.filter((sc) => !existingClientIds.has(sc.id));
      const mergedClients = [...existingClients, ...structuredClone(missingSeedClients)];

      const existingStaff: StaffMember[] = Array.isArray(parsed.staff)
        ? parsed.staff
        : initial.staff;
      const existingStaffIds = new Set(existingStaff.map((s) => s.id));
      const missingSeedStaff = SEED_STAFF.filter((ss) => !existingStaffIds.has(ss.id));
      const mergedStaff = [...existingStaff, ...structuredClone(missingSeedStaff)];

      const existingReviews: Review[] = Array.isArray(parsed.reviews)
        ? parsed.reviews.map((r: Review) => ({
            ...r,
            reviewType: r.reviewType ?? 'ORDER',
          }))
        : initial.reviews;
      const existingReviewIds = new Set(existingReviews.map((r) => r.id));
      const missingSeedReviews = SEED_REVIEWS.filter((sr) => !existingReviewIds.has(sr.id));
      const mergedReviews = [...existingReviews, ...structuredClone(missingSeedReviews)];

      const mergedSettings: StoreSettings = {
        ...initial.settings,
        ...(parsed.settings ?? {}),
        galleryImages:
          parsed.settings && Array.isArray(parsed.settings.galleryImages)
            ? parsed.settings.galleryImages
            : structuredClone(SEED_GALLERY_IMAGES),
      };

      return {
        ...initial,
        ...parsed,
        settings: mergedSettings,
        bookings: mergedBookings,
        orders: mergedOrders,
        clients: mergedClients,
        staff: mergedStaff,
        reviews: mergedReviews,
        // Older saved states have no categories yet: derive them from the saved services.
        serviceCategories: Array.isArray(parsed.serviceCategories)
          ? parsed.serviceCategories
          : initialMockCategories(Array.isArray(parsed.services) ? parsed.services : initial.services),
        themeConfig:
          parsed.themeConfig && typeof parsed.themeConfig === 'object'
            ? { ...initial.themeConfig, ...parsed.themeConfig }
            : initial.themeConfig,
        homeSections:
          Array.isArray(parsed.homeSections) && parsed.homeSections.length > 0
            ? parsed.homeSections
            : initial.homeSections,
        whatsappConfig:
          parsed.whatsappConfig && typeof parsed.whatsappConfig === 'object'
            ? { ...initial.whatsappConfig, ...parsed.whatsappConfig }
            : initial.whatsappConfig,
        whatsappCampaigns:
          Array.isArray(parsed.whatsappCampaigns) && parsed.whatsappCampaigns.length > 0
            ? parsed.whatsappCampaigns
            : initial.whatsappCampaigns,
        messageSequences:
          Array.isArray(parsed.messageSequences) && parsed.messageSequences.length > 0
            ? parsed.messageSequences
            : initial.messageSequences,
        blogPosts:
          Array.isArray(parsed.blogPosts) && parsed.blogPosts.length > 0
            ? parsed.blogPosts
            : initial.blogPosts,
        officialHolidays:
          Array.isArray(parsed.officialHolidays) && parsed.officialHolidays.length > 0
            ? parsed.officialHolidays
            : initial.officialHolidays,
        changelog:
          Array.isArray(parsed.changelog) && parsed.changelog.length > 0
            ? parsed.changelog
            : initial.changelog,
        featureSuggestions:
          Array.isArray(parsed.featureSuggestions) && parsed.featureSuggestions.length > 0
            ? parsed.featureSuggestions
            : initial.featureSuggestions,
        trackingPixels:
          Array.isArray(parsed.trackingPixels) && parsed.trackingPixels.length > 0
            ? parsed.trackingPixels
            : initial.trackingPixels,
        billingState:
          parsed.billingState && typeof parsed.billingState === 'object'
            ? { ...initial.billingState, ...parsed.billingState }
            : initial.billingState,
        mobileAppConfig:
          parsed.mobileAppConfig && typeof parsed.mobileAppConfig === 'object'
            ? { ...initial.mobileAppConfig, ...parsed.mobileAppConfig }
            : initial.mobileAppConfig,
        marketplaceAddons:
          Array.isArray(parsed.marketplaceAddons) && parsed.marketplaceAddons.length > 0
            ? parsed.marketplaceAddons
            : initial.marketplaceAddons,
        posProducts:
          Array.isArray(parsed.posProducts) && parsed.posProducts.length > 0
            ? parsed.posProducts
            : initial.posProducts,
        posReceipts:
          Array.isArray(parsed.posReceipts) && parsed.posReceipts.length > 0
            ? parsed.posReceipts
            : initial.posReceipts,
        inventoryItems:
          Array.isArray(parsed.inventoryItems) && parsed.inventoryItems.length > 0
            ? parsed.inventoryItems
            : initial.inventoryItems,
        suppliers:
          Array.isArray(parsed.suppliers) && parsed.suppliers.length > 0
            ? parsed.suppliers
            : initial.suppliers,
        purchaseOrders:
          Array.isArray(parsed.purchaseOrders) && parsed.purchaseOrders.length > 0
            ? parsed.purchaseOrders
            : initial.purchaseOrders,
        expenses:
          Array.isArray(parsed.expenses) && parsed.expenses.length > 0
            ? parsed.expenses
            : initial.expenses,
        courierMissions:
          Array.isArray(parsed.courierMissions) && parsed.courierMissions.length > 0
            ? parsed.courierMissions
            : initial.courierMissions,
        warrantyClaims:
          Array.isArray(parsed.warrantyClaims) && parsed.warrantyClaims.length > 0
            ? parsed.warrantyClaims
            : initial.warrantyClaims,
        smartLocks:
          Array.isArray(parsed.smartLocks) && parsed.smartLocks.length > 0
            ? parsed.smartLocks
            : initial.smartLocks,
        smartLockLogs:
          Array.isArray(parsed.smartLockLogs) && parsed.smartLockLogs.length > 0
            ? parsed.smartLockLogs
            : initial.smartLockLogs,
        commissionRules:
          Array.isArray(parsed.commissionRules) && parsed.commissionRules.length > 0
            ? parsed.commissionRules
            : initial.commissionRules,
        commissionPayouts:
          Array.isArray(parsed.commissionPayouts) && parsed.commissionPayouts.length > 0
            ? parsed.commissionPayouts
            : initial.commissionPayouts,
      };
    }
    return createInitialState();
  } catch {
    return createInitialState();
  }
}

let db: DatabaseState = loadState();

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

/** Body for POST/PATCH /cities. `neighborhoods` replaces the full list. */
export interface CityInput {
  nameAr: string;
  nameEn: string;
  deliveryFee: number;
  active: boolean;
  neighborhoods: { nameAr: string; nameEn?: string }[];
}

/** Body for POST/PATCH /branches. Phone in E.164 (+966...). */
export interface BranchInput {
  cityId: string;
  nameAr: string;
  nameEn: string;
  phone: string;
  addressAr: string;
  addressEn: string;
  /** Generated by the business-hours editor; null = no hours (clears them on update). */
  workingHoursSummaryAr: string | null;
  workingHoursSummaryEn: string | null;
  active: boolean;
}

type ApiCity = Omit<City, 'nameEn'> & { nameEn: string | null };

/** English is optional in the DB; keep it empty (not Arabic) so edit forms show the real value. */
function fromApiCity(c: ApiCity): City {
  return { ...c, nameEn: c.nameEn ?? '' };
}

/** Body for POST/PATCH /service-categories. */
export interface ServiceCategoryInput {
  slug: string;
  nameAr: string;
  nameEn: string | null;
  active: boolean;
  sortOrder?: number;
}

/** Body for POST/PATCH /services (service scalars + categoryId only). Prices are SAR, VAT-inclusive. */
export interface ServiceInput {
  slug: string;
  categoryId: string;
  nameAr: string;
  nameEn: string | null;
  shortDescriptionAr: string;
  shortDescriptionEn: string | null;
  descriptionAr: string;
  descriptionEn: string | null;
  price: number;
  /** null removes the strike-through price. */
  originalPrice: number | null;
  durationMinutes: number;
  popular: boolean;
  active: boolean;
  accentColor: string;
  sortOrder?: number;
}

/**
 * Initial mock categories, derived from the mock services. The id is the Arabic name because mock services
 * reference their category by that text (`categoryId ?? category`). Slugs/English names match the backend seed.
 * Runs during module load (via loadState), so it must not depend on module-level consts declared later.
 */
function initialMockCategories(services: SpaService[]): ServiceCategory[] {
  const seed: Record<string, { slug: string; nameEn: string }> = {
    'الحمام الملكي': { slug: 'royal-bath', nameEn: 'Royal Bath' },
    'المساج العلاجي': { slug: 'therapeutic-massage', nameEn: 'Therapeutic Massage' },
    'رعاية الأمومة': { slug: 'maternity-care', nameEn: 'Maternity Care' },
    'العناية بالبشرة': { slug: 'skin-care', nameEn: 'Skin Care' },
    'العلاج العطري': { slug: 'aromatherapy', nameEn: 'Aromatherapy' },
  };
  const names = Array.from(new Set(services.map((s) => s.category)));
  return names.map((name, i) => ({
    id: name,
    slug: seed[name]?.slug ?? `category-${i + 1}`,
    nameAr: name,
    nameEn: seed[name]?.nameEn ?? null,
    sortOrder: i + 1,
    active: true,
  }));
}

/** Mock: which category a service belongs to. */
const mockCategoryIdOf = (s: SpaService) => s.categoryId ?? s.category;

/** Mock categories in display order, with the same service counts the admin API returns. */
function mockServiceCategories(): ServiceCategory[] {
  return [...db.serviceCategories]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => {
      const inCategory = db.services.filter((s) => mockCategoryIdOf(s) === c.id);
      return { ...c, servicesCount: inCategory.length, activeServicesCount: inCategory.filter((s) => s.active).length };
    });
}

function mockCategoryFields(input: Partial<ServiceCategoryInput>, id?: string): Partial<ServiceCategory> {
  const out: Partial<ServiceCategory> = {};
  if (input.slug !== undefined) {
    if (db.serviceCategories.some((c) => c.slug === input.slug && c.id !== id)) throw new ApiError('CATEGORY_SLUG_TAKEN', 409);
    out.slug = input.slug;
  }
  if (input.nameAr !== undefined) out.nameAr = input.nameAr.trim();
  if (input.nameEn !== undefined) out.nameEn = input.nameEn?.trim() || null;
  if (input.sortOrder !== undefined) out.sortOrder = input.sortOrder;
  if (input.active !== undefined) out.active = input.active;
  return out;
}

function mockServiceFields(input: ServiceInput, id?: string): Partial<SpaService> {
  // S6, same rule as the API: the resulting originalPrice (when set) must be greater than price. Checked first, like
  // the API. Omitted = keep the current value on update (none on create); null = remove it.
  const current = id ? db.services.find((s) => s.id === id) : undefined;
  const resultingOriginal = input.originalPrice === undefined ? (current?.originalPrice ?? null) : input.originalPrice;
  if (!isOriginalPriceValid(input.price, resultingOriginal)) throw new ApiError('SERVICE_ORIGINAL_PRICE_INVALID', 400);
  if (db.services.some((s) => s.slug === input.slug && s.id !== id)) throw new ApiError('SERVICE_SLUG_TAKEN', 409);
  const category = db.serviceCategories.find((c) => c.id === input.categoryId);
  if (!category) throw new ApiError('CATEGORY_NOT_FOUND', 400);
  // Same rule as the API: an active service must belong to an active category.
  if (input.active && !category.active) throw new ApiError('CATEGORY_INACTIVE', 400);
  return {
    slug: input.slug,
    category: category.nameAr,
    categoryId: category.id,
    nameAr: input.nameAr.trim(),
    nameEn: input.nameEn?.trim() ?? '',
    shortDescription: input.shortDescriptionAr.trim(),
    shortDescriptionEn: input.shortDescriptionEn?.trim() || null,
    description: input.descriptionAr.trim(),
    descriptionEn: input.descriptionEn?.trim() || null,
    price: Math.round(input.price * 100) / 100,
    ...(input.originalPrice === undefined
      ? {}
      : { originalPrice: input.originalPrice === null ? undefined : Math.round(input.originalPrice * 100) / 100 }),
    durationMinutes: input.durationMinutes,
    popular: input.popular,
    active: input.active,
    accentColor: input.accentColor,
    ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
  };
}

/** Body for POST /services/:id/highlights. */
export interface ServiceHighlightInput {
  kind: ServiceHighlightKind;
  textAr: string;
  textEn: string | null;
  active?: boolean;
}

/** Body for PATCH /services/:id/highlights/:highlightId (kind cannot change). */
export type ServiceHighlightPatch = Partial<Pick<ServiceHighlightInput, 'textAr' | 'textEn' | 'active'>>;

/** Mock: ensure the service has a `highlights` list (derived once from benefits/includes). */
function mockHighlightService(serviceId: string): SpaService {
  const service = db.services.find((s) => s.id === serviceId);
  if (!service) throw new ApiError('SERVICE_NOT_FOUND', 404);
  service.highlights ??= serviceHighlights(service);
  return service;
}

/** Mock: keep the Arabic `benefits` / `includes` arrays equal to the active highlights in order. */
function syncMockHighlightArrays(service: SpaService): void {
  const texts = (kind: ServiceHighlightKind) =>
    service
      .highlights!.filter((h) => h.kind === kind && h.active)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((h) => h.textAr);
  service.benefits = texts('BENEFIT');
  service.includes = texts('INCLUDE');
}

/** Body for POST /services/:id/addons (and full PATCH). Price: SAR, VAT-inclusive, max 2 decimals. */
export interface ServiceAddonInput {
  nameAr: string;
  nameEn: string | null;
  descriptionAr: string;
  descriptionEn: string | null;
  price: number;
  durationMinutes: number;
  active?: boolean;
}

export type ServiceAddonPatch = Partial<ServiceAddonInput>;

/** Mock: full add-on records for a service, derived once from the public `addons` list. */
function mockAddonService(serviceId: string): SpaService & { addonItems: ServiceAddonAdmin[] } {
  const service = db.services.find((s) => s.id === serviceId);
  if (!service) throw new ApiError('SERVICE_NOT_FOUND', 404);
  service.addonItems ??= service.addons.map((a, i) => ({
    id: a.id,
    serviceId,
    nameAr: a.nameAr,
    nameEn: null,
    descriptionAr: a.descriptionAr,
    descriptionEn: null,
    price: a.price,
    durationMinutes: a.durationMinutes,
    sortOrder: i + 1,
    active: true,
  }));
  return service as SpaService & { addonItems: ServiceAddonAdmin[] };
}

/** Mock: keep the public `addons` (active only, in order, mock shape) equal to the admin records. */
function syncMockAddons(service: SpaService & { addonItems: ServiceAddonAdmin[] }): void {
  service.addons = [...service.addonItems]
    .filter((a) => a.active)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((a) => ({ id: a.id, nameAr: a.nameAr, price: a.price, durationMinutes: a.durationMinutes, descriptionAr: a.descriptionAr }));
}

function mockAddonFields(input: ServiceAddonPatch): Partial<ServiceAddonAdmin> {
  const out: Partial<ServiceAddonAdmin> = {};
  if (input.nameAr !== undefined) out.nameAr = input.nameAr.trim();
  if (input.nameEn !== undefined) out.nameEn = input.nameEn?.trim() || null;
  if (input.descriptionAr !== undefined) out.descriptionAr = input.descriptionAr.trim();
  if (input.descriptionEn !== undefined) out.descriptionEn = input.descriptionEn?.trim() || null;
  if (input.price !== undefined) out.price = Math.round(input.price * 100) / 100;
  if (input.durationMinutes !== undefined) out.durationMinutes = input.durationMinutes;
  if (input.active !== undefined) out.active = input.active;
  return out;
}

type ApiPackage = Omit<SpaPackage, 'nameEn'> & { nameEn: string | null };

/** Same convention as services: missing English stays ''. Everything else already matches `SpaPackage`. */
function fromApiPackage(p: ApiPackage): SpaPackage {
  return { ...p, nameEn: p.nameEn ?? '' };
}

/**
 * Body for POST /packages (W1 S5B). Prices are SAR, VAT-inclusive. `serviceIds` is the ordered list of included
 * services (min 2, unique, existing). Optional text fields accept null to clear.
 */
export interface PackageInput {
  slug: string;
  nameAr: string;
  nameEn: string | null;
  descriptionAr: string;
  descriptionEn: string | null;
  badgeAr: string | null;
  badgeEn: string | null;
  price: number;
  /** null = no strike-through price; when set it must be greater than price. */
  originalPrice: number | null;
  durationMinutes: number;
  serviceIds: string[];
  featured: boolean;
  /** Activating requires every included service to be available. */
  active: boolean;
  sortOrder?: number;
}

/** Body for PATCH /packages/:id: any subset; `serviceIds` (when sent) replaces the whole ordered list. */
export type PackagePatch = Partial<PackageInput>;

/** Mock: give packages without a sortOrder (older saved states / seed) their current position, once. */
/** S3: an order line must reference an existing mock service, package or add-on; unknown ids are refused. */
function assertKnownOrderLine(line: CreateOrderLineInput): void {
  if (line.itemType === 'SERVICE' && !db.services.some((s) => s.id === line.itemId)) {
    throw new ApiError('SERVICE_NOT_FOUND', 404, { serviceId: line.itemId });
  }
  if (line.itemType === 'PACKAGE' && !db.packages.some((p) => p.id === line.itemId)) {
    throw new ApiError('PACKAGE_NOT_FOUND', 404, { packageId: line.itemId });
  }
  if (line.itemType === 'ADDON' && !db.services.some((s) => s.addons.some((a) => a.id === line.itemId))) {
    throw new ApiError('ADDON_NOT_FOUND', 400, { addonIds: [line.itemId] });
  }
}

function mockPackagesInOrder(): SpaPackage[] {
  let changed = false;
  db.packages.forEach((p, i) => {
    if (p.sortOrder === undefined) {
      p.sortOrder = i + 1;
      changed = true;
    }
  });
  if (changed) persist();
  return [...db.packages].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
}

/** Mock version of the backend `loadServices`: >= 2 services, all existing; returns availability in order. */
function mockLoadPackageServices(serviceIds: string[]): ServiceAvailability[] {
  if (serviceIds.length < MIN_PACKAGE_SERVICES) {
    throw new ApiError('PACKAGE_MIN_SERVICES', 400, { min: MIN_PACKAGE_SERVICES });
  }
  const missing = serviceIds.filter((id) => !db.services.some((s) => s.id === id));
  if (missing.length > 0) throw new ApiError('PACKAGE_SERVICE_NOT_FOUND', 400, { missingServiceIds: missing });
  return mockPackageServiceAvailability(serviceIds);
}

/** Availability (service active + its category active) of existing mock services, in the given order. */
function mockPackageServiceAvailability(serviceIds: string[]): ServiceAvailability[] {
  const categoryActive = new Map(db.serviceCategories.map((c) => [c.id, c.active]));
  return serviceIds.flatMap((id) => {
    const s = db.services.find((x) => x.id === id);
    return s ? [{ id, active: s.active, categoryActive: categoryActive.get(mockCategoryIdOf(s)) ?? true }] : [];
  });
}

function mockAssertPackageServicesAvailable(services: ServiceAvailability[]): void {
  const unavailable = unavailableServiceIds(services);
  if (unavailable.length > 0) throw new ApiError('PACKAGE_HAS_INACTIVE_SERVICES', 400, { unavailableServiceIds: unavailable });
}

function mockThrowIfInvalid(fields: { field: string; errors: string[] }[]): void {
  if (fields.length > 0) throw new ApiError('VALIDATION_FAILED', 400, { fields });
}

/** Mock admin view of one stored package (same shape as getPackages). */
const mockPackageResult = (p: SpaPackage) => structuredClone(mockPackageView(p, db.services, db.serviceCategories));

type ApiService = Omit<SpaService, 'nameEn'> & { nameEn: string | null };

/** Same idea as fromApiCity: missing English stays empty. Everything else already matches the mock shape. */
function fromApiService(s: ApiService): SpaService {
  return { ...s, nameEn: s.nameEn ?? '' };
}

function mockCityFields(input: CityInput): Omit<City, 'id' | 'branchesCount'> {
  return {
    nameAr: input.nameAr.trim(),
    nameEn: input.nameEn.trim(),
    active: input.active,
    deliveryFee: Math.round(input.deliveryFee * 100) / 100,
    neighborhoods: input.neighborhoods.map((n) => n.nameAr.trim()),
    neighborhoodItems: input.neighborhoods.map((n) => ({ nameAr: n.nameAr.trim(), nameEn: n.nameEn?.trim() || null })),
  };
}

function mockBranchFields(input: BranchInput): Omit<Branch, 'id' | 'staffCount'> {
  const city = db.cities.find((c) => c.id === input.cityId);
  if (!city) throw new ApiError('CITY_NOT_FOUND', 400);
  return {
    cityId: input.cityId,
    cityName: city.nameAr,
    nameAr: input.nameAr.trim(),
    nameEn: input.nameEn.trim() || null,
    phone: input.phone,
    address: input.addressAr.trim(),
    addressEn: input.addressEn.trim() || null,
    workingHoursSummary: input.workingHoursSummaryAr?.trim() ?? '',
    workingHoursSummaryEn: input.workingHoursSummaryEn?.trim() || null,
    active: input.active,
  };
}

function paginate<T>(items: T[], page = 1, pageSize = 10): PaginatedResult<T> {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total,
    page: safePage,
    pageSize,
    totalPages,
  };
}

function recalculateOrderTotals(order: Order): void {
  if (order.items.length === 0) {
    order.discountAmount = 0;
    order.vatAmount = 0;
    order.subtotal = 0;
    order.total = 0;
    order.hasInvoice = false;
    order.paymentStatus = order.paidAmount > 0 ? 'REFUNDED' : 'UNPAID';
    return;
  }

  const itemsGross = order.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const itemsDiscount = order.items.reduce((sum, item) => sum + item.discount, 0);
  const itemsNet = Math.max(0, itemsGross - itemsDiscount);
  const manualDisc = order.manualDiscount ?? 0;
  const totalNet = Math.max(0, itemsNet - manualDisc + (order.deliveryFee ?? 0));
  const vat = Math.round(totalNet * 0.15 * 100) / 100;
  const sub = Math.round((totalNet - vat) * 100) / 100;

  order.discountAmount = Math.round((itemsDiscount + manualDisc) * 100) / 100;
  order.vatAmount = vat;
  order.subtotal = sub;
  order.total = Math.round(totalNet * 100) / 100;
  if (order.paidAmount >= order.total && order.total > 0) {
    order.paymentStatus = 'PAID';
    order.hasInvoice = true;
  } else if (order.paidAmount > 0) {
    order.paymentStatus = 'PARTIAL';
  } else {
    order.paymentStatus = 'UNPAID';
  }
}

function matchesOrderTimeRange(
  isoValue: string | undefined,
  range: OrderAssignedRangeFilter | undefined,
  fromDate: string | undefined,
  toDate: string | undefined,
  anchorDay: string
): boolean {
  if ((!range || range === 'ALL') && !fromDate && !toDate) {
    return true;
  }
  if (range === 'UNASSIGNED') {
    return !isoValue;
  }
  if (!isoValue) {
    return false;
  }

  const datePart = isoValue.slice(0, 10);
  if (range === 'TODAY') {
    return datePart === anchorDay;
  }
  if (range === 'YESTERDAY') {
    const anchorMs = Date.parse(`${anchorDay}T00:00:00Z`);
    const yesterdayDay = new Date(anchorMs - 86_400_000).toISOString().slice(0, 10);
    return datePart === yesterdayDay;
  }
  if (range === 'LAST_7_DAYS') {
    const anchorMs = Date.parse(`${anchorDay}T23:59:59Z`);
    const minMs = anchorMs - 7 * 86_400_000;
    const itemMs = Date.parse(isoValue);
    return itemMs >= minMs && itemMs <= anchorMs;
  }
  if (range === 'LAST_30_DAYS') {
    const anchorMs = Date.parse(`${anchorDay}T23:59:59Z`);
    const minMs = anchorMs - 30 * 86_400_000;
    const itemMs = Date.parse(isoValue);
    return itemMs >= minMs && itemMs <= anchorMs;
  }
  if (range === 'MORNING') {
    const hour = Number.parseInt(isoValue.slice(11, 13), 10);
    return Number.isFinite(hour) && hour >= 6 && hour < 12;
  }
  if (range === 'EVENING') {
    const hour = Number.parseInt(isoValue.slice(11, 13), 10);
    return Number.isFinite(hour) && (hour >= 12 || hour < 6);
  }
  if (fromDate && datePart < fromDate) {
    return false;
  }
  if (toDate && datePart > toDate) {
    return false;
  }
  return true;
}

export const api = {
  resetDatabase(): void {
    db = createInitialState();
    persist();
  },

  async getBookings(params: BookingsFilterParams = {}): Promise<PaginatedResult<Booking>> {
    await sleep(180);
    let list = [...db.bookings];

    if (params.search) {
      const q = params.search.trim().toLowerCase();
      list = list.filter(
        (b) =>
          b.bookingNumber.toLowerCase().includes(q) ||
          b.clientName.toLowerCase().includes(q) ||
          b.clientPhone.includes(q) ||
          b.serviceName.toLowerCase().includes(q) ||
          b.staffName.toLowerCase().includes(q)
      );
    }
    if (params.status && params.status !== 'ALL') {
      list = list.filter((b) => b.status === params.status);
    }
    if (params.serviceId && params.serviceId !== 'ALL') {
      list = list.filter((b) => b.serviceId === params.serviceId);
    }
    if (params.staffId && params.staffId !== 'ALL') {
      list = list.filter((b) => b.staffId === params.staffId);
    }
    if (params.branchId && params.branchId !== 'ALL') {
      list = list.filter((b) => b.branchId === params.branchId);
    }
    if (params.dateFrom) {
      const from = params.dateFrom;
      list = list.filter((b) => b.date >= from);
    }
    if (params.dateTo) {
      const to = params.dateTo;
      list = list.filter((b) => b.date <= to);
    }

    const sortDir = params.sortDir === 'asc' ? 1 : -1;
    const sortBy = params.sortBy ?? 'date';
    list.sort((a, b) => {
      if (sortBy === 'price') return (a.price - b.price) * sortDir;
      if (sortBy === 'clientName') return a.clientName.localeCompare(b.clientName, 'ar') * sortDir;
      if (sortBy === 'bookingNumber') return a.bookingNumber.localeCompare(b.bookingNumber) * sortDir;
      return `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`) * sortDir;
    });

    return paginate(list, params.page, params.pageSize);
  },

  async updateBookingStatus(id: string, status: BookingStatus): Promise<Booking> {
    await sleep(160);
    const target = db.bookings.find((b) => b.id === id);
    if (!target) {
      throw new Error('لم يتم العثور على الحجز المطلوب');
    }
    target.status = status;
    const order = db.orders.find((o) => o.id === target.orderId);
    if (order) {
      order.items.forEach((item) => {
        item.bookingStatus = status;
      });
      if (status === 'COMPLETED') {
        order.status = 'COMPLETED';
      } else if (status === 'CANCELLED') {
        order.status = 'CANCELLED';
      } else if (status === 'IN_PROGRESS' || status === 'ON_WAY') {
        order.status = 'IN_PROGRESS';
      } else if (status === 'CONFIRMED') {
        order.status = 'CONFIRMED';
      }
      order.timeline.unshift({
        id: createId('tl'),
        title: 'تحديث حالة الحجز',
        description: `تغيرت حالة الحجز ${target.bookingNumber} إلى ${status}.`,
        actor: 'الفريق التشغيلي',
        timestamp: new Date().toISOString(),
      });
    }
    persist();
    return structuredClone(target);
  },

  async bulkUpdateBookings(ids: string[], status: BookingStatus): Promise<number> {
    await sleep(220);
    let updated = 0;
    for (const id of ids) {
      const target = db.bookings.find((b) => b.id === id);
      if (target) {
        target.status = status;
        updated += 1;
      }
    }
    persist();
    return updated;
  },

  async updateBookingLocation(id: string, locationSent: boolean): Promise<Booking> {
    await sleep(140);
    const target = db.bookings.find((b) => b.id === id);
    if (!target) {
      throw new Error('لم يتم العثور على الحجز المطلوب');
    }
    target.locationSent = locationSent;
    if (locationSent && !target.locationUrl) {
      target.locationUrl = 'https://maps.google.com/?q=24.7136,46.6753';
    }
    persist();
    return structuredClone(target);
  },

  async getOrders(params: OrdersFilterParams = {}): Promise<PaginatedResult<Order>> {
    await sleep(180);
    let list = [...db.orders];

    if (params.search) {
      const q = params.search.trim().toLowerCase();
      list = list.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          o.clientName.toLowerCase().includes(q) ||
          o.clientPhone.includes(q)
      );
    }
    if (params.source && params.source !== 'ALL') {
      list = list.filter((o) => o.source === params.source);
    }
    if (params.status && params.status !== 'ALL') {
      list = list.filter((o) => o.status === params.status);
    }
    if (params.paymentStatus && params.paymentStatus !== 'ALL') {
      list = list.filter((o) => o.paymentStatus === params.paymentStatus);
    }
    if (params.invoiceFilter === 'WITH_INVOICE') {
      list = list.filter((o) => o.hasInvoice);
    } else if (params.invoiceFilter === 'WITHOUT_INVOICE') {
      list = list.filter((o) => !o.hasInvoice);
    }
    if (params.branchId && params.branchId !== 'ALL') {
      list = list.filter((o) => o.branchId === params.branchId);
    }

    const anchorDay =
      db.orders.reduce((max, o) => {
        const d = o.createdAt.slice(0, 10);
        return d > max ? d : max;
      }, '2026-11-16') || '2026-11-16';

    if (params.createdRange || params.createdFrom || params.createdTo) {
      list = list.filter((o) =>
        matchesOrderTimeRange(
          o.createdAt,
          params.createdRange,
          params.createdFrom,
          params.createdTo,
          anchorDay
        )
      );
    }

    if (params.assignedRange || params.assignedFrom || params.assignedTo) {
      list = list.filter((o) =>
        matchesOrderTimeRange(
          o.assignedAt,
          params.assignedRange,
          params.assignedFrom,
          params.assignedTo,
          anchorDay
        )
      );
    }

    const sortDir = params.sortDir === 'asc' ? 1 : -1;
    const sortBy = params.sortBy ?? 'createdAt';
    list.sort((a, b) => {
      if (sortBy === 'total') return (a.total - b.total) * sortDir;
      if (sortBy === 'orderNumber') return a.orderNumber.localeCompare(b.orderNumber) * sortDir;
      if (sortBy === 'assignedAt') {
        const aVal = a.assignedAt ?? '';
        const bVal = b.assignedAt ?? '';
        return aVal.localeCompare(bVal) * sortDir;
      }
      return a.createdAt.localeCompare(b.createdAt) * sortDir;
    });

    return paginate(list, params.page, params.pageSize);
  },

  async getOrderById(id: string): Promise<Order | undefined> {
    await sleep(120);
    const found = db.orders.find((o) => o.id === id || o.orderNumber === id);
    return found ? structuredClone(found) : undefined;
  },

  async updateOrderStatus(id: string, status: OrderStatus): Promise<Order> {
    await sleep(160);
    const order = db.orders.find((o) => o.id === id);
    if (!order) {
      throw new Error('لم يتم العثور على الطلب');
    }
    order.status = status;
    if ((status === 'CONFIRMED' || status === 'IN_PROGRESS' || status === 'COMPLETED') && !order.assignedAt) {
      order.assignedAt = new Date().toISOString();
    }
    order.timeline.unshift({
      id: createId('tl'),
      title: 'تحديث حالة الطلب',
      description: `تم تغيير حالة الطلب إلى ${status}`,
      actor: 'مديرة العمليات',
      timestamp: new Date().toISOString(),
    });
    persist();
    return structuredClone(order);
  },

  async recordOrderPayment(orderId: string, payment: Omit<OrderPayment, 'id'>): Promise<Order> {
    await sleep(220);
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new Error('الطلب غير موجود');
    }
    order.payments.push({ ...payment, id: createId('pay') });
    order.paidAmount = Math.min(order.total, order.paidAmount + payment.amount);
    order.paymentStatus = order.paidAmount >= order.total ? 'PAID' : 'PARTIAL';
    order.hasInvoice = order.paymentStatus === 'PAID';
    order.timeline.unshift({
      id: createId('tl'),
      title: 'تسجيل دفعة مالية',
      description: `تم تسجيل دفعة بمبلغ ${payment.amount} ر.س (${payment.method}).`,
      actor: 'الإدارة المالية',
      timestamp: new Date().toISOString(),
    });

    const relatedBooking = db.bookings.find((b) => b.orderId === order.id);
    if (relatedBooking) {
      relatedBooking.paymentStatus = order.paymentStatus;
    }

    persist();
    return structuredClone(order);
  },

  async rescheduleOrderItem(
    orderId: string,
    itemId: string,
    payload: { date: string; time: string; staffId: string }
  ): Promise<Order> {
    await sleep(180);
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new Error('لم يتم العثور على الطلب');
    }
    const item = order.items.find((i) => i.id === itemId);
    if (!item) {
      throw new Error('لم يتم العثور على العنصر المطلوب');
    }
    const staff = db.staff.find((s) => s.id === payload.staffId);
    if (!staff) {
      throw new Error('لم يتم العثور على الأخصائية المختارة');
    }

    item.date = payload.date;
    item.time = payload.time;
    item.staffId = staff.id;
    item.staffName = staff.name;

    const matchingBooking =
      db.bookings.find((b) => b.orderId === order.id && b.serviceId === item.itemId) ??
      db.bookings.find((b) => b.orderId === order.id);

    if (matchingBooking) {
      matchingBooking.date = payload.date;
      matchingBooking.startTime = payload.time;
      const startHour = Number.parseInt(payload.time.split(':')[0] ?? '12', 10);
      const startMin = payload.time.split(':')[1] ?? '00';
      const durationHours = Math.max(1, Math.ceil((item.durationMinutes ?? matchingBooking.durationMinutes) / 60));
      const endHour = Math.min(23, startHour + durationHours);
      matchingBooking.endTime = `${String(endHour).padStart(2, '0')}:${startMin}`;
      matchingBooking.staffId = staff.id;
      matchingBooking.staffName = staff.name;
    }

    if (!order.assignedAt) {
      order.assignedAt = new Date().toISOString();
    }

    order.timeline.unshift({
      id: createId('tl'),
      title: 'تعديل موعد العنصر',
      description: `تم تغيير موعد "${item.name}" إلى ${payload.date} الساعة ${payload.time} مع الأخصائية ${staff.name}.`,
      actor: 'مديرة العمليات',
      timestamp: new Date().toISOString(),
    });

    persist();
    return structuredClone(order);
  },

  async updateOrderItem(
    orderId: string,
    itemId: string,
    payload: { quantity: number; unitPrice: number; discount: number }
  ): Promise<Order> {
    await sleep(180);
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new Error('لم يتم العثور على الطلب');
    }
    const item = order.items.find((i) => i.id === itemId);
    if (!item) {
      throw new Error('لم يتم العثور على العنصر المطلوب');
    }

    const quantity = Math.max(1, Math.round(payload.quantity));
    const unitPrice = Math.max(0, Math.round(payload.unitPrice * 100) / 100);
    const gross = quantity * unitPrice;
    const discount = Math.min(gross, Math.max(0, Math.round(payload.discount * 100) / 100));
    const total = Math.max(0, Math.round((gross - discount) * 100) / 100);

    item.quantity = quantity;
    item.unitPrice = unitPrice;
    item.discount = discount;
    item.total = total;

    recalculateOrderTotals(order);

    const matchingBooking = db.bookings.find((b) => b.orderId === order.id && b.serviceId === item.itemId);
    if (matchingBooking) {
      matchingBooking.price = item.total;
      matchingBooking.serviceName = quantity > 1 ? `${item.name} × ${quantity}` : item.name;
      matchingBooking.paymentStatus = order.paymentStatus;
    }

    order.timeline.unshift({
      id: createId('tl'),
      title: 'تعديل تفاصيل العنصر',
      description: `تم تحديث "${item.name}" (الكمية: ${quantity}، السعر: ${unitPrice} ر.س، الخصم: ${discount} ر.س).`,
      actor: 'مديرة العمليات',
      timestamp: new Date().toISOString(),
    });

    persist();
    return structuredClone(order);
  },

  async duplicateOrderItem(orderId: string, itemId: string): Promise<Order> {
    await sleep(160);
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new Error('لم يتم العثور على الطلب');
    }
    const idx = order.items.findIndex((i) => i.id === itemId);
    if (idx === -1) {
      throw new Error('لم يتم العثور على العنصر المطلوب');
    }
    const sourceItem = order.items[idx];
    if (!sourceItem) {
      throw new Error('لم يتم العثور على العنصر المطلوب');
    }

    const duplicated: OrderItem = {
      ...structuredClone(sourceItem),
      id: createId('oi'),
      bookingStatus: sourceItem.bookingStatus ?? 'PENDING',
    };
    order.items.splice(idx + 1, 0, duplicated);

    recalculateOrderTotals(order);

    order.timeline.unshift({
      id: createId('tl'),
      title: 'تكرار عنصر في الطلب',
      description: `تم تكرار "${sourceItem.name}" وإعادة احتساب الإجمالي (${order.total} ر.س).`,
      actor: 'مديرة العمليات',
      timestamp: new Date().toISOString(),
    });

    persist();
    return structuredClone(order);
  },

  async removeOrderItem(orderId: string, itemId: string): Promise<Order> {
    await sleep(180);
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new Error('لم يتم العثور على الطلب');
    }
    const target = order.items.find((i) => i.id === itemId);
    if (!target) {
      throw new Error('لم يتم العثور على العنصر المطلوب');
    }

    order.items = order.items.filter((i) => i.id !== itemId);
    if (order.items.length === 0) {
      order.status = 'CANCELLED';
    }

    recalculateOrderTotals(order);

    const stillHasSameService = order.items.some((i) => i.itemId === target.itemId);
    if (!stillHasSameService) {
      db.bookings.forEach((b) => {
        if (b.orderId === order.id && (b.serviceId === target.itemId || order.items.length === 0)) {
          b.status = 'CANCELLED';
          b.paymentStatus = order.paymentStatus;
        }
      });
    }

    order.timeline.unshift({
      id: createId('tl'),
      title: 'حذف / إلغاء عنصر من الطلب',
      description: `تم حذف "${target.name}" من الطلب وإعادة احتساب الفاتورة.`,
      actor: 'مديرة العمليات',
      timestamp: new Date().toISOString(),
    });

    persist();
    return structuredClone(order);
  },

  async addOrderNote(
    orderId: string,
    payload: { text: string; visibility: OrderNote['visibility'] }
  ): Promise<Order> {
    await sleep(140);
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new Error('لم يتم العثور على الطلب');
    }
    const trimmed = payload.text.trim();
    if (!trimmed) {
      throw new Error('يرجى كتابة نص الملاحظة أولاً');
    }

    const note: OrderNote = {
      id: createId('note'),
      text: trimmed,
      visibility: payload.visibility,
      author: 'ليان السديري',
      createdAt: new Date().toISOString(),
    };

    order.orderNotes = [note, ...(order.orderNotes ?? [])];
    order.timeline.unshift({
      id: createId('tl'),
      title: 'إضافة ملاحظة جديدة',
      description: `تمت إضافة ملاحظة ${payload.visibility === 'INTERNAL' ? 'داخلية للفريق' : 'ظاهرة للعميلة'}.`,
      actor: 'ليان السديري',
      timestamp: new Date().toISOString(),
    });

    persist();
    return structuredClone(order);
  },

  async deleteOrderNote(orderId: string, noteId: string): Promise<Order> {
    await sleep(120);
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new Error('لم يتم العثور على الطلب');
    }
    if (noteId === '__legacy__') {
      order.notes = undefined;
    } else {
      order.orderNotes = (order.orderNotes ?? []).filter((n) => n.id !== noteId);
    }
    persist();
    return structuredClone(order);
  },

  async addOrderDocument(
    orderId: string,
    payload: {
      name: string;
      category: OrderDocument['category'];
      fileSizeLabel: string;
      previewDataUrl?: string;
    }
  ): Promise<Order> {
    await sleep(160);
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new Error('لم يتم العثور على الطلب');
    }
    const doc: OrderDocument = {
      id: createId('doc'),
      name: payload.name,
      category: payload.category,
      fileSizeLabel: payload.fileSizeLabel,
      uploadedBy: 'ليان السديري',
      createdAt: new Date().toISOString(),
      previewDataUrl: payload.previewDataUrl,
    };
    order.documents = [doc, ...(order.documents ?? [])];
    order.timeline.unshift({
      id: createId('tl'),
      title: 'إرفاق مستند جديد',
      description: `تم رفع المستند "${payload.name}" (${payload.fileSizeLabel}).`,
      actor: 'ليان السديري',
      timestamp: new Date().toISOString(),
    });

    persist();
    return structuredClone(order);
  },

  async deleteOrderDocument(orderId: string, docId: string): Promise<Order> {
    await sleep(120);
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new Error('لم يتم العثور على الطلب');
    }
    order.documents = (order.documents ?? []).filter((d) => d.id !== docId);
    persist();
    return structuredClone(order);
  },

  async createOrder(payload: {
    clientId: string;
    branchId: string;
    serviceId?: string;
    staffId?: string;
    date: string;
    startTime: string;
    specifyTime?: boolean;
    addonIds?: string[];
    items?: CreateOrderLineInput[];
    couponCode?: string;
    voucherCode?: string;
    manualDiscount?: number;
    deliveryFee?: number;
    deliveryAddress?: string;
    deliveryDriverId?: string;
    deliveryDriverName?: string;
    isGift?: boolean;
    giftDetails?: Order['giftDetails'];
    notes?: string;
    recordPaymentNow?: boolean;
    paymentMethod?: PaymentMethod;
    source?: Order['source'];
    addressOverride?: string;
  }): Promise<{ order: Order; booking: Booking }> {
    // S3 backstop (D1/D2): there is no backend order API yet (W4). In real-API mode never create a browser-only
    // mock order that would look like a real one; refuse before touching the mock DB.
    if (!ORDER_CREATION_AVAILABLE) throw new ApiError('ORDERS_NOT_AVAILABLE', 503);
    await sleep(320);
    const client = db.clients.find((c) => c.id === payload.clientId) ?? db.clients[0];
    const branch = db.branches.find((b) => b.id === payload.branchId) ?? db.branches[0];
    const defaultStaff =
      (payload.staffId ? db.staff.find((s) => s.id === payload.staffId) : undefined) ?? db.staff[0];

    if (!client || !branch || !defaultStaff) {
      throw new Error('بيانات الحجز غير مكتملة');
    }

    const driver = payload.deliveryDriverId
      ? db.drivers.find((d) => d.id === payload.deliveryDriverId)
      : undefined;
    const resolvedDriverName = payload.deliveryDriverName ?? driver?.name;
    const resolvedAddress =
      payload.deliveryAddress?.trim() || payload.addressOverride?.trim() || client.address;

    const lineInputs: CreateOrderLineInput[] = [];
    if (payload.items && payload.items.length > 0) {
      payload.items.forEach(assertKnownOrderLine);
      lineInputs.push(...payload.items);
    } else if (payload.serviceId) {
      // Unknown ids are refused (never replaced by another service, never silently dropped).
      const service = db.services.find((s) => s.id === payload.serviceId);
      if (!service) throw new ApiError('SERVICE_NOT_FOUND', 404, { serviceId: payload.serviceId });
      const unknownAddonIds = (payload.addonIds ?? []).filter((id) => !service.addons.some((a) => a.id === id));
      if (unknownAddonIds.length > 0) throw new ApiError('ADDON_NOT_FOUND', 400, { addonIds: unknownAddonIds });
      const selectedAddons = service.addons.filter((a) => payload.addonIds?.includes(a.id));
      const addonsTotal = selectedAddons.reduce((sum, a) => sum + a.price, 0);
      const addonsDuration = selectedAddons.reduce((sum, a) => sum + a.durationMinutes, 0);
      lineInputs.push({
        itemType: 'SERVICE',
        itemId: service.id,
        name: service.nameAr,
        staffId: defaultStaff.id,
        quantity: 1,
        unitPrice: service.price + addonsTotal,
        discount: 0,
        durationMinutes: service.durationMinutes + addonsDuration,
        addonNames: selectedAddons.map((a) => a.nameAr),
      });
    } else {
      throw new Error('يجب إضافة خدمة أو عنصر واحد على الأقل');
    }

    const nextNum = 2807 + db.orders.length;
    const orderNumber = `#${nextNum}`;
    const orderId = createId('ord');
    const nowIso = new Date().toISOString();
    const initialBookingStatus: BookingStatus = payload.recordPaymentNow ? 'CONFIRMED' : 'PENDING';
    const initialOrderStatus: OrderStatus = payload.recordPaymentNow ? 'CONFIRMED' : 'PENDING';

    const orderItems: OrderItem[] = lineInputs.map((line) => {
      const itemStaff = (line.staffId ? db.staff.find((s) => s.id === line.staffId) : undefined) ?? defaultStaff;
      const qty = Math.max(1, line.quantity);
      const lineGross = Math.max(0, line.unitPrice * qty);
      const lineDiscount = Math.min(lineGross, Math.max(0, line.discount));
      const lineTotal = Math.max(0, lineGross - lineDiscount);
      return {
        id: createId('oi'),
        itemType: line.itemType,
        itemId: line.itemId,
        name: line.name,
        staffId: itemStaff.id,
        staffName: itemStaff.name,
        date: payload.specifyTime === false ? undefined : payload.date,
        time: payload.specifyTime === false ? undefined : payload.startTime,
        durationMinutes: line.durationMinutes,
        addonNames: line.addonNames,
        quantity: qty,
        unitPrice: line.unitPrice,
        discount: lineDiscount,
        total: lineTotal,
        bookingStatus: initialBookingStatus,
      };
    });

    const itemsGross = orderItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const itemsDiscount = orderItems.reduce((sum, item) => sum + item.discount, 0);
    const itemsNet = Math.max(0, itemsGross - itemsDiscount);

    let couponDiscount = 0;
    if (payload.couponCode && payload.source === 'STOREFRONT') {
      // S7-3: storefront bookings use the fixed approved storefront coupon table, exactly like BookingPage
      // (lib/orderTotals). Admin marketing coupons do not apply to the storefront (documented limitation).
      couponDiscount = storefrontCouponDiscount(payload.couponCode, itemsNet);
    } else if (payload.couponCode) {
      // Admin / other sources: unchanged database lookup + fallbacks.
      const coupon = db.coupons.find(
        (c) => c.code.toUpperCase() === payload.couponCode?.trim().toUpperCase() && c.active
      );
      if (coupon) {
        couponDiscount =
          coupon.type === 'PERCENTAGE'
            ? Math.round((itemsNet * coupon.value) / 100)
            : coupon.value;
        coupon.usageCount += 1;
      } else if (payload.couponCode.trim().toUpperCase() === 'RELAX20') {
        couponDiscount = Math.round(itemsNet * 0.2);
      } else if (payload.couponCode.trim().toUpperCase() === 'WELCOME50') {
        couponDiscount = 50;
      } else if (payload.couponCode.trim().toUpperCase() === 'VIP100') {
        couponDiscount = 100;
      }
    }

    const voucherDiscount = payload.voucherCode?.trim().toUpperCase() === 'SPA100' ? 100 : 0;
    const manualDiscount = Math.max(0, payload.manualDiscount ?? 0);
    const orderLevelDiscount = couponDiscount + voucherDiscount + manualDiscount;
    const totalDiscount = itemsDiscount + orderLevelDiscount;
    const deliveryFee = Math.max(0, payload.deliveryFee ?? 0);

    const servicesTotalAfterDiscounts = Math.max(0, itemsNet - orderLevelDiscount);
    const total = Math.max(0, servicesTotalAfterDiscounts + deliveryFee);
    const vatAmount = Math.round(total * 0.15 * 100) / 100;
    const subtotal = Math.round((total - vatAmount) * 100) / 100;

    const createdBookings: Booking[] = [];
    const primaryItems = orderItems.filter((i) => i.itemType !== 'ADDON');
    const bookingSources = primaryItems.length > 0 ? primaryItems : orderItems;

    bookingSources.forEach((item, idx) => {
      const duration = item.durationMinutes ?? 60;
      const startSlot = payload.startTime || '16:00';
      const startParts = startSlot.split(':');
      const baseHour = Number.parseInt(startParts[0] ?? '16', 10) + idx;
      const clampedStartHour = Math.min(22, baseHour);
      const computedStart = `${String(clampedStartHour).padStart(2, '0')}:${startParts[1] ?? '00'}`;
      const endHour = clampedStartHour + Math.max(1, Math.ceil(duration / 60));
      const endTime = `${String(Math.min(23, endHour)).padStart(2, '0')}:00`;
      const itemStaff = db.staff.find((s) => s.id === item.staffId) ?? defaultStaff;

      const bk: Booking = {
        id: createId('bk'),
        bookingNumber: bookingSources.length > 1 ? `${orderNumber}-${idx + 1}` : orderNumber,
        orderId,
        orderNumber,
        clientId: client.id,
        clientName: client.fullName,
        clientPhone: client.phone,
        staffId: itemStaff.id,
        staffName: itemStaff.name,
        serviceId: item.itemId,
        serviceName: item.quantity > 1 ? `${item.name} × ${item.quantity}` : item.name,
        addonNames: item.addonNames ?? [],
        branchId: branch.id,
        branchName: branch.nameAr,
        cityName: branch.cityName,
        address: resolvedAddress,
        date: payload.date,
        startTime: computedStart,
        endTime,
        durationMinutes: duration,
        price: item.total,
        status: initialBookingStatus,
        paymentStatus: payload.recordPaymentNow ? 'PAID' : 'UNPAID',
        locationSent: Boolean(resolvedAddress && resolvedAddress.trim().length > 0),
        notes: payload.notes,
        isGift: Boolean(payload.isGift),
        giftRecipientName: payload.giftDetails?.recipientName,
        giftRecipientPhone: payload.giftDetails?.recipientPhone,
        giftMessage: payload.giftDetails?.message,
        createdAt: nowIso,
      };
      createdBookings.push(bk);
    });

    const primaryBooking = createdBookings[0];
    if (!primaryBooking) {
      throw new Error('تعذر إنشاء سجل الحجز');
    }

    const payMethod: PaymentMethod = payload.paymentMethod ?? 'MADA';

    const order: Order = {
      id: orderId,
      orderNumber,
      clientId: client.id,
      clientName: client.fullName,
      clientPhone: client.phone,
      branchId: branch.id,
      branchName: branch.nameAr,
      source: payload.source ?? 'ADMIN',
      status: initialOrderStatus,
      paymentStatus: payload.recordPaymentNow ? 'PAID' : 'UNPAID',
      hasInvoice: Boolean(payload.recordPaymentNow),
      isGift: Boolean(payload.isGift),
      giftDetails: payload.giftDetails,
      items: orderItems,
      subtotal,
      discountAmount: totalDiscount,
      manualDiscount: manualDiscount > 0 ? manualDiscount : undefined,
      couponCode: payload.couponCode,
      voucherCode: payload.voucherCode,
      vatAmount,
      deliveryFee,
      deliveryAddress: resolvedAddress,
      deliveryDriverId: driver?.id ?? payload.deliveryDriverId,
      deliveryDriverName: resolvedDriverName,
      total,
      paidAmount: payload.recordPaymentNow ? total : 0,
      payments: payload.recordPaymentNow
        ? [
            {
              id: createId('pay'),
              method: payMethod,
              amount: total,
              reference: `TXN-${Date.now().toString().slice(-6)}`,
              date: nowIso.slice(0, 10),
            },
          ]
        : [],
      timeline: [
        {
          id: createId('tl'),
          title: 'إنشاء طلب جديد',
          description: `تم إنشاء الطلب ${orderNumber} بعدد ${orderItems.length} عناصر${resolvedDriverName ? ` · سائق التوصيل: ${resolvedDriverName}` : ''}.`,
          actor: payload.source === 'STOREFRONT' ? client.fullName : 'فريق ليتس ريلاكس',
          timestamp: nowIso,
        },
      ],
      notes: payload.notes,
      createdAt: nowIso,
      createdAtRelative: 'الآن',
      assignedAt:
        payload.staffId || resolvedDriverName || initialOrderStatus !== 'PENDING' ? nowIso : undefined,
    };

    for (let i = createdBookings.length - 1; i >= 0; i -= 1) {
      const b = createdBookings[i];
      if (b) db.bookings.unshift(b);
    }
    db.orders.unshift(order);
    client.totalOrders += 1;
    client.totalSpent += total;
    client.loyaltyPoints += Math.round(total);
    client.lastVisit = payload.date;

    persist();
    return { order: structuredClone(order), booking: structuredClone(primaryBooking) };
  },

  async getClients(params: ClientsFilterParams = {}): Promise<PaginatedResult<Client>> {
    await sleep(160);
    let list = [...db.clients];
    if (params.search) {
      const q = params.search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.fullName.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          (c.email?.toLowerCase().includes(q) ?? false)
      );
    }
    if (params.tag && params.tag !== 'ALL') {
      list = list.filter((c) => c.tags.some((t) => t === params.tag));
    }
    if (params.cityId && params.cityId !== 'ALL') {
      list = list.filter((c) => c.cityId === params.cityId);
    }
    if (params.segment && params.segment !== 'ALL') {
      list = list.filter((c) => getClientSegment(c) === params.segment);
    }
    return paginate(list, params.page, params.pageSize);
  },

  async getClientById(id: string): Promise<Client | undefined> {
    await sleep(100);
    const found = db.clients.find((c) => c.id === id);
    return found ? structuredClone(found) : undefined;
  },

  async importClients(
    rows: Array<{
      fullName: string;
      phone: string;
      email?: string;
      cityName?: string;
      address?: string;
      notes?: string;
    }>
  ): Promise<{ importedCount: number; skippedCount: number }> {
    await sleep(260);
    const existingPhones = new Set(db.clients.map((c) => c.phone.replace(/\D/g, '')));
    let importedCount = 0;
    let skippedCount = 0;

    for (const row of rows) {
      const name = row.fullName.trim();
      const phone = row.phone.trim();
      const normalizedDigits = phone.replace(/\D/g, '');
      if (!name || !normalizedDigits || existingPhones.has(normalizedDigits)) {
        skippedCount += 1;
        continue;
      }

      const nameParts = name.split(/\s+/);
      const firstName = nameParts[0] ?? name;
      const lastName = nameParts.slice(1).join(' ');
      const matchedCity =
        db.cities.find((c) => c.nameAr === row.cityName?.trim()) ?? db.cities[0];

      const created: Client = {
        id: createId('cli'),
        firstName,
        lastName,
        fullName: name,
        phone,
        email: row.email?.trim() || undefined,
        type: 'INDIVIDUAL',
        tags: ['جديدة'],
        isSaudi: true,
        cityId: matchedCity?.id ?? 'city-riyadh',
        cityName: matchedCity?.nameAr ?? row.cityName?.trim() ?? 'الرياض',
        address: row.address?.trim() || matchedCity?.nameAr || 'الرياض',
        notes: row.notes?.trim() || undefined,
        loyaltyPoints: 50,
        totalOrders: 0,
        totalSpent: 0,
        createdAt: new Date().toISOString().slice(0, 10),
        addresses: row.address?.trim()
          ? [
              {
                id: createId('addr'),
                label: 'العنوان الرئيسي',
                cityId: matchedCity?.id ?? 'city-riyadh',
                cityName: matchedCity?.nameAr ?? 'الرياض',
                district: matchedCity?.nameAr ?? 'الرياض',
                street: row.address.trim(),
                lat: 24.7136,
                lng: 46.6753,
              },
            ]
          : [],
      };
      db.clients.unshift(created);
      existingPhones.add(normalizedDigits);
      importedCount += 1;
    }

    persist();
    return { importedCount, skippedCount };
  },

  async addClientNote(
    clientId: string,
    payload: { text: string; visibility: ClientNote['visibility'] }
  ): Promise<Client> {
    await sleep(140);
    const client = db.clients.find((c) => c.id === clientId);
    if (!client) throw new Error('العميلة غير موجودة');
    const trimmed = payload.text.trim();
    if (!trimmed) throw new Error('يرجى كتابة نص الملاحظة أولاً');

    const note: ClientNote = {
      id: createId('cnote'),
      text: trimmed,
      visibility: payload.visibility,
      author: 'ليان السديري',
      createdAt: new Date().toISOString(),
    };
    client.clientNotes = [note, ...(client.clientNotes ?? [])];
    persist();
    return structuredClone(client);
  },

  async deleteClientNote(clientId: string, noteId: string): Promise<Client> {
    await sleep(120);
    const client = db.clients.find((c) => c.id === clientId);
    if (!client) throw new Error('العميلة غير موجودة');
    if (noteId === '__legacy__') {
      client.notes = undefined;
    } else {
      client.clientNotes = (client.clientNotes ?? []).filter((n) => n.id !== noteId);
    }
    persist();
    return structuredClone(client);
  },

  async addClientDocument(
    clientId: string,
    payload: {
      name: string;
      category: ClientDocument['category'];
      fileSizeLabel: string;
      previewDataUrl?: string;
    }
  ): Promise<Client> {
    await sleep(160);
    const client = db.clients.find((c) => c.id === clientId);
    if (!client) throw new Error('العميلة غير موجودة');
    const doc: ClientDocument = {
      id: createId('cdoc'),
      name: payload.name,
      category: payload.category,
      fileSizeLabel: payload.fileSizeLabel,
      uploadedBy: 'ليان السديري',
      createdAt: new Date().toISOString(),
      previewDataUrl: payload.previewDataUrl,
    };
    client.documents = [doc, ...(client.documents ?? [])];
    persist();
    return structuredClone(client);
  },

  async deleteClientDocument(clientId: string, docId: string): Promise<Client> {
    await sleep(120);
    const client = db.clients.find((c) => c.id === clientId);
    if (!client) throw new Error('العميلة غير موجودة');
    client.documents = (client.documents ?? []).filter((d) => d.id !== docId);
    persist();
    return structuredClone(client);
  },

  async createClient(payload: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    type: 'INDIVIDUAL' | 'VIP_GROUP';
    tags: Client['tags'];
    isSaudi: boolean;
    cityId: string;
    address: string;
    notes?: string;
  }): Promise<Client> {
    await sleep(200);
    const city = db.cities.find((c) => c.id === payload.cityId) ?? db.cities[0];
    const newClient: Client = {
      id: createId('cli'),
      firstName: payload.firstName,
      lastName: payload.lastName,
      fullName: `${payload.firstName} ${payload.lastName}`.trim(),
      phone: payload.phone,
      email: payload.email,
      type: payload.type,
      tags: payload.tags.length > 0 ? payload.tags : ['جديدة'],
      isSaudi: payload.isSaudi,
      cityId: city?.id ?? 'city-riyadh',
      cityName: city?.nameAr ?? 'الرياض',
      address: payload.address || 'الرياض',
      notes: payload.notes,
      loyaltyPoints: 50,
      totalOrders: 0,
      totalSpent: 0,
      createdAt: new Date().toISOString().slice(0, 10),
      addresses: payload.address
        ? [
            {
              id: createId('addr'),
              label: 'العنوان الرئيسي',
              cityId: city?.id ?? 'city-riyadh',
              cityName: city?.nameAr ?? 'الرياض',
              district: 'الرياض',
              street: payload.address,
              lat: 24.7136,
              lng: 46.6753,
            },
          ]
        : [],
    };
    db.clients.unshift(newClient);
    persist();
    return structuredClone(newClient);
  },

  async addClientAddress(
    clientId: string,
    payload: { label: string; cityId: string; district: string; street: string; notes?: string }
  ): Promise<ClientAddress> {
    await sleep(140);
    const client = db.clients.find((c) => c.id === clientId);
    if (!client) throw new Error('العميلة غير موجودة');
    const city = db.cities.find((c) => c.id === payload.cityId) ?? db.cities[0];
    const created: ClientAddress = {
      id: createId('addr'),
      label: payload.label.trim() || payload.district.trim() || 'عنوان توصيل',
      cityId: city?.id ?? payload.cityId,
      cityName: city?.nameAr ?? 'الرياض',
      district: payload.district.trim(),
      street: payload.street.trim(),
      lat: 24.7136,
      lng: 46.6753,
      notes: payload.notes?.trim() || undefined,
    };
    client.addresses.push(created);
    persist();
    return structuredClone(created);
  },

  async getStaff(): Promise<StaffMember[]> {
    await sleep(140);
    return structuredClone(db.staff);
  },

  async getDrivers(): Promise<DeliveryDriver[]> {
    await sleep(100);
    return structuredClone(db.drivers);
  },

  async toggleStaffActive(id: string): Promise<StaffMember> {
    await sleep(140);
    const member = db.staff.find((s) => s.id === id);
    if (!member) throw new Error('الأخصائية غير موجودة');
    member.active = !member.active;
    persist();
    return structuredClone(member);
  },

  async createStaffMember(payload: {
    name: string;
    email: string;
    phone: string;
    branchId: string;
    specialty: string;
    bio?: string;
    commissionRate: number;
    workingDays: string[];
    shiftStart: string;
    shiftEnd: string;
    serviceIds: string[];
    hasAccount: boolean;
    active: boolean;
  }): Promise<StaffMember> {
    await sleep(220);
    const branch = payload.branchId ? db.branches.find((b) => b.id === payload.branchId) : undefined;
    const created: StaffMember = {
      id: createId('staff'),
      name: payload.name.trim(),
      email: payload.email.trim(),
      phone: payload.phone.trim(),
      branchId: branch?.id ?? '',
      branchName: branch?.nameAr ?? 'غير مسندة لفرع',
      cityName: branch?.cityName ?? 'غير محدد',
      specialty: payload.specialty.trim() || 'أخصائية سبا شاملة',
      bio:
        payload.bio?.trim() ||
        'أخصائية معتمدة في خدمات السبا المنزلي الفاخرة لدى ليتس ريلاكس.',
      rating: 5.0,
      completedSessions: 0,
      todaySessions: 0,
      commissionRate: Math.max(0, Math.min(100, payload.commissionRate)),
      monthlyEarnings: 0,
      active: payload.active,
      hasAccount: payload.hasAccount,
      workingDays:
        payload.workingDays.length > 0
          ? payload.workingDays
          : ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'],
      shiftStart: payload.shiftStart || '10:00',
      shiftEnd: payload.shiftEnd || '22:00',
      serviceIds: payload.serviceIds,
    };
    db.staff.unshift(created);
    if (branch) {
      branch.staffCount += 1;
    }
    persist();
    return structuredClone(created);
  },

  async updateStaffMember(
    id: string,
    payload: {
      branchId?: string;
      serviceIds?: string[];
      hasAccount?: boolean;
      active?: boolean;
    }
  ): Promise<StaffMember> {
    await sleep(160);
    const member = db.staff.find((s) => s.id === id);
    if (!member) throw new Error('الأخصائية غير موجودة');

    if (payload.branchId !== undefined) {
      const branch = payload.branchId ? db.branches.find((b) => b.id === payload.branchId) : undefined;
      member.branchId = branch?.id ?? '';
      member.branchName = branch?.nameAr ?? 'غير مسندة لفرع';
      member.cityName = branch?.cityName ?? 'غير محدد';
    }
    if (payload.serviceIds !== undefined) {
      member.serviceIds = payload.serviceIds;
    }
    if (payload.hasAccount !== undefined) {
      member.hasAccount = payload.hasAccount;
    }
    if (payload.active !== undefined) {
      member.active = payload.active;
    }

    persist();
    return structuredClone(member);
  },

  async getCitiesAndBranches(): Promise<{ cities: City[]; branches: Branch[] }> {
    if (USE_REAL_API) {
      const [cities, branches] = await Promise.all([
        http<(Omit<City, 'nameEn'> & { nameEn: string | null })[]>('GET', '/cities'),
        http<Branch[]>('GET', '/branches'),
      ]);
      return { cities: cities.map(fromApiCity), branches };
    }
    await sleep(120);
    return {
      cities: structuredClone(db.cities),
      branches: structuredClone(db.branches),
    };
  },

  async createCity(input: CityInput): Promise<City> {
    if (USE_REAL_API) return fromApiCity(await http<ApiCity>('POST', '/cities', input));
    await sleep(160);
    const city: City = { id: createId('city'), branchesCount: 0, ...mockCityFields(input) };
    db.cities.push(city);
    persist();
    return structuredClone(city);
  },

  async updateCity(id: string, input: CityInput): Promise<City> {
    if (USE_REAL_API) {
      return fromApiCity(await http<ApiCity>('PATCH', `/cities/${encodeURIComponent(id)}`, input));
    }
    await sleep(160);
    const city = db.cities.find((c) => c.id === id);
    if (!city) throw new ApiError('CITY_NOT_FOUND', 404);
    Object.assign(city, mockCityFields(input));
    db.branches.forEach((b) => {
      if (b.cityId === id) b.cityName = city.nameAr;
    });
    persist();
    return structuredClone(city);
  },

  async createBranch(input: BranchInput): Promise<Branch> {
    if (USE_REAL_API) return http<Branch>('POST', '/branches', input);
    await sleep(160);
    const branch: Branch = { id: createId('branch'), staffCount: 0, ...mockBranchFields(input) };
    db.branches.push(branch);
    const city = db.cities.find((c) => c.id === input.cityId);
    if (city) city.branchesCount += 1;
    persist();
    return structuredClone(branch);
  },

  async updateBranch(id: string, input: BranchInput): Promise<Branch> {
    if (USE_REAL_API) return http<Branch>('PATCH', `/branches/${encodeURIComponent(id)}`, input);
    await sleep(160);
    const branch = db.branches.find((b) => b.id === id);
    if (!branch) throw new ApiError('BRANCH_NOT_FOUND', 404);
    Object.assign(branch, mockBranchFields(input));
    persist();
    return structuredClone(branch);
  },

  async toggleBranchActive(id: string): Promise<Branch> {
    if (USE_REAL_API) {
      const current = await http<Branch>('GET', `/branches/${encodeURIComponent(id)}`);
      return http<Branch>('PATCH', `/branches/${encodeURIComponent(id)}`, { active: !current.active });
    }
    await sleep(140);
    const branch = db.branches.find((b) => b.id === id);
    if (!branch) throw new Error('الفرع غير موجود');
    branch.active = !branch.active;
    persist();
    return structuredClone(branch);
  },

  async getServices(): Promise<SpaService[]> {
    if (USE_REAL_API) return (await http<ApiService[]>('GET', '/services')).map(fromApiService);
    await sleep(120);
    return structuredClone(db.services);
  },

  /** Admin token: all categories + counts; anonymous: active only (real API). Mock: all + counts. */
  async getServiceCategories(): Promise<ServiceCategory[]> {
    if (USE_REAL_API) return http<ServiceCategory[]>('GET', '/service-categories');
    await sleep(80);
    return mockServiceCategories();
  },

  async createServiceCategory(input: ServiceCategoryInput): Promise<ServiceCategory> {
    if (USE_REAL_API) return http<ServiceCategory>('POST', '/service-categories', input);
    await sleep(120);
    const category: ServiceCategory = {
      id: createId('cat'),
      slug: '',
      nameAr: '',
      nameEn: null,
      sortOrder: Math.max(0, ...db.serviceCategories.map((c) => c.sortOrder)) + 1,
      active: true,
      ...mockCategoryFields(input),
    };
    db.serviceCategories.push(category);
    persist();
    return mockServiceCategories().find((c) => c.id === category.id)!;
  },

  /** Partial update. Deactivating a category with active services fails with CATEGORY_HAS_ACTIVE_SERVICES. */
  async updateServiceCategory(id: string, patch: Partial<ServiceCategoryInput>): Promise<ServiceCategory> {
    if (USE_REAL_API) return http<ServiceCategory>('PATCH', `/service-categories/${encodeURIComponent(id)}`, patch);
    await sleep(120);
    const category = db.serviceCategories.find((c) => c.id === id);
    if (!category) throw new ApiError('CATEGORY_NOT_FOUND', 404);
    if (patch.active === false && category.active) {
      const activeServiceIds = db.services.filter((s) => mockCategoryIdOf(s) === id && s.active).map((s) => s.id);
      if (activeServiceIds.length > 0) {
        throw new ApiError('CATEGORY_HAS_ACTIVE_SERVICES', 409, { activeServiceCount: activeServiceIds.length, activeServiceIds });
      }
    }
    Object.assign(category, mockCategoryFields(patch, id));
    // Mock services carry the category name as text; keep it in sync (the link stays by id).
    db.services.forEach((s) => {
      if (mockCategoryIdOf(s) === id) {
        s.categoryId = id;
        s.category = category.nameAr;
      }
    });
    persist();
    return mockServiceCategories().find((c) => c.id === id)!;
  },

  /** Full display order of all categories. */
  async reorderServiceCategories(ids: string[]): Promise<ServiceCategory[]> {
    if (USE_REAL_API) return http<ServiceCategory[]>('PUT', '/service-categories/order', { ids });
    await sleep(120);
    if (ids.length !== db.serviceCategories.length || !db.serviceCategories.every((c) => ids.includes(c.id))) {
      throw new ApiError('CATEGORY_ORDER_MISMATCH', 400);
    }
    db.serviceCategories.forEach((c) => {
      c.sortOrder = ids.indexOf(c.id) + 1;
    });
    persist();
    return mockServiceCategories();
  },

  async createService(input: ServiceInput): Promise<SpaService> {
    if (USE_REAL_API) return fromApiService(await http<ApiService>('POST', '/services', input));
    await sleep(160);
    const service = {
      id: createId('srv'),
      rating: 0,
      reviewsCount: 0,
      benefits: [],
      includes: [],
      addons: [],
      ...mockServiceFields(input),
    } as SpaService;
    db.services.push(service);
    persist();
    return structuredClone(service);
  },

  async updateService(id: string, input: ServiceInput): Promise<SpaService> {
    if (USE_REAL_API) {
      return fromApiService(await http<ApiService>('PATCH', `/services/${encodeURIComponent(id)}`, input));
    }
    await sleep(160);
    const service = db.services.find((s) => s.id === id);
    if (!service) throw new ApiError('SERVICE_NOT_FOUND', 404);
    Object.assign(service, mockServiceFields(input, id));
    if (input.originalPrice === null) delete service.originalPrice;
    persist();
    return structuredClone(service);
  },

  /** Admin: add a benefit/include to a service. */
  async createServiceHighlight(serviceId: string, input: ServiceHighlightInput): Promise<ServiceHighlight> {
    if (USE_REAL_API) return http<ServiceHighlight>('POST', `/services/${encodeURIComponent(serviceId)}/highlights`, input);
    await sleep(100);
    const service = mockHighlightService(serviceId);
    const sameKind = service.highlights!.filter((h) => h.kind === input.kind);
    const item: ServiceHighlight = {
      id: createId(`${serviceId}-${input.kind.toLowerCase()}`),
      serviceId,
      kind: input.kind,
      textAr: input.textAr.trim(),
      textEn: input.textEn?.trim() || null,
      sortOrder: Math.max(0, ...sameKind.map((h) => h.sortOrder)) + 1,
      active: input.active ?? true,
    };
    service.highlights!.push(item);
    syncMockHighlightArrays(service);
    persist();
    return structuredClone(item);
  },

  /** Admin: edit text / active. Deactivate with `{ active: false }` (never deleted). */
  async updateServiceHighlight(serviceId: string, id: string, patch: ServiceHighlightPatch): Promise<ServiceHighlight> {
    if (USE_REAL_API) {
      return http<ServiceHighlight>(
        'PATCH',
        `/services/${encodeURIComponent(serviceId)}/highlights/${encodeURIComponent(id)}`,
        patch
      );
    }
    await sleep(100);
    const service = mockHighlightService(serviceId);
    const item = service.highlights!.find((h) => h.id === id);
    if (!item) throw new ApiError('HIGHLIGHT_NOT_FOUND', 404);
    if (patch.textAr !== undefined) item.textAr = patch.textAr.trim();
    if (patch.textEn !== undefined) item.textEn = patch.textEn?.trim() || null;
    if (patch.active !== undefined) item.active = patch.active;
    syncMockHighlightArrays(service);
    persist();
    return structuredClone(item);
  },

  /** Admin: full display order of one kind (every id of that kind, first to last). */
  async reorderServiceHighlights(serviceId: string, kind: ServiceHighlightKind, ids: string[]): Promise<ServiceHighlight[]> {
    if (USE_REAL_API) {
      return http<ServiceHighlight[]>('PUT', `/services/${encodeURIComponent(serviceId)}/highlights/order`, { kind, ids });
    }
    await sleep(100);
    const service = mockHighlightService(serviceId);
    const sameKind = service.highlights!.filter((h) => h.kind === kind);
    if (ids.length !== sameKind.length || !sameKind.every((h) => ids.includes(h.id))) {
      throw new ApiError('HIGHLIGHT_ORDER_MISMATCH', 400);
    }
    sameKind.forEach((h) => {
      h.sortOrder = ids.indexOf(h.id) + 1;
    });
    syncMockHighlightArrays(service);
    persist();
    return structuredClone(sameKind.sort((a, b) => a.sortOrder - b.sortOrder));
  },

  /** Admin: every add-on of a service (inactive included), in display order. */
  async getServiceAddonsAdmin(serviceId: string): Promise<ServiceAddonAdmin[]> {
    if (USE_REAL_API) return http<ServiceAddonAdmin[]>('GET', `/services/${encodeURIComponent(serviceId)}/addons`);
    await sleep(80);
    const service = mockAddonService(serviceId);
    return structuredClone([...service.addonItems].sort((a, b) => a.sortOrder - b.sortOrder));
  },

  async createServiceAddon(serviceId: string, input: ServiceAddonInput): Promise<ServiceAddonAdmin> {
    if (USE_REAL_API) return http<ServiceAddonAdmin>('POST', `/services/${encodeURIComponent(serviceId)}/addons`, input);
    await sleep(100);
    const service = mockAddonService(serviceId);
    const item: ServiceAddonAdmin = {
      id: createId('add'),
      serviceId,
      nameAr: '',
      nameEn: null,
      descriptionAr: '',
      descriptionEn: null,
      price: 0,
      durationMinutes: 0,
      sortOrder: Math.max(0, ...service.addonItems.map((a) => a.sortOrder)) + 1,
      active: true,
      ...mockAddonFields(input),
    };
    service.addonItems.push(item);
    syncMockAddons(service);
    persist();
    return structuredClone(item);
  },

  /** Admin: edit fields; deactivate/reactivate with `{ active }` (never deleted). */
  async updateServiceAddon(serviceId: string, id: string, patch: ServiceAddonPatch): Promise<ServiceAddonAdmin> {
    if (USE_REAL_API) {
      return http<ServiceAddonAdmin>(
        'PATCH',
        `/services/${encodeURIComponent(serviceId)}/addons/${encodeURIComponent(id)}`,
        patch
      );
    }
    await sleep(100);
    const service = mockAddonService(serviceId);
    const item = service.addonItems.find((a) => a.id === id);
    if (!item) throw new ApiError('ADDON_NOT_FOUND', 404);
    Object.assign(item, mockAddonFields(patch));
    syncMockAddons(service);
    persist();
    return structuredClone(item);
  },

  /** Admin: full display order (every add-on id of the service, first to last). */
  async reorderServiceAddons(serviceId: string, ids: string[]): Promise<ServiceAddonAdmin[]> {
    if (USE_REAL_API) {
      return http<ServiceAddonAdmin[]>('PUT', `/services/${encodeURIComponent(serviceId)}/addons/order`, { ids });
    }
    await sleep(100);
    const service = mockAddonService(serviceId);
    if (ids.length !== service.addonItems.length || !service.addonItems.every((a) => ids.includes(a.id))) {
      throw new ApiError('ADDON_ORDER_MISMATCH', 400);
    }
    service.addonItems.forEach((a) => {
      a.sortOrder = ids.indexOf(a.id) + 1;
    });
    syncMockAddons(service);
    persist();
    return structuredClone([...service.addonItems].sort((a, b) => a.sortOrder - b.sortOrder));
  },

  /**
   * Packages. Real API: anonymous callers get visitor-visible packages only; an admin token gets all + admin fields.
   * Mock: all packages in the admin shape (current service names, derived savings, availability);
   * visitor pages filter with `isPackageVisibleToVisitors` (see usePublicPackages).
   */
  async getPackages(): Promise<SpaPackage[]> {
    if (USE_REAL_API) return (await http<ApiPackage[]>('GET', '/packages')).map(fromApiPackage);
    await sleep(120);
    return structuredClone(mockPackagesInOrder().map((p) => mockPackageView(p, db.services, db.serviceCategories)));
  },

  /**
   * Admin: create a package. Errors (same codes in mock and real mode): VALIDATION_FAILED,
   * PACKAGE_ORIGINAL_PRICE_INVALID, PACKAGE_MIN_SERVICES, PACKAGE_SERVICE_NOT_FOUND, PACKAGE_HAS_INACTIVE_SERVICES
   * (when created active), PACKAGE_SLUG_TAKEN (409).
   */
  async createPackage(input: PackageInput): Promise<SpaPackage> {
    if (USE_REAL_API) return fromApiPackage(await http<ApiPackage>('POST', '/packages', input));
    await sleep(140);
    // Same order as the backend: DTO validation, D2, services, activation, then slug.
    mockThrowIfInvalid(validatePackageFields(input, 'create'));
    const originalPrice = input.originalPrice ?? null;
    if (!isOriginalPriceValid(input.price, originalPrice)) throw new ApiError('PACKAGE_ORIGINAL_PRICE_INVALID', 400);
    const services = mockLoadPackageServices(input.serviceIds);
    const active = input.active ?? true;
    if (needsAvailabilityCheck({ wasActive: false, willBeActive: active, servicesChanged: true })) {
      mockAssertPackageServicesAvailable(services);
    }
    const slug = input.slug.trim();
    const ordered = mockPackagesInOrder();
    if (ordered.some((p) => p.slug === slug)) throw new ApiError('PACKAGE_SLUG_TAKEN', 409);
    const record: SpaPackage = {
      id: createId('pkg'),
      slug,
      nameAr: input.nameAr.trim(),
      nameEn: optionalText(input.nameEn) ?? '',
      price: input.price,
      ...(originalPrice === null ? {} : { originalPrice }),
      savings: 0, // derived by mockPackageView
      durationMinutes: input.durationMinutes,
      serviceIds: [...input.serviceIds],
      serviceNames: [], // derived by mockPackageView
      description: input.descriptionAr.trim(),
      descriptionEn: optionalText(input.descriptionEn) ?? null,
      badgeText: optionalText(input.badgeAr) ?? '',
      badgeEn: optionalText(input.badgeEn) ?? null,
      active,
      featured: input.featured ?? false,
      sortOrder: input.sortOrder ?? Math.max(0, ...ordered.map((p) => p.sortOrder ?? 0)) + 1,
    };
    db.packages.push(record);
    persist();
    return mockPackageResult(record);
  },

  /**
   * Admin: partial update. `serviceIds` replaces the whole ordered list. Activation (or a service change on a package
   * that ends up active) requires every service to be available; editing other fields of a hidden active package is
   * allowed (Q1). Same error codes as create, plus PACKAGE_NOT_FOUND (404).
   */
  async updatePackage(id: string, patch: PackagePatch): Promise<SpaPackage> {
    if (USE_REAL_API) return fromApiPackage(await http<ApiPackage>('PATCH', `/packages/${encodeURIComponent(id)}`, patch));
    await sleep(140);
    // Same order as the backend: DTO validation, null on required fields, then the service rules.
    mockThrowIfInvalid(validatePackageFields(patch, 'update'));
    mockThrowIfInvalid(nullRequiredFields(patch));
    mockPackagesInOrder();
    const pkg = db.packages.find((p) => p.id === id);
    if (!pkg) throw new ApiError('PACKAGE_NOT_FOUND', 404);
    const slug = patch.slug?.trim();
    if (slug && slug !== pkg.slug && db.packages.some((p) => p.slug === slug)) throw new ApiError('PACKAGE_SLUG_TAKEN', 409);
    if (patch.price !== undefined || patch.originalPrice !== undefined) {
      const price = patch.price ?? pkg.price;
      const originalPrice = patch.originalPrice === undefined ? (pkg.originalPrice ?? null) : patch.originalPrice;
      if (!isOriginalPriceValid(price, originalPrice)) throw new ApiError('PACKAGE_ORIGINAL_PRICE_INVALID', 400);
    }
    const servicesChanged = patch.serviceIds !== undefined;
    // Like the backend: only a sent list is validated (min 2, existing); otherwise the stored services are used as-is.
    const services = servicesChanged ? mockLoadPackageServices(patch.serviceIds!) : mockPackageServiceAvailability(pkg.serviceIds);
    const willBeActive = patch.active ?? pkg.active;
    if (needsAvailabilityCheck({ wasActive: pkg.active, willBeActive, servicesChanged })) {
      mockAssertPackageServicesAvailable(services);
    }
    if (slug !== undefined) pkg.slug = slug;
    if (patch.nameAr !== undefined) pkg.nameAr = patch.nameAr.trim();
    if (patch.nameEn !== undefined) pkg.nameEn = optionalText(patch.nameEn) ?? '';
    if (patch.descriptionAr !== undefined) pkg.description = patch.descriptionAr.trim();
    if (patch.descriptionEn !== undefined) pkg.descriptionEn = optionalText(patch.descriptionEn) ?? null;
    if (patch.badgeAr !== undefined) pkg.badgeText = optionalText(patch.badgeAr) ?? '';
    if (patch.badgeEn !== undefined) pkg.badgeEn = optionalText(patch.badgeEn) ?? null;
    if (patch.price !== undefined) pkg.price = patch.price;
    if (patch.originalPrice === null) delete pkg.originalPrice;
    else if (patch.originalPrice !== undefined) pkg.originalPrice = patch.originalPrice;
    if (patch.durationMinutes !== undefined) pkg.durationMinutes = patch.durationMinutes;
    if (servicesChanged) pkg.serviceIds = [...patch.serviceIds!];
    if (patch.featured !== undefined) pkg.featured = patch.featured;
    if (patch.active !== undefined) pkg.active = patch.active;
    if (patch.sortOrder !== undefined) pkg.sortOrder = patch.sortOrder;
    persist();
    return mockPackageResult(pkg);
  },

  /**
   * Admin: full display order of all packages (every id exactly once), else PACKAGE_ORDER_MISMATCH.
   * Only packages whose position changes are written; re-sending the current order changes nothing.
   */
  async reorderPackages(ids: string[]): Promise<SpaPackage[]> {
    if (USE_REAL_API) return (await http<ApiPackage[]>('PUT', '/packages/order', { ids })).map(fromApiPackage);
    await sleep(140);
    if (new Set(ids).size !== ids.length) throw new ApiError('VALIDATION_FAILED', 400, { fields: [{ field: 'ids', errors: ['arrayUnique'] }] });
    const ordered = mockPackagesInOrder();
    if (ids.length !== ordered.length || !ordered.every((p) => ids.includes(p.id))) {
      throw new ApiError('PACKAGE_ORDER_MISMATCH', 400, { expectedCount: ordered.length });
    }
    let changed = false;
    ids.forEach((pid, i) => {
      const p = db.packages.find((x) => x.id === pid)!;
      if (p.sortOrder !== i + 1) {
        p.sortOrder = i + 1;
        changed = true;
      }
    });
    if (changed) persist();
    return ids.map((pid) => mockPackageResult(db.packages.find((x) => x.id === pid)!));
  },

  async getReviews(): Promise<Review[]> {
    await sleep(120);
    return structuredClone(db.reviews);
  },

  async updateReviewStatus(id: string, status: Review['status']): Promise<Review> {
    await sleep(140);
    const review = db.reviews.find((r) => r.id === id);
    if (!review) throw new Error('التقييم غير موجود');
    review.status = status;
    persist();
    return structuredClone(review);
  },

  async getMarketingData(): Promise<{
    promotions: Promotion[];
    coupons: Coupon[];
    loyaltyLog: LoyaltyTransaction[];
  }> {
    await sleep(150);
    return {
      promotions: structuredClone(db.promotions),
      coupons: structuredClone(db.coupons),
      loyaltyLog: structuredClone(db.loyaltyLog),
    };
  },

  async createCoupon(coupon: Omit<Coupon, 'id' | 'usageCount'>): Promise<Coupon> {
    await sleep(180);
    const created: Coupon = { ...coupon, id: createId('cpn'), usageCount: 0 };
    db.coupons.unshift(created);
    persist();
    return structuredClone(created);
  },

  async toggleCoupon(id: string): Promise<Coupon> {
    await sleep(140);
    const target = db.coupons.find((c) => c.id === id);
    if (!target) throw new Error('الكوبون غير موجود');
    target.active = !target.active;
    persist();
    return structuredClone(target);
  },

  async getBlockedTimes(): Promise<BlockedTime[]> {
    await sleep(120);
    return structuredClone(db.blockedTimes);
  },

  async createBlockedTime(payload: Omit<BlockedTime, 'id' | 'branchName' | 'staffName'>): Promise<BlockedTime> {
    await sleep(180);
    const branch = db.branches.find((b) => b.id === payload.branchId);
    const staff = db.staff.find((s) => s.id === payload.staffId);
    const created: BlockedTime = {
      ...payload,
      id: createId('blk'),
      branchName: branch?.nameAr ?? 'الرياض',
      staffName: staff?.name ?? 'أخصائية',
    };
    db.blockedTimes.unshift(created);
    persist();
    return structuredClone(created);
  },

  async getTickets(): Promise<SupportTicket[]> {
    await sleep(130);
    return structuredClone(db.tickets);
  },

  async updateTicketStatus(id: string, status: SupportTicket['status']): Promise<SupportTicket> {
    await sleep(140);
    const ticket = db.tickets.find((t) => t.id === id);
    if (!ticket) throw new Error('التذكرة غير موجودة');
    ticket.status = status;
    persist();
    return structuredClone(ticket);
  },

  async getRoles(): Promise<RolePermission[]> {
    await sleep(100);
    return structuredClone(db.roles);
  },

  async getNotifications(): Promise<NotificationTemplate[]> {
    await sleep(120);
    return structuredClone(db.notifications);
  },

  async toggleNotificationChannel(
    id: string,
    channel: 'whatsappEnabled' | 'smsEnabled' | 'emailEnabled'
  ): Promise<NotificationTemplate> {
    await sleep(120);
    const n = db.notifications.find((item) => item.id === id);
    if (!n) throw new Error('القالب غير موجود');
    n[channel] = !n[channel];
    persist();
    return structuredClone(n);
  },

  async getSettings(): Promise<StoreSettings> {
    await sleep(120);
    return structuredClone(db.settings);
  },

  async updateSettings(partial: Partial<StoreSettings>): Promise<StoreSettings> {
    await sleep(200);
    db.settings = { ...db.settings, ...partial };
    persist();
    return structuredClone(db.settings);
  },

  async getInbox(): Promise<InboxConversation[]> {
    await sleep(130);
    return structuredClone(db.inbox);
  },

  async sendInboxReply(conversationId: string, text: string): Promise<InboxConversation> {
    await sleep(150);
    const conv = db.inbox.find((c) => c.id === conversationId);
    if (!conv) throw new Error('المحادثة غير موجودة');
    conv.messages.push({
      id: createId('msg'),
      sender: 'AGENT',
      text,
      timestamp: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
    });
    conv.lastMessage = text;
    conv.lastTimestamp = 'الآن';
    conv.unreadCount = 0;
    persist();
    return structuredClone(conv);
  },

  async getOnboarding(): Promise<OnboardingTask[]> {
    await sleep(100);
    return structuredClone(db.onboarding);
  },

  async toggleOnboarding(id: string): Promise<OnboardingTask[]> {
    await sleep(100);
    const task = db.onboarding.find((t) => t.id === id);
    if (task) {
      task.completed = !task.completed;
      persist();
    }
    return structuredClone(db.onboarding);
  },

  async getCmsContent(): Promise<{
    pages: CmsPage[];
    faqs: FaqItem[];
    banners: BannerItem[];
    themeConfig: StoreThemeConfig;
    homeSections: HomeSection[];
  }> {
    await sleep(120);
    return {
      pages: structuredClone(db.cmsPages),
      faqs: structuredClone(db.faqs),
      banners: structuredClone(db.banners),
      themeConfig: structuredClone(db.themeConfig),
      homeSections: structuredClone(db.homeSections).sort((a, b) => a.order - b.order),
    };
  },

  async saveCmsHomeBuilder(payload: {
    themeConfig: StoreThemeConfig;
    homeSections: HomeSection[];
  }): Promise<{ themeConfig: StoreThemeConfig; homeSections: HomeSection[] }> {
    await sleep(180);
    db.themeConfig = structuredClone(payload.themeConfig);
    db.homeSections = payload.homeSections.map((sec, idx) => ({
      ...sec,
      order: idx + 1,
    }));
    persist();
    return {
      themeConfig: structuredClone(db.themeConfig),
      homeSections: structuredClone(db.homeSections),
    };
  },

  async toggleCmsBanner(id: string, active: boolean): Promise<BannerItem> {
    await sleep(120);
    const banner = db.banners.find((b) => b.id === id);
    if (!banner) throw new Error('البانر غير موجود');
    banner.active = active;
    persist();
    return structuredClone(banner);
  },

  async checkDomainAvailability(rawQuery: string): Promise<DomainAvailabilityOption[]> {
    await sleep(320);
    const cleaned = rawQuery
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\.(sa|com\.sa|com|net|store|spa)$/i, '')
      .replace(/[^a-z0-9-]/g, '');
    const base = cleaned || 'letsrelax';
    const takenBases = new Set(['spa', 'relax', 'letsrelax', 'luxury', 'booking', 'salon']);
    const isCommon = takenBases.has(base);

    const candidates: Array<{ tld: string; price: number; baseTaken: boolean; recommended?: boolean }> = [
      { tld: '.sa', price: 140, baseTaken: isCommon && base === 'relax', recommended: true },
      { tld: '.com.sa', price: 120, baseTaken: false },
      { tld: '.com', price: 65, baseTaken: isCommon },
      { tld: '.store', price: 95, baseTaken: false },
      { tld: '.spa', price: 185, baseTaken: base === 'spa' },
    ];

    return candidates.map((c) => ({
      domain: `${base}${c.tld}`,
      tld: c.tld,
      available: !c.baseTaken && `${base}${c.tld}` !== db.settings.customDomain,
      priceSar: c.price,
      recommended: c.recommended,
    }));
  },

  async getWhatsAppHub(): Promise<{
    config: WhatsAppBusinessConfig;
    campaigns: WhatsAppCampaign[];
    pricing: MetaMessagingRate[];
    segmentCounts: Record<WhatsAppAudienceSegment, number>;
  }> {
    await sleep(150);
    const segmentCounts: Record<WhatsAppAudienceSegment, number> = {
      ALL: db.clients.length,
      CHAMPIONS: 0,
      LOYAL: 0,
      POTENTIAL: 0,
      NEW: 0,
      AT_RISK: 0,
      DORMANT: 0,
    };
    for (const c of db.clients) {
      const seg = getClientSegment(c);
      segmentCounts[seg] += 1;
    }

    return {
      config: structuredClone(db.whatsappConfig),
      campaigns: structuredClone(db.whatsappCampaigns),
      pricing: structuredClone(SEED_META_PRICING),
      segmentCounts,
    };
  },

  async updateWhatsAppConfig(
    partial: Partial<WhatsAppBusinessConfig>
  ): Promise<WhatsAppBusinessConfig> {
    await sleep(180);
    db.whatsappConfig = {
      ...db.whatsappConfig,
      ...partial,
      connectedAt:
        partial.connected && !db.whatsappConfig.connectedAt
          ? new Date().toISOString().slice(0, 10)
          : db.whatsappConfig.connectedAt,
    };
    persist();
    return structuredClone(db.whatsappConfig);
  },

  async sendWhatsAppTestMessage(payload: {
    recipientPhone: string;
    message: string;
  }): Promise<{ deliveredAt: string; messageId: string }> {
    await sleep(240);
    if (!db.whatsappConfig.connected) {
      throw new Error('يرجى ربط رقم واتساب الأعمال أولاً قبل إرسال رسالة تجريبية');
    }
    const cleanPhone = payload.recipientPhone.trim();
    if (!cleanPhone) {
      throw new Error('يرجى إدخال رقم الجوال المستلم');
    }
    return {
      deliveredAt: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
      messageId: `wamid.${Date.now().toString(36)}`,
    };
  },

  async createWhatsAppCampaign(payload: {
    title: string;
    segment: WhatsAppAudienceSegment;
    segmentLabel: string;
    templateName: string;
    messageBody: string;
    category: WhatsAppCampaign['category'];
    recipientsCount: number;
    mode: 'SEND_NOW' | 'SCHEDULE' | 'DRAFT';
    scheduledAt?: string;
  }): Promise<WhatsAppCampaign> {
    await sleep(220);
    const rate =
      SEED_META_PRICING.find((r) => r.category === payload.category)?.sarPerConversation ?? 0.18;
    const cost = Math.round(payload.recipientsCount * rate * 100) / 100;
    const now = new Date();
    const isSent = payload.mode === 'SEND_NOW';
    const delivered = isSent ? Math.max(0, Math.round(payload.recipientsCount * 0.98)) : 0;
    const read = isSent ? Math.max(0, Math.round(delivered * 0.84)) : 0;
    const replied = isSent ? Math.max(0, Math.round(read * 0.22)) : 0;
    const converted = isSent ? Math.max(0, Math.round(replied * 0.45)) : 0;

    const created: WhatsAppCampaign = {
      id: createId('wac'),
      title: payload.title.trim(),
      segment: payload.segment,
      segmentLabel: payload.segmentLabel,
      templateName: payload.templateName,
      messageBody: payload.messageBody.trim(),
      category: payload.category,
      recipientsCount: payload.recipientsCount,
      deliveredCount: delivered,
      readCount: read,
      repliedCount: replied,
      convertedBookings: converted,
      estimatedCostSar: cost,
      status: isSent ? 'SENT' : payload.mode === 'SCHEDULE' ? 'SCHEDULED' : 'DRAFT',
      scheduledAt: payload.mode === 'SCHEDULE' ? payload.scheduledAt : undefined,
      sentAt: isSent
        ? `${now.toISOString().slice(0, 10)} ${now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
        : undefined,
      createdAt: now.toISOString().slice(0, 10),
    };

    if (isSent) {
      db.whatsappConfig.monthlySpentSar =
        Math.round((db.whatsappConfig.monthlySpentSar + cost) * 100) / 100;
    }

    db.whatsappCampaigns.unshift(created);
    persist();
    return structuredClone(created);
  },

  async sendWhatsAppCampaignNow(id: string): Promise<WhatsAppCampaign> {
    await sleep(220);
    const target = db.whatsappCampaigns.find((c) => c.id === id);
    if (!target) {
      throw new Error('لم يتم العثور على الحملة');
    }
    const now = new Date();
    const delivered = Math.max(1, Math.round(target.recipientsCount * 0.98));
    const read = Math.round(delivered * 0.85);
    const replied = Math.round(read * 0.21);
    const converted = Math.round(replied * 0.42);
    target.status = 'SENT';
    target.deliveredCount = delivered;
    target.readCount = read;
    target.repliedCount = replied;
    target.convertedBookings = converted;
    target.scheduledAt = undefined;
    target.sentAt = `${now.toISOString().slice(0, 10)} ${now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
    db.whatsappConfig.monthlySpentSar =
      Math.round((db.whatsappConfig.monthlySpentSar + target.estimatedCostSar) * 100) / 100;
    persist();
    return structuredClone(target);
  },

  async deleteWhatsAppCampaign(id: string): Promise<void> {
    await sleep(140);
    db.whatsappCampaigns = db.whatsappCampaigns.filter((c) => c.id !== id);
    persist();
  },

  async getMessageSequences(): Promise<MessageSequence[]> {
    await sleep(140);
    return structuredClone(db.messageSequences);
  },

  async toggleMessageSequence(id: string): Promise<MessageSequence> {
    await sleep(140);
    const seq = db.messageSequences.find((s) => s.id === id);
    if (!seq) {
      throw new Error('لم يتم العثور على السلسلة التلقائية');
    }
    seq.active = !seq.active;
    seq.updatedAt = new Date().toISOString().slice(0, 10);
    persist();
    return structuredClone(seq);
  },

  async createMessageSequence(
    payload: Omit<MessageSequence, 'id' | 'enrolledClients' | 'messagesSent' | 'conversionRate' | 'updatedAt'>
  ): Promise<MessageSequence> {
    await sleep(200);
    const created: MessageSequence = {
      ...structuredClone(payload),
      id: createId('seq'),
      enrolledClients: 0,
      messagesSent: 0,
      conversionRate: 0,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    db.messageSequences.unshift(created);
    persist();
    return structuredClone(created);
  },

  async updateMessageSequence(
    id: string,
    payload: Omit<MessageSequence, 'id' | 'enrolledClients' | 'messagesSent' | 'conversionRate' | 'updatedAt'>
  ): Promise<MessageSequence> {
    await sleep(180);
    const seq = db.messageSequences.find((s) => s.id === id);
    if (!seq) {
      throw new Error('لم يتم العثور على السلسلة التلقائية');
    }
    seq.name = payload.name;
    seq.description = payload.description;
    seq.trigger = payload.trigger;
    seq.triggerLabel = payload.triggerLabel;
    seq.active = payload.active;
    seq.steps = structuredClone(payload.steps);
    seq.updatedAt = new Date().toISOString().slice(0, 10);
    persist();
    return structuredClone(seq);
  },

  async deleteMessageSequence(id: string): Promise<void> {
    await sleep(140);
    db.messageSequences = db.messageSequences.filter((s) => s.id !== id);
    persist();
  },

  async getBlogPosts(): Promise<BlogPost[]> {
    await sleep(140);
    return structuredClone(db.blogPosts);
  },

  async createBlogPost(
    payload: Omit<BlogPost, 'id' | 'viewsCount' | 'publishedAt' | 'updatedAt'>
  ): Promise<BlogPost> {
    await sleep(200);
    const today = new Date().toISOString().slice(0, 10);
    const created: BlogPost = {
      ...structuredClone(payload),
      id: createId('blog'),
      viewsCount: 0,
      publishedAt: today,
      updatedAt: today,
    };
    db.blogPosts.unshift(created);
    persist();
    return structuredClone(created);
  },

  async updateBlogPost(
    id: string,
    payload: Partial<Omit<BlogPost, 'id' | 'viewsCount' | 'publishedAt'>>
  ): Promise<BlogPost> {
    await sleep(160);
    const post = db.blogPosts.find((p) => p.id === id);
    if (!post) {
      throw new Error('لم يتم العثور على المقال');
    }
    Object.assign(post, structuredClone(payload), {
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    persist();
    return structuredClone(post);
  },

  async deleteBlogPost(id: string): Promise<void> {
    await sleep(140);
    db.blogPosts = db.blogPosts.filter((p) => p.id !== id);
    persist();
  },

  async createTicket(payload: {
    clientName: string;
    clientPhone: string;
    subject: string;
    category: SupportTicket['category'];
    priority: SupportTicket['priority'];
    details: string;
  }): Promise<SupportTicket> {
    await sleep(180);
    const nextNum = 1043 + db.tickets.length;
    const created: SupportTicket = {
      id: createId('tkt'),
      ticketNumber: `TKT-${nextNum}`,
      clientName: payload.clientName.trim(),
      clientPhone: payload.clientPhone.trim(),
      subject: payload.subject.trim(),
      category: payload.category,
      priority: payload.priority,
      status: 'OPEN',
      assignee: 'فريق الدعم الفني',
      createdAt: new Date().toISOString().slice(0, 10),
      lastReply: payload.details.trim() || 'تم استلام التذكرة وجارٍ مراجعتها.',
    };
    db.tickets.unshift(created);
    persist();
    return structuredClone(created);
  },

  async getOfficialHolidays(): Promise<OfficialHoliday[]> {
    await sleep(130);
    return structuredClone(db.officialHolidays).sort((a, b) =>
      a.startDate.localeCompare(b.startDate)
    );
  },

  async createOfficialHoliday(
    payload: Omit<OfficialHoliday, 'id'>
  ): Promise<OfficialHoliday> {
    await sleep(180);
    const created: OfficialHoliday = {
      ...structuredClone(payload),
      id: createId('hol'),
    };
    db.officialHolidays.unshift(created);
    persist();
    return structuredClone(created);
  },

  async updateOfficialHoliday(
    id: string,
    payload: Partial<Omit<OfficialHoliday, 'id'>>
  ): Promise<OfficialHoliday> {
    await sleep(140);
    const target = db.officialHolidays.find((h) => h.id === id);
    if (!target) {
      throw new Error('لم يتم العثور على الإجازة المطلوبة');
    }
    Object.assign(target, structuredClone(payload));
    persist();
    return structuredClone(target);
  },

  async deleteOfficialHoliday(id: string): Promise<void> {
    await sleep(140);
    db.officialHolidays = db.officialHolidays.filter((h) => h.id !== id);
    persist();
  },

  async getChangelogHub(): Promise<{
    entries: ChangelogEntry[];
    suggestions: FeatureSuggestion[];
  }> {
    await sleep(130);
    return {
      entries: structuredClone(db.changelog),
      suggestions: structuredClone(db.featureSuggestions),
    };
  },

  async submitFeatureSuggestion(payload: {
    title: string;
    details: string;
  }): Promise<FeatureSuggestion> {
    await sleep(180);
    const created: FeatureSuggestion = {
      id: createId('sug'),
      title: payload.title.trim(),
      details: payload.details.trim(),
      votes: 1,
      status: 'UNDER_REVIEW',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    db.featureSuggestions.unshift(created);
    persist();
    return structuredClone(created);
  },

  async upvoteFeatureSuggestion(id: string): Promise<FeatureSuggestion> {
    await sleep(120);
    const sug = db.featureSuggestions.find((s) => s.id === id);
    if (!sug) throw new Error('الاقتراح غير موجود');
    sug.votes += 1;
    persist();
    return structuredClone(sug);
  },

  async getTrackingPixels(): Promise<TrackingPixelConfig[]> {
    await sleep(130);
    return structuredClone(db.trackingPixels);
  },

  async saveTrackingPixel(
    id: string,
    payload: Partial<Omit<TrackingPixelConfig, 'id' | 'platform' | 'nameAr'>>
  ): Promise<TrackingPixelConfig> {
    await sleep(160);
    const px = db.trackingPixels.find((p) => p.id === id);
    if (!px) throw new Error('أداة التتبع غير موجودة');
    Object.assign(px, structuredClone(payload));
    persist();
    return structuredClone(px);
  },

  async testTrackingPixel(id: string): Promise<TrackingPixelConfig> {
    await sleep(220);
    const px = db.trackingPixels.find((p) => p.id === id);
    if (!px) throw new Error('أداة التتبع غير موجودة');
    if (!px.pixelId.trim()) {
      throw new Error(`يرجى إدخال معرّف ${px.nameAr} أولاً قبل إجراء الفحص`);
    }
    px.lastTestedAt = `${new Date().toISOString().slice(0, 10)} ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
    px.lastTestStatus = 'OK';
    persist();
    return structuredClone(px);
  },

  async getBillingState(): Promise<BillingState> {
    await sleep(140);
    return structuredClone(db.billingState);
  },

  async changeSubscriptionPlan(payload: {
    planId: SubscriptionPlanId;
    billingCycle: 'MONTHLY' | 'ANNUAL';
  }): Promise<BillingState> {
    await sleep(220);
    const planPrices: Record<SubscriptionPlanId, { name: string; monthly: number }> = {
      BASIC: { name: 'الباقة الأساسية', monthly: 199 },
      PRO: { name: 'الباقة الاحترافية (Pro)', monthly: 499 },
      ENTERPRISE: { name: 'باقة المؤسسات (Enterprise)', monthly: 999 },
    };
    const info = planPrices[payload.planId];
    const total =
      payload.billingCycle === 'ANNUAL' ? Math.round(info.monthly * 12 * 0.8) : info.monthly;
    const subtotal = Math.round((total / 1.15) * 100) / 100;
    const vat = Math.round((total - subtotal) * 100) / 100;
    const nextNum = 12 + db.billingState.invoices.length;

    db.billingState.planId = payload.planId;
    db.billingState.billingCycle = payload.billingCycle;
    db.billingState.invoices.unshift({
      id: createId('inv'),
      invoiceNumber: `INV-2026-${nextNum}`,
      date: new Date().toISOString().slice(0, 10),
      description: `تحديث الاشتراك إلى ${info.name} (${payload.billingCycle === 'ANNUAL' ? 'سنوي' : 'شهري'})`,
      subtotalSar: subtotal,
      vatSar: vat,
      totalSar: total,
      status: 'PAID',
    });
    persist();
    return structuredClone(db.billingState);
  },

  async toggleBillingAutoRenew(autoRenew: boolean): Promise<BillingState> {
    await sleep(130);
    db.billingState.autoRenew = autoRenew;
    persist();
    return structuredClone(db.billingState);
  },

  async addBillingPaymentMethod(payload: {
    brand: BillingPaymentMethod['brand'];
    last4: string;
    expiry: string;
    holderName: string;
  }): Promise<BillingState> {
    await sleep(180);
    db.billingState.paymentMethods.forEach((pm) => {
      pm.isDefault = false;
    });
    db.billingState.paymentMethods.unshift({
      id: createId('pm'),
      brand: payload.brand,
      last4: payload.last4,
      expiry: payload.expiry,
      holderName: payload.holderName,
      isDefault: true,
    });
    persist();
    return structuredClone(db.billingState);
  },

  async setDefaultBillingPaymentMethod(id: string): Promise<BillingState> {
    await sleep(130);
    db.billingState.paymentMethods.forEach((pm) => {
      pm.isDefault = pm.id === id;
    });
    persist();
    return structuredClone(db.billingState);
  },

  async getMobileAppConfig(): Promise<MobileAppConfig> {
    await sleep(130);
    return structuredClone(db.mobileAppConfig);
  },

  async updateMobileAppConfig(
    partial: Partial<Omit<MobileAppConfig, 'pushHistory'>>
  ): Promise<MobileAppConfig> {
    await sleep(170);
    db.mobileAppConfig = { ...db.mobileAppConfig, ...partial };
    persist();
    return structuredClone(db.mobileAppConfig);
  },

  async sendMobilePushBroadcast(payload: {
    title: string;
    body: string;
    targetAudience: 'ALL' | 'VIP' | 'RIYADH_JEDDAH';
  }): Promise<MobileAppConfig> {
    await sleep(220);
    const audienceCount =
      payload.targetAudience === 'ALL'
        ? db.mobileAppConfig.monthlyActiveUsers
        : payload.targetAudience === 'VIP'
          ? 840
          : 4120;
    const now = new Date();
    db.mobileAppConfig.pushHistory.unshift({
      id: createId('push'),
      title: payload.title.trim(),
      body: payload.body.trim(),
      targetAudience: payload.targetAudience,
      sentCount: audienceCount,
      openRatePercent: 0,
      sentAt: `${now.toISOString().slice(0, 10)} ${now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`,
    });
    persist();
    return structuredClone(db.mobileAppConfig);
  },

  async getMarketplaceAddons(): Promise<MarketplaceAddon[]> {
    await sleep(120);
    return structuredClone(db.marketplaceAddons);
  },

  async getAddonBySlug(slug: string): Promise<MarketplaceAddon | undefined> {
    await sleep(90);
    const found = db.marketplaceAddons.find((a) => a.slug === slug);
    return found ? structuredClone(found) : undefined;
  },

  async updateAddonStatus(idOrSlug: string, status: AddonStatus): Promise<MarketplaceAddon> {
    await sleep(180);
    const addon = db.marketplaceAddons.find((a) => a.id === idOrSlug || a.slug === idOrSlug);
    if (!addon) {
      throw new Error('لم يتم العثور على الإضافة المطلوبة');
    }
    addon.status = status;
    if (status === 'ACTIVE') {
      addon.activatedAt = new Date().toISOString().slice(0, 10);
    }
    persist();
    return structuredClone(addon);
  },

  async getPosTerminalData(): Promise<{
    products: PosRetailProduct[];
    receipts: PosOrderReceipt[];
    services: SpaService[];
    branches: Branch[];
    clients: Client[];
  }> {
    await sleep(130);
    return {
      products: structuredClone(db.posProducts),
      receipts: structuredClone(db.posReceipts),
      services: structuredClone(db.services),
      branches: structuredClone(db.branches),
      clients: structuredClone(db.clients),
    };
  },

  async checkoutPosOrder(payload: {
    branchId: string;
    clientName: string;
    paymentMethod: PaymentMethod;
    discountSar: number;
    items: PosReceiptLine[];
  }): Promise<PosOrderReceipt> {
    await sleep(220);
    const branch = db.branches.find((b) => b.id === payload.branchId) ?? db.branches[0];
    const gross = payload.items.reduce((sum, i) => sum + i.total, 0);
    const discount = Math.min(gross, Math.max(0, payload.discountSar));
    const total = Math.max(0, gross - discount);
    const vat = Math.round(total * 0.15 * 100) / 100;
    const subtotal = Math.round((total - vat) * 100) / 100;
    const nextNum = 9043 + db.posReceipts.length;
    const now = new Date();

    const receipt: PosOrderReceipt = {
      id: createId('posr'),
      receiptNumber: `POS-${nextNum}`,
      branchId: branch?.id ?? 'br-malqa',
      branchName: branch?.nameAr ?? 'فرع الرياض — الملقا',
      clientName: payload.clientName.trim() || 'عميلة زيارة مباشرة',
      cashierName: 'ليان السديري',
      paymentMethod: payload.paymentMethod,
      subtotalSar: subtotal,
      vatSar: vat,
      discountSar: discount,
      totalSar: total,
      items: structuredClone(payload.items),
      createdAt: `${now.toISOString().slice(0, 10)} ${now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`,
    };

    for (const line of payload.items) {
      const prod = db.posProducts.find((p) => p.nameAr === line.name);
      if (prod) {
        prod.stockQty = Math.max(0, prod.stockQty - line.quantity);
      }
      const inv = db.inventoryItems.find((i) => i.nameAr === line.name);
      if (inv) {
        inv.stockQty = Math.max(0, inv.stockQty - line.quantity);
      }
    }

    db.posReceipts.unshift(receipt);
    persist();
    return structuredClone(receipt);
  },

  async getInventoryItems(): Promise<InventoryItem[]> {
    await sleep(120);
    return structuredClone(db.inventoryItems);
  },

  async adjustInventoryStock(id: string, delta: number): Promise<InventoryItem> {
    await sleep(120);
    const item = db.inventoryItems.find((i) => i.id === id);
    if (!item) throw new Error('الصنف غير موجود');
    item.stockQty = Math.max(0, item.stockQty + delta);
    if (delta > 0) {
      item.lastRestockedAt = new Date().toISOString().slice(0, 10);
    }
    persist();
    return structuredClone(item);
  },

  async createInventoryItem(
    payload: Omit<InventoryItem, 'id' | 'lastRestockedAt'>
  ): Promise<InventoryItem> {
    await sleep(160);
    const created: InventoryItem = {
      ...payload,
      id: createId('invi'),
      lastRestockedAt: new Date().toISOString().slice(0, 10),
    };
    db.inventoryItems.unshift(created);
    persist();
    return structuredClone(created);
  },

  async getPurchasesHub(): Promise<{
    suppliers: Supplier[];
    purchaseOrders: PurchaseOrder[];
    branches: Branch[];
  }> {
    await sleep(120);
    return {
      suppliers: structuredClone(db.suppliers),
      purchaseOrders: structuredClone(db.purchaseOrders),
      branches: structuredClone(db.branches),
    };
  },

  async createPurchaseOrder(payload: {
    supplierId: string;
    branchName: string;
    itemsSummary: string;
    itemsCount: number;
    totalSar: number;
    expectedDate: string;
  }): Promise<PurchaseOrder> {
    await sleep(180);
    const sup = db.suppliers.find((s) => s.id === payload.supplierId) ?? db.suppliers[0];
    if (!sup) throw new Error('يرجى اختيار مورد صحيح');
    const nextNum = 109 + db.purchaseOrders.length;
    const created: PurchaseOrder = {
      id: createId('po'),
      poNumber: `PO-2026-${nextNum}`,
      supplierId: sup.id,
      supplierName: sup.nameAr,
      branchName: payload.branchName,
      itemsSummary: payload.itemsSummary.trim(),
      itemsCount: Math.max(1, payload.itemsCount),
      totalSar: Math.max(0, payload.totalSar),
      status: 'ORDERED',
      expectedDate: payload.expectedDate,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    sup.totalOrders += 1;
    sup.balanceDueSar += created.totalSar;
    db.purchaseOrders.unshift(created);
    persist();
    return structuredClone(created);
  },

  async updatePurchaseOrderStatus(id: string, status: PurchaseOrderStatus): Promise<PurchaseOrder> {
    await sleep(140);
    const po = db.purchaseOrders.find((p) => p.id === id);
    if (!po) throw new Error('أمر الشراء غير موجود');
    po.status = status;
    persist();
    return structuredClone(po);
  },

  async createSupplier(payload: Omit<Supplier, 'id' | 'totalOrders' | 'balanceDueSar'>): Promise<Supplier> {
    await sleep(160);
    const created: Supplier = {
      ...payload,
      id: createId('sup'),
      totalOrders: 0,
      balanceDueSar: 0,
    };
    db.suppliers.unshift(created);
    persist();
    return structuredClone(created);
  },

  async getExpenses(): Promise<ExpenseEntry[]> {
    await sleep(120);
    return structuredClone(db.expenses);
  },

  async createExpense(payload: {
    title: string;
    category: ExpenseCategory;
    categoryLabel: string;
    branchName: string;
    vendorName: string;
    amountSar: number;
    vatIncluded: boolean;
    paymentMethod: ExpenseEntry['paymentMethod'];
    date: string;
    receiptRef: string;
    notes?: string;
  }): Promise<ExpenseEntry> {
    await sleep(160);
    const created: ExpenseEntry = {
      ...payload,
      id: createId('exp'),
    };
    db.expenses.unshift(created);
    persist();
    return structuredClone(created);
  },

  async deleteExpense(id: string): Promise<void> {
    await sleep(120);
    db.expenses = db.expenses.filter((e) => e.id !== id);
    persist();
  },

  async getCourierMissions(): Promise<{
    missions: CourierMission[];
    drivers: DeliveryDriver[];
  }> {
    await sleep(120);
    return {
      missions: structuredClone(db.courierMissions),
      drivers: structuredClone(db.drivers),
    };
  },

  async updateCourierMissionStatus(
    id: string,
    status: CourierMissionStatus
  ): Promise<CourierMission> {
    await sleep(140);
    const mission = db.courierMissions.find((m) => m.id === id);
    if (!mission) throw new Error('لم يتم العثور على مهمة التوصيل');
    mission.status = status;
    if (status === 'DELIVERED' || status === 'ARRIVED') {
      mission.etaMinutes = 0;
    }
    persist();
    return structuredClone(mission);
  },

  async dispatchCourierMission(payload: {
    orderNumber: string;
    clientName: string;
    clientPhone: string;
    district: string;
    cityName: string;
    driverId: string;
    kitItemsSummary: string;
  }): Promise<CourierMission> {
    await sleep(180);
    const driver = db.drivers.find((d) => d.id === payload.driverId) ?? db.drivers[0];
    const now = new Date();
    const created: CourierMission = {
      id: createId('cm'),
      orderNumber: payload.orderNumber.trim() || `#${2810 + db.courierMissions.length}`,
      clientName: payload.clientName.trim(),
      clientPhone: payload.clientPhone.trim(),
      district: payload.district.trim(),
      cityName: payload.cityName,
      driverName: driver?.name ?? 'خالد السبيعي',
      driverPhone: driver?.phone ?? '+966551234001',
      vehicleType: driver?.vehicle ?? 'سيارة خدمة مجهزة',
      kitItemsSummary: payload.kitItemsSummary.trim(),
      status: 'PENDING_PICKUP',
      etaMinutes: 25,
      dispatchedAt: now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
    };
    db.courierMissions.unshift(created);
    persist();
    return structuredClone(created);
  },

  async getWarrantyClaims(): Promise<WarrantyClaim[]> {
    await sleep(120);
    return structuredClone(db.warrantyClaims);
  },

  async createWarrantyClaim(payload: {
    equipmentName: string;
    serialNumber: string;
    branchName: string;
    coverageType: WarrantyClaim['coverageType'];
    issueDescription: string;
    expiryDate: string;
  }): Promise<WarrantyClaim> {
    await sleep(160);
    const nextNum = 403 + db.warrantyClaims.length;
    const created: WarrantyClaim = {
      ...payload,
      id: createId('war'),
      claimNumber: `WR-${nextNum}`,
      status: 'OPEN',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    db.warrantyClaims.unshift(created);
    persist();
    return structuredClone(created);
  },

  async updateWarrantyClaimStatus(id: string, status: WarrantyClaimStatus): Promise<WarrantyClaim> {
    await sleep(140);
    const claim = db.warrantyClaims.find((c) => c.id === id);
    if (!claim) throw new Error('طلب الضمان غير موجود');
    claim.status = status;
    persist();
    return structuredClone(claim);
  },

  async getSmartLocks(): Promise<{
    locks: SmartLockDevice[];
    logs: SmartLockAccessLog[];
  }> {
    await sleep(120);
    return {
      locks: structuredClone(db.smartLocks),
      logs: structuredClone(db.smartLockLogs),
    };
  },

  async toggleSmartLockState(id: string): Promise<{
    lock: SmartLockDevice;
    logs: SmartLockAccessLog[];
  }> {
    await sleep(160);
    const lock = db.smartLocks.find((l) => l.id === id);
    if (!lock) throw new Error('القفل غير موجود');
    lock.locked = !lock.locked;
    const now = new Date();
    const stamp = `${now.toISOString().slice(0, 10)} ${now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
    lock.lastAccessText = lock.locked ? 'تم الإغلاق عن بُعد من الإدارة' : 'تم الفتح عن بُعد من الإدارة';
    lock.lastAccessAt = `اليوم ${now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
    db.smartLockLogs.unshift({
      id: createId('llog'),
      lockId: lock.id,
      lockName: lock.nameAr,
      actorName: 'ليان السديري (الإدارة)',
      method: 'APP',
      action: lock.locked ? 'LOCK' : 'UNLOCK',
      timestamp: stamp,
    });
    persist();
    return {
      lock: structuredClone(lock),
      logs: structuredClone(db.smartLockLogs),
    };
  },

  async generateSmartLockPin(lockId: string, actorName: string): Promise<{ pin: string; lock: SmartLockDevice }> {
    await sleep(150);
    const lock = db.smartLocks.find((l) => l.id === lockId);
    if (!lock) throw new Error('القفل غير موجود');
    const pin = String(Math.floor(100000 + Math.random() * 899999));
    lock.activePinCodesCount += 1;
    const now = new Date();
    db.smartLockLogs.unshift({
      id: createId('llog'),
      lockId: lock.id,
      lockName: lock.nameAr,
      actorName: `${actorName.trim() || 'عضوة فريق'} (كود PIN جديد)`,
      method: 'PIN',
      action: 'UNLOCK',
      timestamp: `${now.toISOString().slice(0, 10)} ${now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`,
    });
    persist();
    return { pin, lock: structuredClone(lock) };
  },

  async getAdvancedCommissions(): Promise<{
    rules: CommissionTierRule[];
    payouts: StaffCommissionPayout[];
  }> {
    await sleep(120);
    return {
      rules: structuredClone(db.commissionRules),
      payouts: structuredClone(db.commissionPayouts),
    };
  },

  async toggleCommissionRule(id: string): Promise<CommissionTierRule> {
    await sleep(120);
    const rule = db.commissionRules.find((r) => r.id === id);
    if (!rule) throw new Error('الشريحة غير موجودة');
    rule.active = !rule.active;
    persist();
    return structuredClone(rule);
  },

  async createCommissionRule(payload: Omit<CommissionTierRule, 'id'>): Promise<CommissionTierRule> {
    await sleep(150);
    const created: CommissionTierRule = {
      ...payload,
      id: createId('tier'),
    };
    db.commissionRules.push(created);
    persist();
    return structuredClone(created);
  },

  async approveCommissionPayout(
    id: string,
    nextStatus: StaffCommissionPayout['status']
  ): Promise<StaffCommissionPayout> {
    await sleep(140);
    const payout = db.commissionPayouts.find((p) => p.id === id);
    if (!payout) throw new Error('كشف العمولة غير موجود');
    payout.status = nextStatus;
    persist();
    return structuredClone(payout);
  },

  async globalSearch(query: string): Promise<SearchResultGroup[]> {
    await sleep(150);
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const groups: SearchResultGroup[] = [];

    const matchedClients = db.clients
      .filter((c) => c.fullName.toLowerCase().includes(q) || c.phone.includes(q))
      .slice(0, 4);
    if (matchedClients.length > 0) {
      groups.push({
        type: 'CLIENT',
        label: 'العميلات',
        items: matchedClients.map((c) => ({
          id: c.id,
          title: c.fullName,
          subtitle: `${c.phone} · ${c.cityName}`,
          route: `/admin/clients?client=${c.id}`,
          badge: c.tags[0],
        })),
      });
    }

    const matchedOrders = db.orders
      .filter((o) => o.orderNumber.toLowerCase().includes(q) || o.clientName.toLowerCase().includes(q))
      .slice(0, 4);
    if (matchedOrders.length > 0) {
      groups.push({
        type: 'ORDER',
        label: 'الطلبات',
        items: matchedOrders.map((o) => ({
          id: o.id,
          title: `طلب ${o.orderNumber} — ${o.clientName}`,
          subtitle: `${o.total} ر.س · ${o.branchName}`,
          route: `/admin/orders?order=${o.id}`,
        })),
      });
    }

    const matchedBookings = db.bookings
      .filter(
        (b) =>
          b.bookingNumber.toLowerCase().includes(q) ||
          b.serviceName.toLowerCase().includes(q) ||
          b.staffName.toLowerCase().includes(q)
      )
      .slice(0, 4);
    if (matchedBookings.length > 0) {
      groups.push({
        type: 'BOOKING',
        label: 'الحجوزات',
        items: matchedBookings.map((b) => ({
          id: b.id,
          title: `${b.bookingNumber} — ${b.serviceName}`,
          subtitle: `${b.date} · ${b.startTime} · ${b.staffName}`,
          route: `/admin/bookings?booking=${b.id}`,
        })),
      });
    }

    const matchedServices = db.services
      .filter((s) => s.nameAr.toLowerCase().includes(q) || s.category.toLowerCase().includes(q))
      .slice(0, 4);
    if (matchedServices.length > 0) {
      groups.push({
        type: 'SERVICE',
        label: 'الخدمات',
        items: matchedServices.map((s) => ({
          id: s.id,
          title: s.nameAr,
          subtitle: `${s.price} ر.س · ${s.durationMinutes} دقيقة`,
          route: `/admin/services`,
        })),
      });
    }

    return groups;
  },
};
