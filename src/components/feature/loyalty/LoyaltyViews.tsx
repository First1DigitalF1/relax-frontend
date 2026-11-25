import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Gift } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { Input } from '@/src/components/ui/Input';
import { useToast } from '@/src/hooks/useToast';
import { formatPrice } from '@/src/lib/pricing';
import { loyaltyApi, type LoyaltySummary } from '@/src/lib/realApi';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
const fmtDate = (iso: string) => new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium' }).format(new Date(iso));
/** Same booking reference style as the admin bookings screen: # + last 6 characters, uppercase. */
export const bookingRef = (id: string) => `#${id.slice(-6).toUpperCase()}`;

/**
 * F5: balance and recent ledger entries, exactly as returned by the server (balance = sum of the ledger). Earning
 * only: no redemption or wallet in this phase.
 */
export function LoyaltySummaryView({ summary, emptyText }: { summary: LoyaltySummary; emptyText: string }) {
  return (
    <div className="space-y-3">
      <div className="flex items-baseline gap-2">
        <span className="text-[28px] font-bold text-[#CF3A69] tabular-nums">{summary.balance}</span>
        <span className="text-[13px] text-[#5A3F4B]">نقطة</span>
      </div>
      {summary.entries.length === 0 ? (
        <p className="text-[13px] text-[#8E717D]">{emptyText}</p>
      ) : (
        <ul className="divide-y divide-[#F3E8EC] text-[13px]" aria-label="سجل النقاط">
          {summary.entries.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              {e.type === 'REDEEMED' ? (
                <span className="space-x-1 space-x-reverse">
                  <strong className="text-[#991B1B] tabular-nums" dir="ltr">{e.points}</strong>
                  <span className="text-[#5A3F4B]">دفع بالنقاط{e.paymentId ? <> · دفعة <span dir="ltr">{bookingRef(e.paymentId)}</span></> : null}</span>
                  {e.amountSar != null && <span className="text-[#8E717D]">(= {formatPrice(e.amountSar)})</span>}
                </span>
              ) : (
                <span className="space-x-1 space-x-reverse">
                  <strong className="text-[#1F7A4D] tabular-nums">+{e.points}</strong>
                  <span className="text-[#5A3F4B]">{e.bookingId ? <>حجز <span dir="ltr">{bookingRef(e.bookingId)}</span></> : 'نقاط'}</span>
                  {e.eligibleAmount != null && <span className="text-[#8E717D]">(على {formatPrice(e.eligibleAmount)})</span>}
                </span>
              )}
              <time dateTime={e.createdAt} className="text-[12px] text-[#8E717D]">{fmtDate(e.createdAt)}</time>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const EARNING_RULE = 'تُكتسب النقاط بعد اكتمال الحجز وسداده بالكامل: نقطة عن كل ريال من قيمة الخدمات والإضافات بعد الخصم، دون الضريبة ورسوم التوصيل.';

/** F5 customer: own points (GET /me/loyalty). Rendered inside the real-API customer area only. */
export function CustomerLoyaltyCard() {
  const query = useQuery({ queryKey: ['my-loyalty'], queryFn: loyaltyApi.mine });
  return (
    <Card className="space-y-3" aria-label="نقاط الولاء">
      <h2 className="text-[16px] font-bold text-[#2B151F] flex items-center gap-2"><Gift className="w-4 h-4" /> نقاط الولاء</h2>
      {query.isLoading ? (
        <p className="text-[13px] text-[#8E717D]">جارٍ تحميل النقاط…</p>
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <LoyaltySummaryView summary={query.data!} emptyText="لا توجد نقاط بعد. ستظهر هنا نقاط حجوزاتك المكتملة والمدفوعة." />
      )}
      <p className="text-[12px] text-[#8E717D]">{EARNING_RULE}</p>
    </Card>
  );
}

/** F5 admin: one customer's points in the client details (GET /customers/:id/loyalty, read-only). */
export function AdminCustomerLoyalty({ customerId }: { customerId: string }) {
  const query = useQuery({ queryKey: ['customer-loyalty', customerId], queryFn: () => loyaltyApi.forCustomer(customerId) });
  return (
    <section className="space-y-2 border-t border-[#F3E8EC] pt-3" aria-label="نقاط الولاء">
      <h3 className="text-[14px] font-bold text-[#2B151F]">نقاط الولاء</h3>
      {query.isLoading ? (
        <p className="text-[13px] text-[#8E717D]">جارٍ تحميل النقاط…</p>
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <LoyaltySummaryView summary={query.data!} emptyText="لا توجد نقاط لهذه العميلة بعد." />
      )}
    </section>
  );
}

/** Arabic validation for the rate field (the server checks it again): number 0–100, at most 2 decimals. */
export function pointsPerSarError(value: string): string | null {
  const v = value.trim();
  if (v === '' || !/^\d+(\.\d{1,2})?$/.test(v)) return 'أدخلي رقماً من 0 إلى 100 بحد أقصى منزلتين عشريتين.';
  const n = Number(v);
  if (n < 0 || n > 100) return 'المعدل يجب أن يكون بين 0 و 100.';
  return null;
}

/** F5 admin: earning rate (GET/PATCH /loyalty/settings). Changes apply to future earnings only. */
export function LoyaltySettingsCard() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['loyalty-settings'], queryFn: loyaltyApi.getSettings });
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? (query.data ? String(query.data.pointsPerSar) : '');
  const error = draft === null ? null : pointsPerSarError(draft);

  const save = useMutation({
    mutationFn: () => loyaltyApi.updateSettings(Number(value)),
    onSuccess: async (s) => {
      toast.success('تم حفظ معدل النقاط', `${s.pointsPerSar} نقطة لكل ريال للحجوزات القادمة`);
      setDraft(null);
      await queryClient.invalidateQueries({ queryKey: ['loyalty-settings'] });
    },
    onError: (e) => toast.error('تعذر حفظ معدل النقاط', errorText(e)),
  });

  return (
    <Card className="space-y-3" aria-label="إعدادات نقاط الولاء">
      {query.isLoading ? (
        <p className="text-[13px] text-[#8E717D]">جارٍ تحميل الإعدادات…</p>
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-48">
            <Input label="النقاط لكل ريال" type="number" inputMode="decimal" value={value} error={error ?? undefined}
              onChange={(e) => setDraft(e.target.value)} />
          </div>
          <Button variant="primary" disabled={draft === null || Boolean(error)} loading={save.isPending} onClick={() => save.mutate()}>حفظ</Button>
        </div>
      )}
      <p className="text-[12px] text-[#8E717D]">
        يُطبّق تغيير المعدل على النقاط التي تُكتسب بعد الحفظ فقط، ولا يغيّر النقاط المكتسبة سابقاً. القيمة 0 توقف اكتساب النقاط.
        تُحسب النقاط على قيمة الخدمات والإضافات بعد الخصم، دون الضريبة ورسوم التوصيل، وتُقرّب للأدنى.
      </p>
    </Card>
  );
}
