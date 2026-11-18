import { format, parseISO } from 'date-fns';
import { arSA } from 'date-fns/locale';

export function formatCurrency(amount: number, showDecimals = true): string {
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(amount);
  return `${formatted} ر.س`;
}

export function formatCurrencySAR(amount: number): string {
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return `SAR ${formatted}`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

export function formatArabicDate(dateStr: string): string {
  try {
    const parsed = parseISO(dateStr);
    return format(parsed, 'd MMMM yyyy', { locale: arSA });
  } catch {
    return dateStr;
  }
}

export function formatShortDate(dateStr: string): string {
  try {
    const parsed = parseISO(dateStr);
    return format(parsed, 'yyyy-MM-dd');
  } catch {
    return dateStr;
  }
}

export function formatTime12h(time24: string): string {
  const parts = time24.split(':');
  const hourStr = parts[0] ?? '12';
  const minStr = parts[1] ?? '00';
  const hourNum = Number.parseInt(hourStr, 10);
  if (Number.isNaN(hourNum)) {
    return time24;
  }
  const period = hourNum >= 12 ? 'م' : 'ص';
  const displayHour = hourNum % 12 === 0 ? 12 : hourNum % 12;
  return `${String(displayHour).padStart(2, '0')}:${minStr} ${period}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} دقيقة`;
  }
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) {
    return hours === 1 ? 'ساعة واحدة' : `${hours} ساعات`;
  }
  return `${hours} س ${rem} د`;
}

export function formatSaudiPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('966')) {
    return `+${digits}`;
  }
  if (digits.startsWith('05')) {
    return `+966${digits.slice(1)}`;
  }
  return phone;
}
