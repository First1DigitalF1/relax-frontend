import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/src/components/ui/Button';
import { DatePicker } from '@/src/components/ui/DatePicker';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { RadioGroup } from '@/src/components/ui/RadioGroup';
import { Select } from '@/src/components/ui/Select';
import { TimePicker } from '@/src/components/ui/TimePicker';
import { useCities } from '@/src/hooks/useCities';
import { useStaff } from '@/src/hooks/useStaff';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';

interface BlockedTimeModalProps {
  open: boolean;
  onClose: () => void;
  defaultDate?: string;
}

export function BlockedTimeModal({
  open,
  onClose,
  defaultDate = '2026-11-16',
}: BlockedTimeModalProps) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: citiesData } = useCities();
  const { data: staffData } = useStaff();

  const branches = citiesData?.branches ?? [];
  const staff = staffData ?? [];

  const [branchId, setBranchId] = useState('branch-riyadh');
  const [staffId, setStaffId] = useState('staff-mariam');
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('13:00');
  const [unitMode, setUnitMode] = useState<'MINUTES' | 'DAYS'>('MINUTES');
  const [durationVal, setDurationVal] = useState('60');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDate(defaultDate);
    }
  }, [open, defaultDate]);

  const handleSubmit = async () => {
    const num = Number(durationVal);
    if (!Number.isFinite(num) || num <= 0) {
      toast.error('يرجى تحديد المدة بشكل صحيح');
      return;
    }
    setSaving(true);
    try {
      await api.createBlockedTime({
        branchId,
        staffId,
        date,
        startTime,
        durationMinutes: unitMode === 'DAYS' ? num * 480 : num,
        reason: reason.trim() || 'فترة استراحة مجدولة',
      });
      await queryClient.invalidateQueries({ queryKey: ['blocked-times'] });
      toast.success('تم حظر الفترة غير المتاحة بنجاح');
      setReason('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="فترة غير متاحة"
      subtitle="إضافة استراحة أو إجازة مؤقتة لمنع الحجز خلال هذه الفترة"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            إلغاء
          </Button>
          <Button variant="primary" loading={saving} onClick={handleSubmit}>
            إنشاء
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label="الفرع"
            value={branchId}
            onChange={setBranchId}
            options={branches.map((b) => ({ value: b.id, label: b.nameAr }))}
          />
          <Select
            label="مزودة الخدمة"
            requiredMark
            value={staffId}
            onChange={setStaffId}
            options={staff.map((s) => ({ value: s.id, label: s.name }))}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <DatePicker label="تاريخ البدء" value={date} onChange={setDate} />
          <TimePicker label="وقت البداية" value={startTime} onChange={setStartTime} />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#2B151F]">المدة *</span>
            <RadioGroup
              layout="segmented"
              value={unitMode}
              onChange={(v) => setUnitMode(v === 'DAYS' ? 'DAYS' : 'MINUTES')}
              options={[
                { value: 'MINUTES', label: 'دقائق' },
                { value: 'DAYS', label: 'أيام' },
              ]}
            />
          </div>
          <Input
            type="number"
            value={durationVal}
            onChange={(e) => setDurationVal(e.target.value)}
            hint={unitMode === 'MINUTES' ? 'عدد الدقائق (مثال: 60 دقيقة)' : 'عدد الأيام'}
          />
        </div>

        <Textarea
          label="ملاحظات"
          optional
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="أدخلي ملاحظاتك أو السبب..."
        />
      </div>
    </Modal>
  );
}
