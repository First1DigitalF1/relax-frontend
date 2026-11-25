import { Star } from 'lucide-react';
import { cn } from '@/src/lib/utils';

/** Read-only stars (1–5) with an accessible label. */
export function ReviewStars({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'md' }) {
  const cls = size === 'md' ? 'w-5 h-5' : 'w-3.5 h-3.5';
  return (
    <span className="inline-flex items-center gap-0.5 text-[#F59E0B]" role="img" aria-label={`${rating} من 5 نجوم`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} aria-hidden="true" className={cn(cls, n <= rating ? 'fill-current' : 'text-[#E8D5DD]')} />
      ))}
    </span>
  );
}

/** Required 1–5 star input (radio group semantics; keyboard via Tab + Enter/Space). */
export function StarRatingInput({ value, onChange, label = 'التقييم' }: { value: number; onChange: (v: number) => void; label?: string }) {
  return (
    <div className="space-y-1.5">
      <span className="block text-[13px] font-bold text-[#2B151F]">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} من 5`}
            onClick={() => onChange(n)}
            className="p-1 rounded-md text-[#F59E0B] hover:bg-[#FDF7F9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#CF3A69]"
          >
            <Star aria-hidden="true" className={cn('w-7 h-7', n <= value ? 'fill-current' : 'text-[#E8D5DD]')} />
          </button>
        ))}
      </div>
    </div>
  );
}
