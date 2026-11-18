import { useRef, useState, type ChangeEvent } from 'react';
import {
  Award,
  Calendar,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Heart,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquarePlus,
  Paperclip,
  Phone,
  Plus,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { Avatar } from '@/src/components/ui/Avatar';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Tabs } from '@/src/components/ui/Tabs';
import {
  useAddClientDocument,
  useAddClientNote,
  useClientDetail,
  useDeleteClientDocument,
  useDeleteClientNote,
} from '@/src/hooks/useClients';
import { useToast } from '@/src/hooks/useToast';
import { CLIENT_SEGMENT_META, getClientSegment } from '@/src/lib/constants';
import { formatCurrency, formatNumber, formatSaudiPhone } from '@/src/lib/formatters';
import { cn } from '@/src/lib/utils';
import type { Client, ClientDocument, ClientNote } from '@/src/types/domain';

interface ClientProfileModalProps {
  client: Client | null;
  onClose: () => void;
  onCreateOrderForClient?: (clientId: string) => void;
}

const CLIENT_DOC_CATEGORY_LABELS: Record<ClientDocument['category'], string> = {
  HEALTH_FORM: 'استبيان صحي',
  CONSENT: 'نموذج موافقة',
  ID: 'إثبات هوية',
  OTHER: 'مرفق آخر',
};

function parseClientDocCategory(val: string): ClientDocument['category'] {
  if (val === 'HEALTH_FORM' || val === 'CONSENT' || val === 'ID') {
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

export function ClientProfileModal({
  client,
  onClose,
  onCreateOrderForClient,
}: ClientProfileModalProps) {
  const toast = useToast();
  const { data: liveClient } = useClientDetail(client?.id ?? null);
  const activeClient = liveClient ?? client;

  const addNoteMutation = useAddClientNote();
  const deleteNoteMutation = useDeleteClientNote();
  const addDocMutation = useAddClientDocument();
  const deleteDocMutation = useDeleteClientDocument();

  const [activeTab, setActiveTab] = useState('activity');

  // Notes & Documents state
  const [noteComposerOpen, setNoteComposerOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteVisibility, setNoteVisibility] = useState<ClientNote['visibility']>('INTERNAL');

  const [docComposerOpen, setDocComposerOpen] = useState(false);
  const [docCategory, setDocCategory] = useState<ClientDocument['category']>('HEALTH_FORM');
  const [pendingDocName, setPendingDocName] = useState('');
  const [pendingDocSize, setPendingDocSize] = useState('');
  const [pendingDocPreview, setPendingDocPreview] = useState<string | undefined>(undefined);
  const [previewDoc, setPreviewDoc] = useState<ClientDocument | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // WhatsApp Quick Message state
  const [whatsappOpen, setWhatsappOpen] = useState(false);
  const [whatsappMessage, setWhatsappMessage] = useState('');

  if (!activeClient) return null;

  const segmentId = getClientSegment(activeClient);
  const segmentMeta = CLIENT_SEGMENT_META[segmentId];

  const combinedNotes: ClientNote[] = [
    ...(activeClient.clientNotes ?? []),
    ...(activeClient.notes
      ? [
          {
            id: '__legacy__',
            text: activeClient.notes,
            visibility: 'PREFERENCE' as const,
            author: 'تفضيل محفوظ',
            createdAt: activeClient.createdAt,
          },
        ]
      : []),
  ];
  const clientDocs = activeClient.documents ?? [];

  const openWhatsappModal = () => {
    setWhatsappMessage(
      `أهلاً بكِ أستاذة ${activeClient.firstName} في ليتس ريلاكس سبا، يسعدنا خدمتك في زيارتك القادمة.`
    );
    setWhatsappOpen(true);
  };

  const handleSendWhatsapp = async () => {
    if (!whatsappMessage.trim()) {
      toast.error('يرجى كتابة نص الرسالة أولاً');
      return;
    }
    await addNoteMutation.mutateAsync({
      clientId: activeClient.id,
      text: `رسالة واتساب مرسلة: "${whatsappMessage.trim()}"`,
      visibility: 'INTERNAL',
    });
    setWhatsappOpen(false);
    toast.success(`تم إرسال رسالة الواتساب إلى ${activeClient.fullName} وحفظها في السجل`);
  };

  const handleAddNote = async () => {
    if (!noteText.trim()) {
      toast.error('يرجى كتابة نص الملاحظة قبل الحفظ');
      return;
    }
    await addNoteMutation.mutateAsync({
      clientId: activeClient.id,
      text: noteText.trim(),
      visibility: noteVisibility,
    });
    setNoteText('');
    setNoteComposerOpen(false);
    toast.success('تمت إضافة الملاحظة لملف العميلة');
  };

  const handleDeleteNote = async (noteId: string) => {
    await deleteNoteMutation.mutateAsync({ clientId: activeClient.id, noteId });
    toast.info('تم حذف الملاحظة');
  };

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

  const handleSaveDoc = async () => {
    if (!pendingDocName.trim()) {
      toast.error('يرجى اختيار ملف لإرفاقه أولاً');
      return;
    }
    await addDocMutation.mutateAsync({
      clientId: activeClient.id,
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
    toast.success('تم إرفاق المستند بملف العميلة');
  };

  const handleDeleteDoc = async (docId: string) => {
    await deleteDocMutation.mutateAsync({ clientId: activeClient.id, docId });
    toast.info('تم حذف المستند');
  };

  const saudiDigits = formatSaudiPhone(activeClient.phone).replace(/\D/g, '');
  const waHref = `https://wa.me/${saudiDigits}?text=${encodeURIComponent(whatsappMessage)}`;

  return (
    <>
      <Modal
        open={Boolean(client)}
        onClose={onClose}
        title={activeClient.fullName}
        subtitle={`${activeClient.cityName} · عميلة منذ ${activeClient.createdAt}`}
        size="xl"
        headerExtra={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openWhatsappModal}
              className="h-8 px-3 rounded-[8px] bg-[#ECFDF5] border border-[#10B981]/30 text-[#065F46] hover:bg-[#D1FAE5] text-[12.5px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <MessageCircle className="w-4 h-4 text-[#10B981]" />
              <span>تواصل واتساب</span>
            </button>
            {onCreateOrderForClient && (
              <Button
                variant="primary"
                size="sm"
                iconStart={<Plus className="w-4 h-4" />}
                onClick={() => {
                  onClose();
                  onCreateOrderForClient(activeClient.id);
                }}
              >
                طلب جديد
              </Button>
            )}
          </div>
        }
      >
        <div className="space-y-6">
          {/* Client Summary Banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC]">
            <div className="flex items-center gap-3.5">
              <Avatar name={activeClient.fullName} size="lg" />
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[17px] font-bold text-[#2B151F]">{activeClient.fullName}</span>
                  <Badge variant={segmentMeta.badgeVariant}>{segmentMeta.label}</Badge>
                  {activeClient.tags.map((tag) => (
                    <Badge key={tag} variant="neutral">
                      {tag}
                    </Badge>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-4 text-[13px] text-[#5A3F4B]">
                  <span dir="ltr" className="inline-flex items-center gap-1 tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-[#CF3A69]" />
                    {activeClient.phone}
                  </span>
                  {activeClient.email && (
                    <span dir="ltr" className="inline-flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-[#CF3A69]" />
                      {activeClient.email}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="px-3">
                <div className="text-[11px] text-[#8E717D]">الطلبات</div>
                <div className="text-[16px] font-bold text-[#2B151F] tabular-nums">{activeClient.totalOrders}</div>
              </div>
              <div className="px-3 border-s border-[#F3E8EC]">
                <div className="text-[11px] text-[#8E717D]">الإنفاق</div>
                <div className="text-[16px] font-bold text-[#2B151F] tabular-nums">
                  {formatCurrency(activeClient.totalSpent, false)}
                </div>
              </div>
              <div className="px-3 border-s border-[#F3E8EC]">
                <div className="text-[11px] text-[#8E717D]">النقاط</div>
                <div className="text-[16px] font-bold text-[#CF3A69] tabular-nums">
                  {formatNumber(activeClient.loyaltyPoints)}
                </div>
              </div>
            </div>
          </div>

          <Tabs
            activeId={activeTab}
            onChange={setActiveTab}
            items={[
              { id: 'activity', label: 'النشاط' },
              { id: 'notes_docs', label: 'ملاحظات ومستندات', count: combinedNotes.length + clientDocs.length },
              { id: 'loyalty', label: 'الولاء' },
              { id: 'info', label: 'المعلومات والعناوين' },
              { id: 'marketing', label: 'التسويق' },
            ]}
          />

          {activeTab === 'activity' && (
            <div className="space-y-3">
              {activeClient.totalOrders === 0 ? (
                <div className="py-8 text-center text-[13px] text-[#8E717D]">
                  لا توجد طلبات مسجلة لهذه العميلة حتى الآن.
                </div>
              ) : (
                <div className="p-4 rounded-[10px] border border-[#F3E8EC] flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Calendar className="w-5 h-5 text-[#CF3A69]" />
                    <div>
                      <div className="text-[14px] font-bold text-[#2B151F]">آخر زيارة مكتملة</div>
                      <div className="text-[12px] text-[#8E717D] tabular-nums">
                        بتاريخ {activeClient.lastVisit ?? activeClient.createdAt} · إجمالي {activeClient.totalOrders} زيارات
                      </div>
                    </div>
                  </div>
                  <Badge variant={segmentMeta.badgeVariant}>{segmentMeta.label}</Badge>
                </div>
              )}
            </div>
          )}

          {activeTab === 'notes_docs' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {/* Notes Column */}
              <div className="p-4 rounded-[12px] border border-[#F3E8EC] bg-[#FEFCFD] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-[14px] font-bold text-[#2B151F]">الملاحظات</h4>
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#F3E8EC] text-[#5A3F4B] text-[11px] font-bold tabular-nums">
                      {combinedNotes.length}
                    </span>
                  </div>
                  <Button
                    variant={noteComposerOpen ? 'secondary' : 'primary'}
                    size="sm"
                    iconStart={<Plus className="w-3.5 h-3.5" />}
                    onClick={() => setNoteComposerOpen((v) => !v)}
                  >
                    {noteComposerOpen ? 'إغلاق' : 'إضافة ملاحظة'}
                  </Button>
                </div>

                {noteComposerOpen && (
                  <div className="p-3 rounded-[10px] bg-white border border-[#F4D4DE] space-y-3">
                    <Textarea
                      label="نص الملاحظة"
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="اكتبي تفضيلات العميلة، الحساسية، أو ملاحظات الفريق..."
                      rows={3}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setNoteVisibility('INTERNAL')}
                        className={cn(
                          'h-9 px-2.5 rounded-[8px] border text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
                          noteVisibility === 'INTERNAL'
                            ? 'bg-[#FFF9FA] border-[#CF3A69] text-[#CF3A69]'
                            : 'bg-white border-[#F3E8EC] text-[#5A3F4B]'
                        )}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>داخلي للفريق</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNoteVisibility('PREFERENCE')}
                        className={cn(
                          'h-9 px-2.5 rounded-[8px] border text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
                          noteVisibility === 'PREFERENCE'
                            ? 'bg-[#FFF9FA] border-[#CF3A69] text-[#CF3A69]'
                            : 'bg-white border-[#F3E8EC] text-[#5A3F4B]'
                        )}
                      >
                        <Heart className="w-3.5 h-3.5" />
                        <span>تفضيل جلسة</span>
                      </button>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="secondary" size="sm" onClick={() => setNoteComposerOpen(false)}>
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
                  <div className="py-8 px-4 rounded-[10px] border border-dashed border-[#E8D5DD] bg-white text-center space-y-2">
                    <MessageSquarePlus className="w-5 h-5 text-[#B5A0A8] mx-auto" />
                    <p className="text-[12.5px] text-[#8E717D]">لا توجد ملاحظات مسجلة لهذه العميلة</p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[280px] overflow-y-auto scrollbar-thin">
                    {combinedNotes.map((note) => (
                      <div
                        key={note.id}
                        className="p-3 rounded-[10px] bg-white border border-[#F3E8EC] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Badge variant={note.visibility === 'INTERNAL' ? 'warning' : 'rose'}>
                              {note.visibility === 'INTERNAL' ? 'داخلي' : 'تفضيل جلسة'}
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
                        <p className="text-[13px] text-[#2B151F] leading-relaxed whitespace-pre-wrap">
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

              {/* Documents Column */}
              <div className="p-4 rounded-[12px] border border-[#F3E8EC] bg-[#FEFCFD] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h4 className="text-[14px] font-bold text-[#2B151F]">المستندات والمرفقات</h4>
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#F3E8EC] text-[#5A3F4B] text-[11px] font-bold tabular-nums">
                      {clientDocs.length}
                    </span>
                  </div>
                  <Button
                    variant={docComposerOpen ? 'secondary' : 'primary'}
                    size="sm"
                    iconStart={<Paperclip className="w-3.5 h-3.5" />}
                    onClick={() => setDocComposerOpen((v) => !v)}
                  >
                    {docComposerOpen ? 'إغلاق' : 'إرفاق مستند'}
                  </Button>
                </div>

                {docComposerOpen && (
                  <div className="p-3 rounded-[10px] bg-white border border-[#F4D4DE] space-y-3">
                    <Select
                      label="نوع المستند"
                      value={docCategory}
                      onChange={(v) => setDocCategory(parseClientDocCategory(v))}
                      options={[
                        { value: 'HEALTH_FORM', label: 'استبيان صحي' },
                        { value: 'CONSENT', label: 'نموذج موافقة' },
                        { value: 'ID', label: 'إثبات هوية' },
                        { value: 'OTHER', label: 'مرفق آخر' },
                      ]}
                    />

                    <div>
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
                          {pendingDocName || 'اختاري ملفاً من جهازك (صورة أو PDF)'}
                        </span>
                        <span className="text-[11px] text-[#8E717D] tabular-nums">
                          {pendingDocSize ? `الحجم: ${pendingDocSize}` : 'الحد المقترح للصور 1.5 ميجابايت'}
                        </span>
                      </button>
                    </div>

                    {pendingDocPreview && (
                      <div className="rounded-[8px] overflow-hidden border border-[#F3E8EC] bg-[#FFF9FA] p-1">
                        <img
                          src={pendingDocPreview}
                          alt={pendingDocName}
                          className="w-full h-24 object-cover rounded-[6px]"
                        />
                      </div>
                    )}

                    <div className="flex justify-end gap-2">
                      <Button variant="secondary" size="sm" onClick={() => setDocComposerOpen(false)}>
                        إلغاء
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        loading={addDocMutation.isPending}
                        onClick={() => {
                          void handleSaveDoc();
                        }}
                      >
                        رفع وإرفاق
                      </Button>
                    </div>
                  </div>
                )}

                {clientDocs.length === 0 ? (
                  <div className="py-8 px-4 rounded-[10px] border border-dashed border-[#E8D5DD] bg-white text-center space-y-2">
                    <FileText className="w-5 h-5 text-[#B5A0A8] mx-auto" />
                    <p className="text-[12.5px] text-[#8E717D]">لا توجد مستندات مرفقة بملف العميلة</p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[280px] overflow-y-auto scrollbar-thin">
                    {clientDocs.map((doc) => (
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
                                {CLIENT_DOC_CATEGORY_LABELS[doc.category]}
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
                                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#5A3F4B] hover:bg-[#FFF9FA] cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <a
                                href={doc.previewDataUrl}
                                download={doc.name}
                                aria-label="تنزيل المستند"
                                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#5A3F4B] hover:bg-[#FFF9FA]"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </a>
                            </>
                          )}
                          <button
                            type="button"
                            aria-label="حذف المستند"
                            onClick={() => {
                              void handleDeleteDoc(doc.id);
                            }}
                            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#8E717D] hover:text-[#EF4444] hover:bg-[#FEE2E2]/50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'loyalty' && (
            <div className="p-5 rounded-[12px] border border-[#F3E8EC] bg-[#FEFCFD] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-[#F4D4DE] text-[#CF3A69] flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[15px] font-bold text-[#2B151F]">رصيد نقاط الولاء الحالي</div>
                  <div className="text-[12px] text-[#8E717D]">
                    يعادل خصماً بقيمة {formatCurrency(activeClient.loyaltyPoints * 0.1)}
                  </div>
                </div>
              </div>
              <div className="text-[22px] font-bold text-[#CF3A69] tabular-nums">
                {formatNumber(activeClient.loyaltyPoints)} نقطة
              </div>
            </div>
          )}

          {activeTab === 'info' && (
            <div className="space-y-3 text-[14px]">
              <div className="p-4 rounded-[10px] border border-[#F3E8EC] space-y-2">
                <div className="text-[12px] font-bold text-[#8E717D]">العناوين المحفوظة</div>
                {activeClient.addresses.length === 0 ? (
                  <div className="flex items-center gap-2 text-[#5A3F4B]">
                    <MapPin className="w-4 h-4 text-[#CF3A69]" />
                    <span>{activeClient.address}</span>
                  </div>
                ) : (
                  activeClient.addresses.map((addr) => (
                    <div key={addr.id} className="flex items-start gap-2 text-[#2B151F]">
                      <MapPin className="w-4 h-4 text-[#CF3A69] shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">{addr.label}: </span>
                        <span>{addr.cityName}، {addr.district}، {addr.street}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
              {activeClient.notes && (
                <div className="p-4 rounded-[10px] border border-[#F3E8EC] bg-[#FFF9FA] text-[13px] text-[#5A3F4B]">
                  <span className="font-bold text-[#2B151F]">ملاحظات التفضيل: </span>
                  {activeClient.notes}
                </div>
              )}
            </div>
          )}

          {activeTab === 'marketing' && (
            <div className="p-4 rounded-[10px] border border-[#F3E8EC] space-y-2 text-[13px] text-[#5A3F4B]">
              <div className="font-bold text-[#2B151F]">الاشتراك التسويقي والشريحة</div>
              <p>
                العميلة ضمن شريحة <strong>{segmentMeta.label}</strong> ({segmentMeta.description}) ومشتركة في إشعارات الواتساب والعروض الموسمية.
              </p>
            </div>
          )}
        </div>
      </Modal>

      {/* WhatsApp Compose Modal */}
      <Modal
        open={whatsappOpen}
        onClose={() => setWhatsappOpen(false)}
        title={`مراسلة ${activeClient.fullName} عبر واتساب`}
        subtitle={`رقم الجوال: ${formatSaudiPhone(activeClient.phone)}`}
        size="md"
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] border border-[#10B981]/40 bg-[#ECFDF5] text-[#065F46] hover:bg-[#D1FAE5] text-[13px] font-semibold transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              <span>فتح محادثة واتساب</span>
            </a>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => setWhatsappOpen(false)}>
                إلغاء
              </Button>
              <Button
                variant="primary"
                size="sm"
                iconStart={<Send className="w-3.5 h-3.5" />}
                loading={addNoteMutation.isPending}
                onClick={() => {
                  void handleSendWhatsapp();
                }}
              >
                إرسال وحفظ في السجل
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-[12px] font-bold text-[#8E717D]">قوالب رسائل سريعة</div>
            <div className="flex flex-wrap gap-2">
              {[
                {
                  label: 'تأكيد زيارة',
                  text: `مرحباً أستاذة ${activeClient.firstName}، نود تأكيد موعد جلستك القادمة مع ليتس ريلاكس سبا. نتطلع لخدمتك!`,
                },
                {
                  label: 'متابعة بعد الجلسة',
                  text: `أهلاً بكِ أستاذة ${activeClient.firstName}، نتمنى أن تكوني قد استمتعتِ بجلسة اليوم. يسعدنا تقييمك ومشاركتنا ملاحظاتك.`,
                },
                {
                  label: 'عرض عودة خاص',
                  text: `أستاذة ${activeClient.firstName}، اشتقنا لكِ في ليتس ريلاكس! استخدمي كود RELAX20 للحصول على خصم 20% على جلستك القادمة.`,
                },
              ].map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => setWhatsappMessage(tpl.text)}
                  className="px-3 py-1.5 rounded-[8px] bg-[#FFF9FA] border border-[#F3E8EC] hover:border-[#CF3A69] text-[12px] font-medium text-[#2B151F] transition-colors cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <Textarea
            label="نص رسالة الواتساب"
            value={whatsappMessage}
            onChange={(e) => setWhatsappMessage(e.target.value)}
            rows={4}
            placeholder="اكتبي رسالتك للعميلة..."
          />
        </div>
      </Modal>

      {/* Document Image Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.name ?? 'معاينة المستند'}
        subtitle={
          previewDoc
            ? `${CLIENT_DOC_CATEGORY_LABELS[previewDoc.category]} · ${previewDoc.fileSizeLabel}`
            : undefined
        }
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
    </>
  );
}
