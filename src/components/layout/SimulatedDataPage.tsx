import { useEffect, type ReactNode } from 'react';
import { FlaskConical } from 'lucide-react';
import { enterSimulatedPage } from '@/src/lib/http';

/** Shown on simulated (demo-data) pages and sections in Real API mode. */
export const SIMULATED_LABEL = 'بيانات تجريبية';
export const SIMULATED_NOTICE = 'هذه الصفحة تعرض بيانات توضيحية وليست مربوطة بالنظام بعد. لا يُحفظ أي تغيير فيها في النظام الحقيقي.';

/** A small "بيانات تجريبية" chip for a simulated section inside a real page. */
export function SimulatedBadge({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border border-[#E5B567] bg-[#FFF6E5] px-2 py-0.5 text-[11px] font-bold text-[#8A5A00] ${className}`}>
      <FlaskConical className="h-3 w-3" strokeWidth={2} aria-hidden />
      {SIMULATED_LABEL}
    </span>
  );
}

/**
 * Real API mode wrapper for admin pages that still read the localStorage demo data: a persistent banner says the data
 * is simulated, and while the page is open every write to the real backend is refused (http.ts), so nothing done
 * here can change real data. Real pages are never wrapped.
 */
export function SimulatedDataPage({ children }: { children: ReactNode }) {
  useEffect(() => enterSimulatedPage(), []);
  return (
    <div className="space-y-4">
      <div role="status" className="sticky top-0 z-20 flex flex-wrap items-center gap-2 rounded-[10px] border border-[#E5B567] bg-[#FFF6E5] px-4 py-2.5 text-[13px] text-[#6B4600] shadow-sm">
        <SimulatedBadge />
        <span>{SIMULATED_NOTICE}</span>
      </div>
      {children}
    </div>
  );
}
