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
export type RealPaymentMethod = 'CASH' | 'BANK_TRANSFER';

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
  slots: (q: { serviceId: string; branchId: string; date: string; addonIds: string[] }) =>
    http<AvailabilityResponse>(
      'GET',
      `/availability/slots${qs({ serviceId: q.serviceId, branchId: q.branchId, date: q.date, addonIds: q.addonIds.length ? q.addonIds.join(',') : undefined })}`
    ),
};

/** Customer view of a booking (no staff/customer ids, no internal breakdown). */
export type CustomerBooking = Omit<RealBooking, 'customerId' | 'staffId' | 'cancelledByUserId' | 'cancellationReason' | 'customer'>;

export const customerBookingsApi = {
  create: (body: { serviceId: string; branchId: string; date: string; startTime: string; addonIds?: string[]; notes?: string }) =>
    http<CustomerBooking>('POST', '/bookings', body),
  list: () => http<CustomerBooking[]>('GET', '/me/bookings'),
  get: (bookingId: string) => http<CustomerBooking>('GET', `/me/bookings/${id(bookingId)}`),
  cancel: (bookingId: string, reason?: string) =>
    http<CustomerBooking>('POST', `/me/bookings/${id(bookingId)}/cancel`, reason ? { reason } : {}),
};

// ───────────── Customer manual payments (P5) ─────────────

export type CustomerPayment = Omit<RealPayment, 'customerId' | 'reviewedByUserId' | 'bookingTotal' | 'bookingPaidAmount' | 'bookingStatus' | 'customer'>;

export const customerPaymentsApi = {
  list: (bookingId: string) => http<CustomerPayment[]>('GET', `/me/bookings/${id(bookingId)}/payments`),
  submit: (bookingId: string, body: { method: RealPaymentMethod; amount: number; reference?: string }) =>
    http<CustomerPayment>('POST', `/me/bookings/${id(bookingId)}/payments`, body),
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

export interface SessionResponse {
  accessToken: string;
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
export const PAYMENT_METHOD_AR: Record<RealPaymentMethod, string> = { CASH: 'نقداً', BANK_TRANSFER: 'تحويل بنكي' };
