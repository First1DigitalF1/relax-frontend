import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Badge } from '@/src/components/ui/Badge';
import { Card } from '@/src/components/ui/Card';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { Input } from '@/src/components/ui/Input';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { Modal } from '@/src/components/ui/Modal';
import { Pagination } from '@/src/components/ui/Pagination';
import { useDebounce } from '@/src/hooks/useDebounce';
import { CUSTOMERS_PAGE_SIZE, customersApi, type RealCustomer } from '@/src/lib/realApi';
import { AdminCustomerLoyalty } from '@/src/components/feature/loyalty/LoyaltyViews';
import { AdminCustomerWallet } from '@/src/components/feature/wallet/WalletViews';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
const riyadhDate = new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium' });
const riyadhDateTime = new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium', timeStyle: 'short' });
const fmtDate = (iso: string | null, withTime = false) => (iso ? (withTime ? riyadhDateTime : riyadhDate).format(new Date(iso)) : '—');

/**
 * Batch E: real customer directory (GET /customers): server-side search over name / email / phone and pagination.
 * Read-only. Booking history per customer is not available from the API yet, so only the booking count is shown.
 */
export function RealClientsPanel() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<RealCustomer | null>(null);
  const q = useDebounce(search.trim(), 300);

  const query = useQuery({
    queryKey: ['real-customers', { q, page }],
    queryFn: () => customersApi.list({ q, page }),
    placeholderData: keepPreviousData,
  });
  const data = query.data;

  return (
    <div className="space-y-4">
      <Card padding="compact">
        <Input label="بحث" placeholder="الاسم أو البريد الإلكتروني أو الجوال" value={search} maxLength={100}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      </Card>

      {query.isLoading ? (
        <LoadingState title="جارٍ تحميل العميلات" />
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState title="لا توجد عميلات" description={q ? 'لا توجد نتائج مطابقة للبحث.' : 'لم تسجّل أي عميلة بعد.'} />
      ) : (
        <Card variant="list" padding="none">
          <div className="px-4 py-2 text-[12px] text-[#8E717D]">إجمالي العميلات: <span className="tabular-nums">{data.total}</span></div>
          <ul className="divide-y divide-[#F3E8EC]">
            {data.items.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => setSelected(c)}
                  className="w-full flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-start hover:bg-[#FFF9FA] cursor-pointer">
                  <span className="min-w-0 space-y-0.5">
                    <span className="block text-[14px] font-bold text-[#2B151F]">{c.name}</span>
                    <span className="block text-[12px] text-[#5A3F4B]" dir="ltr">{c.email ?? '—'}{c.phone ? ` · ${c.phone}` : ''}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-[12px]">
                    <span className="text-[#5A3F4B]">الحجوزات: <span className="tabular-nums">{c.bookingsCount}</span></span>
                    <Badge variant={c.emailVerified ? 'success' : 'warning'}>{c.emailVerified ? 'البريد مؤكد' : 'البريد غير مؤكد'}</Badge>
                    {!c.active && <Badge variant="neutral">موقوف</Badge>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="px-4 py-3">
            <Pagination page={data.page} pageSize={data.pageSize ?? CUSTOMERS_PAGE_SIZE} total={data.total} onPageChange={setPage} />
          </div>
        </Card>
      )}

      <Modal open={selected !== null} onClose={() => setSelected(null)} title={selected?.name ?? ''} size="sm">
        {selected && (
          <div className="space-y-4">
            <CustomerDetails customer={selected} />
            <AdminCustomerWallet customerId={selected.id} />
            <AdminCustomerLoyalty customerId={selected.id} />
          </div>
        )}
      </Modal>
    </div>
  );
}

export function CustomerDetails({ customer: c }: { customer: RealCustomer }) {
  const rows: [string, string, boolean?][] = [
    ['البريد الإلكتروني', c.email ?? '—', true],
    ['الجوال', c.phone ?? '—', true],
    ['تأكيد البريد', c.emailVerified ? 'مؤكد' : 'غير مؤكد'],
    ['حالة الحساب', c.active ? 'فعّال' : 'موقوف'],
    ['تاريخ التسجيل', fmtDate(c.createdAt)],
    ['آخر دخول', fmtDate(c.lastLoginAt, true)],
    ['عدد الحجوزات', String(c.bookingsCount)],
  ];
  return (
    <div className="space-y-3 text-[13px]">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        {rows.map(([label, value, ltr]) => (
          <div key={label} className="contents">
            <dt className="text-[#8E717D]">{label}</dt>
            <dd className="text-[#2B151F] font-medium" dir={ltr ? 'ltr' : undefined}>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-[12px] text-[#8E717D]">سجل حجوزات العميلة غير متاح في نسخة Beta حاليًا؛ تجدين الحجوزات في صفحة الحجوزات.</p>
    </div>
  );
}
