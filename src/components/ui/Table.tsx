import { useEffect, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Columns3 } from 'lucide-react';
import { Checkbox } from '@/src/components/ui/Checkbox';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { Pagination } from '@/src/components/ui/Pagination';
import { Popover } from '@/src/components/ui/Popover';
import { TableSkeleton } from '@/src/components/ui/Skeleton';
import { cn } from '@/src/lib/utils';
import type { TableColumn } from '@/src/types/ui';

interface DataTableProps<T> {
  data: T[];
  columns: TableColumn<T>[];
  getRowId: (row: T) => string;
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  onRowClick?: (row: T) => void;
  selectable?: boolean;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  onSortChange?: (key: string) => void;
  page?: number;
  pageSize?: number;
  total?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  toolbarExtra?: ReactNode;
  showColumnToggle?: boolean;
}

export function DataTable<T>({
  data,
  columns,
  getRowId,
  loading = false,
  error = false,
  onRetry,
  onRowClick,
  selectable = false,
  selectedIds = [],
  onSelectionChange,
  sortBy,
  sortDir,
  onSortChange,
  page = 1,
  pageSize = 10,
  total,
  onPageChange,
  onPageSizeChange,
  emptyTitle = 'لا توجد بيانات مطابقة',
  emptyDescription = 'جرّبي تعديل معايير البحث أو الفلاتر لعرض النتائج.',
  emptyActionLabel,
  onEmptyAction,
  toolbarExtra,
  showColumnToggle = true,
}: DataTableProps<T>) {
  const [hiddenCols, setHiddenCols] = useState<string[]>(() =>
    columns.filter((c) => c.hiddenByDefault).map((c) => c.key)
  );
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);

  const visibleColumns = columns.filter((c) => !hiddenCols.includes(c.key));
  const allVisibleSelected =
    data.length > 0 && data.every((row) => selectedIds.includes(getRowId(row)));
  const someSelected =
    data.some((row) => selectedIds.includes(getRowId(row))) && !allVisibleSelected;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      if (data.length === 0) return;

      if (e.key === 'j') {
        setFocusedIndex((prev) => Math.min(data.length - 1, prev + 1));
      } else if (e.key === 'k') {
        setFocusedIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'Enter' && focusedIndex >= 0) {
        const target = data[focusedIndex];
        if (target && onRowClick) {
          onRowClick(target);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [data, focusedIndex, onRowClick]);

  const toggleAll = () => {
    if (!onSelectionChange) return;
    if (allVisibleSelected) {
      const visibleIds = new Set(data.map(getRowId));
      onSelectionChange(selectedIds.filter((id) => !visibleIds.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...data.map(getRowId)]);
      onSelectionChange(Array.from(merged));
    }
  };

  const toggleRow = (id: string) => {
    if (!onSelectionChange) return;
    if (selectedIds.includes(id)) {
      onSelectionChange(selectedIds.filter((item) => item !== id));
    } else {
      onSelectionChange([...selectedIds, id]);
    }
  };

  return (
    <div className="bg-white border border-[#F3E8EC] rounded-[12px] shadow-[0_1px_2px_rgba(43,21,31,0.04)] overflow-hidden">
      {(toolbarExtra || showColumnToggle) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#F3E8EC] bg-[#FEFCFD]">
          <div className="flex flex-wrap items-center gap-2 flex-1">{toolbarExtra}</div>
          {showColumnToggle && (
            <Popover
              align="end"
              trigger={
                <button
                  type="button"
                  className="h-9 px-3 rounded-[8px] border border-[#F3E8EC] bg-white text-[13px] font-medium text-[#5A3F4B] hover:border-[#E8D5DD] hover:text-[#2B151F] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Columns3 className="w-4 h-4" strokeWidth={1.5} />
                  <span>الأعمدة</span>
                </button>
              }
            >
              {() => (
                <div className="w-48 space-y-2">
                  <div className="text-[12px] font-bold text-[#2B151F] pb-1.5 border-b border-[#F3E8EC]">
                    إظهار أو إخفاء الأعمدة
                  </div>
                  {columns.map((col) => {
                    const visible = !hiddenCols.includes(col.key);
                    return (
                      <div key={col.key}>
                        <Checkbox
                          checked={visible}
                          label={col.header}
                          onChange={(checked) => {
                            if (checked) {
                              setHiddenCols((prev) => prev.filter((k) => k !== col.key));
                            } else if (visibleColumns.length > 1) {
                              setHiddenCols((prev) => [...prev, col.key]);
                            }
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </Popover>
          )}
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={6} columns={visibleColumns.length + (selectable ? 1 : 0)} />
      ) : error ? (
        <ErrorState onRetry={onRetry} />
      ) : data.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          actionLabel={emptyActionLabel}
          onAction={onEmptyAction}
        />
      ) : (
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full border-collapse text-start">
            <thead className="sticky top-0 z-10 bg-[#FFF9FA] border-b border-[#F3E8EC]">
              <tr>
                {selectable && (
                  <th className="w-12 px-4 py-3 text-start">
                    <Checkbox
                      checked={allVisibleSelected}
                      indeterminate={someSelected}
                      ariaLabel="تحديد جميع الصفوف"
                      onChange={toggleAll}
                    />
                  </th>
                )}
                {visibleColumns.map((col) => {
                  const isSorted = sortBy === col.key;
                  return (
                    <th
                      key={col.key}
                      style={{ width: col.width }}
                      className={cn(
                        'px-4 py-3 text-[12px] font-bold text-[#5A3F4B] whitespace-nowrap',
                        col.align === 'end' ? 'text-end' : col.align === 'center' ? 'text-center' : 'text-start'
                      )}
                    >
                      {col.sortable && onSortChange ? (
                        <button
                          type="button"
                          onClick={() => onSortChange(col.key)}
                          className="inline-flex items-center gap-1 hover:text-[#CF3A69] transition-colors cursor-pointer"
                        >
                          <span>{col.header}</span>
                          {isSorted &&
                            (sortDir === 'asc' ? (
                              <ArrowUp className="w-3.5 h-3.5 text-[#CF3A69]" />
                            ) : (
                              <ArrowDown className="w-3.5 h-3.5 text-[#CF3A69]" />
                            ))}
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3E8EC]">
              {data.map((row, idx) => {
                const rowId = getRowId(row);
                const selected = selectedIds.includes(rowId);
                const focused = idx === focusedIndex;
                return (
                  <tr
                    key={rowId}
                    onClick={() => onRowClick?.(row)}
                    className={cn(
                      'h-14 transition-colors duration-150',
                      onRowClick && 'cursor-pointer',
                      selected
                        ? 'bg-[#F4D4DE]/25'
                        : focused
                          ? 'bg-[#FFF9FA] ring-1 ring-inset ring-[#CF3A69]/30'
                          : 'hover:bg-[#FFF9FA]/80'
                    )}
                  >
                    {selectable && (
                      <td
                        className="px-4 py-3"
                        onClick={(e) => {
                          e.stopPropagation();
                        }}
                      >
                        <Checkbox
                          checked={selected}
                          ariaLabel={`تحديد الصف ${idx + 1}`}
                          onChange={() => toggleRow(rowId)}
                        />
                      </td>
                    )}
                    {visibleColumns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          'px-4 py-3 text-[14px] text-[#2B151F]',
                          col.align === 'end' ? 'text-end' : col.align === 'center' ? 'text-center' : 'text-start'
                        )}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {onPageChange && total !== undefined && !loading && !error && data.length > 0 && (
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
        />
      )}
    </div>
  );
}
