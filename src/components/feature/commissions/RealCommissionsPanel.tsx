import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { DatePicker } from '@/src/components/ui/DatePicker';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { Pagination } from '@/src/components/ui/Pagination';
import { Select } from '@/src/components/ui/Select';
import { useToast } from '@/src/hooks/useToast';
import { formatPrice } from '@/src/lib/pricing';
import {
  COMMISSION_STATUS_AR,
  commissionsApi,
  staffApi,
  type AdminCommission,
  type CommissionFilters,
  type CommissionStatus,
} from '@/src/lib/realApi';
import { fmtDate, payErrorMessage, summaryTotals, type CommissionTotals } from './commissionUtils';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
export const COMMISSIONS_PAGE_SIZE = 50;

/** Initial filters from the URL (?staffId=, e.g. the link from a staff profile). */
export function filtersFromParams(params: URLSearchParams): CommissionFilters {
  const staffId = params.get('staffId')?.trim();
  return staffId ? { staffId } : {};
}

/**
 * W2-F3 (real API only): staff commissions ledger. Earned automatically when a booking is COMPLETED and PAID; the
 * admin records each payout (POST /commissions/:id/pay). Summary from GET /commissions/summary for the same dates.
 */
export function RealCommissionsPanel() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const [filters, setFilters] = useState<CommissionFilters>(() => filtersFromParams(params));
  const [page, setPage] = useState(1);
  const [paying, setPaying] = useState<AdminCommission | null>(null);
  const staff = useQuery({ queryKey: ['real-staff'], queryFn: staffApi.list });
  const list = useQuery({ queryKey: ['real-commissions', filters, page], queryFn: () => commissionsApi.list({ ...filters, page, pageSize: COMMISSIONS_PAGE_SIZE }) });
  const range = { from: filters.from, to: filters.to };
  const summary = useQuery({ queryKey: ['real-commissions-summary', range], queryFn: () => commissionsApi.summary(range) });
  const update = (patch: Partial<CommissionFilters>) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };

  const pay = useMutation({
    mutationFn: (c: AdminCommission) => commissionsApi.pay(c.id),
    onSuccess: async () => {
      toast.success('تم تسجيل الدفع.');
      setPaying(null);
      await queryClient.invalidateQueries({ queryKey: ['real-commissions'] });
      await queryClient.invalidateQueries({ queryKey: ['real-commissions-summary'] });
    },
    onError: async (e) => {
      toast.error(payErrorMessage(e));
      setPaying(null);
      await queryClient.invalidateQueries({ queryKey: ['real-commissions'] });
    },
  });

  const rows = list.data?.items ?? [];
  const filtered = Boolean(filters.staffId || filters.status || filters.from || filters.to);
  return (
    <div className="space-y-4">
      <Card padding="compact" className="grid gap-3 md:grid-cols-4 items-end">
        <Select label="الأخصائية" value={filters.staffId ?? 'ALL'} onChange={(v) => update({ staffId: v === 'ALL' ? undefined : v })}
          options={[{ value: 'ALL', label: 'الكل' }, ...(staff.data ?? []).map((s) => ({ value: s.id, label: s.nameAr }))]} />
        <Select label="الحالة" value={filters.status ?? 'ALL'} onChange={(v) => update({ status: v === 'ALL' ? undefined : (v as CommissionStatus) })}
          options={[{ value: 'ALL', label: 'الكل' }, ...(Object.keys(COMMISSION_STATUS_AR) as CommissionStatus[]).map((s) => ({ value: s, label: COMMISSION_STATUS_AR[s].label }))]} />
        <DatePicker label="من تاريخ" value={filters.from ?? ''} max={filters.to} onChange={(v) => update({ from: v || undefined })} />
        <DatePicker label="إلى تاريخ" value={filters.to ?? ''} min={filters.from} onChange={(v) => update({ to: v || undefined })} />
      </Card>

      {summary.isError ? null : <TotalsCard totals={summary.data ? summaryTotals(summary.data, filters.staffId) : null} />}

      {list.isLoading ? (
        <LoadingState title="جارٍ تحميل العمولات" />
      ) : list.isError ? (
        <ErrorState message={errorText(list.error)} onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="لا توجد عمولات" description={filtered ? 'لا توجد نتائج مطابقة.' : 'تُسجَّل العمولة تلقائياً عند إتمام الحجز ودفع قيمته.'} />
      ) : (
        <Card variant="list" padding="none" className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-[#FDF7F9] text-[#5A3F4B]">
              <tr>
                {['الحجز', 'الخدمة', 'الأخصائية', 'الأساس', 'النسبة', 'العمولة', 'الحالة', 'تاريخ الاستحقاق', 'تاريخ الدفع', ''].map((h, i) => (
                  <th key={i} scope="col" className="px-3 py-2 text-start font-bold whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3E8EC]">
              {rows.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-2 font-mono whitespace-nowrap" dir="ltr">#{c.bookingRef}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{c.serviceNameAr ?? '—'}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{c.staffName ?? '—'}</td>
                  <td className="px-3 py-2 tabular-nums whitespace-nowrap">{formatPrice(c.basis)}</td>
                  <td className="px-3 py-2 tabular-nums">{c.rate}%</td>
                  <td className="px-3 py-2 tabular-nums font-bold whitespace-nowrap">{formatPrice(c.amount)}</td>
                  <td className="px-3 py-2"><Badge variant={COMMISSION_STATUS_AR[c.status].variant}>{COMMISSION_STATUS_AR[c.status].label}</Badge></td>
                  <td className="px-3 py-2 whitespace-nowrap tabular-nums">{fmtDate(c.earnedAt)}</td>
                  <td className="px-3 py-2 whitespace-nowrap tabular-nums">{c.paidAt ? fmtDate(c.paidAt) : '—'}</td>
                  <td className="px-3 py-2">
                    {c.status === 'EARNED' && <Button variant="link" size="sm" onClick={() => setPaying(c)}>تسجيل الدفع</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {list.data && list.data.total > COMMISSIONS_PAGE_SIZE && (
        <Pagination page={page} pageSize={COMMISSIONS_PAGE_SIZE} total={list.data.total} onPageChange={setPage} />
      )}

      <ConfirmDialog
        open={paying !== null}
        onClose={() => setPaying(null)}
        onConfirm={() => paying && pay.mutate(paying)}
        loading={pay.isPending}
        title="تسجيل دفع العمولة"
        message={paying ? `تأكيد دفع ${formatPrice(paying.amount)} إلى ${paying.staffName ?? 'الأخصائية'} عن الحجز #${paying.bookingRef}. لا يمكن التراجع عن هذا الإجراء.` : ''}
        confirmLabel="تسجيل الدفع"
      />
    </div>
  );
}

/** Earned / paid / pending totals (admin and staff). */
export function TotalsCard({ totals }: { totals: CommissionTotals | null }) {
  const cell = (label: string, value: number | undefined, accent = false) => (
    <div className="space-y-1">
      <div className="text-[12px] text-[#8E717D]">{label}</div>
      <div className={`text-[20px] font-bold tabular-nums ${accent ? 'text-[#CF3A69]' : 'text-[#2B151F]'}`}>{value === undefined ? '…' : formatPrice(value)}</div>
    </div>
  );
  return (
    <Card padding="compact" className="grid grid-cols-3 gap-3" aria-label="ملخص العمولات">
      {cell('إجمالي المستحق', totals?.earned)}
      {cell('المدفوع', totals?.paid)}
      {cell('بانتظار الدفع', totals?.pending, true)}
    </Card>
  );
}
