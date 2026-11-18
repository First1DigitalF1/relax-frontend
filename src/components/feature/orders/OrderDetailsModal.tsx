import { useRef, useState, type ChangeEvent } from 'react';
import {
  Award,
  CalendarClock,
  Car,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Eye,
  FileText,
  Link2,
  Lock,
  MapPin,
  MessageSquarePlus,
  MoreVertical,
  Paperclip,
  Pencil,
  Phone,
  Plus,
  Receipt,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import { Avatar } from '@/src/components/ui/Avatar';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { Dropdown } from '@/src/components/ui/Dropdown';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { RadioGroup } from '@/src/components/ui/RadioGroup';
import { Select } from '@/src/components/ui/Select';
import { Switch } from '@/src/components/ui/Switch';
import { Tabs } from '@/src/components/ui/Tabs';
import {
  useAddOrderDocument,
  useAddOrderNote,
  useDeleteOrderDocument,
  useDeleteOrderNote,
  useDuplicateOrderItem,
  useOrderDetail,
  useRecordOrderPayment,
  useRemoveOrderItem,
  useRescheduleOrderItem,
  useUpdateOrderItem,
  useUpdateOrderStatus,
} from '@/src/hooks/useOrders';
import { useStaff } from '@/src/hooks/useStaff';
import { useToast } from '@/src/hooks/useToast';
import {
  BOOKING_STATUS_META,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
  TIME_SLOTS,
} from '@/src/lib/constants';
import { formatCurrency, formatTime12h } from '@/src/lib/formatters';
import { cn } from '@/src/lib/utils';
import type { OrderDocument, OrderItem, OrderNote, OrderStatus, PaymentMethod } from '@/src/types/domain';

interface OrderDetailsModalProps {
  orderId: string | null;
  onClose: () => void;
}

const DOC_CATEGORY_LABELS: Record<OrderDocument['category'], string> = {
  RECEIPT: 'إيصال سداد',
  CONSENT: 'نموذج موافقة',
  LOCATION: 'صورة الموقع',
  OTHER: 'مرفق آخر',
};

function parseDocumentCategory(val: string): OrderDocument['category'] {
  if (val === 'RECEIPT' || val === 'CONSENT' || val === 'LOCATION') {
    return val;
  }
  return 'OTHER';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function OrderDetailsModal({ orderId, onClose }: OrderDetailsModalProps) {
  const toast = useToast();
  const { data: order, isLoading } = useOrderDetail(orderId);
  const { data: staffList = [] } = useStaff();

  const updateStatusMutation = useUpdateOrderStatus();
  const recordPaymentMutation = useRecordOrderPayment();
  const rescheduleItemMutation = useRescheduleOrderItem();
  const updateItemMutation = useUpdateOrderItem();
  const duplicateItemMutation = useDuplicateOrderItem();
  const removeItemMutation = useRemoveOrderItem();
  const addNoteMutation = useAddOrderNote();
  const deleteNoteMutation = useDeleteOrderNote();
  const addDocumentMutation = useAddOrderDocument();
  const deleteDocumentMutation = useDeleteOrderDocument();

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [loyaltyModalOpen, setLoyaltyModalOpen] = useState(false);
  const [paymentLinkOpen, setPaymentLinkOpen] = useState(false);

  const [payMethod, setPayMethod] = useState<PaymentMethod>('MADA');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState('2026-11-16');
  const [payReference, setPayReference] = useState('');
  const [payNotes, setPayNotes] = useState('');

  const [linkExpiryDate, setLinkExpiryDate] = useState('2026-11-23');
  const [sendLinkAutomatically, setSendLinkAutomatically] = useState(true);

  // Item actions modals state
  const [rescheduleTarget, setRescheduleTarget] = useState<OrderItem | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('2026-11-16');
  const [rescheduleTime, setRescheduleTime] = useState('16:00');
  const [rescheduleStaffId, setRescheduleStaffId] = useState('');

  const [editTarget, setEditTarget] = useState<OrderItem | null>(null);
  const [editQty, setEditQty] = useState(1);
  const [editUnitPrice, setEditUnitPrice] = useState('');
  const [editDiscountMode, setEditDiscountMode] = useState<'FIXED' | 'PERCENT'>('FIXED');
  const [editDiscountValue, setEditDiscountValue] = useState('0');

  const [removeTarget, setRemoveTarget] = useState<OrderItem | null>(null);

  // Notes & Documents state
  const [notesDocsTab, setNotesDocsTab] = useState<'notes' | 'documents'>('notes');
  const [noteComposerOpen, setNoteComposerOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteVisibility, setNoteVisibility] = useState<OrderNote['visibility']>('INTERNAL');

  const [docComposerOpen, setDocComposerOpen] = useState(false);
  const [docCategory, setDocCategory] = useState<OrderDocument['category']>('RECEIPT');
  const [pendingDocName, setPendingDocName] = useState('');
  const [pendingDocSize, setPendingDocSize] = useState('');
  const [pendingDocPreview, setPendingDocPreview] = useState<string | undefined>(undefined);
  const [previewDoc, setPreviewDoc] = useState<OrderDocument | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!orderId) return null;

  const remainingAmount = order ? Math.max(0, order.total - order.paidAmount) : 0;
  const activeStaff = staffList.filter((s) => s.active);

  // Combined notes list (new structured notes + optional legacy initial note)
  const combinedNotes: OrderNote[] = order
    ? [
        ...(order.orderNotes ?? []),
        ...(order.notes
          ? [
              {
                id: '__legacy__',
                text: order.notes,
                visibility: 'CLIENT' as const,
                author: order.clientName,
                createdAt: order.createdAt,
              },
            ]
          : []),
      ]
    : [];

  const orderDocuments = order?.documents ?? [];

  const openPaymentModal = () => {
    setPayAmount(String(remainingAmount || order?.total || 0));
    setPaymentModalOpen(true);
  };

  const handleSavePayment = async () => {
    if (!order) return;
    const numericAmount = Number(payAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error('يرجى إدخال مبلغ صحيح أكبر من صفر');
      return;
    }
    await recordPaymentMutation.mutateAsync({
      orderId: order.id,
      payment: {
        method: payMethod,
        amount: numericAmount,
        date: payDate,
        reference: payReference || undefined,
        notes: payNotes || undefined,
      },
    });
    setPaymentModalOpen(false);
    setPayReference('');
    setPayNotes('');
    toast.success(`تم تسجيل دفعة بمبلغ ${formatCurrency(numericAmount)} بنجاح`);
  };

  const handleGeneratePaymentLink = () => {
    setPaymentLinkOpen(false);
    toast.success('تم إنشاء رابط الدفع بنجاح', `ينتهي بتاريخ ${linkExpiryDate} وتم نسخه للحافظة.`);
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!order) return;
    const validStatuses: OrderStatus[] = [
      'PENDING',
      'AWAITING_CLIENT',
      'CONFIRMED',
      'IN_PROGRESS',
      'COMPLETED',
      'CANCELLED',
    ];
    const matched = validStatuses.find((s) => s === newStatus);
    if (!matched) return;
    await updateStatusMutation.mutateAsync({ id: order.id, status: matched });
    toast.success('تم تحديث حالة الطلب');
  };

  // Item 3-dot handlers
  const openRescheduleModal = (item: OrderItem) => {
    setRescheduleTarget(item);
    setRescheduleDate(item.date ?? '2026-11-16');
    setRescheduleTime(item.time ?? '16:00');
    setRescheduleStaffId(item.staffId ?? activeStaff[0]?.id ?? '');
  };

  const handleSaveReschedule = async () => {
    if (!order || !rescheduleTarget) return;
    if (!rescheduleDate || !rescheduleTime || !rescheduleStaffId) {
      toast.error('يرجى اختيار التاريخ والوقت والأخصائية');
      return;
    }
    await rescheduleItemMutation.mutateAsync({
      orderId: order.id,
      itemId: rescheduleTarget.id,
      date: rescheduleDate,
      time: rescheduleTime,
      staffId: rescheduleStaffId,
    });
    setRescheduleTarget(null);
    toast.success('تم تحديث موعد العنصر والأخصائية بنجاح');
  };

  const openEditItemModal = (item: OrderItem) => {
    setEditTarget(item);
    setEditQty(item.quantity);
    setEditUnitPrice(String(item.unitPrice));
    setEditDiscountMode('FIXED');
    setEditDiscountValue(String(item.discount));
  };

  const parsedUnitPrice = Math.max(0, Number(editUnitPrice) || 0);
  const parsedDiscountInput = Math.max(0, Number(editDiscountValue) || 0);
  const editGross = Math.max(1, editQty) * parsedUnitPrice;
  const computedItemDiscount =
    editDiscountMode === 'PERCENT'
      ? Math.min(editGross, Math.round(((editGross * Math.min(100, parsedDiscountInput)) / 100) * 100) / 100)
      : Math.min(editGross, Math.round(parsedDiscountInput * 100) / 100);
  const computedItemTotal = Math.max(0, Math.round((editGross - computedItemDiscount) * 100) / 100);

  const handleSaveEditItem = async () => {
    if (!order || !editTarget) return;
    if (editQty < 1 || !Number.isFinite(parsedUnitPrice)) {
      toast.error('يرجى التحقق من الكمية والسعر المدخلين');
      return;
    }
    await updateItemMutation.mutateAsync({
      orderId: order.id,
      itemId: editTarget.id,
      quantity: editQty,
      unitPrice: parsedUnitPrice,
      discount: computedItemDiscount,
    });
    setEditTarget(null);
    toast.success('تم تحديث بيانات العنصر وإعادة احتساب الفاتورة');
  };

  const handleDuplicateItem = async (item: OrderItem) => {
    if (!order) return;
    await duplicateItemMutation.mutateAsync({ orderId: order.id, itemId: item.id });
    toast.success(`تم تكرار "${item.name}" وتحديث إجمالي الطلب`);
  };

  const handleConfirmRemoveItem = async () => {
    if (!order || !removeTarget) return;
    await removeItemMutation.mutateAsync({ orderId: order.id, itemId: removeTarget.id });
    setRemoveTarget(null);
    toast.success('تم حذف العنصر وإعادة احتساب إجمالي الطلب');
  };

  // Notes handlers
  const handleAddNote = async () => {
    if (!order) return;
    if (!noteText.trim()) {
      toast.error('يرجى كتابة نص الملاحظة قبل الحفظ');
      return;
    }
    await addNoteMutation.mutateAsync({
      orderId: order.id,
      text: noteText.trim(),
      visibility: noteVisibility,
    });
    setNoteText('');
    setNoteComposerOpen(false);
    toast.success('تمت إضافة الملاحظة إلى الطلب');
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!order) return;
    await deleteNoteMutation.mutateAsync({ orderId: order.id, noteId });
    toast.info('تم حذف الملاحظة');
  };

  // Documents handlers
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingDocName(file.name);
    setPendingDocSize(formatFileSize(file.size));
    if (file.type.startsWith('image/') && file.size <= 1_500_000) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPendingDocPreview(reader.result);
        }
      };
      reader.readAsDataURL(file);
    } else {
      setPendingDocPreview(undefined);
    }
  };

  const handleSaveDocument = async () => {
    if (!order) return;
    if (!pendingDocName.trim()) {
      toast.error('يرجى اختيار ملف لإرفاقه أولاً');
      return;
    }
    await addDocumentMutation.mutateAsync({
      orderId: order.id,
      name: pendingDocName.trim(),
      category: docCategory,
      fileSizeLabel: pendingDocSize || '120 KB',
      previewDataUrl: pendingDocPreview,
    });
    setPendingDocName('');
    setPendingDocSize('');
    setPendingDocPreview(undefined);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setDocComposerOpen(false);
    toast.success('تم إرفاق المستند بالطلب بنجاح');
  };

  const handleDeleteDocument = async (docId: string) => {
    if (!order) return;
    await deleteDocumentMutation.mutateAsync({ orderId: order.id, docId });
    toast.info('تم إزالة المستند من الطلب');
  };

  return (
    <>
      <Modal
        open={Boolean(orderId)}
        onClose={onClose}
        title={order ? `الطلب ${order.orderNumber}` : 'تفاصيل الطلب'}
        subtitle={order ? `${order.branchName} · ${order.createdAtRelative}` : undefined}
        size="xl"
        headerExtra={
          order && (
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                iconStart={<Receipt className="w-4 h-4" />}
                onClick={() => toast.success(`تم إصدار الفاتورة الضريبية للطلب ${order.orderNumber}`)}
              >
                إصدار فاتورة
              </Button>
              <Button
                variant="secondary"
                size="sm"
                iconStart={<Share2 className="w-4 h-4" />}
                onClick={() => toast.info('تم نسخ رابط متابعة الطلب')}
              >
                مشاركة
              </Button>
              {remainingAmount > 0 && (
                <Button
                  variant="primary"
                  size="sm"
                  iconStart={<CreditCard className="w-4 h-4" />}
                  onClick={openPaymentModal}
                >
                  تسجيل دفعة
                </Button>
              )}
            </div>
          )
        }
      >
        {isLoading || !order ? (
          <div className="py-16 text-center text-[14px] text-[#8E717D]">جاري تحميل تفاصيل الطلب...</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Main Column */}
            <div className="lg:col-span-8 space-y-5">
              {/* Top Status & Payment Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-[12px] border border-[#F3E8EC] bg-[#FEFCFD] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-[#8E717D]">حالة الطلب</span>
                    <Badge variant={ORDER_STATUS_META[order.status].variant}>
                      {ORDER_STATUS_META[order.status].label}
                    </Badge>
                  </div>
                  <Select
                    value={order.status}
                    onChange={handleStatusChange}
                    options={[
                      { value: 'PENDING', label: 'معلق' },
                      { value: 'AWAITING_CLIENT', label: 'بانتظار موافقة العميلة' },
                      { value: 'CONFIRMED', label: 'مؤكد' },
                      { value: 'IN_PROGRESS', label: 'قيد التنفيذ' },
                      { value: 'COMPLETED', label: 'مكتمل' },
                      { value: 'CANCELLED', label: 'ملغى' },
                    ]}
                  />
                </div>

                <div className="p-4 rounded-[12px] border border-[#F3E8EC] bg-[#FEFCFD] flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium text-[#8E717D]">السداد المالي</span>
                    <Badge variant={PAYMENT_STATUS_META[order.paymentStatus].variant}>
                      {PAYMENT_STATUS_META[order.paymentStatus].label}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-3">
                    <div>
                      <div className="text-[11px] text-[#8E717D]">الإجمالي</div>
                      <div className="text-[14px] font-bold text-[#2B151F] tabular-nums">{formatCurrency(order.total, false)}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#8E717D]">المدفوع</div>
                      <div className="text-[14px] font-bold text-[#10B981] tabular-nums">{formatCurrency(order.paidAmount, false)}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#8E717D]">المتبقي</div>
                      <div className="text-[14px] font-bold text-[#CF3A69] tabular-nums">{formatCurrency(remainingAmount, false)}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Order Items */}
              <div className="border border-[#F3E8EC] rounded-[12px]">
                <div className="px-4 py-3 bg-[#FFF9FA] border-b border-[#F3E8EC] rounded-t-[12px] flex items-center justify-between">
                  <h4 className="text-[14px] font-bold text-[#2B151F]">عناصر الطلب ({order.items.length})</h4>
                </div>
                {order.items.length === 0 ? (
                  <div className="p-8 text-center text-[13px] text-[#8E717D]">
                    لا توجد عناصر نشطة في هذا الطلب حالياً.
                  </div>
                ) : (
                  <div className="divide-y divide-[#F3E8EC]">
                    {order.items.map((item) => (
                      <div key={item.id} className="p-4 flex items-center justify-between gap-4">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[14px] font-bold text-[#2B151F]">{item.name}</span>
                            {item.bookingStatus && (
                              <Badge variant={BOOKING_STATUS_META[item.bookingStatus].variant}>
                                {BOOKING_STATUS_META[item.bookingStatus].label}
                              </Badge>
                            )}
                          </div>
                          <div className="text-[12px] text-[#8E717D] flex flex-wrap items-center gap-2 tabular-nums">
                            <span>الكمية: {item.quantity}</span>
                            <span>· سعر الوحدة: {formatCurrency(item.unitPrice)}</span>
                            {item.discount > 0 && (
                              <span className="text-[#10B981] font-medium">
                                · خصم: -{formatCurrency(item.discount)}
                              </span>
                            )}
                            {item.date && <span>· {item.date}</span>}
                            {item.time && <span>· {formatTime12h(item.time)}</span>}
                            {item.staffName && <span>· الأخصائية: {item.staffName}</span>}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-[14px] font-bold text-[#2B151F] tabular-nums">
                            {formatCurrency(item.total)}
                          </span>
                          <Dropdown
                            trigger={
                              <button
                                type="button"
                                aria-label="خيارات العنصر"
                                className="w-8 h-8 rounded-[8px] border border-[#F3E8EC] flex items-center justify-center text-[#5A3F4B] hover:bg-[#FFF9FA] hover:border-[#E8D5DD] transition-colors cursor-pointer"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>
                            }
                            items={[
                              {
                                id: 'reschedule',
                                label: 'تغيير الموعد',
                                icon: <CalendarClock className="w-4 h-4 text-[#CF3A69]" />,
                                onClick: () => openRescheduleModal(item),
                              },
                              {
                                id: 'edit',
                                label: 'تعديل العنصر',
                                icon: <Pencil className="w-4 h-4 text-[#5A3F4B]" />,
                                onClick: () => openEditItemModal(item),
                              },
                              {
                                id: 'duplicate',
                                label: 'تكرار العنصر',
                                icon: <Copy className="w-4 h-4 text-[#5A3F4B]" />,
                                onClick: () => {
                                  void handleDuplicateItem(item);
                                },
                              },
                              {
                                id: 'remove',
                                label: 'حذف / إلغاء العنصر',
                                icon: <Trash2 className="w-4 h-4" />,
                                danger: true,
                                onClick: () => setRemoveTarget(item),
                              },
                            ]}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="px-4 py-3 bg-[#FEFCFD] border-t border-[#F3E8EC] rounded-b-[12px] space-y-1 text-[13px]">
                  <div className="flex justify-between text-[#5A3F4B]">
                    <span>المجموع الفرعي (غير شامل الضريبة)</span>
                    <span className="tabular-nums">{formatCurrency(order.subtotal)}</span>
                  </div>
                  {order.discountAmount > 0 && (
                    <div className="flex justify-between text-[#10B981] font-medium">
                      <span>
                        إجمالي الخصومات
                        {order.couponCode ? ` (${order.couponCode})` : ''}
                        {order.voucherCode ? ` (${order.voucherCode})` : ''}
                      </span>
                      <span className="tabular-nums">-{formatCurrency(order.discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#5A3F4B]">
                    <span>رسوم التوصيل</span>
                    <span className="tabular-nums">
                      {order.deliveryFee > 0 ? formatCurrency(order.deliveryFee) : 'مجاني'}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#5A3F4B]">
                    <span>ضريبة القيمة المضافة (15%)</span>
                    <span className="tabular-nums">{formatCurrency(order.vatAmount)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-[#2B151F] text-[15px] pt-1">
                    <span>الإجمالي النهائي</span>
                    <span className="text-[#CF3A69] tabular-nums">{formatCurrency(order.total)}</span>
                  </div>
                </div>
              </div>

              {/* Payments Section */}
              <div className="border border-[#F3E8EC] rounded-[12px] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <h4 className="text-[14px] font-bold text-[#2B151F]">سجل المدفوعات</h4>
                    <Badge variant={PAYMENT_STATUS_META[order.paymentStatus].variant}>
                      {PAYMENT_STATUS_META[order.paymentStatus].label}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="primary" size="sm" onClick={openPaymentModal}>
                      + تسجيل دفعة
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      iconStart={<Award className="w-4 h-4" />}
                      onClick={() => setLoyaltyModalOpen(true)}
                    >
                      الدفع بنقاط الولاء
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      iconStart={<Link2 className="w-4 h-4" />}
                      onClick={() => setPaymentLinkOpen((v) => !v)}
                    >
                      إنشاء رابط الدفع
                    </Button>
                  </div>
                </div>

                {paymentLinkOpen && (
                  <div className="p-4 rounded-[10px] bg-[#FFF9FA] border border-[#F4D4DE] space-y-3">
                    <div className="text-[13px] font-bold text-[#2B151F]">إعداد رابط الدفع السريع</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input label="المبلغ" value={formatCurrency(remainingAmount || order.total)} disabled />
                      <Input
                        label="تاريخ انتهاء الرابط"
                        type="date"
                        value={linkExpiryDate}
                        onChange={(e) => setLinkExpiryDate(e.target.value)}
                      />
                    </div>
                    <Switch
                      size="sm"
                      checked={sendLinkAutomatically}
                      onChange={setSendLinkAutomatically}
                      label="إرسال رابط الدفع تلقائياً عبر واتساب للعميلة"
                    />
                    <div className="flex justify-end gap-2">
                      <Button variant="secondary" size="sm" onClick={() => setPaymentLinkOpen(false)}>
                        إلغاء
                      </Button>
                      <Button variant="primary" size="sm" onClick={handleGeneratePaymentLink}>
                        إنشاء رابط الدفع
                      </Button>
                    </div>
                  </div>
                )}

                {order.payments.length === 0 ? (
                  <p className="text-[13px] text-[#8E717D]">لم يتم تسجيل دفعات على هذا الطلب بعد.</p>
                ) : (
                  <div className="divide-y divide-[#F3E8EC]">
                    {order.payments.map((p) => (
                      <div key={p.id} className="py-2.5 flex items-center justify-between text-[13px]">
                        <div>
                          <div className="font-bold text-[#2B151F]">{PAYMENT_METHOD_LABELS[p.method]}</div>
                          <div className="text-[12px] text-[#8E717D] tabular-nums">
                            {p.date} {p.reference ? `· مرجع ${p.reference}` : ''}
                          </div>
                        </div>
                        <span className="font-bold text-[#10B981] tabular-nums">{formatCurrency(p.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Timeline */}
              <div className="border border-[#F3E8EC] rounded-[12px] p-4 space-y-3">
                <h4 className="text-[14px] font-bold text-[#2B151F]">سجل الطلب</h4>
                <div className="space-y-3">
                  {order.timeline.map((event) => (
                    <div key={event.id} className="flex items-start gap-3 text-[13px]">
                      <CheckCircle2 className="w-4 h-4 text-[#CF3A69] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-[#2B151F]">{event.title}</div>
                        <div className="text-[#5A3F4B]">{event.description}</div>
                        <div className="text-[11px] text-[#8E717D] mt-0.5 tabular-nums">
                          {event.actor} · {event.timestamp.slice(0, 16).replace('T', ' ')}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Side Column: Client, Location, Notes & Documents */}
            <div className="lg:col-span-4 space-y-4">
              {/* Client Card */}
              <div className="p-4 rounded-[12px] border border-[#F3E8EC] bg-[#FEFCFD] space-y-3">
                <div className="text-[13px] font-bold text-[#8E717D]">العميلة</div>
                <div className="flex items-center gap-3">
                  <Avatar name={order.clientName} size="md" />
                  <div>
                    <div className="text-[15px] font-bold text-[#2B151F]">{order.clientName}</div>
                    <div dir="ltr" className="text-[13px] text-[#5A3F4B] tabular-nums flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-[#CF3A69]" />
                      <span>{order.clientPhone}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Service Location & Driver */}
              <div className="p-4 rounded-[12px] border border-[#F3E8EC] bg-[#FEFCFD] space-y-2.5">
                <div className="text-[13px] font-bold text-[#8E717D]">موقع الخدمة والتوصيل</div>
                <div className="flex items-start gap-2 text-[13px] text-[#2B151F]">
                  <MapPin className="w-4 h-4 text-[#CF3A69] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium">{order.branchName} — زيارة منزلية</div>
                    {order.deliveryAddress && (
                      <div className="text-[12px] text-[#5A3F4B] mt-0.5">{order.deliveryAddress}</div>
                    )}
                  </div>
                </div>
                {order.deliveryDriverName && (
                  <div className="flex items-center gap-2 text-[13px] text-[#2B151F] pt-1">
                    <Car className="w-4 h-4 text-[#CF3A69] shrink-0" />
                    <span>سائق التوصيل: <strong>{order.deliveryDriverName}</strong></span>
                  </div>
                )}
              </div>

              {/* Notes & Documents Section */}
              <div className="p-4 rounded-[12px] border border-[#F3E8EC] bg-[#FEFCFD] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-[13px] font-bold text-[#2B151F]">الملاحظات والمستندات</h4>
                </div>

                <Tabs
                  variant="segment"
                  className="w-full flex [&>button]:flex-1 [&>button]:justify-center"
                  activeId={notesDocsTab}
                  onChange={(id) => setNotesDocsTab(id === 'documents' ? 'documents' : 'notes')}
                  items={[
                    { id: 'notes', label: 'الملاحظات', count: combinedNotes.length },
                    { id: 'documents', label: 'المستندات', count: orderDocuments.length },
                  ]}
                />

                {notesDocsTab === 'notes' ? (
                  <div className="space-y-3">
                    <div className="flex justify-end">
                      <Button
                        variant={noteComposerOpen ? 'secondary' : 'primary'}
                        size="sm"
                        iconStart={<Plus className="w-3.5 h-3.5" />}
                        onClick={() => setNoteComposerOpen((v) => !v)}
                      >
                        {noteComposerOpen ? 'إغلاق المحرر' : 'إضافة ملاحظة'}
                      </Button>
                    </div>

                    {noteComposerOpen && (
                      <div className="p-3 rounded-[10px] bg-white border border-[#F4D4DE] space-y-3">
                        <Textarea
                          label="نص الملاحظة"
                          value={noteText}
                          onChange={(e) => setNoteText(e.target.value)}
                          placeholder="اكتبي تفاصيل المتابعة، تفضيلات العميلة، أو تعليمات التوصيل..."
                          rows={3}
                        />
                        <div>
                          <div className="text-[12px] font-medium text-[#5A3F4B] mb-1.5">مستوى الظهور</div>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setNoteVisibility('INTERNAL')}
                              className={cn(
                                'h-9 px-2.5 rounded-[8px] border text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
                                noteVisibility === 'INTERNAL'
                                  ? 'bg-[#FFF9FA] border-[#CF3A69] text-[#CF3A69]'
                                  : 'bg-white border-[#F3E8EC] text-[#5A3F4B] hover:border-[#E8D5DD]'
                              )}
                            >
                              <Lock className="w-3.5 h-3.5" />
                              <span>داخلي للفريق</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setNoteVisibility('CLIENT')}
                              className={cn(
                                'h-9 px-2.5 rounded-[8px] border text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
                                noteVisibility === 'CLIENT'
                                  ? 'bg-[#FFF9FA] border-[#CF3A69] text-[#CF3A69]'
                                  : 'bg-white border-[#F3E8EC] text-[#5A3F4B] hover:border-[#E8D5DD]'
                              )}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>ظاهر للعميلة</span>
                            </button>
                          </div>
                        </div>
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setNoteComposerOpen(false);
                              setNoteText('');
                            }}
                          >
                            إلغاء
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            loading={addNoteMutation.isPending}
                            onClick={() => {
                              void handleAddNote();
                            }}
                          >
                            حفظ الملاحظة
                          </Button>
                        </div>
                      </div>
                    )}

                    {combinedNotes.length === 0 ? (
                      <div className="py-6 px-3 rounded-[10px] border border-dashed border-[#E8D5DD] bg-white text-center space-y-2">
                        <MessageSquarePlus className="w-5 h-5 text-[#B5A0A8] mx-auto" />
                        <p className="text-[12px] text-[#8E717D]">لا توجد ملاحظات مسجلة على هذا الطلب</p>
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[260px] overflow-y-auto scrollbar-thin">
                        {combinedNotes.map((note) => (
                          <div
                            key={note.id}
                            className="p-3 rounded-[10px] bg-white border border-[#F3E8EC] space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <Badge variant={note.visibility === 'INTERNAL' ? 'warning' : 'info'}>
                                  {note.visibility === 'INTERNAL' ? 'داخلي' : 'للعميلة'}
                                </Badge>
                                <span className="text-[11px] font-medium text-[#5A3F4B]">{note.author}</span>
                              </div>
                              <button
                                type="button"
                                aria-label="حذف الملاحظة"
                                onClick={() => {
                                  void handleDeleteNote(note.id);
                                }}
                                className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[#8E717D] hover:text-[#EF4444] hover:bg-[#FEE2E2]/50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="text-[12.5px] text-[#2B151F] leading-relaxed whitespace-pre-wrap">
                              {note.text}
                            </p>
                            <div className="text-[10.5px] text-[#8E717D] tabular-nums">
                              {note.createdAt.slice(0, 16).replace('T', ' ')}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex justify-end">
                      <Button
                        variant={docComposerOpen ? 'secondary' : 'primary'}
                        size="sm"
                        iconStart={<Paperclip className="w-3.5 h-3.5" />}
                        onClick={() => setDocComposerOpen((v) => !v)}
                      >
                        {docComposerOpen ? 'إلغاء الإرفاق' : 'إرفاق مستند'}
                      </Button>
                    </div>

                    {docComposerOpen && (
                      <div className="p-3 rounded-[10px] bg-white border border-[#F4D4DE] space-y-3">
                        <Select
                          label="تصنيف المستند"
                          value={docCategory}
                          onChange={(val) => setDocCategory(parseDocumentCategory(val))}
                          options={[
                            { value: 'RECEIPT', label: 'إيصال سداد' },
                            { value: 'CONSENT', label: 'نموذج موافقة' },
                            { value: 'LOCATION', label: 'صورة الموقع' },
                            { value: 'OTHER', label: 'مرفق آخر' },
                          ]}
                        />

                        <div>
                          <div className="text-[12px] font-medium text-[#2B151F] mb-1.5">اختيار الملف</div>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*,.pdf,.doc,.docx"
                            onChange={handleFileChange}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="w-full py-4 px-3 rounded-[10px] border border-dashed border-[#CF3A69]/45 bg-[#FFF9FA] hover:bg-[#F4D4DE]/25 transition-colors flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer"
                          >
                            <Upload className="w-4 h-4 text-[#CF3A69]" />
                            <span className="text-[12px] font-medium text-[#2B151F]">
                              {pendingDocName ? pendingDocName : 'اضغطي لاختيار صورة أو ملف PDF'}
                            </span>
                            <span className="text-[11px] text-[#8E717D] tabular-nums">
                              {pendingDocSize ? `الحجم: ${pendingDocSize}` : 'الحد المقترح للصور 1.5 ميجابايت'}
                            </span>
                          </button>
                        </div>

                        {pendingDocPreview && (
                          <div className="rounded-[8px] overflow-hidden border border-[#F3E8EC] bg-[#FFF9FA] p-1.5">
                            <img
                              src={pendingDocPreview}
                              alt={pendingDocName}
                              className="w-full h-24 object-cover rounded-[6px]"
                            />
                          </div>
                        )}

                        <div className="flex justify-end gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setDocComposerOpen(false);
                              setPendingDocName('');
                              setPendingDocSize('');
                              setPendingDocPreview(undefined);
                            }}
                          >
                            إلغاء
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            loading={addDocumentMutation.isPending}
                            onClick={() => {
                              void handleSaveDocument();
                            }}
                          >
                            رفع وإرفاق
                          </Button>
                        </div>
                      </div>
                    )}

                    {orderDocuments.length === 0 ? (
                      <div className="py-6 px-3 rounded-[10px] border border-dashed border-[#E8D5DD] bg-white text-center space-y-2">
                        <FileText className="w-5 h-5 text-[#B5A0A8] mx-auto" />
                        <p className="text-[12px] text-[#8E717D]">لا توجد مستندات مرفقة بهذا الطلب</p>
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-[260px] overflow-y-auto scrollbar-thin">
                        {orderDocuments.map((doc) => (
                          <div
                            key={doc.id}
                            className="p-2.5 rounded-[10px] bg-white border border-[#F3E8EC] flex items-center justify-between gap-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {doc.previewDataUrl ? (
                                <button
                                  type="button"
                                  onClick={() => setPreviewDoc(doc)}
                                  className="w-10 h-10 rounded-[8px] overflow-hidden border border-[#F3E8EC] shrink-0 cursor-pointer"
                                  title="معاينة الصورة"
                                >
                                  <img
                                    src={doc.previewDataUrl}
                                    alt={doc.name}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              ) : (
                                <div className="w-10 h-10 rounded-[8px] bg-[#FFF9FA] border border-[#F3E8EC] text-[#CF3A69] flex items-center justify-center shrink-0">
                                  <FileText className="w-4 h-4" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="text-[12.5px] font-bold text-[#2B151F] truncate">{doc.name}</div>
                                <div className="flex items-center gap-1.5 text-[11px] text-[#8E717D] tabular-nums">
                                  <span className="text-[#B02652] font-medium">
                                    {DOC_CATEGORY_LABELS[doc.category]}
                                  </span>
                                  <span>· {doc.fileSizeLabel}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {doc.previewDataUrl && (
                                <>
                                  <button
                                    type="button"
                                    aria-label="معاينة المستند"
                                    onClick={() => setPreviewDoc(doc)}
                                    className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#5A3F4B] hover:bg-[#FFF9FA] transition-colors cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <a
                                    href={doc.previewDataUrl}
                                    download={doc.name}
                                    aria-label="تنزيل المستند"
                                    className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#5A3F4B] hover:bg-[#FFF9FA] transition-colors"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </a>
                                </>
                              )}
                              <button
                                type="button"
                                aria-label="حذف المستند"
                                onClick={() => {
                                  void handleDeleteDocument(doc.id);
                                }}
                                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#8E717D] hover:text-[#EF4444] hover:bg-[#FEE2E2]/50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Reschedule Item Modal */}
      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title="تغيير موعد العنصر"
        subtitle={rescheduleTarget?.name}
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setRescheduleTarget(null)}>
              إلغاء
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={rescheduleItemMutation.isPending}
              onClick={() => {
                void handleSaveReschedule();
              }}
            >
              حفظ الموعد
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="تاريخ الجلسة"
            requiredMark
            type="date"
            value={rescheduleDate}
            onChange={(e) => setRescheduleDate(e.target.value)}
          />
          <Select
            label="وقت الموعد"
            requiredMark
            value={rescheduleTime}
            onChange={setRescheduleTime}
            options={TIME_SLOTS.map((slot) => ({
              value: slot,
              label: formatTime12h(slot),
            }))}
          />
          <Select
            label="الأخصائية المنفذة"
            requiredMark
            searchable
            value={rescheduleStaffId}
            onChange={setRescheduleStaffId}
            options={activeStaff.map((staff) => ({
              value: staff.id,
              label: `${staff.name} — ${staff.specialty}`,
            }))}
          />
        </div>
      </Modal>

      {/* Edit Item Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="تعديل تفاصيل العنصر"
        subtitle={editTarget?.name}
        size="md"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setEditTarget(null)}>
              إلغاء
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={updateItemMutation.isPending}
              onClick={() => {
                void handleSaveEditItem();
              }}
            >
              حفظ التعديلات
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block mb-1.5 text-[13px] font-medium text-[#2B151F]">
                الكمية <span className="text-[#CF3A69]">*</span>
              </label>
              <div className="flex items-center h-10 border border-[#F3E8EC] rounded-[8px] overflow-hidden bg-white">
                <button
                  type="button"
                  onClick={() => setEditQty((q) => Math.max(1, q - 1))}
                  className="w-10 h-full flex items-center justify-center text-[16px] font-bold text-[#5A3F4B] hover:bg-[#FFF9FA] cursor-pointer"
                >
                  -
                </button>
                <input
                  type="number"
                  min={1}
                  value={editQty}
                  onChange={(e) => setEditQty(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
                  className="w-full h-full text-center text-[14px] font-bold text-[#2B151F] tabular-nums focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setEditQty((q) => q + 1)}
                  className="w-10 h-full flex items-center justify-center text-[16px] font-bold text-[#5A3F4B] hover:bg-[#FFF9FA] cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <Input
              label="سعر الوحدة (ر.س)"
              requiredMark
              type="number"
              min={0}
              step="0.01"
              value={editUnitPrice}
              onChange={(e) => setEditUnitPrice(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[#2B151F]">خصم العنصر</span>
              <div className="inline-flex rounded-[8px] border border-[#F3E8EC] bg-[#FFF9FA] p-0.5">
                <button
                  type="button"
                  onClick={() => setEditDiscountMode('FIXED')}
                  className={cn(
                    'px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer',
                    editDiscountMode === 'FIXED' ? 'bg-white text-[#CF3A69] shadow-xs' : 'text-[#5A3F4B]'
                  )}
                >
                  مبلغ (ر.س)
                </button>
                <button
                  type="button"
                  onClick={() => setEditDiscountMode('PERCENT')}
                  className={cn(
                    'px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer',
                    editDiscountMode === 'PERCENT' ? 'bg-white text-[#CF3A69] shadow-xs' : 'text-[#5A3F4B]'
                  )}
                >
                  نسبة (%)
                </button>
              </div>
            </div>
            <Input
              type="number"
              min={0}
              max={editDiscountMode === 'PERCENT' ? 100 : undefined}
              step="0.01"
              value={editDiscountValue}
              onChange={(e) => setEditDiscountValue(e.target.value)}
              placeholder={editDiscountMode === 'PERCENT' ? 'أدخلي النسبة من 0 إلى 100' : 'أدخلي مبلغ الخصم'}
            />
          </div>

          <div className="p-3.5 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-1.5 text-[13px]">
            <div className="flex justify-between text-[#5A3F4B]">
              <span>المجموع قبل الخصم</span>
              <span className="tabular-nums">{formatCurrency(editGross)}</span>
            </div>
            <div className="flex justify-between text-[#10B981]">
              <span>قيمة الخصم المطبقة</span>
              <span className="tabular-nums">-{formatCurrency(computedItemDiscount)}</span>
            </div>
            <div className="flex justify-between font-bold text-[#2B151F] pt-1 border-t border-[#F3E8EC]">
              <span>إجمالي العنصر بعد الخصم</span>
              <span className="text-[#CF3A69] tabular-nums">{formatCurrency(computedItemTotal)}</span>
            </div>
          </div>
        </div>
      </Modal>

      {/* Confirm Remove / Cancel Item */}
      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={() => {
          void handleConfirmRemoveItem();
        }}
        title="حذف / إلغاء العنصر"
        message={
          removeTarget
            ? `هل أنتِ متأكدة من حذف "${removeTarget.name}" من الطلب؟ سيتم إعادة احتساب إجمالي الفاتورة تلقائياً.`
            : ''
        }
        confirmLabel="حذف العنصر"
        loading={removeItemMutation.isPending}
      />

      {/* Document Image Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.name ?? 'معاينة المستند'}
        subtitle={previewDoc ? `${DOC_CATEGORY_LABELS[previewDoc.category]} · ${previewDoc.fileSizeLabel}` : undefined}
        size="md"
        footer={
          previewDoc?.previewDataUrl ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setPreviewDoc(null)}>
                إغلاق
              </Button>
              <a
                href={previewDoc.previewDataUrl}
                download={previewDoc.name}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[10px] bg-[#CF3A69] hover:bg-[#B02652] text-white text-[13px] font-semibold transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>تنزيل الملف</span>
              </a>
            </>
          ) : undefined
        }
      >
        {previewDoc?.previewDataUrl && (
          <div className="rounded-[12px] overflow-hidden border border-[#F3E8EC] bg-[#FFF9FA]">
            <img
              src={previewDoc.previewDataUrl}
              alt={previewDoc.name}
              className="w-full max-h-[65vh] object-contain mx-auto"
            />
          </div>
        )}
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title="تسجيل دفعة"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPaymentModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              variant="primary"
              loading={recordPaymentMutation.isPending}
              onClick={handleSavePayment}
            >
              تسجيل {payAmount ? formatCurrency(Number(payAmount)) : ''}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <div className="mb-2 text-[13px] font-medium text-[#2B151F]">طريقة الدفع *</div>
            <RadioGroup
              layout="segmented"
              value={payMethod}
              onChange={(v) => {
                if (v === 'CASH' || v === 'MADA' || v === 'BANK_TRANSFER' || v === 'APPLE_PAY') {
                  setPayMethod(v);
                }
              }}
              options={[
                { value: 'CASH', label: 'نقدي' },
                { value: 'MADA', label: 'MADA' },
                { value: 'BANK_TRANSFER', label: 'تحويل بنكي' },
                { value: 'APPLE_PAY', label: 'Apple Pay' },
              ]}
            />
          </div>

          <Input
            label="المبلغ"
            requiredMark
            type="number"
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
            hint={`المتبقي المستحق: ${formatCurrency(remainingAmount)}`}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="التاريخ"
              type="date"
              value={payDate}
              onChange={(e) => setPayDate(e.target.value)}
            />
            <Input
              label="رقم المرجع"
              optional
              value={payReference}
              onChange={(e) => setPayReference(e.target.value)}
              placeholder="رقم الحوالة أو الإيصال"
            />
          </div>

          <Textarea
            label="ملاحظة إضافية"
            optional
            value={payNotes}
            onChange={(e) => setPayNotes(e.target.value)}
            placeholder="ملاحظات اختيارية..."
          />
        </div>
      </Modal>

      {/* Loyalty Points Modal */}
      <Modal
        open={loyaltyModalOpen}
        onClose={() => setLoyaltyModalOpen(false)}
        title="الدفع بنقاط الولاء"
        size="sm"
        footer={
          <Button variant="secondary" onClick={() => setLoyaltyModalOpen(false)}>
            إغلاق
          </Button>
        }
      >
        <div className="py-4 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-[#FEF3C7] text-[#92400E] flex items-center justify-center mx-auto">
            <Award className="w-6 h-6" />
          </div>
          <h4 className="text-[16px] font-bold text-[#2B151F]">نقاط الولاء غير كافية</h4>
          <p className="text-[13px] text-[#5A3F4B]">
            الحد الأدنى للاستبدال على هذا الطلب هو 500 نقطة ولاء، والرصيد المتاح حالياً غير كافٍ لإتمام السداد بالكامل.
          </p>
        </div>
      </Modal>
    </>
  );
}
