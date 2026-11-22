import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { ErrorState } from '@/src/components/ui/ErrorState';
import { useToast } from '@/src/hooks/useToast';
import { USE_REAL_API } from '@/src/lib/http';
import { customerNotificationsApi } from '@/src/lib/realApi';
import { useAuthStore } from '@/src/stores/authStore';

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
const fmt = (iso: string) =>
  new Intl.DateTimeFormat('ar-SA-u-nu-latn', { timeZone: 'Asia/Riyadh', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

/**
 * P7: the signed-in customer's booking and payment notifications (GET /me/customer-notifications).
 * Renders only with the real API and a real customer session (token); mock mode and mock logins show nothing.
 */
export function CustomerNotificationsCard() {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.accessToken);
  if (!showCustomerNotifications(user?.role, token)) return null;
  return <CustomerNotificationsList />;
}

/** Real API + a real customer session (token) only. */
export function showCustomerNotifications(role: string | undefined, token: string | null): boolean {
  return USE_REAL_API && role === 'CLIENT' && Boolean(token);
}

export function CustomerNotificationsList() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['customer-notifications'], queryFn: customerNotificationsApi.list });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['customer-notifications'] });
  const markRead = useMutation({ mutationFn: customerNotificationsApi.markRead, onSuccess: refresh, onError: (e) => toast.error('تعذر التحديث', errorText(e)) });
  const markAll = useMutation({ mutationFn: customerNotificationsApi.markAllRead, onSuccess: refresh, onError: (e) => toast.error('تعذر التحديث', errorText(e)) });
  const unread = (query.data ?? []).filter((n) => !n.read).length;

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[16px] font-bold text-[#2B151F] flex items-center gap-2">
          <Bell className="w-4 h-4" /> الإشعارات {unread > 0 && <Badge variant="rose">{unread}</Badge>}
        </h2>
        {unread > 0 && <Button variant="link" size="sm" loading={markAll.isPending} onClick={() => markAll.mutate()}>تعليم الكل كمقروء</Button>}
      </div>
      {query.isLoading ? (
        <p className="text-[13px] text-[#8E717D]">جارٍ التحميل…</p>
      ) : query.isError ? (
        <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
      ) : (query.data ?? []).length === 0 ? (
        <p className="text-[13px] text-[#8E717D]">لا توجد إشعارات بعد. ستصلك هنا تحديثات حجوزاتك ومدفوعاتك.</p>
      ) : (
        <ul className="space-y-2">
          {query.data!.map((n) => (
            <li key={n.id} className={`rounded-[8px] p-3 border ${n.read ? 'border-[#F3E8EC]' : 'border-[#F4D4DE] bg-[#FDF7F9]'}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-[13px] text-[#2B151F]">{n.titleAr}</div>
                  <div className="text-[13px] text-[#5A3F4B]">{n.bodyAr}</div>
                  <div className="text-[11px] text-[#8E717D]">{fmt(n.createdAt)}</div>
                </div>
                {!n.read && <Button variant="link" size="sm" onClick={() => markRead.mutate(n.id)}>مقروء</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
