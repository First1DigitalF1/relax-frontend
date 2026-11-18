import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Mail, MessageCircle, Smartphone } from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Modal } from '@/src/components/ui/Modal';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { Tabs } from '@/src/components/ui/Tabs';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import type { NotificationTemplate } from '@/src/types/domain';

export function AdminNotificationsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [category, setCategory] = useState('ALL');
  const [previewTemplate, setPreviewTemplate] = useState<NotificationTemplate | null>(null);

  const { data: templates = [], isLoading } = useQuery({
    queryKey: ['notification-templates'],
    queryFn: () => api.getNotifications(),
  });

  const toggleChannel = useMutation({
    mutationFn: (payload: { id: string; channel: 'whatsappEnabled' | 'smsEnabled' | 'emailEnabled' }) =>
      api.toggleNotificationChannel(payload.id, payload.channel),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['notification-templates'] });
      toast.success(`تم تحديث قناة التنبيه لـ «${updated.titleAr}»`);
    },
  });

  const filtered =
    category === 'ALL' ? templates : templates.filter((t) => t.category === category);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold text-[#2B151F]">إدارة الإشعارات</h1>
        <p className="text-[13px] text-[#5A3F4B] mt-0.5">
          تخصيص رسائل التأكيد والتذكير التلقائية عبر واتساب، الرسائل النصية، والبريد الإلكتروني
        </p>
      </div>

      <Tabs
        variant="pill"
        activeId={category}
        onChange={setCategory}
        items={[
          { id: 'ALL', label: 'الكل', count: templates.length },
          { id: 'BOOKINGS', label: 'الحجوزات' },
          { id: 'ORDERS', label: 'الطلبات والفواتير' },
          { id: 'REMINDERS', label: 'التذكيرات' },
          { id: 'MARKETING', label: 'الولاء والتسويق' },
        ]}
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-[12px]" />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead className="bg-[#FFF9FA] border-b border-[#F3E8EC]">
                <tr>
                  <th className="px-5 py-3.5 text-[12px] font-bold text-[#5A3F4B] text-start">الحدث / القالب</th>
                  <th className="px-4 py-3.5 text-[12px] font-bold text-[#5A3F4B] text-center">
                    <span className="inline-flex items-center gap-1.5">
                      <MessageCircle className="w-3.5 h-3.5 text-[#10B981]" />
                      واتساب
                    </span>
                  </th>
                  <th className="px-4 py-3.5 text-[12px] font-bold text-[#5A3F4B] text-center">
                    <span className="inline-flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-[#3B82F6]" />
                      SMS
                    </span>
                  </th>
                  <th className="px-4 py-3.5 text-[12px] font-bold text-[#5A3F4B] text-center">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-[#CF3A69]" />
                      البريد
                    </span>
                  </th>
                  <th className="px-4 py-3.5 text-[12px] font-bold text-[#5A3F4B] text-end">معاينة النص</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3E8EC]">
                {filtered.map((tpl) => (
                  <tr key={tpl.id} className="hover:bg-[#FFF9FA]/60">
                    <td className="px-5 py-4">
                      <div className="font-bold text-[14px] text-[#2B151F]">{tpl.titleAr}</div>
                      <div className="text-[12px] text-[#8E717D] mt-0.5">{tpl.descriptionAr}</div>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <div className="flex justify-center">
                        <Switch
                          size="sm"
                          checked={tpl.whatsappEnabled}
                          onChange={() =>
                            void toggleChannel.mutateAsync({ id: tpl.id, channel: 'whatsappEnabled' })
                          }
                        />
                      </div>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <div className="flex justify-center">
                        <Switch
                          size="sm"
                          checked={tpl.smsEnabled}
                          onChange={() =>
                            void toggleChannel.mutateAsync({ id: tpl.id, channel: 'smsEnabled' })
                          }
                        />
                      </div>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <div className="flex justify-center">
                        <Switch
                          size="sm"
                          checked={tpl.emailEnabled}
                          onChange={() =>
                            void toggleChannel.mutateAsync({ id: tpl.id, channel: 'emailEnabled' })
                          }
                        />
                      </div>
                    </td>
                    <td className="px-4 py-4 text-end">
                      <Button
                        size="sm"
                        variant="ghost"
                        iconStart={<Eye className="w-3.5 h-3.5" />}
                        onClick={() => setPreviewTemplate(tpl)}
                      >
                        عرض القالب
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(previewTemplate)}
        onClose={() => setPreviewTemplate(null)}
        title={previewTemplate?.titleAr}
        subtitle="معاينة نص الرسالة المرسلة للعميلة"
        size="sm"
        footer={
          <Button variant="secondary" onClick={() => setPreviewTemplate(null)}>
            إغلاق
          </Button>
        }
      >
        {previewTemplate && (
          <div className="space-y-4">
            <div className="p-4 rounded-[12px] bg-[#D1FAE5]/35 border border-[#A7F3D0] text-[14px] text-[#2B151F] leading-relaxed">
              {previewTemplate.templateText}
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant={previewTemplate.whatsappEnabled ? 'success' : 'neutral'}>
                واتساب: {previewTemplate.whatsappEnabled ? 'مفعّل' : 'معطّل'}
              </Badge>
              <Badge variant={previewTemplate.smsEnabled ? 'info' : 'neutral'}>
                SMS: {previewTemplate.smsEnabled ? 'مفعّل' : 'معطّل'}
              </Badge>
              <Badge variant={previewTemplate.emailEnabled ? 'rose' : 'neutral'}>
                البريد: {previewTemplate.emailEnabled ? 'مفعّل' : 'معطّل'}
              </Badge>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
