import { useEffect, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '@/src/components/ui/Button';
import { cn } from '@/src/lib/utils';
import type { ModalSize } from '@/src/types/ui';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  size?: ModalSize;
  children: ReactNode;
  /** As a function it receives the same close attempt as Escape/✕ (asks before discarding unsaved changes). */
  footer?: ReactNode | ((attemptClose: () => void) => ReactNode);
  headerExtra?: ReactNode;
  hasUnsavedChanges?: boolean;
  unsavedMessage?: string;
  className?: string;
}

const sizeClasses: Record<ModalSize, string> = {
  sm: 'max-w-[420px]',
  md: 'max-w-[580px]',
  lg: 'max-w-[780px]',
  xl: 'max-w-[980px]',
  '2xl': 'max-w-[1140px]',
};

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  children,
  footer,
  headerExtra,
  hasUnsavedChanges = false,
  unsavedMessage = 'ستفقد ما أدخلته في هذا النموذج. هل تريد المتابعة؟',
  className,
}: ModalProps) {
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const attemptClose = () => {
    if (hasUnsavedChanges) {
      setConfirmDiscardOpen(true);
      return;
    }
    onClose();
  };

  useEffect(() => {
    if (!open) {
      setConfirmDiscardOpen(false);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        attemptClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  });

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={attemptClose}
            className="fixed inset-0 bg-[#2B151F]/50 backdrop-blur-[4px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 4 }}
            transition={{ duration: 0.25, ease: [0, 0, 0.2, 1] }}
            className={cn(
              'relative z-10 w-full bg-white rounded-[16px] border border-[#F3E8EC] shadow-[0_24px_48px_rgba(43,21,31,0.16)] flex flex-col max-h-[90vh] overflow-hidden',
              sizeClasses[size],
              className
            )}
          >
            {(title || headerExtra) && (
              <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#F3E8EC] bg-white shrink-0">
                <div className="min-w-0">
                  {title && <h2 className="text-[18px] font-bold text-[#2B151F] truncate">{title}</h2>}
                  {subtitle && <p className="text-[13px] text-[#8E717D] mt-0.5 truncate">{subtitle}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {headerExtra}
                  <button
                    type="button"
                    aria-label="إغلاق النافذة"
                    onClick={attemptClose}
                    className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#8E717D] hover:bg-[#FFF9FA] hover:text-[#2B151F] transition-colors cursor-pointer"
                  >
                    <X className="w-4.5 h-4.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto scrollbar-thin p-6">{children}</div>

            {footer && (
              <div className="px-6 py-4 border-t border-[#F3E8EC] bg-[#FEFCFD] flex items-center justify-end gap-3 shrink-0">
                {typeof footer === 'function' ? footer(attemptClose) : footer}
              </div>
            )}
          </motion.div>

          {confirmDiscardOpen && (
            <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-[#2B151F]/40 backdrop-blur-[2px]">
              <div className="w-full max-w-[380px] bg-white rounded-[14px] border border-[#F3E8EC] shadow-[0_24px_48px_rgba(43,21,31,0.2)] p-6">
                <h3 className="text-[17px] font-bold text-[#2B151F]">تأكيد</h3>
                <p className="mt-2 text-[14px] text-[#5A3F4B] leading-relaxed">{unsavedMessage}</p>
                <div className="mt-6 flex items-center justify-end gap-2.5">
                  <Button variant="secondary" size="sm" onClick={() => setConfirmDiscardOpen(false)}>
                    إلغاء
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      setConfirmDiscardOpen(false);
                      onClose();
                    }}
                  >
                    قبول
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </AnimatePresence>
  );
}
