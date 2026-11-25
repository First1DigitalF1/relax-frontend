import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Wallet } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { Input, Textarea } from '@/src/components/ui/Input';
import { useToast } from '@/src/hooks/useToast';
import { formatPrice } from '@/src/lib/pricing';
import { giftCardsApi, walletApi, type WalletEntry, type WalletSummary } from '@/src/lib/realApi';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
const fmtDateTime = (iso: string) =>
  new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
const ref = (id: string) => `#${id.slice(-6).toUpperCase()}`;
/** Signed SAR as recorded by the server: "+50.00 ر.س" / "−20.00 ر.س". */
const signed = (amount: number) => `${amount < 0 ? '−' : '+'}${formatPrice(Math.abs(amount))}`;

const WALLET_ENTRY_AR: Record<WalletEntry['type'], string> = {
  CREDIT_ADMIN: 'إضافة من الإدارة',
  DEBIT_PAYMENT: 'دفع حجز',
  CREDIT_GIFT_CARD: 'بطاقة هدية',
};

/**
 * F6: wallet balance and recent ledger entries exactly as returned by the server (balance = sum of the ledger).
 * Credits show the admin's reason; debits show the payment they paid for.
 */
export function WalletSummaryView({ summary, emptyText }: { summary: WalletSummary; emptyText: string }) {
  return (
    <div className="space-y-3">
      <div className="text-[26px] font-bold text-[#CF3A69] tabular-nums">{formatPrice(summary.balance)}</div>
      {summary.entries.length === 0 ? (
        <p className="text-[13px] text-[#8E717D]">{emptyText}</p>
      ) : (
        <ul className="divide-y divide-[#F3E8EC] text-[13px]" aria-label="سجل المحفظة">
          {summary.entries.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="space-x-1 space-x-reverse">
                <strong className={`tabular-nums ${e.amount < 0 ? 'text-[#991B1B]' : 'text-[#1F7A4D]'}`} dir="ltr">{signed(e.amount)}</strong>
                <span className="text-[#5A3F4B]">
                  {WALLET_ENTRY_AR[e.type]}
                  {e.paymentId ? <> · دفعة <span dir="ltr">{ref(e.paymentId)}</span></> : null}
                </span>
                {e.reason && <span className="text-[#8E717D]">({e.reason})</span>}
              </span>
              <time dateTime={e.createdAt} className="text-[12px] text-[#8E717D]">{fmtDateTime(e.createdAt)}</time>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** F6 customer: own wallet (GET /me/wallet). Real-API customer area only. No top-ups in the Beta. */
export function CustomerWalletCard() {
  const query = useQuery({ queryKey: ['my-wallet'], queryFn: walletApi.mine });
  return (
    <Card className="space-y-3" aria-label="المحفظة">
      <h2 className="text-[16px] font-bold text-[#2B151F] flex items-center gap-2"><Wallet className="w-4 h-4" /> المحفظة</h2>
      {query.isLoading ? (
        <p className="text-[13px] text-[#8E717D]">جارٍ تحميل المحفظة…</p>
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <WalletSummaryView summary={query.data!} emptyText="لا توجد حركات في محفظتك بعد." />
      )}
      <p className="text-[12px] text-[#8E717D]">يمكنك الدفع من رصيد المحفظة عند سداد حجوزاتك، وتُؤكَّد الدفعة فوراً.</p>
      <RedeemGiftCardForm />
    </Card>
  );
}

/**
 * F7: redeem a gift card code into the own wallet (POST /me/gift-cards/redeem). The whole value is added at once;
 * the server checks the code (one generic error for any unusable code) and limits attempts.
 */
export function RedeemGiftCardForm() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [code, setCode] = useState('');
  const redeem = useMutation({
    mutationFn: () => giftCardsApi.redeem(code.trim()),
    onSuccess: (w) => {
      queryClient.setQueryData(['my-wallet'], { balance: w.balance, entries: w.entries });
      toast.success('تمت إضافة بطاقة الهدية إلى محفظتك', `أُضيف ${formatPrice(w.creditedAmount)} — الرصيد الآن ${formatPrice(w.balance)}`);
      setCode('');
    },
    onError: (e) => toast.error('تعذر استخدام بطاقة الهدية', errorText(e)),
  });
  return (
    <div className="space-y-2 border-t border-[#F3E8EC] pt-3">
      <div className="text-[13px] font-bold text-[#2B151F]">استخدام بطاقة هدية</div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex-1 min-w-[200px]">
          <Input label="رمز البطاقة" dir="ltr" value={code} maxLength={40} placeholder="XXXX-XXXX-XXXX-XXXX"
            onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </div>
        <Button variant="secondary" disabled={!code.trim()} loading={redeem.isPending} onClick={() => redeem.mutate()}>إضافة إلى المحفظة</Button>
      </div>
      <p className="text-[12px] text-[#8E717D]">تُضاف قيمة البطاقة كاملة إلى محفظتك مرة واحدة، ويمكنك الدفع بها عند سداد حجوزاتك.</p>
    </div>
  );
}

/** Arabic validation for an admin credit (the server checks again): amount > 0 with at most 2 decimals; reason 3–500. */
export function walletCreditErrors(amount: string, reason: string): { amount?: string; reason?: string } {
  const errors: { amount?: string; reason?: string } = {};
  const a = amount.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(a) || Number(a) <= 0) errors.amount = 'أدخلي مبلغاً أكبر من صفر بحد أقصى منزلتين عشريتين.';
  else if (Number(a) > 100000) errors.amount = 'الحد الأقصى 100,000 ر.س.';
  const r = reason.trim();
  if (r.length < 3) errors.reason = 'سبب الإضافة مطلوب (3 أحرف على الأقل).';
  else if (r.length > 500) errors.reason = 'السبب طويل جداً (500 حرف كحد أقصى).';
  return errors;
}

/**
 * F6 admin: a customer's wallet in the client details (GET /customers/:id/wallet) and a manual credit
 * (POST /customers/:id/wallet/credits, the only wallet funding in the Beta; audited by the server).
 */
export function AdminCustomerWallet({ customerId }: { customerId: string }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['customer-wallet', customerId], queryFn: () => walletApi.forCustomer(customerId) });
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const errors = walletCreditErrors(amount, reason);
  const valid = !errors.amount && !errors.reason;

  const credit = useMutation({
    mutationFn: () => walletApi.credit(customerId, Number(amount.trim()), reason.trim()),
    onSuccess: (w) => {
      queryClient.setQueryData(['customer-wallet', customerId], w);
      toast.success('تمت إضافة الرصيد', `الرصيد الآن ${formatPrice(w.balance)}`);
      setAmount('');
      setReason('');
      setTouched(false);
    },
    onError: (e) => toast.error('تعذرت إضافة الرصيد', errorText(e)),
  });

  return (
    <section className="space-y-3 border-t border-[#F3E8EC] pt-3" aria-label="المحفظة">
      <h3 className="text-[14px] font-bold text-[#2B151F]">المحفظة</h3>
      {query.isLoading ? (
        <p className="text-[13px] text-[#8E717D]">جارٍ تحميل المحفظة…</p>
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <WalletSummaryView summary={query.data!} emptyText="لا توجد حركات في محفظة هذه العميلة بعد." />
      )}
      <div className="space-y-2 rounded-[10px] border border-[#F3E8EC] p-3">
        <div className="text-[13px] font-bold text-[#2B151F]">إضافة رصيد يدوياً</div>
        <Input label="المبلغ (ر.س)" type="number" inputMode="decimal" value={amount} error={touched ? errors.amount : undefined}
          onChange={(e) => { setAmount(e.target.value); setTouched(true); }} />
        <Textarea label="السبب" requiredMark value={reason} maxLength={500} error={touched ? errors.reason : undefined}
          onChange={(e) => { setReason(e.target.value); setTouched(true); }} />
        <p className="text-[12px] text-[#8E717D]">تُسجَّل الإضافة باسمك مع السبب في سجل التدقيق، ولا يمكن تعديلها بعد الحفظ.</p>
        <Button variant="primary" size="sm" disabled={!valid} loading={credit.isPending} onClick={() => credit.mutate()}>إضافة الرصيد</Button>
      </div>
    </section>
  );
}
