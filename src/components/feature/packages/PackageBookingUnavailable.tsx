import { Link } from 'react-router-dom';
import { Button } from '@/src/components/ui/Button';
import {
  PACKAGE_BOOKING_CONTACT_LABEL,
  PACKAGE_BOOKING_CONTACT_PATH,
  PACKAGE_BOOKING_UNAVAILABLE_LABEL,
} from '@/src/components/feature/packages/packages';
import { cn } from '@/src/lib/utils';

/** S4 (D3): disabled package booking button ("حجز الباقات قريباً") plus a link to the contact page. */
export function PackageBookingUnavailable({
  size = 'sm',
  fullWidth = false,
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center gap-1', fullWidth && 'w-full', className)}>
      <Button variant="primary" size={size} fullWidth={fullWidth} disabled title={PACKAGE_BOOKING_UNAVAILABLE_LABEL}>
        {PACKAGE_BOOKING_UNAVAILABLE_LABEL}
      </Button>
      <Link
        to={PACKAGE_BOOKING_CONTACT_PATH}
        className="text-[12px] font-medium text-[#CF3A69] underline underline-offset-2 hover:text-[#B02652]"
      >
        {PACKAGE_BOOKING_CONTACT_LABEL}
      </Link>
    </div>
  );
}
