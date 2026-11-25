import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { DatePicker } from '@/src/components/ui/DatePicker';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { Input } from '@/src/components/ui/Input';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { useToast } from '@/src/hooks/useToast';
import { ApiError } from '@/src/lib/http';
import { formatPrice } from '@/src/lib/pricing';
import { giftCardsApi, type GiftCardStatus, type RealGiftCard } from '@/src/lib/realApi';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
const fmtDate = (iso: string) => new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium' }).format(new Date(iso));

export const GIFT_CARD_STATUS_AR: Record<GiftCardStatus, { label: string; variant: 'success' | 'info' | 'warning' | 'neutral' }> = {
  ACTIVE: { label: 'فعّالة', variant: 'success' },
  REDEEMED: { label: 'مستخدمة', variant: 'info' },
  EXPIRED: { label: 'منتهية', variant: 'warning' },
  CANCELLED: { label: 'ملغاة', variant: 'neutral' },
};

/** Arabic validation (the server checks again): whole riyals from 50 to 5,000. */
export function giftCardAmountError(value: string): string | null {
  const v = value.trim();
  if (!/^\d+$/.test(v)) return 'أدخلي مبلغاً بالريال الكامل (بدون كسور).';
  const n = Number(v);
  if (n < 50 || n > 5000) return 'قيمة البطاقة من 50 إلى 5,000 ر.س.';
  return null;
}

/**
 * F7: admin gift cards (GET/POST/PATCH /gift-cards, POST /gift-cards/:id/cancel). Admin-issued only; the full code is
 * shown once right after creation (the server stores only a hash); afterwards only its last 4 characters.
 */
export function RealGiftCardsPanel() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<GiftCardStatus | 'ALL'>('ALL');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<RealGiftCard | null>(null);
  const [newCode, setNewCode] = useState<{ code: string; amount: number; expiresOn: string } | null>(null);
  const filters = { status: status === 'ALL' ? undefined : status };
  const query = useQuery({ queryKey: ['real-gift-cards', filters], queryFn: () => giftCardsApi.list(filters) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['real-gift-cards'] });

  const cancel = useMutation({
    mutationFn: (c: RealGiftCard) => giftCardsApi.cancel(c.id),
    onSuccess: async () => { toast.success('تم إلغاء البطاقة'); await refresh(); },
    onError: (e) => toast.error('تعذر إلغاء البطاقة', errorText(e)),
  });

  return (
    <div className="space-y-4">
      <Card padding="compact" className="grid gap-3 md:grid-cols-4 items-end">
        <Select label="الحالة" value={status} onChange={(v) => setStatus(v as GiftCardStatus | 'ALL')}
          options={[{ value: 'ALL', label: 'الكل' }, ...(Object.keys(GIFT_CARD_STATUS_AR) as GiftCardStatus[]).map((s) => ({ value: s, label: GIFT_CARD_STATUS_AR[s].label }))]} />
        <p className="md:col-span-2 text-[12px] text-[#8E717D]">
          تُصدرها الإدارة فقط. تُضاف قيمة البطاقة كاملة إلى محفظة أول عميلة تستخدم الرمز، وتدفع بها عبر المحفظة.
        </p>
        <div className="flex justify-end">
          <Button variant="primary" onClick={() => setCreating(true)}>بطاقة جديدة</Button>
        </div>
      </Card>

      {query.isLoading ? (
        <LoadingState title="جارٍ تحميل بطاقات الهدايا" />
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : (query.data ?? []).length === 0 ? (
        <EmptyState title="لا توجد بطاقات هدايا" description={status !== 'ALL' ? 'لا توجد نتائج مطابقة.' : 'أنشئي أول بطاقة من زر «بطاقة جديدة».'} />
      ) : (
        <Card variant="list" padding="none">
          <ul className="divide-y divide-[#F3E8EC]">
            {(query.data ?? []).map((c) => {
              const editable = c.status === 'ACTIVE' || c.status === 'EXPIRED';
              return (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span dir="ltr" className="font-mono text-[14px] font-bold text-[#2B151F]">••••-{c.codeLast4}</span>
                      <span className="font-bold tabular-nums">{formatPrice(c.amount)}</span>
                      <Badge variant={GIFT_CARD_STATUS_AR[c.status].variant}>{GIFT_CARD_STATUS_AR[c.status].label}</Badge>
                    </div>
                    <div className="text-[12px] text-[#5A3F4B]">
                      صالحة حتى <span dir="ltr">{c.expiresOn}</span>
                      {c.note ? ` · ${c.note}` : ''}
                    </div>
                    <div className="text-[12px] text-[#8E717D]">
                      أُنشئت {fmtDate(c.createdAt)}
                      {c.redeemedAt ? ` · استُخدمت ${fmtDate(c.redeemedAt)}` : ''}
                      {c.cancelledAt ? ` · أُلغيت ${fmtDate(c.cancelledAt)}` : ''}
                    </div>
                  </div>
                  {editable && (
                    <div className="flex gap-2">
                      <Button variant="link" size="sm" onClick={() => setEditing(c)}>تعديل</Button>
                      <Button variant="link" size="sm" loading={cancel.isPending && cancel.variables?.id === c.id} onClick={() => cancel.mutate(c)}>إلغاء البطاقة</Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {creating && (
        <CreateGiftCardModal onClose={() => setCreating(false)} onCreated={async (c) => { setCreating(false); setNewCode(c); await refresh(); }} />
      )}
      {editing && <EditGiftCardModal card={editing} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); await refresh(); }} />}
      {newCode && <NewGiftCardCode card={newCode} onClose={() => setNewCode(null)} />}
    </div>
  );
}

/** Shown once after creation: the server never returns the full code again. */
export function NewGiftCardCode({ card, onClose }: { card: { code: string; amount: number; expiresOn: string }; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title="رمز بطاقة الهدية" size="sm"
      footer={<div className="flex justify-end"><Button variant="primary" onClick={onClose}>نسختُ الرمز</Button></div>}>
      <div className="space-y-3 text-center">
        <div dir="ltr" className="font-mono text-[22px] font-bold tracking-wider text-[#2B151F] select-all">{card.code}</div>
        <p className="text-[13px] text-[#5A3F4B]">{formatPrice(card.amount)} · صالحة حتى <span dir="ltr">{card.expiresOn}</span></p>
        <p className="text-[12px] text-[#991B1B] font-bold">يظهر هذا الرمز مرة واحدة فقط ولا يمكن عرضه مرة أخرى. انسخيه وسلّميه للعميلة الآن.</p>
      </div>
    </Modal>
  );
}

function CreateGiftCardModal({ onClose, onCreated }: { onClose: () => void; onCreated: (c: { code: string; amount: number; expiresOn: string }) => Promise<void> }) {
  const [amount, setAmount] = useState('');
  const [expiresOn, setExpiresOn] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const amountError = amount ? giftCardAmountError(amount) : null;
  const create = useMutation({
    mutationFn: () => giftCardsApi.create({ amount: Number(amount), ...(expiresOn ? { expiresOn } : {}), ...(note.trim() ? { note: note.trim() } : {}) }),
    onSuccess: (c) => onCreated({ code: c.code, amount: c.amount, expiresOn: c.expiresOn }),
    onError: (e) => setError(e instanceof ApiError && e.code === 'INVALID_DATE_RANGE' ? 'تاريخ الانتهاء لا يمكن أن يكون في الماضي.' : errorText(e)),
  });
  return (
    <Modal open onClose={onClose} title="بطاقة هدية جديدة" size="sm"
      footer={<div className="flex gap-2 justify-end">
        <Button variant="secondary" onClick={onClose}>إلغاء</Button>
        <Button variant="primary" disabled={!amount || Boolean(amountError)} loading={create.isPending} onClick={() => { setError(''); create.mutate(); }}>إنشاء</Button>
      </div>}>
      <div className="space-y-3">
        <Input label="القيمة (ر.س)" type="number" inputMode="numeric" value={amount} error={amountError ?? undefined} onChange={(e) => setAmount(e.target.value)} />
        <DatePicker label="تاريخ الانتهاء (اختياري)" value={expiresOn} onChange={setExpiresOn} />
        <p className="text-[12px] text-[#8E717D]">بدون تاريخ: صالحة 12 شهراً من اليوم (بتوقيت الرياض، يشمل يوم الانتهاء).</p>
        <Input label="ملاحظة" optional value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        {error && <p role="alert" className="text-[13px] text-[#B4232C]">{error}</p>}
      </div>
    </Modal>
  );
}

function EditGiftCardModal({ card, onClose, onSaved }: { card: RealGiftCard; onClose: () => void; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [expiresOn, setExpiresOn] = useState(card.expiresOn);
  const [note, setNote] = useState(card.note ?? '');
  const save = useMutation({
    mutationFn: () => giftCardsApi.update(card.id, { expiresOn, note: note.trim() || null }),
    onSuccess: async () => { toast.success('تم حفظ البطاقة'); await onSaved(); },
    onError: (e) => toast.error('تعذر حفظ البطاقة', e instanceof ApiError && e.code === 'INVALID_DATE_RANGE' ? 'تاريخ الانتهاء لا يمكن أن يكون في الماضي.' : errorText(e)),
  });
  return (
    <Modal open onClose={onClose} title={`تعديل البطاقة ••••-${card.codeLast4}`} size="sm"
      footer={<div className="flex gap-2 justify-end">
        <Button variant="secondary" onClick={onClose}>إلغاء</Button>
        <Button variant="primary" disabled={!expiresOn} loading={save.isPending} onClick={() => save.mutate()}>حفظ</Button>
      </div>}>
      <div className="space-y-3">
        <DatePicker label="تاريخ الانتهاء" value={expiresOn} onChange={setExpiresOn} />
        <Input label="ملاحظة" optional value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        <p className="text-[12px] text-[#8E717D]">لا يمكن تغيير قيمة البطاقة بعد إنشائها.</p>
      </div>
    </Modal>
  );
}
