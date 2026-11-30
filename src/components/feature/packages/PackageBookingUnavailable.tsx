import { Link } from 'react-router-dom';
import { Button } from '@/src/components/ui/Button';
import {
  PACKAGE_BOOKING_CONTACT_LABEL,
  PACKAGE_BOOKING_CONTACT_PATH,
  PACKAGE_BOOKING_UNAVAILABLE_LABEL,
} from '@/src/components/feature/packages/packages';
import { USE_REAL_API } from '@/src/lib/http';
import { cn } from '@/src/lib/utils';

/** Slice 2: label of the real package booking button (one visit at the package price). */
export const PACKAGE_BOOK_LABEL = 'احجزي الباقة';

/** Booking page link with the package preselected. */
export const packageBookingPath = (packageId: string) => `/booking?package=${encodeURIComponent(packageId)}`;

/**
 * Package booking button. Real API mode (slice 2): packages are booked for real, so this links to the booking page
 * with the package selected. Mock mode keeps S4 (D3): a disabled "حجز الباقات قريباً" plus a link to the contact page.
 */
export function PackageBookingUnavailable({
  size = 'sm',
  fullWidth = false,
  className,
  packageId,
}: {
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  className?: string;
  packageId?: string;
}) {
  if (USE_REAL_API && packageId) {
    return (
      <Link to={packageBookingPath(packageId)} className={cn(fullWidth && 'w-full', className)}>
        <Button variant="primary" size={size} fullWidth={fullWidth}>{PACKAGE_BOOK_LABEL}</Button>
      </Link>
    );
  }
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
