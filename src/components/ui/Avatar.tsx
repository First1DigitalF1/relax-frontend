import { User } from 'lucide-react';
import { cn, getInitials } from '@/src/lib/utils';

interface AvatarProps {
  name?: string;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizes = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-[12px]',
  md: 'w-10 h-10 text-[13px]',
  lg: 'w-12 h-12 text-[15px]',
  xl: 'w-16 h-16 text-[18px]',
};

export function Avatar({ name, src, size = 'md', className }: AvatarProps) {
  if (src) {
    return (
      <img
        src={src}
        alt={name ?? 'صورة المستخدم'}
        referrerPolicy="no-referrer"
        className={cn('rounded-full object-cover border border-[#F3E8EC] shrink-0', sizes[size], className)}
      />
    );
  }

  return (
    <span
      aria-label={name}
      className={cn(
        'inline-flex items-center justify-center rounded-full bg-[#F4D4DE] text-[#B02652] font-bold shrink-0 select-none',
        sizes[size],
        className
      )}
    >
      {name ? getInitials(name) : <User className="w-4 h-4" strokeWidth={1.5} />}
    </span>
  );
}
