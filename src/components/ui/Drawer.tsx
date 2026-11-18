import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/src/lib/utils';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  side?: 'start' | 'end' | 'bottom';
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
  footer?: ReactNode;
}

const widthMap = {
  sm: 'max-w-[380px]',
  md: 'max-w-[500px]',
  lg: 'max-w-[680px]',
};

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  side = 'end',
  size = 'md',
  children,
  footer,
}: DrawerProps) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const isBottom = side === 'bottom';
  const initialTransform = isBottom ? { y: '100%' } : side === 'end' ? { x: '-100%' } : { x: '100%' };

  return (
    <AnimatePresence>
      {open && (
        <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 flex">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#2B151F]/45 backdrop-blur-[3px]"
          />

          <motion.div
            initial={initialTransform}
            animate={{ x: 0, y: 0 }}
            exit={initialTransform}
            transition={{ duration: 0.28, ease: [0, 0, 0.2, 1] }}
            className={cn(
              'relative z-10 bg-white border-[#F3E8EC] shadow-[0_24px_48px_rgba(43,21,31,0.16)] flex flex-col',
              isBottom
                ? 'mt-auto w-full max-h-[85vh] rounded-t-[20px] border-t'
                : cn(
                    'h-full w-full',
                    widthMap[size],
                    side === 'end' ? 'ms-auto border-s' : 'me-auto border-e'
                  )
            )}
          >
            <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#F3E8EC] shrink-0">
              <div className="min-w-0">
                {title && <h2 className="text-[18px] font-bold text-[#2B151F] truncate">{title}</h2>}
                {subtitle && <p className="text-[13px] text-[#8E717D] mt-0.5 truncate">{subtitle}</p>}
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={onClose}
                className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#8E717D] hover:bg-[#FFF9FA] hover:text-[#2B151F] transition-colors cursor-pointer"
              >
                <X className="w-4.5 h-4.5" strokeWidth={1.75} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto scrollbar-thin p-6">{children}</div>
            {footer && (
              <div className="px-6 py-4 border-t border-[#F3E8EC] bg-[#FEFCFD] shrink-0">{footer}</div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
