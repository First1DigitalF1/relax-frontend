import type { ClientSegmentId } from '@/src/types/api';
import type {
  BookingStatus,
  Client,
  OrderSource,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '@/src/types/domain';
import type { BadgeVariant } from '@/src/types/ui';

export const BOOKING_STATUS_META: Record<
  BookingStatus,
  { label: string; variant: BadgeVariant; shortLabel: string }
> = {
  PENDING: { label: 'معلق', shortLabel: 'معلق', variant: 'warning' },
  CONFIRMED: { label: 'مؤكد', shortLabel: 'مؤكد', variant: 'info' },
  ON_WAY: { label: 'في الطريق', shortLabel: 'في الطريق', variant: 'rose' },
  IN_PROGRESS: { label: 'قيد التنفيذ', shortLabel: 'جارية', variant: 'rose' },
  COMPLETED: { label: 'مكتمل', shortLabel: 'مكتمل', variant: 'success' },
  NO_SHOW: { label: 'لم يحضر', shortLabel: 'لم يحضر', variant: 'neutral' },
  CANCELLED: { label: 'ملغى', shortLabel: 'ملغى', variant: 'danger' },
};

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; variant: BadgeVariant }
> = {
  PENDING: { label: 'معلق', variant: 'warning' },
  AWAITING_CLIENT: { label: 'بانتظار موافقة العميلة', variant: 'warning' },
  CONFIRMED: { label: 'مؤكد', variant: 'info' },
  IN_PROGRESS: { label: 'قيد التنفيذ', variant: 'rose' },
  COMPLETED: { label: 'مكتمل', variant: 'success' },
  CANCELLED: { label: 'ملغى', variant: 'danger' },
};

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; variant: BadgeVariant }
> = {
  PAID: { label: 'مدفوع', variant: 'success' },
  PARTIAL: { label: 'مدفوع جزئياً', variant: 'warning' },
  UNPAID: { label: 'غير مدفوع', variant: 'danger' },
  REFUNDED: { label: 'مسترجع', variant: 'neutral' },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  APPLE_PAY: 'Apple Pay',
  MADA: 'بطاقة مدى',
  CASH: 'نقدي عند الوصول',
  BANK_TRANSFER: 'تحويل بنكي',
  STC_PAY: 'STC Pay',
  LOYALTY: 'نقاط الولاء',
  LINK: 'رابط دفع',
};

export const ORDER_SOURCE_LABELS: Record<OrderSource, string> = {
  STOREFRONT: 'المتجر الإلكتروني',
  WHATSAPP: 'واتساب',
  INSTAGRAM: 'إنستغرام',
  CALL: 'مكالمة هاتفية',
  ADMIN: 'لوحة التحكم',
  POS: 'نقطة البيع',
};

export const LOADING_PROVERBS = [
  'الصبر مفتاح الفرج',
  'من جد وجد، ومن زرع حصد',
  'الهدوء نصف الجمال والراحة نصف العافية',
  'نُعدّ لكِ لحظات من السكينة والصفاء',
];

export const TIME_SLOTS = [
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
  '21:00',
];

export type ConcreteClientSegment = Exclude<ClientSegmentId, 'ALL'>;

export const CLIENT_SEGMENT_META: Record<
  ConcreteClientSegment,
  {
    label: string;
    description: string;
    badgeVariant: BadgeVariant;
    barColor: string;
    iconBg: string;
    iconColor: string;
  }
> = {
  CHAMPIONS: {
    label: 'أبطال',
    description: 'إنفاق عالٍ وزيارات متكررة',
    badgeVariant: 'rose',
    barColor: 'bg-[#CF3A69]',
    iconBg: 'bg-[#F4D4DE]/70',
    iconColor: 'text-[#CF3A69]',
  },
  LOYAL: {
    label: 'أوفياء',
    description: '4 زيارات فأكثر بانتظام',
    badgeVariant: 'success',
    barColor: 'bg-[#10B981]',
    iconBg: 'bg-[#D1FAE5]',
    iconColor: 'text-[#059669]',
  },
  POTENTIAL: {
    label: 'مؤهلات للولاء',
    description: '2 إلى 3 زيارات حديثة',
    badgeVariant: 'info',
    barColor: 'bg-[#3B82F6]',
    iconBg: 'bg-[#DBEAFE]',
    iconColor: 'text-[#2563EB]',
  },
  NEW: {
    label: 'عميلات جدد',
    description: 'أول زيارة خلال آخر شهر',
    badgeVariant: 'neutral',
    barColor: 'bg-[#8B5CF6]',
    iconBg: 'bg-[#EDE9FE]',
    iconColor: 'text-[#7C3AED]',
  },
  AT_RISK: {
    label: 'محتملون الفقد',
    description: 'عميلات متكررات منقطعات +45 يوماً',
    badgeVariant: 'warning',
    barColor: 'bg-[#F59E0B]',
    iconBg: 'bg-[#FEF3C7]',
    iconColor: 'text-[#D97706]',
  },
  DORMANT: {
    label: 'بحاجة لتنشيط',
    description: 'زيارة واحدة قبل +45 يوماً',
    badgeVariant: 'danger',
    barColor: 'bg-[#64748B]',
    iconBg: 'bg-[#F1F5F9]',
    iconColor: 'text-[#475569]',
  },
};

export function getClientSegment(client: Client): ConcreteClientSegment {
  const refDateStr = client.lastVisit ?? client.createdAt;
  const anchorMs = Date.parse('2026-11-17T12:00:00Z');
  const lastMs = Date.parse(`${refDateStr.slice(0, 10)}T12:00:00Z`);
  const daysSince = Number.isFinite(lastMs)
    ? Math.max(0, Math.round((anchorMs - lastMs) / 86_400_000))
    : 0;

  if (daysSince > 45) {
    return client.totalOrders >= 2 ? 'AT_RISK' : 'DORMANT';
  }
  if (client.totalOrders >= 8 || client.totalSpent >= 3000) {
    return 'CHAMPIONS';
  }
  if (client.totalOrders >= 4) {
    return 'LOYAL';
  }
  if (client.totalOrders >= 2) {
    return 'POTENTIAL';
  }
  return 'NEW';
}
