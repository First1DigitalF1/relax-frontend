import { useEffect, useState } from 'react';
import { Spinner } from '@/src/components/ui/Spinner';
import { LOADING_PROVERBS } from '@/src/lib/constants';
import { cn } from '@/src/lib/utils';

interface LoadingStateProps {
  title?: string;
  showPoetry?: boolean;
  className?: string;
}

export function LoadingState({
  title = 'جاري التحميل...',
  showPoetry = true,
  className,
}: LoadingStateProps) {
  const [proverbIndex, setProverbIndex] = useState(0);

  useEffect(() => {
    if (!showPoetry) return;
    const interval = setInterval(() => {
      setProverbIndex((i) => (i + 1) % LOADING_PROVERBS.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [showPoetry]);

  return (
    <div className={cn('flex flex-col items-center justify-center py-12 px-6 text-center', className)}>
      <Spinner size="lg" />
      <p className="mt-4 text-[15px] font-bold text-[#2B151F]">{title}</p>
      {showPoetry && (
        <p
          key={proverbIndex}
          className="mt-2 text-[13px] text-[#8E717D] transition-opacity duration-300"
        >
          «{LOADING_PROVERBS[proverbIndex]}»
        </p>
      )}
    </div>
  );
}
