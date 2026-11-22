export type UserRole = 'ADMIN' | 'STAFF' | 'CLIENT';

export type BookingStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'ON_WAY'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'NO_SHOW'
  | 'CANCELLED';

export type OrderStatus =
  | 'PENDING'
  | 'AWAITING_CLIENT'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID' | 'REFUNDED';

export type PaymentMethod = 'CASH' | 'MADA' | 'APPLE_PAY' | 'BANK_TRANSFER' | 'STC_PAY' | 'LOYALTY' | 'LINK';

export type OrderSource = 'STOREFRONT' | 'WHATSAPP' | 'INSTAGRAM' | 'CALL' | 'ADMIN' | 'POS';

export type ClientTag =
  | 'جديدة'
  | 'عميلة مميزة'
  | 'VIP'
  | 'باقات'
  | 'متكررة'
  | 'تفضل الهدوء';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  avatarUrl?: string;
  cityId?: string;
  branchId?: string;
  specialty?: string;
  rating?: number;
  commissionRate?: number;
  loyaltyPoints?: number;
  password?: string;
  /** P6 (real API): a staff account with a temporary password must change it before using other screens. */
  mustChangePassword?: boolean;
}

export interface City {
  id: string;
  nameAr: string;
  nameEn: string;
  active: boolean;
  deliveryFee: number;
  branchesCount: number;
  neighborhoods: string[];
  /** Bilingual neighborhoods (real API; the mock fills it on edit). */
  neighborhoodItems?: { nameAr: string; nameEn?: string | null }[];
}

export interface Branch {
  id: string;
  nameAr: string;
  nameEn?: string | null;
  cityId: string;
  cityName: string;
  phone: string;
  /** Arabic address. */
  address: string;
  addressEn?: string | null;
  active: boolean;
  /** Arabic working hours summary. */
  workingHoursSummary: string;
  workingHoursSummaryEn?: string | null;
  staffCount: number;
}

export interface ServiceAddon {
  id: string;
  nameAr: string;
  price: number;
  durationMinutes: number;
  descriptionAr: string;
}

export interface SpaService {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  category: string;
  price: number;
  originalPrice?: number;
  durationMinutes: number;
  shortDescription: string;
  description: string;
  benefits: string[];
  includes: string[];
  popular: boolean;
  active: boolean;
  rating: number;
  reviewsCount: number;
  accentColor: string;
  addons: ServiceAddon[];
  /** Real API only (additive): category reference and English category name. */
  categoryId?: string;
  categoryEn?: string | null;
  /** Real API only (additive), used to prefill the admin edit form. */
  shortDescriptionEn?: string | null;
  descriptionEn?: string | null;
  sortOrder?: number;
  /**
   * Real API only (additive): benefits + includes with English text. Public: active only; admin: all.
   * `benefits` / `includes` above stay the active Arabic strings.
   */
  highlights?: ServiceHighlight[];
  /** Mock mode only: full add-on records (inactive included). The real API serves these from GET /services/:id/addons. */
  addonItems?: ServiceAddonAdmin[];
}

/**
 * Admin view of an add-on (GET /services/:id/addons): all fields, inactive included.
 * The public `SpaService.addons` keeps the smaller `ServiceAddon` shape with active add-ons only.
 */
export interface ServiceAddonAdmin {
  id: string;
  serviceId: string;
  nameAr: string;
  nameEn: string | null;
  descriptionAr: string;
  descriptionEn: string | null;
  /** SAR, VAT-inclusive */
  price: number;
  durationMinutes: number;
  sortOrder: number;
  active: boolean;
}

export type ServiceHighlightKind = 'BENEFIT' | 'INCLUDE';

/** One benefit (BENEFIT) or home-kit item (INCLUDE) of a service. Deactivated, never deleted. */
export interface ServiceHighlight {
  id: string;
  serviceId: string;
  kind: ServiceHighlightKind;
  textAr: string;
  textEn: string | null;
  sortOrder: number;
  active: boolean;
}

/** GET /service-categories. Read-only until category management (W1 S5). */
export interface ServiceCategory {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string | null;
  sortOrder: number;
  active: boolean;
  /** Admin responses only (W1 S4): services in this category, all / active. */
  servicesCount?: number;
  activeServicesCount?: number;
}

export interface SpaPackage {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  price: number;
  /** Optional since W1 S5A (D2): absent when the package has no "before discount" price. */
  originalPrice?: number;
  /** Derived: max(0, originalPrice - price), 0 without originalPrice. */
  savings: number;
  durationMinutes: number;
  serviceIds: string[];
  /** Current names of the included services (derived, never stored copies). */
  serviceNames: string[];
  /** Arabic description. */
  description: string;
  /** Arabic badge ('' when none). */
  badgeText: string;
  active: boolean;
  featured: boolean;
  // Additive (real API and mock):
  descriptionEn?: string | null;
  badgeEn?: string | null;
  sortOrder?: number;
  // Admin responses only:
  services?: PackageServiceInfo[];
  servicesTotalPrice?: number;
  servicesTotalDuration?: number;
  /** True if any included service is inactive or in an inactive category (hidden from visitors). */
  hasUnavailableServices?: boolean;
}

/** A service inside a package, as seen by admins. */
export interface PackageServiceInfo {
  id: string;
  nameAr: string;
  nameEn: string | null;
  price: number;
  durationMinutes: number;
  active: boolean;
  categoryActive: boolean;
  /** active AND categoryActive */
  available: boolean;
}

export interface ClientAddress {
  id: string;
  label: string;
  cityId: string;
  cityName: string;
  district: string;
  street: string;
  lat: number;
  lng: number;
  notes?: string;
}

export interface ClientNote {
  id: string;
  text: string;
  visibility: 'INTERNAL' | 'PREFERENCE';
  author: string;
  createdAt: string;
}

export interface ClientDocument {
  id: string;
  name: string;
  category: 'HEALTH_FORM' | 'CONSENT' | 'ID' | 'OTHER';
  fileSizeLabel: string;
  uploadedBy: string;
  createdAt: string;
  previewDataUrl?: string;
}

export interface Client {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  email?: string;
  type: 'INDIVIDUAL' | 'VIP_GROUP';
  tags: ClientTag[];
  isSaudi: boolean;
  cityId: string;
  cityName: string;
  address: string;
  notes?: string;
  clientNotes?: ClientNote[];
  documents?: ClientDocument[];
  loyaltyPoints: number;
  totalOrders: number;
  totalSpent: number;
  lastVisit?: string;
  createdAt: string;
  addresses: ClientAddress[];
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  branchId: string;
  branchName: string;
  cityName: string;
  specialty: string;
  bio: string;
  rating: number;
  completedSessions: number;
  todaySessions: number;
  commissionRate: number;
  monthlyEarnings: number;
  active: boolean;
  hasAccount: boolean;
  workingDays: string[];
  shiftStart: string;
  shiftEnd: string;
  serviceIds: string[];
}

export interface Booking {
  id: string;
  bookingNumber: string;
  orderId: string;
  orderNumber: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  staffId: string;
  staffName: string;
  serviceId: string;
  serviceName: string;
  addonNames: string[];
  branchId: string;
  branchName: string;
  cityName: string;
  address: string;
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  price: number;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  locationSent?: boolean;
  locationUrl?: string;
  notes?: string;
  isGift: boolean;
  giftRecipientName?: string;
  giftRecipientPhone?: string;
  giftMessage?: string;
  createdAt: string;
}

export interface DeliveryDriver {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  branchId: string;
  branchName: string;
  active: boolean;
}

export interface OrderItem {
  id: string;
  itemType: 'SERVICE' | 'PACKAGE' | 'ADDON';
  itemId: string;
  name: string;
  staffId?: string;
  staffName?: string;
  date?: string;
  time?: string;
  durationMinutes?: number;
  addonNames?: string[];
  quantity: number;
  unitPrice: number;
  discount: number;
  total: number;
  bookingStatus?: BookingStatus;
}

export interface OrderPayment {
  id: string;
  method: PaymentMethod;
  amount: number;
  reference?: string;
  date: string;
  notes?: string;
}

export interface OrderTimelineEvent {
  id: string;
  title: string;
  description: string;
  actor: string;
  timestamp: string;
}

export interface OrderNote {
  id: string;
  text: string;
  visibility: 'INTERNAL' | 'CLIENT';
  author: string;
  createdAt: string;
}

export interface OrderDocument {
  id: string;
  name: string;
  category: 'RECEIPT' | 'CONSENT' | 'LOCATION' | 'OTHER';
  fileSizeLabel: string;
  uploadedBy: string;
  createdAt: string;
  previewDataUrl?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  branchId: string;
  branchName: string;
  source: OrderSource;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  hasInvoice: boolean;
  isGift: boolean;
  giftDetails?: {
    recipientName: string;
    recipientPhone: string;
    recipientAddress: string;
    message?: string;
    sendMode: 'NOW' | 'SCHEDULED';
    sendDate?: string;
  };
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  manualDiscount?: number;
  couponCode?: string;
  voucherCode?: string;
  vatAmount: number;
  deliveryFee: number;
  deliveryAddress?: string;
  deliveryDriverId?: string;
  deliveryDriverName?: string;
  total: number;
  paidAmount: number;
  payments: OrderPayment[];
  timeline: OrderTimelineEvent[];
  orderNotes?: OrderNote[];
  documents?: OrderDocument[];
  notes?: string;
  createdAt: string;
  createdAtRelative: string;
  assignedAt?: string;
}

export interface Review {
  id: string;
  reviewType?: 'ORDER' | 'PROVIDER';
  clientId: string;
  clientName: string;
  orderNumber: string;
  serviceName: string;
  staffId?: string;
  staffName: string;
  rating: number;
  comment: string;
  status: 'PUBLISHED' | 'PENDING' | 'HIDDEN';
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'PERCENTAGE' | 'FIXED';
  value: number;
  usageCount: number;
  maxUsage?: number;
  active: boolean;
  startDate: string;
  endDate: string;
}

export interface Promotion {
  id: string;
  title: string;
  description: string;
  discountLabel: string;
  discountPercent: number;
  status: 'ACTIVE' | 'SCHEDULED' | 'ENDED';
  startDate: string;
  endDate: string;
  redemptions: number;
}

export interface LoyaltyTransaction {
  id: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  type: 'EARNED' | 'REDEEMED' | 'EXPIRED';
  points: number;
  description: string;
  actor: string;
  createdAt: string;
}

export interface BlockedTime {
  id: string;
  branchId: string;
  branchName: string;
  staffId: string;
  staffName: string;
  date: string;
  startTime: string;
  durationMinutes: number;
  reason: string;
}

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  clientName: string;
  clientPhone: string;
  subject: string;
  category: 'BOOKING' | 'PAYMENT' | 'COMPLAINT' | 'INQUIRY';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  assignee: string;
  createdAt: string;
  lastReply: string;
}

export interface RolePermission {
  id: string;
  nameAr: string;
  descriptionAr: string;
  membersCount: number;
  permissions: string[];
}

export interface CmsPage {
  slug: string;
  titleAr: string;
  subtitleAr: string;
  updatedAt: string;
  sections: { heading: string; body: string }[];
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export interface BannerItem {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaLink: string;
  active: boolean;
  order: number;
}

export type HomeSectionType =
  | 'HERO'
  | 'CATEGORIES'
  | 'FEATURED_SERVICES'
  | 'PACKAGES'
  | 'REVIEWS'
  | 'BRANCHES'
  | 'GALLERY'
  | 'BENEFITS'
  | 'BANNER'
  | 'FAQ'
  | 'CUSTOM';

export interface HomeSection {
  id: string;
  type: HomeSectionType;
  titleAr: string;
  subtitleAr: string;
  badgeText?: string;
  ctaLabel?: string;
  visible: boolean;
  order: number;
  itemsCount?: number;
}

export interface StoreThemeConfig {
  primaryHex: string;
  heroHeadline: string;
  heroSubtext: string;
  showAnnouncementBar: boolean;
  announcementText: string;
}

export interface StoreGalleryImage {
  id: string;
  title: string;
  category: 'السبا المنزلي' | 'الحمام المغربي' | 'تجهيز الجلسات' | 'الهدايا';
  dataUrl: string;
  isCover: boolean;
  visible: boolean;
  order: number;
  createdAt: string;
}

export interface NotificationTemplate {
  id: string;
  key: string;
  titleAr: string;
  descriptionAr: string;
  category: 'BOOKINGS' | 'ORDERS' | 'REMINDERS' | 'MARKETING';
  whatsappEnabled: boolean;
  smsEnabled: boolean;
  emailEnabled: boolean;
  customizable: boolean;
  templateText: string;
}

export interface StoreSettings {
  storeName: string;
  slug: string;
  status: 'OPEN' | 'MAINTENANCE' | 'CLOSED';
  bio: string;
  phone: string;
  email: string;
  city: string;
  currency: string;
  vatEnabled: boolean;
  vatRate: number;
  taxNumber: string;
  bookingLeadMinutes: number;
  slotIntervalMinutes: number;
  autoConfirm: boolean;
  allowInstantPayment: boolean;
  allowPayOnArrival: boolean;
  applePayEnabled: boolean;
  madaEnabled: boolean;
  tamaraEnabled: boolean;
  tabbyEnabled: boolean;
  instagramUrl: string;
  tiktokUrl: string;
  snapchatUrl: string;
  seoTitle: string;
  seoDescription: string;
  customDomain: string;
  loyaltyPointsPerSar: number;
  loyaltyPointValue: number;
  loyaltyMinRedeem: number;
  galleryImages?: StoreGalleryImage[];
}

export interface InboxConversation {
  id: string;
  channel: 'WHATSAPP' | 'INSTAGRAM' | 'WEBCHAT';
  clientName: string;
  clientPhone: string;
  unreadCount: number;
  lastMessage: string;
  lastTimestamp: string;
  messages: {
    id: string;
    sender: 'CLIENT' | 'AGENT';
    text: string;
    timestamp: string;
  }[];
}

export interface OnboardingTask {
  id: string;
  group: 'BASIC' | 'RECOMMENDED' | 'OPTIONAL';
  titleAr: string;
  descriptionAr: string;
  completed: boolean;
  link: string;
  badge?: string;
}

export type WhatsAppQualityRating = 'GREEN' | 'YELLOW' | 'RED';

export type WhatsAppMessageCategory = 'MARKETING' | 'UTILITY' | 'AUTHENTICATION' | 'SERVICE';

export type WhatsAppCampaignStatus = 'SENT' | 'SCHEDULED' | 'DRAFT';

export type WhatsAppAudienceSegment =
  | 'ALL'
  | 'CHAMPIONS'
  | 'LOYAL'
  | 'POTENTIAL'
  | 'NEW'
  | 'AT_RISK'
  | 'DORMANT';

export interface WhatsAppBusinessConfig {
  connected: boolean;
  businessName: string;
  displayName: string;
  phoneNumber: string;
  wabaId: string;
  phoneNumberId: string;
  qualityRating: WhatsAppQualityRating;
  dailyLimitTier: string;
  verifiedBusiness: boolean;
  webhookUrl: string;
  freeServiceConversationsRemaining: number;
  monthlyBudgetSar: number;
  monthlySpentSar: number;
  connectedAt?: string;
}

export interface MetaMessagingRate {
  category: WhatsAppMessageCategory;
  titleAr: string;
  descriptionAr: string;
  sarPerConversation: number;
  usdPerConversation: number;
  windowNote: string;
  exampleTemplate: string;
}

export interface WhatsAppCampaign {
  id: string;
  title: string;
  segment: WhatsAppAudienceSegment;
  segmentLabel: string;
  templateName: string;
  messageBody: string;
  category: WhatsAppMessageCategory;
  recipientsCount: number;
  deliveredCount: number;
  readCount: number;
  repliedCount: number;
  convertedBookings: number;
  estimatedCostSar: number;
  status: WhatsAppCampaignStatus;
  scheduledAt?: string;
  sentAt?: string;
  createdAt: string;
}

export type SequenceTriggerType =
  | 'FIRST_SESSION_COMPLETED'
  | 'UPCOMING_APPOINTMENT'
  | 'DORMANT_45_DAYS'
  | 'BIRTHDAY_VIP'
  | 'ABANDONED_BOOKING';

export type SequenceChannel = 'WHATSAPP' | 'SMS';

export interface MessageSequenceStep {
  id: string;
  order: number;
  delayLabel: string;
  delayHours: number;
  channel: SequenceChannel;
  titleAr: string;
  messageTemplate: string;
  couponCode?: string;
}

export interface MessageSequence {
  id: string;
  name: string;
  description: string;
  trigger: SequenceTriggerType;
  triggerLabel: string;
  active: boolean;
  enrolledClients: number;
  messagesSent: number;
  conversionRate: number;
  steps: MessageSequenceStep[];
  updatedAt: string;
}

export type BlogPostCategory =
  | 'العناية بالبشرة'
  | 'فوائد المساج'
  | 'الحمام المغربي'
  | 'نصائح الاسترخاء'
  | 'طقوس السبا المنزلي';

export type BlogPostStatus = 'PUBLISHED' | 'DRAFT';

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  category: BlogPostCategory;
  excerpt: string;
  content: string;
  coverImageUrl: string;
  authorName: string;
  authorRole: string;
  readTimeMinutes: number;
  status: BlogPostStatus;
  viewsCount: number;
  featured: boolean;
  seoTitle: string;
  seoDescription: string;
  publishedAt: string;
  updatedAt: string;
}

export type HolidayClosureMode = 'FULL_CLOSE' | 'REDUCED_HOURS';

export interface OfficialHoliday {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  branchId: string;
  branchName: string;
  closureMode: HolidayClosureMode;
  reducedHoursNote?: string;
  clientNotice: string;
  recurringYearly: boolean;
  active: boolean;
}

export type ChangelogCategory = 'FEATURE' | 'IMPROVEMENT' | 'FIX';

export interface ChangelogEntry {
  id: string;
  version: string;
  date: string;
  title: string;
  summary: string;
  category: ChangelogCategory;
  highlights: string[];
}

export interface FeatureSuggestion {
  id: string;
  title: string;
  details: string;
  votes: number;
  status: 'UNDER_REVIEW' | 'PLANNED';
  createdAt: string;
}

export type TrackingPixelPlatform = 'META' | 'TIKTOK' | 'SNAPCHAT' | 'GA4' | 'GTM';

export interface TrackingPixelConfig {
  id: string;
  platform: TrackingPixelPlatform;
  nameAr: string;
  pixelId: string;
  capiToken?: string;
  enabled: boolean;
  events: string[];
  lastTestedAt?: string;
  lastTestStatus?: 'OK' | 'WARNING';
}

export type SubscriptionPlanId = 'BASIC' | 'PRO' | 'ENTERPRISE';

export interface BillingPaymentMethod {
  id: string;
  brand: 'MADA' | 'VISA' | 'MASTERCARD' | 'APPLE_PAY';
  last4: string;
  expiry: string;
  holderName: string;
  isDefault: boolean;
}

export interface SubscriptionInvoice {
  id: string;
  invoiceNumber: string;
  date: string;
  description: string;
  subtotalSar: number;
  vatSar: number;
  totalSar: number;
  status: 'PAID' | 'PENDING';
}

export interface BillingState {
  planId: SubscriptionPlanId;
  billingCycle: 'MONTHLY' | 'ANNUAL';
  nextRenewalDate: string;
  autoRenew: boolean;
  paymentMethods: BillingPaymentMethod[];
  invoices: SubscriptionInvoice[];
}

export interface PushBroadcastLog {
  id: string;
  title: string;
  body: string;
  targetAudience: 'ALL' | 'VIP' | 'RIYADH_JEDDAH';
  sentCount: number;
  openRatePercent: number;
  sentAt: string;
}

export interface MobileAppConfig {
  appNameAr: string;
  appNameEn: string;
  bundleId: string;
  iosStatus: 'PUBLISHED' | 'IN_REVIEW' | 'DRAFT';
  iosVersion: string;
  androidStatus: 'PUBLISHED' | 'IN_REVIEW' | 'DRAFT';
  androidVersion: string;
  iosStoreUrl: string;
  androidStoreUrl: string;
  primaryColor: string;
  welcomeBannerText: string;
  enableBiometricLogin: boolean;
  enableLiveStaffTracking: boolean;
  enableApplePayExpress: boolean;
  enablePushOffers: boolean;
  totalDownloads: number;
  monthlyActiveUsers: number;
  appRating: number;
  pushHistory: PushBroadcastLog[];
}

export type AddonStatus = 'ACTIVE' | 'PENDING_ACTIVATION' | 'AVAILABLE';

export type AddonCategory =
  | 'SALES_POS'
  | 'FINANCE'
  | 'OPERATIONS'
  | 'MARKETING'
  | 'INTEGRATIONS';

export interface MarketplaceAddon {
  id: string;
  slug: string;
  nameAr: string;
  taglineAr: string;
  descriptionAr: string;
  category: AddonCategory;
  categoryLabel: string;
  priceMonthlySar: number;
  includedInPro?: boolean;
  status: AddonStatus;
  isPopular?: boolean;
  isNew?: boolean;
  route?: string;
  features: string[];
  activationSteps?: string[];
  activatedAt?: string;
}

export interface PosRetailProduct {
  id: string;
  sku: string;
  nameAr: string;
  category: string;
  priceSar: number;
  stockQty: number;
}

export interface PosReceiptLine {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface PosOrderReceipt {
  id: string;
  receiptNumber: string;
  branchId: string;
  branchName: string;
  clientName: string;
  cashierName: string;
  paymentMethod: PaymentMethod;
  subtotalSar: number;
  vatSar: number;
  discountSar: number;
  totalSar: number;
  items: PosReceiptLine[];
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  sku: string;
  nameAr: string;
  category: 'زيوت عطرية' | 'مستحضرات عناية' | 'مناشف ومستلزمات' | 'أدوات ضيافة';
  branchName: string;
  stockQty: number;
  minThreshold: number;
  unitCostSar: number;
  retailPriceSar: number;
  unitLabel: string;
  lastRestockedAt: string;
}

export interface Supplier {
  id: string;
  nameAr: string;
  contactName: string;
  phone: string;
  email: string;
  city: string;
  category: string;
  totalOrders: number;
  balanceDueSar: number;
}

export type PurchaseOrderStatus = 'DRAFT' | 'ORDERED' | 'RECEIVED' | 'CANCELLED';

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  branchName: string;
  itemsSummary: string;
  itemsCount: number;
  totalSar: number;
  status: PurchaseOrderStatus;
  expectedDate: string;
  createdAt: string;
}

export type ExpenseCategory =
  | 'SUPPLIES'
  | 'TRANSPORT'
  | 'MARKETING'
  | 'SALARIES'
  | 'UTILITIES'
  | 'MAINTENANCE';

export interface ExpenseEntry {
  id: string;
  title: string;
  category: ExpenseCategory;
  categoryLabel: string;
  branchName: string;
  vendorName: string;
  amountSar: number;
  vatIncluded: boolean;
  paymentMethod: 'MADA' | 'BANK_TRANSFER' | 'CASH' | 'CORPORATE_CARD';
  date: string;
  receiptRef: string;
  notes?: string;
}

export type CourierMissionStatus = 'PENDING_PICKUP' | 'EN_ROUTE' | 'ARRIVED' | 'DELIVERED';

export interface CourierMission {
  id: string;
  orderNumber: string;
  clientName: string;
  clientPhone: string;
  district: string;
  cityName: string;
  driverName: string;
  driverPhone: string;
  vehicleType: string;
  kitItemsSummary: string;
  status: CourierMissionStatus;
  etaMinutes: number;
  dispatchedAt: string;
}

export type WarrantyClaimStatus = 'OPEN' | 'INSPECTION' | 'REPAIRED' | 'REPLACED';

export interface WarrantyClaim {
  id: string;
  claimNumber: string;
  equipmentName: string;
  serialNumber: string;
  branchName: string;
  coverageType: 'MANUFACTURER' | 'EXTENDED_SPA';
  issueDescription: string;
  status: WarrantyClaimStatus;
  expiryDate: string;
  createdAt: string;
}

export interface SmartLockDevice {
  id: string;
  nameAr: string;
  branchName: string;
  zoneLabel: string;
  provider: 'Yale Access' | 'TTLlock Pro' | 'Aqara Smart';
  batteryPercent: number;
  online: boolean;
  locked: boolean;
  activePinCodesCount: number;
  lastAccessText: string;
  lastAccessAt: string;
}

export interface SmartLockAccessLog {
  id: string;
  lockId: string;
  lockName: string;
  actorName: string;
  method: 'PIN' | 'APP' | 'BIOMETRIC';
  action: 'UNLOCK' | 'LOCK';
  timestamp: string;
}

export interface CommissionTierRule {
  id: string;
  nameAr: string;
  minMonthlyRevenueSar: number;
  maxMonthlyRevenueSar: number;
  baseRatePercent: number;
  addonBonusPercent: number;
  vipClientBonusSar: number;
  active: boolean;
}

export interface StaffCommissionPayout {
  id: string;
  staffId: string;
  staffName: string;
  branchName: string;
  sessionsCount: number;
  grossRevenueSar: number;
  tierName: string;
  baseCommissionSar: number;
  tierBonusSar: number;
  totalPayoutSar: number;
  status: 'CALCULATED' | 'APPROVED' | 'PAID';
  periodLabel: string;
}

