import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { LoadingState } from '@/src/components/ui/LoadingState';
import { Select } from '@/src/components/ui/Select';
import { auditDetailRows } from '@/src/components/feature/audit/auditDetails';
import {
  AUDIT_ACTION_AR,
  AUDIT_ENTITY_AR,
  AUDIT_FILTER_ENTITY_TYPES,
  AUDIT_PAGE_SIZE,
  auditApi,
  type AuditFilterEntityType,
  type RealAuditLog,
} from '@/src/lib/realApi';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
const riyadhTime = new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium', timeStyle: 'short' });

/** Cursor for the next page: the last id of a full page; a short page means there is nothing more. */
export function nextAuditCursor(page: RealAuditLog[]): string | undefined {
  return page.length === AUDIT_PAGE_SIZE ? page[page.length - 1]?.id : undefined;
}

function AuditDetails({ before, after }: { before: unknown; after: unknown }) {
  const rows = auditDetailRows(before, after);
  if (rows.length === 0) return null;
  const changed = rows.some((r) => r.before !== undefined);
  return (
    <details className="text-[12px]">
      <summary className="cursor-pointer text-[#CF3A69]">التفاصيل</summary>
      <dl className="mt-1 rounded-[8px] bg-[#FFF9FA] p-2 space-y-1">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[minmax(90px,auto)_1fr] gap-2">
            <dt className="text-[#8E717D]">{r.label}</dt>
            <dd className="text-[#2B151F] break-words">
              {changed && r.before !== undefined ? <><span className="text-[#8E717D] line-through">{r.before}</span> ← {r.after}</> : r.after}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/**
 * Batch B (D29): admin audit log from GET /audit-logs, newest first, with the filters the backend supports
 * (entity type: staff, user, holiday) and cursor pagination ("load more"). Real API mode only; no mock data.
 */
export function AdminAuditLogPage() {
  const [entityType, setEntityType] = useState<AuditFilterEntityType | ''>('');
  const query = useInfiniteQuery({
    queryKey: ['real-audit-logs', entityType],
    queryFn: ({ pageParam }) => auditApi.list({ entityType: entityType || undefined, before: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextAuditCursor,
  });
  const entries = query.data?.pages.flat() ?? [];

  return (
    <div className="space-y-6 pb-20">
      <h1 className="text-[28px] font-bold text-[#2B151F]">سجل التدقيق</h1>
      <Card padding="compact" className="grid gap-3 md:grid-cols-4 items-end">
        <Select
          label="نوع السجل"
          value={entityType}
          onChange={(v) => setEntityType(v as AuditFilterEntityType | '')}
          options={[{ value: '', label: 'الكل' }, ...AUDIT_FILTER_ENTITY_TYPES.map((t) => ({ value: t, label: AUDIT_ENTITY_AR[t] ?? t }))]}
        />
      </Card>

      {query.isLoading ? (
        <LoadingState title="جارٍ تحميل السجل" />
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : entries.length === 0 ? (
        <EmptyState title="لا توجد سجلات" description="لم تُسجَّل أي عمليات بعد لهذا النوع." />
      ) : (
        <Card variant="list" padding="none">
          <ul className="divide-y divide-[#F3E8EC]">
            {entries.map((e) => (
              <li key={e.id} className="px-4 py-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[14px] font-bold text-[#2B151F]">{AUDIT_ACTION_AR[e.action] ?? e.action}</span>
                  <time dateTime={e.createdAt} className="text-[12px] text-[#8E717D]">{riyadhTime.format(new Date(e.createdAt))}</time>
                </div>
                <div className="text-[12px] text-[#5A3F4B]">
                  {e.actorName ?? 'النظام'} · {AUDIT_ENTITY_AR[e.entityType] ?? 'سجل'}
                </div>
                <AuditDetails before={e.before} after={e.after} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {query.hasNextPage && (
        <div className="flex justify-center">
          <Button variant="secondary" size="sm" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
            تحميل المزيد
          </Button>
        </div>
      )}
    </div>
  );
}
