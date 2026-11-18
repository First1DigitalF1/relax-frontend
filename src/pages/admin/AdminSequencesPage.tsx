import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Clock,
  MessageCircle,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  Workflow,
  Zap,
} from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatNumber } from '@/src/lib/formatters';
import { cn, createId } from '@/src/lib/utils';
import type {
  MessageSequence,
  MessageSequenceStep,
  SequenceChannel,
  SequenceTriggerType,
} from '@/src/types/domain';
import type { SelectOption } from '@/src/types/ui';

const TRIGGER_OPTIONS: Array<{ value: SequenceTriggerType; label: string }> = [
  { value: 'FIRST_SESSION_COMPLETED', label: 'بعد إتمام أول جلسة' },
  { value: 'UPCOMING_APPOINTMENT', label: 'قبل الموعد بـ 24 ساعة' },
  { value: 'DORMANT_45_DAYS', label: 'انقطاع 45 يوماً عن الحجز' },
  { value: 'BIRTHDAY_VIP', label: 'ذكرى يوم الميلاد أو ترقية VIP' },
  { value: 'ABANDONED_BOOKING', label: 'حجز غير مكتمل بعد 30 دقيقة' },
];

const CHANNEL_SELECT_OPTIONS: SelectOption[] = [
  { value: 'WHATSAPP', label: 'واتساب الأعمال' },
  { value: 'SMS', label: 'رسالة نصية SMS' },
];

function createEmptyStep(order: number): MessageSequenceStep {
  return {
    id: createId('step'),
    order,
    delayLabel: order === 1 ? 'فوراً عند الحدث' : 'بعد 3 أيام',
    delayHours: order === 1 ? 0 : 72,
    channel: 'WHATSAPP',
    titleAr: order === 1 ? 'رسالة الترحيب الفورية' : `متابعة الخطوة ${order}`,
    messageTemplate:
      'أهلاً {{client_name}} 🌸 يسعدنا خدمتك في ليتس ريلاكس، استخدمي الكود RELAX20 لخصم 20% على جلستك القادمة.',
    couponCode: '',
  };
}

export function AdminSequencesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'PAUSED'>('ALL');
  const [search, setSearch] = useState('');

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSequenceId, setEditingSequenceId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formTrigger, setFormTrigger] = useState<SequenceTriggerType>('FIRST_SESSION_COMPLETED');
  const [formActive, setFormActive] = useState(true);
  const [formSteps, setFormSteps] = useState<MessageSequenceStep[]>([createEmptyStep(1)]);

  const sequencesQuery = useQuery({
    queryKey: ['message-sequences'],
    queryFn: api.getMessageSequences,
  });

  const toggleMut = useMutation({
    mutationFn: api.toggleMessageSequence,
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['message-sequences'] });
      toast.info(
        updated.active ? `تم تفعيل "${updated.name}"` : `تم إيقاف "${updated.name}" مؤقتاً`
      );
    },
  });

  const createMut = useMutation({
    mutationFn: api.createMessageSequence,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['message-sequences'] });
      setModalOpen(false);
      toast.success('تم إنشاء سلسلة الرسائل التلقائية بنجاح');
    },
  });

  const updateMut = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Omit<
        MessageSequence,
        'id' | 'enrolledClients' | 'messagesSent' | 'conversionRate' | 'updatedAt'
      >;
    }) => api.updateMessageSequence(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['message-sequences'] });
      setModalOpen(false);
      toast.success('تم تحديث خطوات السلسلة بنجاح');
    },
  });

  const deleteMut = useMutation({
    mutationFn: api.deleteMessageSequence,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['message-sequences'] });
      toast.info('تم حذف السلسلة التلقائية');
    },
  });

  const sequences = sequencesQuery.data ?? [];

  const filteredSequences = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sequences.filter((seq) => {
      if (statusFilter === 'ACTIVE' && !seq.active) return false;
      if (statusFilter === 'PAUSED' && seq.active) return false;
      if (!q) return true;
      return (
        seq.name.toLowerCase().includes(q) ||
        seq.description.toLowerCase().includes(q) ||
        seq.triggerLabel.toLowerCase().includes(q)
      );
    });
  }, [sequences, statusFilter, search]);

  const kpis = useMemo(() => {
    const activeCount = sequences.filter((s) => s.active).length;
    const totalEnrolled = sequences.reduce((sum, s) => sum + s.enrolledClients, 0);
    const totalSent = sequences.reduce((sum, s) => sum + s.messagesSent, 0);
    const avgConversion =
      sequences.length > 0
        ? Math.round(
            (sequences.reduce((sum, s) => sum + s.conversionRate, 0) / sequences.length) * 10
          ) / 10
        : 0;
    return { activeCount, totalEnrolled, totalSent, avgConversion };
  }, [sequences]);

  const openCreateModal = () => {
    setEditingSequenceId(null);
    setFormName('');
    setFormDescription('');
    setFormTrigger('FIRST_SESSION_COMPLETED');
    setFormActive(true);
    setFormSteps([createEmptyStep(1), createEmptyStep(2)]);
    setModalOpen(true);
  };

  const openEditModal = (seq: MessageSequence) => {
    setEditingSequenceId(seq.id);
    setFormName(seq.name);
    setFormDescription(seq.description);
    setFormTrigger(seq.trigger);
    setFormActive(seq.active);
    setFormSteps(structuredClone(seq.steps));
    setModalOpen(true);
  };

  const updateStepField = <K extends keyof MessageSequenceStep>(
    stepId: string,
    field: K,
    value: MessageSequenceStep[K]
  ) => {
    setFormSteps((prev) => prev.map((st) => (st.id === stepId ? { ...st, [field]: value } : st)));
  };

  const removeStep = (stepId: string) => {
    setFormSteps((prev) =>
      prev
        .filter((st) => st.id !== stepId)
        .map((st, idx) => ({ ...st, order: idx + 1 }))
    );
  };

  const handleSave = () => {
    if (!formName.trim()) {
      toast.error('يرجى كتابة اسم السلسلة التلقائية');
      return;
    }
    if (formSteps.length === 0) {
      toast.error('أضيفي خطوة واحدة على الأقل للسلسلة');
      return;
    }
    const triggerLabel =
      TRIGGER_OPTIONS.find((opt) => opt.value === formTrigger)?.label ?? formTrigger;
    const normalizedSteps = formSteps.map((st, idx) => ({
      ...st,
      order: idx + 1,
      titleAr: st.titleAr.trim() || `الخطوة ${idx + 1}`,
      delayLabel: st.delayLabel.trim() || 'فوراً',
      messageTemplate: st.messageTemplate.trim(),
      couponCode: st.couponCode?.trim() || undefined,
    }));

    const payload = {
      name: formName.trim(),
      description: formDescription.trim() || 'سلسلة رسائل تلقائية لمتابعة العميلات وتحفيز إعادة الحجز.',
      trigger: formTrigger,
      triggerLabel,
      active: formActive,
      steps: normalizedSteps,
    };

    if (editingSequenceId) {
      updateMut.mutate({ id: editingSequenceId, payload });
    } else {
      createMut.mutate(payload);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">سلاسل الرسائل التلقائية</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            أتمتة رحلة العميلة عبر مسارات متعددة الخطوات على واتساب و SMS لرفع العودة وتقليل عدم الحضور
          </p>
        </div>
        <Button iconStart={<Plus className="w-4 h-4" />} onClick={openCreateModal}>
          إنشاء سلسلة تلقائية
        </Button>
      </div>

      {/* KPI Strip */}
      {sequencesQuery.isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-[100px] rounded-[14px]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>السلاسل النشطة حالياً</span>
              <Zap className="w-4 h-4 text-[#10B981]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatNumber(kpis.activeCount)} / {formatNumber(sequences.length)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">تعمل تلقائياً على مدار الساعة</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>العميلات ضمن المسارات</span>
              <Users className="w-4 h-4 text-[#CF3A69]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatNumber(kpis.totalEnrolled)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">عميلة مسجلة في التدفقات</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>الرسائل المرسلة تلقائياً</span>
              <MessageCircle className="w-4 h-4 text-[#B02652]" />
            </div>
            <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
              {formatNumber(kpis.totalSent)}
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">عبر الواتساب والرسائل القصيرة</div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
              <span>متوسط التحويل للحجز</span>
              <TrendingUp className="w-4 h-4 text-[#10B981]" />
            </div>
            <div className="text-[22px] font-bold text-[#10B981] mt-2 tabular-nums">
              {kpis.avgConversion}%
            </div>
            <div className="text-[11.5px] text-[#8E717D] mt-1">عميلات أكملن حجوزات متكررة</div>
          </Card>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(
            [
              { id: 'ALL', label: 'جميع السلاسل' },
              { id: 'ACTIVE', label: 'النشطة' },
              { id: 'PAUSED', label: 'المتوقفة' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={cn(
                'px-3.5 py-1.5 rounded-[8px] text-[13px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                statusFilter === f.id
                  ? 'bg-[#CF3A69] text-white border-[#CF3A69]'
                  : 'bg-white text-[#5A3F4B] border-[#F3E8EC] hover:border-[#E8D5DD]'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-[280px]">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحثي باسم السلسلة أو الحدث..."
            iconStart={<Search className="w-4 h-4" />}
          />
        </div>
      </div>

      {/* Sequence Flow Cards */}
      {filteredSequences.length === 0 ? (
        <Card className="p-10 text-center">
          <Workflow className="w-9 h-9 text-[#CF3A69] mx-auto mb-3 opacity-80" />
          <h3 className="text-[16px] font-bold text-[#2B151F]">لا توجد سلاسل رسائل مطابقة</h3>
          <p className="text-[13px] text-[#8E717D] mt-1">
            أنشئي مسار رسائل آلياً لمتابعة عميلاتك بعد الجلسات أو استرجاع المنقطعات.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredSequences.map((seq) => (
            <Card key={seq.id} className="p-5 space-y-4">
              {/* Top Sequence Header */}
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-[16px] font-bold text-[#2B151F]">{seq.name}</h2>
                    <Badge variant={seq.active ? 'success' : 'neutral'}>
                      {seq.active ? 'نشطة' : 'متوقفة'}
                    </Badge>
                  </div>
                  <p className="text-[13px] text-[#5A3F4B] mt-1">{seq.description}</p>
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#8E717D] mt-2 tabular-nums">
                    <span className="inline-flex items-center gap-1 text-[#B02652] font-medium">
                      <Zap className="w-3.5 h-3.5" />
                      المُشغّل: {seq.triggerLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatNumber(seq.steps.length)} خطوات</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatNumber(seq.enrolledClients)} عميلة مسجلة</span>
                    <span aria-hidden="true">·</span>
                    <span>تحويل {seq.conversionRate}%</span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <Switch
                    checked={seq.active}
                    onChange={() => toggleMut.mutate(seq.id)}
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    iconStart={<Pencil className="w-3.5 h-3.5" />}
                    onClick={() => openEditModal(seq)}
                  >
                    تعديل المسار
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`حذف ${seq.name}`}
                    iconStart={<Trash2 className="w-4 h-4 text-[#EF4444]" />}
                    onClick={() => deleteMut.mutate(seq.id)}
                  />
                </div>
              </div>

              {/* Connected Multi-step Visual Timeline */}
              <div className="pt-3 border-t border-[#F3E8EC] overflow-x-auto scrollbar-thin pb-1">
                <div className="flex items-stretch gap-3 min-w-max">
                  {seq.steps.map((step, index) => (
                    <div key={step.id} className="flex items-center gap-3">
                      <div className="w-[270px] p-3.5 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] flex flex-col justify-between gap-2">
                        <div className="flex items-center justify-between gap-2 text-[11.5px]">
                          <span className="font-bold text-[#CF3A69] flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{step.delayLabel}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#5A3F4B] font-medium">
                            {step.channel === 'WHATSAPP' ? (
                              <MessageCircle className="w-3.5 h-3.5 text-[#10B981]" />
                            ) : (
                              <MessageSquare className="w-3.5 h-3.5 text-[#3B82F6]" />
                            )}
                            <span>{step.channel === 'WHATSAPP' ? 'واتساب' : 'SMS'}</span>
                          </span>
                        </div>

                        <div className="text-[13.5px] font-bold text-[#2B151F]">
                          {step.order}. {step.titleAr}
                        </div>

                        <p className="text-[12px] text-[#5A3F4B] line-clamp-2 leading-relaxed">
                          {step.messageTemplate}
                        </p>

                        {step.couponCode && (
                          <div className="text-[11px] text-[#B02652] font-medium flex items-center gap-1">
                            <Sparkles className="w-3 h-3" />
                            <span>يرفق كوبون: {step.couponCode}</span>
                          </div>
                        )}
                      </div>

                      {index < seq.steps.length - 1 && (
                        <ArrowLeft className="w-4 h-4 text-[#C6A7B4] shrink-0" />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Sequence Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSequenceId ? 'تعديل سلسلة الرسائل التلقائية' : 'إنشاء سلسلة رسائل تلقائية جديدة'}
        subtitle="حددي حدث التشغيل وأضيفي خطوات المتابعة عبر الواتساب والرسائل القصيرة"
        size="xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              loading={createMut.isPending || updateMut.isPending}
              onClick={handleSave}
            >
              {editingSequenceId ? 'حفظ التعديلات' : 'تفعيل وحفظ السلسلة'}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="اسم السلسلة"
              requiredMark
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="مثال: متابعة ضيفات الباقات الملكية"
            />
            <Select
              label="حدث التشغيل (Trigger)"
              value={formTrigger}
              onChange={(val) => {
                const matched = TRIGGER_OPTIONS.find((opt) => opt.value === val);
                if (matched) setFormTrigger(matched.value);
              }}
              options={TRIGGER_OPTIONS}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex-1 min-w-[260px]">
              <Input
                label="وصف مختصر"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="الهدف من هذه السلسلة وشريحة العميلات المستفيدة"
              />
            </div>
            <div className="pt-5 flex items-center gap-2.5">
              <Switch checked={formActive} onChange={setFormActive} />
              <span className="text-[13px] font-medium text-[#2B151F]">
                {formActive ? 'السلسلة نشطة' : 'السلسلة متوقفة مؤقتاً'}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-[#F3E8EC] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[14.5px] font-bold text-[#2B151F]">
                خطوات التسلسل ({formSteps.length})
              </h3>
              <Button
                size="sm"
                variant="secondary"
                iconStart={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setFormSteps((prev) => [...prev, createEmptyStep(prev.length + 1)])}
              >
                إضافة خطوة
              </Button>
            </div>

            <div className="space-y-3">
              {formSteps.map((step, idx) => (
                <div
                  key={step.id}
                  className="p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold text-[#CF3A69]">
                      الخطوة {idx + 1}
                    </span>
                    {formSteps.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeStep(step.id)}
                        className="text-[12px] text-[#EF4444] hover:underline cursor-pointer"
                      >
                        حذف الخطوة
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Input
                      label="عنوان الخطوة"
                      value={step.titleAr}
                      onChange={(e) => updateStepField(step.id, 'titleAr', e.target.value)}
                    />
                    <Input
                      label="التوقيت / التأخير"
                      value={step.delayLabel}
                      onChange={(e) => updateStepField(step.id, 'delayLabel', e.target.value)}
                      placeholder="مثال: بعد 3 أيام"
                    />
                    <Select
                      label="قناة الإرسال"
                      value={step.channel}
                      onChange={(val) => {
                        const channel: SequenceChannel = val === 'SMS' ? 'SMS' : 'WHATSAPP';
                        updateStepField(step.id, 'channel', channel);
                      }}
                      options={CHANNEL_SELECT_OPTIONS}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-3">
                      <Textarea
                        label="نص الرسالة"
                        rows={2}
                        value={step.messageTemplate}
                        onChange={(e) =>
                          updateStepField(step.id, 'messageTemplate', e.target.value)
                        }
                      />
                    </div>
                    <Input
                      label="كود كوبون مرفق (اختياري)"
                      value={step.couponCode ?? ''}
                      onChange={(e) => updateStepField(step.id, 'couponCode', e.target.value)}
                      placeholder="RELAX20"
                      dir="ltr"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
