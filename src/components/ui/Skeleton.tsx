import { cn } from '@/src/lib/utils';

interface SkeletonProps {
  className?: string;
  rounded?: 'sm' | 'md' | 'lg' | 'full';
}

const roundedMap = {
  sm: 'rounded-[6px]',
  md: 'rounded-[8px]',
  lg: 'rounded-[12px]',
  full: 'rounded-full',
};

export function Skeleton({ className, rounded = 'md' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-pulse bg-gradient-to-l from-[#F3E8EC] via-[#FFF9FA] to-[#F3E8EC] bg-[length:200%_100%]',
        roundedMap[rounded],
        className
      )}
    />
  );
}

export function TableSkeleton({ rows = 5, columns = 6 }: { rows?: number; columns?: number }) {
  return (
    <div className="w-full divide-y divide-[#F3E8EC]">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="flex items-center gap-4 px-4 py-3.5">
          {Array.from({ length: columns }).map((__, cIdx) => (
            <Skeleton
              key={cIdx}
              className={cn('h-4', cIdx === 0 ? 'w-20' : cIdx === 1 ? 'w-36' : 'flex-1')}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
