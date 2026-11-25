import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, CheckCircle2, Coins, Percent, Plus } from 'lucide-react';
import { AddonActivationBanner } from '@/src/components/admin/AddonActivationBanner';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { USE_REAL_API } from '@/src/lib/http';
import { RealCommissionsPanel } from '@/src/components/feature/commissions/RealCommissionsPanel';
import { formatCurrency, formatNumber } from '@/src/lib/formatters';
import type { StaffCommissionPayout } from '@/src/types/domain';

const PAYOUT_STATUS_META: Record<
  StaffCommissionPayout['status'],
  { label: string; variant: 'neutral' | 'warning' | 'success' }
> = {
  CALCULATED: { label: 'محسوب', variant: 'neutral' },
  APPROVED: { label: 'معتمد للصرف', variant: 'warning' },
  PAID: { label: 'تم الصرف', variant: 'success' },
};

/** W2-F3: real API mode shows the real commissions ledger; mock mode keeps the existing demo page unchanged. */
export function AdminCommissionsPage() {
  if (USE_REAL_API) {
    return (
      <div className="space-y-6 pb-20">
        <div>
          <h1 className="text-[28px] font-bold text-[#2B151F]">العمولات</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            تُستحق العمولة عند إتمام الحجز ودفع قيمته: نسبة الأخصائية من قيمة الخدمات والإضافات بعد الخصم، بدون الضريبة والتوصيل.
          </p>
        </div>
        <RealCommissionsPanel />
      </div>
    );
  }
  return <MockAdminCommissionsPage />;
}

function MockAdminCommissionsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [previewActive, setPreviewActive] = useState(true);
  const [ruleModalOpen, setRuleModalOpen] = useState(false);

  const [nameAr, setNameAr] = useState('');
  const [minRev, setMinRev] = useState('35000');
  const [maxRev, setMaxRev] = useState('150000');
  const [baseRate, setBaseRate] = useState('35');
  const [addonBonus, setAddonBonus] = useState('22');
  const [vipBonus, setVipBonus] = useState('100');

  const commQuery = useQuery({
    queryKey: ['advanced-commissions'],
    queryFn: api.getAdvancedCommissions,
  });

  const toggleRuleMut = useMutation({
    mutationFn: api.toggleCommissionRule,
    onSuccess: (rule) => {
      queryClient.invalidateQueries({ queryKey: ['advanced-commissions'] });
      toast.success(
        rule.active ? `تم تفعيل "${rule.nameAr}"` : `تم إيقاف "${rule.nameAr}"`
      );
    },
  });

  const createRuleMut = useMutation({
    mutationFn: api.createCommissionRule,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['advanced-commissions'] });
      toast.success(`تمت إضافة "${created.nameAr}"`);
      setRuleModalOpen(false);
      setNameAr('');
    },
  });

  const payoutMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: StaffCommissionPayout['status'] }) =>
      api.approveCommissionPayout(id, status),
    onSuccess: (p) => {
      queryClient.invalidateQueries({ queryKey: ['advanced-commissions'] });
      toast.success(`تم تحديث مستحقات ${p.staffName}`);
    },
  });

  const rules = commQuery.data?.rules ?? [];
  const payouts = commQuery.data?.payouts ?? [];
  const totalPayoutSar = payouts.reduce((s, p) => s + p.totalPayoutSar, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">العمولات المتقدمة والحوافز</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            إعداد الشرائح التصاعدية لعمولات الأخصائيات ومكافآت الإضافات وعميلات VIP واعتماد الصرف
          </p>
        </div>
        <Button iconStart={<Plus className="w-4 h-4" />} onClick={() => setRuleModalOpen(true)}>
          إضافة شريحة عمولة
        </Button>
      </div>

      <AddonActivationBanner
        slug="commissions"
        previewActive={previewActive}
        onTogglePreview={() => setPreviewActive((v) => !v)}
      />

      {previewActive && (
        <>
          {commQuery.isLoading ? (
            <Skeleton className="h-[340px] rounded-[14px]" />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>إجمالي عمولات الشهر</span>
                    <Coins className="w-4 h-4 text-[#CF3A69]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
                    {formatCurrency(totalPayoutSar)}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">شاملة الحوافز والمكافآت</div>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>شرائح العمولات النشطة</span>
                    <Percent className="w-4 h-4 text-[#B02652]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
                    {formatNumber(rules.filter((r) => r.active).length)} / {formatNumber(rules.length)}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">تُطبق تلقائياً حسب الإيراد</div>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>متصدرة الأداء</span>
                    <Award className="w-4 h-4 text-[#10B981]" />
                  </div>
                  <div className="text-[20px] font-bold text-[#2B151F] mt-2">
                    {payouts[0]?.staffName ?? 'مريم القحطاني'}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1 tabular-nums">
                    {payouts[0]?.tierName ?? 'الشريحة الملكية'}
                  </div>
                </Card>
              </div>

              {/* Tier Rules */}
              <div className="space-y-3">
                <h2 className="text-[15.5px] font-bold text-[#2B151F]">شرائح وقواعد العمولات</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {rules.map((rule) => (
                    <Card key={rule.id} className="p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-[15px] font-bold text-[#2B151F]">{rule.nameAr}</h3>
                          <div className="text-[12px] text-[#8E717D] mt-0.5 tabular-nums">
                            {formatCurrency(rule.minMonthlyRevenueSar)} —{' '}
                            {formatCurrency(rule.maxMonthlyRevenueSar)}
                          </div>
                        </div>
                        <Switch
                          checked={rule.active}
                          onChange={() => toggleRuleMut.mutate(rule.id)}
                        />
                      </div>

                      <div className="pt-2 border-t border-[#F3E8EC] space-y-1.5 text-[12.5px] text-[#5A3F4B] tabular-nums">
                        <div className="flex justify-between">
                          <span>نسبة العمولة الأساسية</span>
                          <strong className="text-[#2B151F]">{rule.baseRatePercent}%</strong>
                        </div>
                        <div className="flex justify-between">
                          <span>عمولة الإضافات والمنتجات</span>
                          <strong className="text-[#CF3A69]">{rule.addonBonusPercent}%</strong>
                        </div>
                        <div className="flex justify-between">
                          <span>حافز جلسة عميلة VIP</span>
                          <strong className="text-[#059669]">
                            +{formatCurrency(rule.vipClientBonusSar)}
                          </strong>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>

              {/* Staff Payouts Table */}
              <Card className="overflow-hidden">
                <div className="px-5 py-4 border-b border-[#F3E8EC] flex items-center justify-between">
                  <h2 className="text-[15.5px] font-bold text-[#2B151F]">
                    كشف استحقاقات الأخصائيات — نوفمبر 2026
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse">
                    <thead>
                      <tr className="border-b border-[#F3E8EC] bg-[#FFF9FA] text-[12px] text-[#8E717D]">
                        <th className="py-3 px-4 font-medium text-start">الأخصائية والفرع</th>
                        <th className="py-3 px-4 font-medium text-start">الإيراد المحقق</th>
                        <th className="py-3 px-4 font-medium text-start">الشريحة المطبقة</th>
                        <th className="py-3 px-4 font-medium text-start">العمولة + الحوافز</th>
                        <th className="py-3 px-4 font-medium text-start">الحالة</th>
                        <th className="py-3 px-4 font-medium text-end">اعتماد الصرف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3E8EC] text-[13px]">
                      {payouts.map((p) => {
                        const meta = PAYOUT_STATUS_META[p.status];
                        return (
                          <tr key={p.id} className="hover:bg-[#FFF9FA]/60">
                            <td className="py-3 px-4">
                              <div className="font-semibold text-[#2B151F]">{p.staffName}</div>
                              <div className="text-[11.5px] text-[#8E717D]">
                                {p.branchName} · {formatNumber(p.sessionsCount)} جلسة
                              </div>
                            </td>
                            <td className="py-3 px-4 font-medium text-[#2B151F] tabular-nums">
                              {formatCurrency(p.grossRevenueSar)}
                            </td>
                            <td className="py-3 px-4 text-[#5A3F4B]">{p.tierName}</td>
                            <td className="py-3 px-4 tabular-nums">
                              <div className="font-bold text-[#2B151F]">
                                {formatCurrency(p.totalPayoutSar)}
                              </div>
                              <div className="text-[11px] text-[#8E717D]">
                                أساسي {formatCurrency(p.baseCommissionSar)} + حافز{' '}
                                {formatCurrency(p.tierBonusSar)}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <Badge variant={meta.variant}>{meta.label}</Badge>
                            </td>
                            <td className="py-3 px-4 text-end">
                              {p.status === 'CALCULATED' && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  iconStart={<CheckCircle2 className="w-3.5 h-3.5" />}
                                  onClick={() =>
                                    payoutMut.mutate({ id: p.id, status: 'APPROVED' })
                                  }
                                >
                                  اعتماد
                                </Button>
                              )}
                              {p.status === 'APPROVED' && (
                                <Button
                                  size="sm"
                                  onClick={() => payoutMut.mutate({ id: p.id, status: 'PAID' })}
                                >
                                  تحويل بنكي
                                </Button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}
        </>
      )}

      <Modal
        open={ruleModalOpen}
        onClose={() => setRuleModalOpen(false)}
        title="إضافة شريحة عمولة جديدة"
        size="md"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => setRuleModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              loading={createRuleMut.isPending}
              onClick={() => {
                if (!nameAr.trim()) {
                  toast.error('يرجى إدخال اسم الشريحة');
                  return;
                }
                createRuleMut.mutate({
                  nameAr: nameAr.trim(),
                  minMonthlyRevenueSar: Number(minRev) || 0,
                  maxMonthlyRevenueSar: Number(maxRev) || 50000,
                  baseRatePercent: Number(baseRate) || 25,
                  addonBonusPercent: Number(addonBonus) || 15,
                  vipClientBonusSar: Number(vipBonus) || 50,
                  active: true,
                });
              }}
            >
              حفظ الشريحة
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input
            label="اسم الشريحة"
            requiredMark
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            placeholder="مثال: الشريحة الماسية"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="الحد الأدنى للإيراد (ر.س)"
              type="number"
              value={minRev}
              onChange={(e) => setMinRev(e.target.value)}
              dir="ltr"
            />
            <Input
              label="الحد الأعلى للإيراد (ر.س)"
              type="number"
              value={maxRev}
              onChange={(e) => setMaxRev(e.target.value)}
              dir="ltr"
            />
            <Input
              label="نسبة العمولة الأساسية (%)"
              type="number"
              value={baseRate}
              onChange={(e) => setBaseRate(e.target.value)}
              dir="ltr"
            />
            <Input
              label="عمولة الإضافات (%)"
              type="number"
              value={addonBonus}
              onChange={(e) => setAddonBonus(e.target.value)}
              dir="ltr"
            />
            <Input
              label="مكافأة عميلة VIP (ر.س)"
              type="number"
              value={vipBonus}
              onChange={(e) => setVipBonus(e.target.value)}
              dir="ltr"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
