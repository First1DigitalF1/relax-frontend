import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatNumber } from '@/src/lib/formatters';
import { cn } from '@/src/lib/utils';

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  className?: string;
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  className,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  const pages: number[] = [];
  const windowStart = Math.max(1, page - 2);
  const windowEnd = Math.min(totalPages, windowStart + 4);
  for (let p = windowStart; p <= windowEnd; p += 1) {
    pages.push(p);
  }

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-4 px-4 py-3 border-t border-[#F3E8EC] bg-white text-[13px] text-[#5A3F4B]',
        className
      )}
    >
      <div className="flex items-center gap-4">
        <span className="tabular-nums">
          عرض {formatNumber(start)}-{formatNumber(end)} من {formatNumber(total)}
        </span>
        {onPageSizeChange && (
          <label className="inline-flex items-center gap-2 text-[12px] text-[#8E717D]">
            <span>لكل صفحة:</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-8 px-2 rounded-[6px] border border-[#F3E8EC] bg-white text-[#2B151F] text-[12px] font-medium focus:outline-none focus:border-[#CF3A69] tabular-nums cursor-pointer"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          aria-label="الصفحة السابقة"
          onClick={() => onPageChange(page - 1)}
          className="w-8 h-8 rounded-[8px] border border-[#F3E8EC] flex items-center justify-center text-[#5A3F4B] hover:border-[#CF3A69] hover:text-[#CF3A69] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            aria-current={p === page ? 'page' : undefined}
            className={cn(
              'w-8 h-8 rounded-[8px] text-[13px] font-medium tabular-nums transition-colors cursor-pointer',
              p === page
                ? 'bg-[#CF3A69] text-white shadow-[0_2px_8px_rgba(207,58,105,0.2)]'
                : 'border border-transparent text-[#5A3F4B] hover:bg-[#FFF9FA] hover:border-[#F3E8EC]'
            )}
          >
            {p}
          </button>
        ))}

        <button
          type="button"
          disabled={page >= totalPages}
          aria-label="الصفحة التالية"
          onClick={() => onPageChange(page + 1)}
          className="w-8 h-8 rounded-[8px] border border-[#F3E8EC] flex items-center justify-center text-[#5A3F4B] hover:border-[#CF3A69] hover:text-[#CF3A69] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
