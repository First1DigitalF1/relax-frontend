import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Plus, ShieldCheck, Wrench } from 'lucide-react';
import { AddonActivationBanner } from '@/src/components/admin/AddonActivationBanner';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatNumber } from '@/src/lib/formatters';
import type { WarrantyClaim, WarrantyClaimStatus } from '@/src/types/domain';

const CLAIM_META: Record<
  WarrantyClaimStatus,
  { label: string; variant: 'warning' | 'info' | 'success' | 'neutral'; next?: WarrantyClaimStatus; nextLabel?: string }
> = {
  OPEN: {
    label: 'طلب مفتوح',
    variant: 'warning',
    next: 'INSPECTION',
    nextLabel: 'تحويل للفحص',
  },
  INSPECTION: {
    label: 'قيد الفحص الفني',
    variant: 'info',
    next: 'REPAIRED',
    nextLabel: 'تأكيد الإصلاح',
  },
  REPAIRED: { label: 'تم الإصلاح', variant: 'success' },
  REPLACED: { label: 'تم الاستبدال', variant: 'success' },
};

export function AdminWarrantyPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [previewActive, setPreviewActive] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [equipmentName, setEquipmentName] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [branchName, setBranchName] = useState('فرع الرياض — الملقا');
  const [coverageType, setCoverageType] = useState<WarrantyClaim['coverageType']>('MANUFACTURER');
  const [issueDescription, setIssueDescription] = useState('');
  const [expiryDate, setExpiryDate] = useState('2027-12-31');

  const warQuery = useQuery({
    queryKey: ['warranty-claims'],
    queryFn: api.getWarrantyClaims,
  });

  const createMut = useMutation({
    mutationFn: api.createWarrantyClaim,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['warranty-claims'] });
      toast.success(`تم فتح طلب الضمان ${created.claimNumber}`);
      setModalOpen(false);
      setEquipmentName('');
      setSerialNumber('');
      setIssueDescription('');
    },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: WarrantyClaimStatus }) =>
      api.updateWarrantyClaimStatus(id, status),
    onSuccess: (c) => {
      queryClient.invalidateQueries({ queryKey: ['warranty-claims'] });
      toast.success(`تم تحديث حالة الطلب ${c.claimNumber}`);
    },
  });

  const claims = warQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">الضمان وصيانة المعدات</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            متابعة تغطية ضمان أجهزة البخار وأسرة السبا والأرقام التسلسلية وطلبات الصيانة
          </p>
        </div>
        <Button iconStart={<Plus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>
          فتح طلب ضمان جديد
        </Button>
      </div>

      <AddonActivationBanner
        slug="warranty"
        previewActive={previewActive}
        onTogglePreview={() => setPreviewActive((v) => !v)}
      />

      {previewActive && (
        <>
          {warQuery.isLoading ? (
            <Skeleton className="h-[320px] rounded-[14px]" />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>إجمالي طلبات الضمان</span>
                    <ShieldCheck className="w-4 h-4 text-[#CF3A69]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
                    {formatNumber(claims.length)}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">أجهزة مسجلة بأرقام تسلسلية</div>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>تحت الفحص / الصيانة</span>
                    <Wrench className="w-4 h-4 text-[#D97706]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#D97706] mt-2 tabular-nums">
                    {formatNumber(
                      claims.filter((c) => c.status === 'OPEN' || c.status === 'INSPECTION').length
                    )}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">قيد المتابعة مع الوكيل</div>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>تم حلها وإعادتها للخدمة</span>
                    <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#059669] mt-2 tabular-nums">
                    {formatNumber(
                      claims.filter((c) => c.status === 'REPAIRED' || c.status === 'REPLACED').length
                    )}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">تغطية مجانية 100%</div>
                </Card>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {claims.map((claim) => {
                  const meta = CLAIM_META[claim.status];
                  return (
                    <Card key={claim.id} className="p-5 flex flex-col justify-between gap-4">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-mono text-[#8E717D]" dir="ltr">
                            {claim.claimNumber} · {claim.serialNumber}
                          </span>
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                        </div>

                        <h3 className="text-[15.5px] font-bold text-[#2B151F] leading-snug">
                          {claim.equipmentName}
                        </h3>

                        <p className="text-[12.5px] text-[#5A3F4B] leading-relaxed">
                          {claim.issueDescription}
                        </p>

                        <div className="text-[12px] text-[#8E717D] space-y-1 tabular-nums pt-1">
                          <div>{claim.branchName}</div>
                          <div>
                            التغطية:{' '}
                            {claim.coverageType === 'EXTENDED_SPA'
                              ? 'ضمان ليتس ريلاكس الممتد'
                              : 'ضمان المصنّع'}{' '}
                            · ساري حتى {claim.expiryDate}
                          </div>
                        </div>
                      </div>

                      {meta.next && (
                        <div className="pt-3 border-t border-[#F3E8EC] flex items-center justify-between gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              updateMut.mutate({ id: claim.id, status: meta.next! })
                            }
                          >
                            {meta.nextLabel}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              updateMut.mutate({ id: claim.id, status: 'REPLACED' })
                            }
                          >
                            استبدال الجهاز
                          </Button>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="فتح طلب ضمان / صيانة جهاز"
        size="md"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              loading={createMut.isPending}
              onClick={() => {
                if (!equipmentName.trim() || !serialNumber.trim()) {
                  toast.error('يرجى إدخال اسم الجهاز والرقم التسلسلي');
                  return;
                }
                createMut.mutate({
                  equipmentName: equipmentName.trim(),
                  serialNumber: serialNumber.trim().toUpperCase(),
                  branchName,
                  coverageType,
                  issueDescription: issueDescription.trim() || 'فحص وقائي شامل للجهاز.',
                  expiryDate,
                });
              }}
            >
              تسجيل الطلب
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input
            label="اسم الجهاز أو المعدة"
            requiredMark
            value={equipmentName}
            onChange={(e) => setEquipmentName(e.target.value)}
            placeholder="مثال: جهاز تدفئة المناشف UV"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="الرقم التسلسلي (Serial)"
              requiredMark
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              placeholder="UV-2026-4410"
              dir="ltr"
            />
            <Select
              label="الفرع"
              value={branchName}
              onChange={setBranchName}
              options={[
                { value: 'فرع الرياض — الملقا', label: 'فرع الرياض — الملقا' },
                { value: 'فرع الرياض — النرجس', label: 'فرع الرياض — النرجس' },
                { value: 'فرع جدة — الروضة', label: 'فرع جدة — الروضة' },
                { value: 'فرع الخبر — العليا', label: 'فرع الخبر — العليا' },
              ]}
            />
            <Select
              label="نوع التغطية"
              value={coverageType}
              onChange={(v) => setCoverageType(v as WarrantyClaim['coverageType'])}
              options={[
                { value: 'MANUFACTURER', label: 'ضمان المصنّع الأساسي' },
                { value: 'EXTENDED_SPA', label: 'ضمان السبا الممتد' },
              ]}
            />
            <Input
              label="تاريخ انتهاء الضمان"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              dir="ltr"
            />
          </div>
          <Input
            label="وصف الملاحظة الفنية"
            value={issueDescription}
            onChange={(e) => setIssueDescription(e.target.value)}
            placeholder="اذكري العطل أو سبب طلب الفحص..."
          />
        </div>
      </Modal>
    </div>
  );
}
