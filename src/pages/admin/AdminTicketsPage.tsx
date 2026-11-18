import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Headphones, MessageSquare } from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Modal } from '@/src/components/ui/Modal';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Tabs } from '@/src/components/ui/Tabs';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import type { SupportTicket } from '@/src/types/domain';

const PRIORITY_META: Record<SupportTicket['priority'], { label: string; variant: 'neutral' | 'warning' | 'danger' }> = {
  LOW: { label: 'منخفضة', variant: 'neutral' },
  MEDIUM: { label: 'متوسطة', variant: 'warning' },
  HIGH: { label: 'عاجلة', variant: 'danger' },
};

const STATUS_META: Record<SupportTicket['status'], { label: string; variant: 'warning' | 'info' | 'success' }> = {
  OPEN: { label: 'مفتوحة', variant: 'warning' },
  IN_PROGRESS: { label: 'قيد المتابعة', variant: 'info' },
  RESOLVED: { label: 'تم الحل', variant: 'success' },
};

export function AdminTicketsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['tickets'],
    queryFn: () => api.getTickets(),
  });

  const updateStatus = useMutation({
    mutationFn: (payload: { id: string; status: SupportTicket['status'] }) =>
      api.updateTicketStatus(payload.id, payload.status),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['tickets'] });
      setSelectedTicket(updated);
      toast.success(`تم تحديث التذكرة ${updated.ticketNumber}`);
    },
  });

  const filtered =
    statusFilter === 'ALL' ? tickets : tickets.filter((t) => t.status === statusFilter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold text-[#2B151F]">التذاكر والدعم</h1>
        <p className="text-[13px] text-[#5A3F4B] mt-0.5">
          متابعة استفسارات وشكاوى العميلات وضمان إغلاقها بأعلى مستوى من العناية
        </p>
      </div>

      <Tabs
        variant="pill"
        activeId={statusFilter}
        onChange={setStatusFilter}
        items={[
          { id: 'ALL', label: 'الكل', count: tickets.length },
          { id: 'OPEN', label: 'مفتوحة', count: tickets.filter((t) => t.status === 'OPEN').length },
          { id: 'IN_PROGRESS', label: 'قيد المتابعة', count: tickets.filter((t) => t.status === 'IN_PROGRESS').length },
          { id: 'RESOLVED', label: 'تم الحل', count: tickets.filter((t) => t.status === 'RESOLVED').length },
        ]}
      />

      {isLoading ? (
        <Skeleton className="h-56 w-full rounded-[12px]" />
      ) : (
        <div className="space-y-3">
          {filtered.map((ticket) => (
            <Card
              key={ticket.id}
              variant="action"
              onClick={() => setSelectedTicket(ticket)}
              className="flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-[10px] bg-[#F4D4DE]/55 text-[#CF3A69] flex items-center justify-center shrink-0">
                  <Headphones className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-bold text-[#CF3A69] tabular-nums">
                      {ticket.ticketNumber}
                    </span>
                    <span className="text-[15px] font-bold text-[#2B151F]">{ticket.subject}</span>
                  </div>
                  <div className="text-[12px] text-[#8E717D] mt-0.5">
                    {ticket.clientName} · <span dir="ltr">{ticket.clientPhone}</span> · المسؤولة: {ticket.assignee}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <Badge variant={PRIORITY_META[ticket.priority].variant}>
                  أولوية {PRIORITY_META[ticket.priority].label}
                </Badge>
                <Badge variant={STATUS_META[ticket.status].variant}>
                  {STATUS_META[ticket.status].label}
                </Badge>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
        title={selectedTicket ? `${selectedTicket.ticketNumber} — ${selectedTicket.subject}` : undefined}
        subtitle={selectedTicket ? `${selectedTicket.clientName} · ${selectedTicket.createdAt}` : undefined}
        size="md"
        footer={
          selectedTicket && (
            <>
              <Button variant="secondary" onClick={() => setSelectedTicket(null)}>
                إغلاق
              </Button>
              {selectedTicket.status !== 'RESOLVED' && (
                <Button
                  variant="primary"
                  iconStart={<CheckCircle2 className="w-4 h-4" />}
                  loading={updateStatus.isPending}
                  onClick={() =>
                    void updateStatus.mutateAsync({ id: selectedTicket.id, status: 'RESOLVED' })
                  }
                >
                  تحديد كـ تم الحل
                </Button>
              )}
            </>
          )
        }
      >
        {selectedTicket && (
          <div className="space-y-4">
            <div className="p-4 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-2">
              <div className="flex items-center gap-2 text-[13px] font-bold text-[#2B151F]">
                <MessageSquare className="w-4 h-4 text-[#CF3A69]" />
                <span>آخر تحديث من الفريق</span>
              </div>
              <p className="text-[14px] text-[#5A3F4B] leading-relaxed">{selectedTicket.lastReply}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-medium text-[#5A3F4B]">تغيير الحالة:</span>
              {(['OPEN', 'IN_PROGRESS', 'RESOLVED'] as const).map((st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={selectedTicket.status === st ? 'primary' : 'secondary'}
                  onClick={() => void updateStatus.mutateAsync({ id: selectedTicket.id, status: st })}
                >
                  {STATUS_META[st].label}
                </Button>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
