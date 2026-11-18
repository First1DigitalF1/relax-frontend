import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Clock,
  Headphones,
  LifeBuoy,
  MessageCircle,
  PhoneCall,
  Plus,
  Search,
  Send,
  TicketCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatNumber } from '@/src/lib/formatters';
import { cn } from '@/src/lib/utils';
import type { SupportTicket } from '@/src/types/domain';
import type { SelectOption } from '@/src/types/ui';

interface KnowledgeArticle {
  id: string;
  category: string;
  title: string;
  readTime: string;
  summary: string;
  steps: string[];
}

const KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    id: 'kb-1',
    category: 'الدفع والفوترة',
    title: 'تفعيل Apple Pay ومدى والرقم الضريبي ZATCA في المتجر',
    readTime: '3 دقائق',
    summary: 'خطوات التحقق من بوابات الدفع المعتمدة وضبط نسبة ضريبة القيمة المضافة 15%.',
    steps: [
      'انتقلي إلى قائمة الإعدادات ثم تبويب «الدفع والضرائب».',
      'فعّلي خيار Apple Pay ومدى وتحققي من صحة الرقم الضريبي المكون من 15 رقماً.',
      'احفظي التعديلات وستظهر فواتير الطلبات متضمنة رمز QR الضريبي تلقائياً.',
    ],
  },
  {
    id: 'kb-2',
    category: 'التسويق والربط',
    title: 'ربط رقم واتساب الأعمال وإطلاق الحملات الترويجية',
    readTime: '4 دقائق',
    summary: 'كيفية توثيق رقم واتساب الأعمال عبر Meta Cloud API وحساب تكلفة الرسائل.',
    steps: [
      'افتحي صفحة «حملات وربط واتساب» وانتقلي لتبويب «ربط رقم واتساب الأعمال».',
      'أدخلي رقم الجوال التجاري واسم العرض ومعرّف WABA ثم اختبري الإرسال إلى رقمك.',
      'من تبويب الحملات يمكنك استهداف شريحة محددة ومراجعة تكلفة Meta بالريال قبل الإرسال.',
    ],
  },
  {
    id: 'kb-3',
    category: 'إدارة التشغيل',
    title: 'جدولة الأخصائيات وأيام الإجازة الرسمية',
    readTime: '3 دقائق',
    summary: 'تنظيم ساعات المناوبات وتوزيع الأخصائيات على الأحياء والفروع بدون تعارض.',
    steps: [
      'من «مزودات الخدمة» حددي الفروع والخدمات المسندة لكل أخصائية وساعات دوامها.',
      'من «أيام الإجازة الرسمية» أضيفي العطلات الرسمية لإغلاق المواعيد تلقائياً.',
      'يمكنك أيضاً إغلاق فترة مؤقتة لأخصائية واحدة من شاشة التقويم مباشرة.',
    ],
  },
  {
    id: 'kb-4',
    category: 'التخصيص والمظهر',
    title: 'ترتيب أقسام الصفحة الرئيسية وفحص تباين بطاقة الولاء',
    readTime: '2 دقيقة',
    summary: 'بناء واجهة متجر فاخرة وضمان مطابقة ألوان بطاقة المحفظة لمعايير WCAG.',
    steps: [
      'في صفحة «الموقع والصفحات» أضيفي الأقسام ورتبيها بالأسهم مع المعاينة الفورية.',
      'من تبويب «مصمم البطاقات» تحققي من مؤشر التباين AA/AAA لضمان وضوح النصوص.',
    ],
  },
];

const TICKET_CATEGORY_OPTIONS: SelectOption[] = [
  { value: 'INQUIRY', label: 'استفسار تقني أو تشغيلي' },
  { value: 'BOOKING', label: 'مشكلة في الحجوزات أو التقويم' },
  { value: 'PAYMENT', label: 'المدفوعات والفواتير' },
  { value: 'COMPLAINT', label: 'بلاغ عاجل' },
];

const TICKET_PRIORITY_OPTIONS: SelectOption[] = [
  { value: 'LOW', label: 'منخفضة' },
  { value: 'MEDIUM', label: 'متوسطة' },
  { value: 'HIGH', label: 'عاجلة' },
];

export function AdminHelpCenterPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [kbSearch, setKbSearch] = useState('');
  const [activeArticle, setActiveArticle] = useState<KnowledgeArticle | null>(null);

  // Live Support Chat Modal
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<
    Array<{ id: string; sender: 'USER' | 'SUPPORT'; text: string; time: string }>
  >([
    {
      id: 'hc-1',
      sender: 'SUPPORT',
      text: 'مرحباً بكِ في مركز مساعدة ليتس ريلاكس 🌸 معكِ فريق نجاح الشركاء، كيف نقدر نساعدك اليوم؟',
      time: 'الآن',
    },
  ]);

  // New Ticket Modal
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketCategory, setTicketCategory] = useState<SupportTicket['category']>('INQUIRY');
  const [ticketPriority, setTicketPriority] = useState<SupportTicket['priority']>('MEDIUM');
  const [ticketDetails, setTicketDetails] = useState('');

  const ticketsQuery = useQuery({
    queryKey: ['tickets'],
    queryFn: api.getTickets,
  });

  const createTicketMut = useMutation({
    mutationFn: api.createTicket,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      setTicketModalOpen(false);
      setTicketSubject('');
      setTicketDetails('');
      toast.success(`تم فتح التذكرة ${created.ticketNumber} بنجاح`);
    },
  });

  const tickets = ticketsQuery.data ?? [];
  const openTicketsCount = tickets.filter((t) => t.status !== 'RESOLVED').length;

  const filteredKb = useMemo(() => {
    const q = kbSearch.trim().toLowerCase();
    if (!q) return KNOWLEDGE_ARTICLES;
    return KNOWLEDGE_ARTICLES.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q)
    );
  }, [kbSearch]);

  const sendLiveChat = () => {
    const text = chatInput.trim();
    if (!text) return;
    const nowTime = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    setChatMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'USER', text, time: nowTime },
    ]);
    setChatInput('');
    window.setTimeout(() => {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `s-${Date.now()}`,
          sender: 'SUPPORT',
          text: 'شكراً لتواصلك! تم تسجيل استفسارك لدى أخصائية الدعم المناوبة، ويمكنك متابعة تفاصيل الطلب من قسم تذاكر الدعم في أي وقت.',
          time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }, 450);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">مركز المساعدة والدعم</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            قنوات الدعم الفوري، تذاكر المتابعة، شروحات مركز المعرفة، وأوقات خدمة الشركاء
          </p>
        </div>
        <Button iconStart={<Plus className="w-4 h-4" />} onClick={() => setTicketModalOpen(true)}>
          فتح تذكرة دعم جديدة
        </Button>
      </div>

      {/* 4 Required Help Center Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Live Chat */}
        <Card className="p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-[11px] bg-[#D1FAE5] text-[#059669] flex items-center justify-center">
                <MessageCircle className="w-5 h-5" />
              </span>
              <Badge variant="success">متاح الآن</Badge>
            </div>
            <h2 className="text-[16px] font-bold text-[#2B151F] mt-3.5">الدردشة الفورية</h2>
            <p className="text-[12.5px] text-[#5A3F4B] mt-1 leading-relaxed">
              تحدثي مباشرة مع فريق نجاح الشركاء لحل أي استفسار تشغيلي خلال أقل من 3 دقائق.
            </p>
          </div>
          <Button className="w-full" size="sm" onClick={() => setChatOpen(true)}>
            بدء محادثة فورية
          </Button>
        </Card>

        {/* Card 2: Support Tickets */}
        <Card className="p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-[11px] bg-[#F4D4DE]/70 text-[#CF3A69] flex items-center justify-center">
                <Headphones className="w-5 h-5" />
              </span>
              <Badge variant={openTicketsCount > 0 ? 'warning' : 'success'}>
                {formatNumber(openTicketsCount)} مفتوحة
              </Badge>
            </div>
            <h2 className="text-[16px] font-bold text-[#2B151F] mt-3.5">تذاكر الدعم</h2>
            <p className="text-[12.5px] text-[#5A3F4B] mt-1 leading-relaxed">
              تابعي حالة التذاكر المفتوحة أو ارفعي طلباً تقنياً ومالياً جديداً مع سجل الردود.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="flex-1"
              onClick={() => navigate('/admin/tickets')}
            >
              عرض التذاكر ({formatNumber(tickets.length)})
            </Button>
            <Button size="sm" onClick={() => setTicketModalOpen(true)}>
              تذكرة جديدة
            </Button>
          </div>
        </Card>

        {/* Card 3: Knowledge Base */}
        <Card className="p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-[11px] bg-[#DBEAFE] text-[#2563EB] flex items-center justify-center">
                <BookOpen className="w-5 h-5" />
              </span>
              <Badge variant="info">{formatNumber(KNOWLEDGE_ARTICLES.length)} أدلة</Badge>
            </div>
            <h2 className="text-[16px] font-bold text-[#2B151F] mt-3.5">مركز المعرفة</h2>
            <p className="text-[12.5px] text-[#5A3F4B] mt-1 leading-relaxed">
              شروحات مصورة وخطوات عملية لإعداد الدفع، واتساب الأعمال، والتقارير الضريبية.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={() => {
              const first = KNOWLEDGE_ARTICLES[0];
              if (first) setActiveArticle(first);
            }}
          >
            استعراض الأدلة الإرشادية
          </Button>
        </Card>

        {/* Card 4: Working Hours */}
        <Card className="p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="w-10 h-10 rounded-[11px] bg-[#FEF3C7] text-[#D97706] flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </span>
              <Badge variant="neutral">بتوقيت الرياض</Badge>
            </div>
            <h2 className="text-[16px] font-bold text-[#2B151F] mt-3.5">أوقات العمل والتواصل</h2>
            <div className="text-[12.5px] text-[#5A3F4B] mt-2 space-y-1 tabular-nums">
              <div className="flex justify-between">
                <span>الأحد — الخميس:</span>
                <strong className="text-[#2B151F]">9:00 ص – 11:00 م</strong>
              </div>
              <div className="flex justify-between">
                <span>الجمعة — السبت:</span>
                <strong className="text-[#2B151F]">1:00 م – 10:00 م</strong>
              </div>
            </div>
          </div>
          <div className="pt-2 border-t border-[#F3E8EC] flex items-center justify-between text-[12px] text-[#5A3F4B]">
            <span className="flex items-center gap-1.5">
              <PhoneCall className="w-3.5 h-3.5 text-[#CF3A69]" />
              <span>الهاتف الموحد</span>
            </span>
            <strong dir="ltr" className="tabular-nums text-[#2B151F]">
              9200 18420
            </strong>
          </div>
        </Card>
      </div>

      {/* Knowledge Base Search & Directory */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold text-[#2B151F]">أدلة مركز المعرفة السريعة</h2>
            <p className="text-[12.5px] text-[#8E717D] mt-0.5">
              ابحثي في الشروحات التعليمية لإدارة منصة ليتس ريلاكس باحترافية
            </p>
          </div>
          <div className="w-full sm:w-[300px]">
            <Input
              value={kbSearch}
              onChange={(e) => setKbSearch(e.target.value)}
              placeholder="ابحثي: مدى، واتساب، ضريبة، إجازات..."
              iconStart={<Search className="w-4 h-4" />}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredKb.map((article) => (
            <button
              key={article.id}
              type="button"
              onClick={() => setActiveArticle(article)}
              className="text-start p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] hover:border-[#CF3A69] transition-colors cursor-pointer space-y-1.5"
            >
              <div className="flex items-center gap-2 text-[11.5px] text-[#8E717D]">
                <span className="font-semibold text-[#CF3A69]">{article.category}</span>
                <span aria-hidden="true">·</span>
                <span>{article.readTime}</span>
              </div>
              <h3 className="text-[14.5px] font-bold text-[#2B151F]">{article.title}</h3>
              <p className="text-[12.5px] text-[#5A3F4B] leading-relaxed">{article.summary}</p>
            </button>
          ))}
        </div>
      </Card>

      {/* Recent Support Tickets Preview */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TicketCheck className="w-5 h-5 text-[#CF3A69]" />
            <h2 className="text-[16px] font-bold text-[#2B151F]">أحدث التذاكر</h2>
          </div>
          <Button variant="link" onClick={() => navigate('/admin/tickets')}>
            إدارة جميع التذاكر
          </Button>
        </div>
        <div className="divide-y divide-[#F3E8EC]">
          {tickets.slice(0, 3).map((t) => (
            <div
              key={t.id}
              className="py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[12.5px] font-bold text-[#CF3A69] tabular-nums">
                    {t.ticketNumber}
                  </span>
                  <span className="text-[14px] font-semibold text-[#2B151F]">{t.subject}</span>
                </div>
                <div className="text-[12px] text-[#8E717D] mt-0.5">
                  {t.clientName} · {t.createdAt} · {t.assignee}
                </div>
              </div>
              <Badge
                variant={
                  t.status === 'RESOLVED' ? 'success' : t.status === 'IN_PROGRESS' ? 'info' : 'warning'
                }
              >
                {t.status === 'RESOLVED' ? 'تم الحل' : t.status === 'IN_PROGRESS' ? 'قيد المتابعة' : 'مفتوحة'}
              </Badge>
            </div>
          ))}
        </div>
      </Card>

      {/* Knowledge Base Article Modal */}
      <Modal
        open={Boolean(activeArticle)}
        onClose={() => setActiveArticle(null)}
        title={activeArticle?.title}
        subtitle={activeArticle ? `${activeArticle.category} · ${activeArticle.readTime}` : undefined}
        size="md"
        footer={
          <Button onClick={() => setActiveArticle(null)}>فهمت، إغلاق</Button>
        }
      >
        {activeArticle && (
          <div className="space-y-4">
            <p className="text-[14px] text-[#5A3F4B] leading-relaxed">{activeArticle.summary}</p>
            <ol className="space-y-2.5">
              {activeArticle.steps.map((step, idx) => (
                <li
                  key={step}
                  className="flex items-start gap-3 p-3 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] text-[13.5px] text-[#2B151F]"
                >
                  <span className="w-6 h-6 rounded-full bg-[#CF3A69] text-white text-[12px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </Modal>

      {/* Live Support Chat Modal */}
      <Modal
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        title="الدردشة الفورية مع دعم المنصة"
        subtitle="فريق نجاح الشركاء متصل الآن"
        size="md"
      >
        <div className="space-y-4">
          <div className="h-[290px] overflow-y-auto scrollbar-thin p-3.5 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-3">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'max-w-[85%] rounded-[12px] p-3 text-[13px] leading-relaxed',
                  msg.sender === 'USER'
                    ? 'ms-auto bg-[#CF3A69] text-white'
                    : 'me-auto bg-white border border-[#F3E8EC] text-[#2B151F]'
                )}
              >
                <p>{msg.text}</p>
                <div
                  className={cn(
                    'text-[10.5px] mt-1 tabular-nums',
                    msg.sender === 'USER' ? 'text-white/80' : 'text-[#8E717D]'
                  )}
                >
                  {msg.time}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  sendLiveChat();
                }
              }}
              placeholder="اكتبي رسالتك لفريق الدعم..."
            />
            <Button iconStart={<Send className="w-4 h-4" />} onClick={sendLiveChat}>
              إرسال
            </Button>
          </div>
        </div>
      </Modal>

      {/* New Ticket Modal */}
      <Modal
        open={ticketModalOpen}
        onClose={() => setTicketModalOpen(false)}
        title="فتح تذكرة دعم جديدة"
        subtitle="صِفي الطلب وسيتم إسناده لأقرب مختصة في فريق الدعم"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setTicketModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              loading={createTicketMut.isPending}
              iconStart={<LifeBuoy className="w-4 h-4" />}
              onClick={() => {
                if (!ticketSubject.trim()) {
                  toast.error('يرجى كتابة موضوع التذكرة');
                  return;
                }
                createTicketMut.mutate({
                  clientName: 'إدارة ليتس ريلاكس',
                  clientPhone: '+966500123456',
                  subject: ticketSubject,
                  category: ticketCategory,
                  priority: ticketPriority,
                  details: ticketDetails,
                });
              }}
            >
              إرسال التذكرة
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="موضوع التذكرة"
            requiredMark
            value={ticketSubject}
            onChange={(e) => setTicketSubject(e.target.value)}
            placeholder="مثال: تفعيل ربط بوابة دفع أو تعديل صلاحية"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Select
              label="التصنيف"
              value={ticketCategory}
              onChange={(val) => {
                if (
                  val === 'INQUIRY' ||
                  val === 'BOOKING' ||
                  val === 'PAYMENT' ||
                  val === 'COMPLAINT'
                ) {
                  setTicketCategory(val);
                }
              }}
              options={TICKET_CATEGORY_OPTIONS}
            />
            <Select
              label="الأولوية"
              value={ticketPriority}
              onChange={(val) => {
                if (val === 'LOW' || val === 'MEDIUM' || val === 'HIGH') {
                  setTicketPriority(val);
                }
              }}
              options={TICKET_PRIORITY_OPTIONS}
            />
          </div>
          <Textarea
            label="تفاصيل الطلب"
            rows={4}
            value={ticketDetails}
            onChange={(e) => setTicketDetails(e.target.value)}
            placeholder="اشرحي ما تحتاجين مساعدته لنتمكن من حله سريعاً..."
          />
        </div>
      </Modal>
    </div>
  );
}
