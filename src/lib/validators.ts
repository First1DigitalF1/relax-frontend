import { z } from 'zod';

export const saudiPhoneSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      const digits = val.replace(/\D/g, '');
      return (digits.startsWith('05') && digits.length === 10) || (digits.startsWith('5') && digits.length === 9);
    },
    { message: 'يرجى إدخال رقم جوال سعودي صحيح يبدأ بـ 05 (10 أرقام)' }
  );

export const clientLoginSchema = z.object({
  phone: saudiPhoneSchema,
  otp: z.string().optional(),
});

export const staffLoginSchema = z.object({
  email: z.string().email('يرجى إدخال بريد إلكتروني صحيح'),
  password: z.string().min(6, 'كلمة المرور يجب أن لا تقل عن 6 أحرف'),
});

export const addClientSchema = z.object({
  firstName: z.string().min(2, 'الاسم الأول مطلوب'),
  lastName: z.string().min(2, 'الاسم الأخير مطلوب'),
  phone: saudiPhoneSchema,
  email: z.string().email('صيغة البريد غير صحيحة').optional().or(z.literal('')),
  address: z.string().optional(),
  type: z.enum(['INDIVIDUAL', 'VIP_GROUP']),
  isSaudi: z.boolean(),
  notes: z.string().optional(),
});

export const publicBookingSchema = z.object({
  cityId: z.string().min(1, 'يرجى اختيار المدينة'),
  district: z.string().min(2, 'يرجى كتابة الحي'),
  street: z.string().min(4, 'يرجى كتابة تفاصيل العنوان'),
  date: z.string().min(1, 'يرجى اختيار التاريخ'),
  time: z.string().min(1, 'يرجى اختيار الوقت'),
  staffId: z.string().optional(),
  clientName: z.string().min(2, 'الاسم الكامل مطلوب'),
  clientPhone: saudiPhoneSchema,
  paymentMethod: z.enum(['APPLE_PAY', 'MADA', 'CASH', 'BANK_TRANSFER']),
  isGift: z.boolean(),
  giftRecipientName: z.string().optional(),
  giftRecipientPhone: z.string().optional(),
  giftMessage: z.string().optional(),
  notes: z.string().optional(),
});

export const contactFormSchema = z.object({
  name: z.string().min(2, 'يرجى كتابة الاسم'),
  phone: saudiPhoneSchema,
  city: z.string().min(1, 'يرجى اختيار المدينة'),
  subject: z.string().min(3, 'يرجى كتابة موضوع الرسالة'),
  message: z.string().min(10, 'يرجى كتابة تفاصيل رسالتك (10 أحرف على الأقل)'),
});

export const recordPaymentSchema = z.object({
  method: z.enum(['CASH', 'MADA', 'APPLE_PAY', 'BANK_TRANSFER', 'STC_PAY', 'LOYALTY', 'LINK']),
  amount: z.number().positive('يجب أن يكون المبلغ أكبر من صفر'),
  date: z.string().min(1, 'التاريخ مطلوب'),
  reference: z.string().optional(),
  notes: z.string().optional(),
});

export const blockedTimeSchema = z.object({
  branchId: z.string().min(1, 'يرجى اختيار الفرع'),
  staffId: z.string().min(1, 'يرجى اختيار الأخصائية'),
  date: z.string().min(1, 'يرجى تحديد التاريخ'),
  startTime: z.string().min(1, 'يرجى تحديد وقت البداية'),
  durationMinutes: z.number().min(15, 'المدة 15 دقيقة على الأقل'),
  reason: z.string().min(2, 'يرجى توضيح سبب الحظر'),
});
