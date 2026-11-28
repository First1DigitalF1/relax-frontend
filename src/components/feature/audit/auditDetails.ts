/**
 * Readable Arabic audit details: field names in Arabic, values formatted (yes/no, money, statuses, weekly shifts),
 * internal ids and empty values hidden, and only the fields that changed when there is a "before" state.
 */

const FIELD_AR: Record<string, string> = {
  nameAr: 'الاسم', nameEn: 'الاسم بالإنجليزية', name: 'الاسم', email: 'البريد الإلكتروني', phone: 'الجوال',
  bioAr: 'النبذة', specialtyAr: 'التخصص', commissionRate: 'نسبة العمولة', active: 'فعّال', status: 'الحالة',
  role: 'نوع الحساب', emailVerified: 'البريد مؤكد', mustChangePassword: 'يلزم تغيير كلمة المرور',
  amount: 'المبلغ', method: 'طريقة الدفع', totalPayable: 'الإجمالي', paidAmount: 'المدفوع', reason: 'السبب',
  startDate: 'من تاريخ', endDate: 'إلى تاريخ', startTime: 'من الساعة', endTime: 'إلى الساعة', date: 'التاريخ',
  startsAt: 'البداية', endsAt: 'النهاية', cancelledAt: 'أُلغي في', kind: 'النوع', dayOff: 'يوم إجازة', note: 'ملاحظة',
  shifts: 'الجدول الأسبوعي', serviceIds: 'الخدمات', code: 'الرمز', value: 'القيمة', type: 'النوع', points: 'النقاط',
  balance: 'الرصيد', rating: 'التقييم', comment: 'التعليق', permissions: 'الصلاحيات', roleName: 'الدور', nameArRole: 'الدور',
  percent: 'النسبة', fixedAmount: 'مبلغ ثابت', maxUses: 'الحد الأقصى للاستخدام', expiresAt: 'ينتهي في', branchName: 'الفرع',
  serviceNameAr: 'الخدمة', paidAt: 'تاريخ الدفع', reference: 'المرجع',
};

const VALUE_AR: Record<string, string> = {
  PENDING: 'بانتظار التأكيد', CONFIRMED: 'مؤكد', COMPLETED: 'مكتمل', CANCELLED: 'ملغي', NO_SHOW: 'لم تحضر',
  REJECTED: 'مرفوض', PAID: 'مدفوع', UNPAID: 'غير مدفوع', PARTIALLY_PAID: 'مدفوع جزئياً', PUBLISHED: 'منشور', HIDDEN: 'مخفي',
  CASH: 'نقداً', BANK_TRANSFER: 'تحويل بنكي', CARD: 'بطاقة', PAYMENT_LINK: 'رابط دفع',
  CLIENT: 'عميلة', STAFF: 'أخصائية', ADMIN: 'إدارة', LEAVE: 'إجازة', BLOCKED: 'وقت محظور', PERCENT: 'نسبة', FIXED: 'مبلغ ثابت',
};
const WEEKDAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONEY = new Set(['amount', 'totalPayable', 'paidAmount', 'fixedAmount', 'balance']);
const riyadh = new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium', timeStyle: 'short' });

/** Internal ids are not useful to read; a list of ids is shown as a count. */
const isIdKey = (k: string) => k === 'id' || /Id$/.test(k);

export function formatAuditValue(key: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'نعم' : 'لا';
  if (typeof v === 'number') {
    if (MONEY.has(key)) return `${v} ر.س`;
    if (key === 'commissionRate' || key === 'percent') return `${v}%`;
    return String(v);
  }
  if (typeof v === 'string') {
    if (VALUE_AR[v]) return VALUE_AR[v];
    if (/^\d{4}-\d{2}-\d{2}T/.test(v) && !Number.isNaN(Date.parse(v))) return riyadh.format(new Date(v));
    return v;
  }
  if (Array.isArray(v)) {
    if (key === 'shifts') {
      if (v.length === 0) return 'لا توجد مناوبات';
      return (v as { weekday?: number; startTime?: string; endTime?: string }[])
        .map((s) => `${WEEKDAYS[s.weekday ?? -1] ?? '؟'} ${s.startTime ?? ''}–${s.endTime ?? ''}`)
        .join('، ');
    }
    if (/Ids$/.test(key)) return `${v.length}`;
    if (v.every((x) => typeof x !== 'object')) return v.map((x) => formatAuditValue('', x)).join('، ') || '—';
    return `${v.length} عناصر`;
  }
  return Object.entries(v as Record<string, unknown>)
    .filter(([k, x]) => !isIdKey(k) && x !== null && x !== undefined)
    .map(([k, x]) => `${FIELD_AR[k] ?? k}: ${formatAuditValue(k, x)}`)
    .join('، ') || '—';
}

export interface AuditDetailRow { label: string; before?: string; after: string }

/** Rows to show: every readable field of the new state, or only changed fields when a previous state exists. */
export function auditDetailRows(before: unknown, after: unknown): AuditDetailRow[] {
  const b = before && typeof before === 'object' && !Array.isArray(before) ? (before as Record<string, unknown>) : null;
  const a = after && typeof after === 'object' && !Array.isArray(after) ? (after as Record<string, unknown>) : null;
  const keys = [...new Set([...Object.keys(b ?? {}), ...Object.keys(a ?? {})])].filter((k) => !isIdKey(k) || /Ids$/.test(k));
  const rows: AuditDetailRow[] = [];
  for (const k of keys) {
    const label = k === 'serviceIds' ? 'عدد الخدمات' : FIELD_AR[k] ?? k;
    const after = formatAuditValue(k, a?.[k]);
    if (b) {
      const prev = formatAuditValue(k, b[k]);
      if (JSON.stringify(b[k]) === JSON.stringify(a?.[k])) continue;
      rows.push({ label, before: prev, after });
    } else if (after !== '—') {
      rows.push({ label, after });
    }
  }
  return rows;
}
