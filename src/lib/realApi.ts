/**
 * P6: typed calls to backend endpoints that have no mock counterpart (bookings, manual payments, staff management,
 * staff self-service, password change, branch hours). Used ONLY when USE_REAL_API is on; mock mode keeps the existing
 * screens and the localStorage mock in api.ts. Shapes mirror the backend DTOs.
 */
import { http } from '@/src/lib/http';

// ───────────── Bookings (P4) ─────────────

export type RealBookingStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export type RealBookingPaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID';

export interface RealBooking {
  id: string;
  status: RealBookingStatus;
  date: string;
  startTime: string;
  endTime: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  serviceId: string;
  serviceNameAr: string;
  branchId: string;
  addons: { id: string; nameAr: string; price: number; durationMinutes: number }[];
  pricing: {
    discountableAmount: number;
    discountAmount: number;
    discountSource: string | null;
    /** F2: the coupon applied by the server, if any (absent on responses from servers before F2). */
    couponCode?: string | null;
    deliveryFee: number;
    vatRate: number;
    vatAmount: number;
    totalPayable: number;
  };
  customerNotes: string | null;
  cancelledAt: string | null;
  cancellationFeePercent: number | null;
  paymentStatus: RealBookingPaymentStatus;
  paidAmount: number;
  createdAt: string;
  customerId: string;
  staffId: string;
  cancelledByUserId: string | null;
  cancellationReason: string | null;
  /** Admin responses only; null when the account no longer exists. */
  customer?: CustomerContact | null;
}

/** Customer contact details returned by admin booking/payment endpoints only. */
export interface CustomerContact {
  name: string;
  email: string | null;
  phone: string | null;
}

export interface RealBookingFilters {
  status?: RealBookingStatus;
  date?: string;
  branchId?: string;
}

const qs = (params: Record<string, string | undefined>): string => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== '');
  return entries.length ? `?${new URLSearchParams(entries as [string, string][]).toString()}` : '';
};
const id = (v: string) => encodeURIComponent(v);

export const bookingsApi = {
  list: (f: RealBookingFilters) => http<RealBooking[]>('GET', `/bookings${qs({ status: f.status, date: f.date, branchId: f.branchId })}`),
  get: (bookingId: string) => http<RealBooking>('GET', `/bookings/${id(bookingId)}`),
  updateStatus: (bookingId: string, status: RealBookingStatus, reason?: string) =>
    http<RealBooking>('PATCH', `/bookings/${id(bookingId)}/status`, { status, ...(reason ? { reason } : {}) }),
};

/** Admin transitions allowed by the backend (P4 rules); the backend re-checks every change. */
export const BOOKING_NEXT_STATUSES: Record<RealBookingStatus, RealBookingStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'NO_SHOW', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

// ───────────── Manual payments (P5) ─────────────

export type RealPaymentStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED';
/** F6: WALLET and LOYALTY_POINTS are internal methods, confirmed by the server at once (never reviewed by an admin). */
export type RealPaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'WALLET' | 'LOYALTY_POINTS';
export const isInternalPaymentMethod = (m: RealPaymentMethod) => m === 'WALLET' || m === 'LOYALTY_POINTS';

export interface RealPayment {
  id: string;
  bookingId: string;
  method: RealPaymentMethod;
  amount: number;
  reference: string | null;
  status: RealPaymentStatus;
  rejectionReason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  customerId: string;
  reviewedByUserId: string | null;
  bookingTotal: number;
  bookingPaidAmount: number;
  /** Status of the booking (admin view); payments of cancelled / no-show bookings cannot be confirmed. */
  bookingStatus?: RealBookingStatus;
  /** Admin responses only; null when the account no longer exists. */
  customer?: CustomerContact | null;
}

export const paymentsApi = {
  list: (f: { status?: RealPaymentStatus; method?: RealPaymentMethod; bookingId?: string }) =>
    http<RealPayment[]>('GET', `/payments${qs({ status: f.status, method: f.method, bookingId: f.bookingId })}`),
  confirm: (paymentId: string) => http<RealPayment>('POST', `/payments/${id(paymentId)}/confirm`),
  reject: (paymentId: string, reason: string) => http<RealPayment>('POST', `/payments/${id(paymentId)}/reject`, { reason }),
};

// ───────────── Staff (Staff Batch 1) ─────────────

export interface RealStaff {
  id: string;
  nameAr: string;
  nameEn: string | null;
  phone: string | null;
  email: string | null;
  specialtyAr: string | null;
  bioAr: string | null;
  branchId: string | null;
  branchName: string | null;
  serviceIds: string[];
  services: { id: string; nameAr: string; active: boolean }[];
  commissionRate: number;
  active: boolean;
  deactivatedAt: string | null;
  account: { userId: string; email: string | null; active: boolean; mustChangePassword: boolean; lastLoginAt: string | null } | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffProfileInput {
  nameAr: string;
  nameEn?: string | null;
  phone?: string | null;
  email?: string | null;
  specialtyAr?: string | null;
  branchId?: string | null;
  commissionRate?: number;
  serviceIds?: string[];
}

export interface Shift {
  id?: string;
  weekday: number;
  startTime: string;
  endTime: string;
}
export interface ScheduleException {
  id: string;
  date: string;
  dayOff: boolean;
  startTime: string | null;
  endTime: string | null;
  note: string | null;
  cancelled: boolean;
}
export interface TimeOff {
  id: string;
  kind: 'LEAVE' | 'BLOCKED';
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
  cancelled: boolean;
}
export interface StaffSchedule {
  staffId: string;
  timezone: string;
  from: string;
  weeklyShifts: Shift[];
  exceptions: ScheduleException[];
  timeOff: TimeOff[];
  holidays: { id: string; nameAr: string; nameEn: string | null; branchId: string | null; startDate: string; endDate: string }[];
}

export const staffApi = {
  list: () => http<RealStaff[]>('GET', '/staff'),
  create: (input: StaffProfileInput) => http<RealStaff>('POST', '/staff', input),
  update: (staffId: string, patch: Omit<Partial<StaffProfileInput>, 'serviceIds'>) => http<RealStaff>('PATCH', `/staff/${id(staffId)}`, patch),
  deactivate: (staffId: string) => http<RealStaff>('POST', `/staff/${id(staffId)}/deactivate`),
  reactivate: (staffId: string) => http<RealStaff>('POST', `/staff/${id(staffId)}/reactivate`),
  setServices: (staffId: string, serviceIds: string[]) => http<RealStaff>('PUT', `/staff/${id(staffId)}/services`, { serviceIds }),
  createAccount: (staffId: string, email: string, temporaryPassword: string) =>
    http<RealStaff>('POST', `/staff/${id(staffId)}/account`, { email, temporaryPassword }),
  unlinkAccount: (staffId: string) => http<RealStaff>('DELETE', `/staff/${id(staffId)}/account`),
  resetPassword: (staffId: string, temporaryPassword: string) =>
    http<RealStaff>('POST', `/staff/${id(staffId)}/account/reset-password`, { temporaryPassword }),
  schedule: (staffId: string) => http<StaffSchedule>('GET', `/staff/${id(staffId)}/schedule`),
  setWeekly: (staffId: string, shifts: Omit<Shift, 'id'>[]) => http<Shift[]>('PUT', `/staff/${id(staffId)}/schedule/weekly`, { shifts }),
  addException: (staffId: string, body: { date: string; dayOff: boolean; startTime?: string; endTime?: string; note?: string }) =>
    http<ScheduleException>('POST', `/staff/${id(staffId)}/schedule/exceptions`, body),
  cancelException: (staffId: string, exceptionId: string) =>
    http<ScheduleException>('POST', `/staff/${id(staffId)}/schedule/exceptions/${id(exceptionId)}/cancel`),
  addTimeOff: (staffId: string, body: { kind: 'LEAVE' | 'BLOCKED'; startDate: string; endDate: string; startTime?: string; endTime?: string; reason?: string }) =>
    http<TimeOff>('POST', `/staff/${id(staffId)}/time-off`, body),
  cancelTimeOff: (staffId: string, timeOffId: string) => http<TimeOff>('POST', `/staff/${id(staffId)}/time-off/${id(timeOffId)}/cancel`),
};

// ───────────── Staff self-service (Staff Batch 1) ─────────────

export interface StaffSelf {
  id: string;
  nameAr: string;
  nameEn: string | null;
  phone: string | null;
  email: string | null;
  specialtyAr: string | null;
  bioAr: string | null;
  branch: { id: string; nameAr: string } | null;
  services: { id: string; nameAr: string }[];
  commissionRate: number;
  active: boolean;
}
export interface StaffNotification {
  id: string;
  type: string;
  titleAr: string;
  bodyAr: string;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

/** Staff view of an assigned booking (customer name + phone only; no prices, payments or ids). */
export interface StaffBooking {
  id: string;
  status: RealBookingStatus;
  date: string;
  startTime: string;
  endTime: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  serviceNameAr: string;
  branchId: string;
  addons: { nameAr: string; durationMinutes: number }[];
  customerNotes: string | null;
  customer: { name: string; phone: string | null };
}

export const staffBookingsApi = {
  list: () => http<StaffBooking[]>('GET', '/me/staff/bookings'),
  updateStatus: (bookingId: string, status: 'COMPLETED' | 'NO_SHOW') =>
    http<StaffBooking>('PATCH', `/me/staff/bookings/${id(bookingId)}/status`, { status }),
};

export const meApi = {
  staff: () => http<StaffSelf>('GET', '/me/staff'),
  schedule: () => http<StaffSchedule>('GET', '/me/schedule'),
  notifications: () => http<StaffNotification[]>('GET', '/me/notifications?take=50'),
  markRead: (notificationId: string) => http<StaffNotification>('POST', `/me/notifications/${id(notificationId)}/read`),
  markAllRead: () => http<{ updated: number }>('POST', '/me/notifications/read-all'),
};

// ───────────── Customer accounts (P2) ─────────────

export const customerAuthApi = {
  register: (name: string, email: string, password: string) => http<{ accepted: true }>('POST', '/auth/register', { name, email, password }),
  verifyEmail: (token: string) => http<{ verified: true }>('POST', '/auth/verify-email', { token }),
  resendVerification: (email: string) => http<{ accepted: true }>('POST', '/auth/verify-email/resend', { email }),
  requestPasswordReset: (email: string) => http<{ accepted: true }>('POST', '/auth/password-reset/request', { email }),
  confirmPasswordReset: (token: string, newPassword: string) =>
    http<{ reset: true }>('POST', '/auth/password-reset/confirm', { token, newPassword }),
};

// ───────────── Availability (P3) and customer bookings (P4) ─────────────

export interface AvailabilitySlot {
  startTime: string;
  endTime: string;
  startsAt: string;
  endsAt: string;
  availableStaffCount: number;
}
export interface AvailabilityResponse {
  date: string;
  timezone: string;
  utcOffset: string;
  serviceId: string;
  branchId: string;
  durationMinutes: number;
  slotIntervalMinutes: number;
  status: 'OPEN' | 'HOLIDAY';
  slots: AvailabilitySlot[];
}

export const availabilityApi = {
  /** Exactly one of serviceId / packageId (slice 2: a package is one visit with its own duration, no add-ons). */
  slots: (q: { serviceId?: string; packageId?: string; branchId: string; date: string; addonIds: string[] }) =>
    http<AvailabilityResponse>(
      'GET',
      `/availability/slots${qs({ serviceId: q.serviceId, packageId: q.packageId, branchId: q.branchId, date: q.date, addonIds: q.addonIds.length ? q.addonIds.join(',') : undefined })}`
    ),
};

/** Customer view of a booking (no staff/customer ids, no internal breakdown). */
export type CustomerBooking = Omit<RealBooking, 'customerId' | 'staffId' | 'cancelledByUserId' | 'cancellationReason' | 'customer'>;

export interface BookingRequest {
  /** Exactly one of serviceId / packageId. */
  serviceId?: string;
  /** Slice 2: book a package (its own price; no add-ons, coupons or automatic discounts). */
  packageId?: string;
  /** Slice 2: retry key; sending the same key again returns the same booking. */
  requestId?: string;
  branchId: string;
  date: string;
  startTime: string;
  addonIds?: string[];
  notes?: string;
  /** F3: optional coupon code; the server validates and prices it. */
  couponCode?: string;
}
/** F2: POST /bookings/quote — server price preview only; nothing is written or reserved. */
export interface BookingQuote {
  endTime: string;
  durationMinutes: number;
  pricing: RealBooking['pricing'];
}

export const customerBookingsApi = {
  create: (body: BookingRequest) => http<CustomerBooking>('POST', '/bookings', body),
  quote: (body: BookingRequest) => http<BookingQuote>('POST', '/bookings/quote', body),
  list: () => http<CustomerBooking[]>('GET', '/me/bookings'),
  get: (bookingId: string) => http<CustomerBooking>('GET', `/me/bookings/${id(bookingId)}`),
  cancel: (bookingId: string, reason?: string) =>
    http<CustomerBooking>('POST', `/me/bookings/${id(bookingId)}/cancel`, reason ? { reason } : {}),
};

// ───────────── Customer manual payments (P5) ─────────────

export type CustomerPayment = Omit<RealPayment, 'customerId' | 'reviewedByUserId' | 'bookingTotal' | 'bookingPaidAmount' | 'bookingStatus' | 'customer'>;

export const customerPaymentsApi = {
  list: (bookingId: string) => http<CustomerPayment[]>('GET', `/me/bookings/${id(bookingId)}/payments`),
  /** F6: LOYALTY_POINTS sends whole `points` only; the server computes their SAR value (never sent by the client). */
  submit: (
    bookingId: string,
    body: { method: 'CASH' | 'BANK_TRANSFER' | 'WALLET'; amount: number; reference?: string } | { method: 'LOYALTY_POINTS'; points: number },
  ) => http<CustomerPayment>('POST', `/me/bookings/${id(bookingId)}/payments`, body),
};

/** Statuses the backend accepts payments for (P5 rules; the backend re-checks). */
export const PAYABLE_STATUSES: RealBookingStatus[] = ['PENDING', 'CONFIRMED', 'COMPLETED'];

// ───────────── Customer notifications (P7) ─────────────

export const customerNotificationsApi = {
  list: () => http<StaffNotification[]>('GET', '/me/customer-notifications?take=20'),
  markRead: (notificationId: string) => http<StaffNotification>('POST', `/me/customer-notifications/${id(notificationId)}/read`),
  markAllRead: () => http<{ updated: number }>('POST', '/me/customer-notifications/read-all'),
};

// ───────────── Password change (W2) and branch hours (P3) ─────────────

/** The token itself is set as an httpOnly cookie by the response; the body carries only the account. */
export interface SessionResponse {
  expiresIn: string;
  user: { id: string; name: string; email: string | null; phone: string | null; role: 'ADMIN' | 'STAFF' | 'CLIENT'; mustChangePassword: boolean };
}
export const authApi = {
  changePassword: (currentPassword: string, newPassword: string) =>
    http<SessionResponse>('POST', '/auth/change-password', { currentPassword, newPassword }),
};

export const branchHoursApi = {
  get: (branchId: string) => http<Omit<Shift, 'id'>[]>('GET', `/branches/${id(branchId)}/hours`),
  set: (branchId: string, hours: Omit<Shift, 'id'>[]) => http<Omit<Shift, 'id'>[]>('PUT', `/branches/${id(branchId)}/hours`, { hours }),
};

// ───────────── Holidays (W2, Batch B) ─────────────

/** Full-day closure over a local date range; branchId null = all branches. Never deleted: deactivate with active=false. */
export interface RealHoliday {
  id: string;
  nameAr: string;
  nameEn: string | null;
  branchId: string | null;
  branchName: string | null;
  startDate: string;
  endDate: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}
export interface RealHolidayInput {
  nameAr: string;
  nameEn?: string | null;
  startDate: string;
  endDate: string;
  branchId?: string | null;
}

export const holidaysApi = {
  list: (includeInactive: boolean) => http<RealHoliday[]>('GET', `/holidays${qs({ includeInactive: includeInactive ? 'true' : undefined })}`),
  create: (input: RealHolidayInput) => http<RealHoliday>('POST', '/holidays', input),
  update: (holidayId: string, patch: Partial<RealHolidayInput> & { active?: boolean }) =>
    http<RealHoliday>('PATCH', `/holidays/${id(holidayId)}`, patch),
};

// ───────────── Blocked periods (closures with exact times) ─────────────

export interface RealBlockedPeriod {
  id: string;
  /** null = all branches */
  branchId: string | null;
  branchName: string | null;
  /** Instants with the business offset */
  startsAt: string;
  endsAt: string;
  reason: string | null;
  createdByUserId: string;
  cancelledAt: string | null;
  createdAt: string;
}
export interface RealBlockedPeriodInput {
  branchId: string | null;
  startDate: string;
  startTime: string;
  endDate: string;
  /** "24:00" = end of that day */
  endTime: string;
  reason?: string;
}
export interface RealAffectedBooking {
  id: string;
  startsAt: string;
  branchId: string;
  status: string;
  serviceNameAr: string;
}

export const blockedPeriodsApi = {
  list: (f: { from?: string; to?: string; branchId?: string }) =>
    http<RealBlockedPeriod[]>('GET', `/blocked-periods${qs({ from: f.from, to: f.to, branchId: f.branchId })}`),
  create: (input: RealBlockedPeriodInput) =>
    http<{ period: RealBlockedPeriod; affectedBookings: RealAffectedBooking[] }>('POST', '/blocked-periods', input),
  cancel: (periodId: string) => http<RealBlockedPeriod>('POST', `/blocked-periods/${id(periodId)}/cancel`),
};

// ───────────── Audit log (W2 / D29, Batch B) ─────────────

/** The only entity types GET /audit-logs accepts as a filter (bookings and payments are listed but not filterable). */
export const AUDIT_FILTER_ENTITY_TYPES = ['STAFF', 'USER', 'HOLIDAY'] as const;
export type AuditFilterEntityType = (typeof AUDIT_FILTER_ENTITY_TYPES)[number];
export const AUDIT_PAGE_SIZE = 50;

export interface RealAuditLog {
  id: string;
  actorUserId: string | null;
  actorName: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before: unknown;
  after: unknown;
  createdAt: string;
}

export const auditApi = {
  /** Newest first. `before` = id of the last entry already shown (cursor pagination). */
  list: (q: { entityType?: AuditFilterEntityType; before?: string }) =>
    http<RealAuditLog[]>('GET', `/audit-logs${qs({ entityType: q.entityType, before: q.before, take: String(AUDIT_PAGE_SIZE) })}`),
};

// ───────────── Customers (Batch E) ─────────────

/** Admin view of a CLIENT account (GET /customers). No passwords, tokens or internal flags. */
export interface RealCustomer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  emailVerified: boolean;
  active: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  bookingsCount: number;
}
export interface RealCustomerPage {
  items: RealCustomer[];
  total: number;
  page: number;
  pageSize: number;
}
export const CUSTOMERS_PAGE_SIZE = 20;

export const customersApi = {
  /** Newest first; `q` searches name, email and phone on the server. */
  list: (f: { q?: string; page: number; pageSize?: number }) =>
    http<RealCustomerPage>('GET', `/customers${qs({ q: f.q?.trim() || undefined, page: String(f.page), pageSize: String(f.pageSize ?? CUSTOMERS_PAGE_SIZE) })}`),
};

// ───────────── Coupons (F1/F3) ─────────────

export type CouponKind = 'PERCENTAGE' | 'FIXED';
export interface RealCoupon {
  id: string;
  code: string;
  kind: CouponKind;
  value: number;
  active: boolean;
  startDate: string | null;
  endDate: string | null;
  minEligibleAmount: number | null;
  maxDiscountAmount: number | null;
  totalUsageLimit: number | null;
  perCustomerUsageLimit: number | null;
  /** Uses by bookings that were not cancelled (recorded by the server when a booking is created with the coupon). */
  redemptionsCount: number;
  createdAt: string;
  updatedAt: string;
}
export type CouponFields = Omit<RealCoupon, 'id' | 'code' | 'redemptionsCount' | 'createdAt' | 'updatedAt'>;

export const couponsApi = {
  list: (f: { active?: boolean; q?: string }) =>
    http<RealCoupon[]>('GET', `/coupons${qs({ active: f.active === undefined ? undefined : String(f.active), q: f.q?.trim() || undefined })}`),
  create: (body: CouponFields & { code: string }) => http<RealCoupon>('POST', '/coupons', body),
  update: (couponId: string, patch: Partial<CouponFields>) => http<RealCoupon>('PATCH', `/coupons/${id(couponId)}`, patch),
};

// ───────────── Automatic discounts / offers (F4) ─────────────

/** Admin view (GET/POST/PATCH /automatic-discounts). Applied automatically, no code; one discount per booking. */
export interface RealAutomaticDiscount {
  id: string;
  nameAr: string;
  kind: CouponKind;
  value: number;
  active: boolean;
  startDate: string | null;
  endDate: string | null;
  minEligibleAmount: number | null;
  maxDiscountAmount: number | null;
  createdAt: string;
  updatedAt: string;
}
export type AutomaticDiscountFields = Omit<RealAutomaticDiscount, 'id' | 'createdAt' | 'updatedAt'>;

export const automaticDiscountsApi = {
  list: (f: { active?: boolean }) =>
    http<RealAutomaticDiscount[]>('GET', `/automatic-discounts${qs({ active: f.active === undefined ? undefined : String(f.active) })}`),
  create: (body: AutomaticDiscountFields) => http<RealAutomaticDiscount>('POST', '/automatic-discounts', body),
  update: (discountId: string, patch: Partial<AutomaticDiscountFields>) =>
    http<RealAutomaticDiscount>('PATCH', `/automatic-discounts/${id(discountId)}`, patch),
};

/** Public offer valid today (GET /offers): display fields only. */
export interface PublicOffer {
  nameAr: string;
  kind: CouponKind;
  value: number;
  minEligibleAmount: number | null;
  maxDiscountAmount: number | null;
  endDate: string | null;
}
export const offersApi = {
  list: () => http<PublicOffer[]>('GET', '/offers'),
};

// ───────────── Loyalty (F5: earning only) ─────────────

export interface LoyaltyEntry {
  id: string;
  /** EARNED (+points) or REDEEMED (F6: -points spent on a payment). */
  type: 'EARNED' | 'REDEEMED';
  points: number;
  bookingId: string | null;
  /** EARNED: basis used (services + add-ons after discount, excluding VAT and delivery fee, SAR). */
  eligibleAmount: number | null;
  /** REDEEMED: the payment and its SAR value (computed by the server). */
  paymentId?: string | null;
  amountSar?: number | null;
  createdAt: string;
}
/** balance = sum of the ledger; entries = newest 20. */
export interface LoyaltySummary {
  balance: number;
  entries: LoyaltyEntry[];
}
export interface LoyaltySettings {
  pointsPerSar: number;
  updatedAt: string | null;
}

export const loyaltyApi = {
  /** Customer: own balance and recent entries. */
  mine: () => http<LoyaltySummary>('GET', '/me/loyalty'),
  /** Admin: one customer's balance and recent entries (read-only). */
  forCustomer: (customerId: string) => http<LoyaltySummary>('GET', `/customers/${id(customerId)}/loyalty`),
  getSettings: () => http<LoyaltySettings>('GET', '/loyalty/settings'),
  updateSettings: (pointsPerSar: number) => http<LoyaltySettings>('PATCH', '/loyalty/settings', { pointsPerSar }),
};

// ───────────── Wallet (F6) ─────────────

export interface WalletEntry {
  id: string;
  /** CREDIT_ADMIN (+, manual credit with a reason), DEBIT_PAYMENT (-, WALLET payment), CREDIT_GIFT_CARD (+, F7). */
  type: 'CREDIT_ADMIN' | 'DEBIT_PAYMENT' | 'CREDIT_GIFT_CARD';
  /** SAR, signed. */
  amount: number;
  paymentId: string | null;
  reason: string | null;
  createdAt: string;
}
/** balance = sum of the ledger (SAR); entries = newest 20. */
export interface WalletSummary {
  balance: number;
  entries: WalletEntry[];
}

export const walletApi = {
  mine: () => http<WalletSummary>('GET', '/me/wallet'),
  forCustomer: (customerId: string) => http<WalletSummary>('GET', `/customers/${id(customerId)}/wallet`),
  /** ADMIN manual credit (the only wallet funding in the Beta): positive SAR amount and a mandatory reason. */
  credit: (customerId: string, amount: number, reason: string) =>
    http<WalletSummary>('POST', `/customers/${id(customerId)}/wallet/credits`, { amount, reason }),
};

// ───────────── Gift cards (F7) ─────────────

export type GiftCardStatus = 'ACTIVE' | 'REDEEMED' | 'EXPIRED' | 'CANCELLED';
/** Admin view: the full code is never returned after creation (last 4 characters only). */
export interface RealGiftCard {
  id: string;
  codeLast4: string;
  amount: number;
  expiresOn: string;
  status: GiftCardStatus;
  note: string | null;
  redeemedAt: string | null;
  redeemedByUserId: string | null;
  cancelledAt: string | null;
  createdAt: string;
}

export const giftCardsApi = {
  list: (f: { status?: GiftCardStatus }) => http<RealGiftCard[]>('GET', `/gift-cards${qs({ status: f.status })}`),
  /** The response carries the full code ONCE (only its hash is stored on the server). */
  create: (body: { amount: number; expiresOn?: string; note?: string }) => http<RealGiftCard & { code: string }>('POST', '/gift-cards', body),
  update: (cardId: string, patch: { expiresOn?: string; note?: string | null }) => http<RealGiftCard>('PATCH', `/gift-cards/${id(cardId)}`, patch),
  cancel: (cardId: string) => http<RealGiftCard>('POST', `/gift-cards/${id(cardId)}/cancel`),
  /** Customer: redeem in full into the own wallet. */
  redeem: (code: string) => http<WalletSummary & { creditedAmount: number }>('POST', '/me/gift-cards/redeem', { code }),
};

/** F6 approved values, shown to explain points payments. The server applies its own settings and computes the SAR. */
export const POINT_VALUE_SAR_LABEL = '0.05';
export const MIN_REDEEM_POINTS = 100;

/** Coupon code format accepted by the server (stored uppercase). */
export const COUPON_CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/;
export const normalizeCouponCode = (v: string) => v.trim().toUpperCase();

// ───────────── Labels ─────────────

export const WEEKDAYS_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export const BOOKING_STATUS_AR: Record<RealBookingStatus, { label: string; variant: 'warning' | 'info' | 'success' | 'neutral' | 'danger' }> = {
  PENDING: { label: 'بانتظار التأكيد', variant: 'warning' },
  CONFIRMED: { label: 'مؤكد', variant: 'info' },
  COMPLETED: { label: 'مكتمل', variant: 'success' },
  CANCELLED: { label: 'ملغي', variant: 'neutral' },
  NO_SHOW: { label: 'لم تحضر', variant: 'danger' },
};
export const BOOKING_PAYMENT_STATUS_AR: Record<RealBookingPaymentStatus, { label: string; variant: 'danger' | 'warning' | 'success' }> = {
  UNPAID: { label: 'غير مدفوع', variant: 'danger' },
  PARTIALLY_PAID: { label: 'مدفوع جزئياً', variant: 'warning' },
  PAID: { label: 'مدفوع', variant: 'success' },
};
export const PAYMENT_STATUS_AR: Record<RealPaymentStatus, { label: string; variant: 'warning' | 'success' | 'danger' }> = {
  PENDING: { label: 'بانتظار المراجعة', variant: 'warning' },
  CONFIRMED: { label: 'مؤكدة', variant: 'success' },
  REJECTED: { label: 'مرفوضة', variant: 'danger' },
};
export const PAYMENT_METHOD_AR: Record<RealPaymentMethod, string> = { CASH: 'نقداً', BANK_TRANSFER: 'تحويل بنكي', WALLET: 'المحفظة', LOYALTY_POINTS: 'نقاط الولاء' };

/** Batch B: Arabic labels for audit-log actions written by the backend; unknown actions fall back to the raw code. */
export const AUDIT_ACTION_AR: Record<string, string> = {
  AUTH_CUSTOMER_REGISTERED: 'تسجيل عميلة جديدة',
  AUTH_EMAIL_VERIFIED: 'تأكيد البريد الإلكتروني',
  AUTH_PASSWORD_CHANGED: 'تغيير كلمة المرور',
  AUTH_PASSWORD_RESET: 'إعادة تعيين كلمة المرور',
  BOOKING_CREATED: 'إنشاء حجز',
  BOOKING_STATUS_CHANGED: 'تغيير حالة حجز',
  BOOKING_CANCELLED_BY_CUSTOMER: 'إلغاء حجز من العميلة',
  PAYMENT_SUBMITTED: 'تسجيل دفعة',
  PAYMENT_CONFIRMED: 'تأكيد دفعة',
  PAYMENT_REJECTED: 'رفض دفعة',
  HOLIDAY_CREATED: 'إضافة إجازة رسمية',
  HOLIDAY_UPDATED: 'تعديل إجازة رسمية',
  STAFF_CREATED: 'إضافة أخصائية',
  STAFF_UPDATED: 'تعديل بيانات أخصائية',
  STAFF_DEACTIVATED: 'إيقاف أخصائية',
  STAFF_REACTIVATED: 'إعادة تفعيل أخصائية',
  STAFF_SERVICES_SET: 'تحديث خدمات أخصائية',
  STAFF_ACCOUNT_CREATED: 'إنشاء حساب أخصائية',
  STAFF_ACCOUNT_LINKED: 'ربط حساب أخصائية',
  STAFF_ACCOUNT_UNLINKED: 'فك ربط حساب أخصائية',
  STAFF_PASSWORD_RESET: 'إعادة تعيين كلمة مرور أخصائية',
  STAFF_WEEKLY_SCHEDULE_SET: 'تحديث الجدول الأسبوعي',
  STAFF_EXCEPTION_CREATED: 'إضافة استثناء للجدول',
  STAFF_EXCEPTION_CANCELLED: 'إلغاء استثناء للجدول',
  STAFF_TIME_OFF_CREATED: 'إضافة إجازة / وقت محجوز',
  STAFF_TIME_OFF_CANCELLED: 'إلغاء إجازة / وقت محجوز',
  BLOCKED_PERIOD_CREATED: 'حظر فترة من الحجز',
  BLOCKED_PERIOD_CANCELLED: 'إلغاء حظر فترة',
  COUPON_CREATED: 'إضافة كوبون',
  COUPON_UPDATED: 'تعديل كوبون',
  AUTOMATIC_DISCOUNT_CREATED: 'إضافة عرض تلقائي',
  AUTOMATIC_DISCOUNT_UPDATED: 'تعديل عرض تلقائي',
  LOYALTY_SETTINGS_UPDATED: 'تعديل إعدادات الولاء',
  LOYALTY_POINTS_EARNED: 'كسب نقاط ولاء',
  LOYALTY_POINTS_REDEEMED: 'استبدال نقاط ولاء',
  WALLET_CREDITED: 'إضافة رصيد للمحفظة',
  WALLET_DEBITED: 'خصم من المحفظة',
  GIFT_CARD_CREATED: 'إصدار بطاقة هدية',
  GIFT_CARD_UPDATED: 'تعديل بطاقة هدية',
  GIFT_CARD_CANCELLED: 'إلغاء بطاقة هدية',
  GIFT_CARD_REDEEMED: 'استخدام بطاقة هدية',
  REVIEW_PUBLISHED: 'نشر تقييم',
  REVIEW_HIDDEN: 'إخفاء تقييم',
  COMMISSION_EARNED: 'استحقاق عمولة',
  COMMISSION_PAID: 'صرف عمولة',
  ROLE_ASSIGNED: 'إسناد دور',
  ROLE_REMOVED: 'إزالة دور',
  ROLE_UPDATED: 'تعديل دور',
};
export const AUDIT_ENTITY_AR: Record<string, string> = {
  STAFF: 'أخصائية',
  USER: 'مستخدم',
  HOLIDAY: 'إجازة رسمية',
  BOOKING: 'حجز',
  PAYMENT: 'دفعة',
  COUPON: 'كوبون',
  AUTOMATIC_DISCOUNT: 'عرض تلقائي',
  LOYALTY_SETTINGS: 'إعدادات الولاء',
  WALLET: 'محفظة',
  GIFT_CARD: 'بطاقة هدية',
  REVIEW: 'تقييم',
  COMMISSION: 'عمولة',
  ROLE_ASSIGNMENT: 'دور',
  BLOCKED_PERIOD: 'فترة محظورة',
};

// ───────────── W2-F2: reviews ─────────────

export type ReviewStatus = 'PENDING' | 'PUBLISHED' | 'HIDDEN';

/** The customer's own review (GET /me/reviews). `editable` is computed by the server (7 days, not published). */
export interface MyReview {
  id: string;
  bookingId: string;
  serviceId: string;
  rating: number;
  comment: string | null;
  status: ReviewStatus;
  createdAt: string;
  updatedAt: string;
  editable: boolean;
}

export interface AdminReview extends MyReview {
  customerId: string;
  customerName: string | null;
  serviceNameAr: string | null;
  moderatedAt: string | null;
  moderatedByUserId: string | null;
}

/** Public: PUBLISHED reviews only, customer first name only. */
export interface PublicReview {
  id: string;
  serviceId: string;
  serviceNameAr: string | null;
  customerFirstName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export const REVIEW_STATUS_AR: Record<ReviewStatus, { label: string; variant: 'success' | 'warning' | 'neutral' }> = {
  PENDING: { label: 'بانتظار المراجعة', variant: 'warning' },
  PUBLISHED: { label: 'منشور', variant: 'success' },
  HIDDEN: { label: 'مخفي', variant: 'neutral' },
};

export const REVIEW_COMMENT_MAX = 1000;

export const reviewsApi = {
  // Customer
  mine: () => http<MyReview[]>('GET', '/me/reviews'),
  create: (bookingId: string, body: { rating: number; comment?: string }) =>
    http<MyReview>('POST', `/me/bookings/${id(bookingId)}/review`, body),
  update: (reviewId: string, body: { rating?: number; comment?: string }) => http<MyReview>('PATCH', `/me/reviews/${id(reviewId)}`, body),
  // Admin
  list: (f: { status?: ReviewStatus; serviceId?: string }) =>
    http<AdminReview[]>('GET', `/reviews${qs({ status: f.status, serviceId: f.serviceId })}`),
  setStatus: (reviewId: string, status: 'PUBLISHED' | 'HIDDEN') => http<AdminReview>('PATCH', `/reviews/${id(reviewId)}/status`, { status }),
  // Public
  published: (f: { serviceId?: string } = {}) => http<PublicReview[]>('GET', `/public/reviews${qs({ serviceId: f.serviceId })}`),
};

// ───────────── W2-F3: commissions ─────────────

export type CommissionStatus = 'EARNED' | 'PAID';

export interface AdminCommission {
  id: string;
  bookingId: string;
  bookingRef: string;
  serviceNameAr: string | null;
  bookingDate: string | null;
  staffId: string;
  staffName: string | null;
  /** SAR: services + add-ons after discount, excluding VAT and delivery. */
  basis: number;
  rate: number;
  amount: number;
  status: CommissionStatus;
  earnedAt: string;
  paidAt: string | null;
  paidByUserId: string | null;
}

export interface CommissionPage {
  items: AdminCommission[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CommissionSummaryRow {
  staffId: string;
  staffName: string | null;
  earned: number;
  paid: number;
  pending: number;
  count: number;
}

/** Staff self-service (GET /me/commissions). */
export interface MyCommission {
  id: string;
  bookingRef: string;
  serviceNameAr: string | null;
  bookingDate: string | null;
  basis: number;
  rate: number;
  amount: number;
  status: CommissionStatus;
  earnedAt: string;
  paidAt: string | null;
}

export const COMMISSION_STATUS_AR: Record<CommissionStatus, { label: string; variant: 'warning' | 'success' }> = {
  EARNED: { label: 'مستحقة', variant: 'warning' },
  PAID: { label: 'مدفوعة', variant: 'success' },
};

export interface CommissionFilters {
  staffId?: string;
  status?: CommissionStatus;
  /** Inclusive Riyadh dates (YYYY-MM-DD) on the earning date. */
  from?: string;
  to?: string;
}

export const commissionsApi = {
  // Admin
  list: (f: CommissionFilters & { page?: number; pageSize?: number }) =>
    http<CommissionPage>('GET', `/commissions${qs({
      staffId: f.staffId, status: f.status, from: f.from, to: f.to,
      page: f.page ? String(f.page) : undefined, pageSize: f.pageSize ? String(f.pageSize) : undefined,
    })}`),
  summary: (f: { from?: string; to?: string }) => http<CommissionSummaryRow[]>('GET', `/commissions/summary${qs({ from: f.from, to: f.to })}`),
  pay: (commissionId: string) => http<AdminCommission>('POST', `/commissions/${id(commissionId)}/pay`),
  // Staff
  mine: (f: { from?: string; to?: string }) => http<MyCommission[]>('GET', `/me/commissions${qs({ from: f.from, to: f.to })}`),
};

// ───────────── W2-F4: RBAC (admin roles) ─────────────

export type RbacRoleKey = 'SYSTEM_ADMIN' | 'MANAGEMENT' | 'CUSTOMER_SERVICE' | 'ACCOUNTANT' | 'SUPERVISOR' | 'BRANCH_MANAGER';

export interface RbacRole {
  id: string;
  key: string;
  nameAr: string;
  system: boolean;
  permissions: string[];
}

export interface RbacPermissionGroup {
  resource: string;
  permissions: { key: string; descriptionAr: string }[];
}

export interface RoleAssignment {
  id: string;
  userId: string;
  roleId: string;
  roleKey: string;
  roleNameAr: string;
  branchId: string | null;
  branchNameAr: string | null;
  assignedByUserId: string | null;
  createdAt: string;
}

export interface UserRoles {
  userId: string;
  /** No assignment: a full administrator (as before RBAC). */
  legacyFullAccess: boolean;
  assignments: RoleAssignment[];
}

/** Same rules as the server: BRANCH_MANAGER needs a branch; SYSTEM_ADMIN cannot have one. */
export function roleBranchRule(roleKey: string): 'required' | 'optional' | 'forbidden' {
  if (roleKey === 'BRANCH_MANAGER') return 'required';
  if (roleKey === 'SYSTEM_ADMIN') return 'forbidden';
  return 'optional';
}

/** An ADMIN account (GET /users?role=ADMIN); no secrets. */
export interface AdminUser {
  id: string;
  name: string;
  email: string | null;
  role: 'ADMIN';
  active: boolean;
  createdAt: string;
}

/** The caller's own access (GET /me/permissions). Full administrator: permissions ["*"]. */
export interface MyPermissions {
  userId: string;
  role: string;
  roles: string[];
  permissions: string[];
}

export const rbacApi = {
  adminUsers: (f: { q?: string; page?: number; limit?: number } = {}) =>
    http<AdminUser[]>('GET', `/users${qs({ role: 'ADMIN', q: f.q, page: f.page ? String(f.page) : undefined, limit: f.limit ? String(f.limit) : undefined })}`),
  myPermissions: () => http<MyPermissions>('GET', '/me/permissions'),
  roles: () => http<RbacRole[]>('GET', '/roles'),
  permissions: () => http<RbacPermissionGroup[]>('GET', '/permissions'),
  userRoles: (userId: string) => http<UserRoles>('GET', `/users/${id(userId)}/roles`),
  assign: (userId: string, body: { roleId: string; branchId?: string | null }) => http<RoleAssignment>('POST', `/users/${id(userId)}/roles`, body),
  updateBranch: (userId: string, assignmentId: string, branchId: string | null) =>
    http<RoleAssignment>('PATCH', `/users/${id(userId)}/roles/${id(assignmentId)}`, { branchId }),
  remove: (userId: string, assignmentId: string) => http<UserRoles>('DELETE', `/users/${id(userId)}/roles/${id(assignmentId)}`),
};
