import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Send } from 'lucide-react';
import { Avatar } from '@/src/components/ui/Avatar';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';

const CHANNEL_LABEL: Record<'WHATSAPP' | 'INSTAGRAM' | 'WEBCHAT', string> = {
  WHATSAPP: 'واتساب',
  INSTAGRAM: 'إنستغرام',
  WEBCHAT: 'المتجر',
};

export function AdminInboxPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string>('');
  const [reply, setReply] = useState('');

  const { data: conversations = [], isLoading } = useQuery({
    queryKey: ['inbox'],
    queryFn: () => api.getInbox(),
  });

  const activeConv =
    conversations.find((c) => c.id === selectedId) ?? conversations[0];

  const sendReply = useMutation({
    mutationFn: (payload: { id: string; text: string }) => api.sendInboxReply(payload.id, payload.text),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['inbox'] });
      setReply('');
      toast.success('تم إرسال الرد بنجاح');
    },
  });

  const handleSend = () => {
    if (!activeConv || !reply.trim()) return;
    void sendReply.mutateAsync({ id: activeConv.id, text: reply.trim() });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold text-[#2B151F]">صندوق الوارد الموحد</h1>
        <p className="text-[13px] text-[#5A3F4B] mt-0.5">
          استقبال والرد على محادثات العميلات عبر واتساب، إنستغرام، ومحادثة المتجر في مكان واحد
        </p>
      </div>

      {isLoading ? (
        <Skeleton className="h-[520px] w-full rounded-[14px]" />
      ) : (
        <Card padding="none" className="grid grid-cols-1 lg:grid-cols-12 min-h-[540px] overflow-hidden">
          {/* Conversation list */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-e border-[#F3E8EC] divide-y divide-[#F3E8EC] bg-[#FEFCFD]">
            {conversations.map((conv) => {
              const selected = activeConv?.id === conv.id;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedId(conv.id)}
                  className={`w-full p-4 text-start flex items-start gap-3 transition-colors cursor-pointer ${
                    selected ? 'bg-[#F4D4DE]/35' : 'hover:bg-[#FFF9FA]'
                  }`}
                >
                  <Avatar name={conv.clientName} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[14px] text-[#2B151F] truncate">
                        {conv.clientName}
                      </span>
                      <span className="text-[11px] text-[#8E717D] shrink-0">{conv.lastTimestamp}</span>
                    </div>
                    <p className="text-[12px] text-[#5A3F4B] truncate mt-0.5">{conv.lastMessage}</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <Badge variant="neutral">{CHANNEL_LABEL[conv.channel]}</Badge>
                      {conv.unreadCount > 0 && (
                        <span className="w-5 h-5 rounded-full bg-[#CF3A69] text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Thread */}
          {activeConv ? (
            <div className="lg:col-span-8 flex flex-col justify-between bg-white">
              <div className="px-5 py-4 border-b border-[#F3E8EC] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar name={activeConv.clientName} size="sm" />
                  <div>
                    <div className="font-bold text-[15px] text-[#2B151F]">{activeConv.clientName}</div>
                    <div dir="ltr" className="text-[12px] text-[#8E717D] tabular-nums">
                      {activeConv.clientPhone}
                    </div>
                  </div>
                </div>
                <Badge variant="rose">
                  <MessageCircle className="w-3.5 h-3.5" />
                  {CHANNEL_LABEL[activeConv.channel]}
                </Badge>
              </div>

              <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[380px] bg-[#FFF9FA]/40">
                {activeConv.messages.map((msg) => {
                  const isAgent = msg.sender === 'AGENT';
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isAgent ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-[14px] px-4 py-2.5 text-[13.5px] leading-relaxed ${
                          isAgent
                            ? 'bg-[#2B151F] text-white rounded-es-[4px]'
                            : 'bg-white border border-[#F3E8EC] text-[#2B151F] rounded-ee-[4px]'
                        }`}
                      >
                        <p>{msg.text}</p>
                        <div
                          className={`text-[10px] mt-1 tabular-nums ${
                            isAgent ? 'text-white/70' : 'text-[#8E717D]'
                          }`}
                        >
                          {msg.timestamp}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-4 border-t border-[#F3E8EC] bg-white flex items-center gap-2.5">
                <Input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="اكتبي ردك للعميلة هنا..."
                  containerClassName="flex-1"
                />
                <Button
                  variant="primary"
                  loading={sendReply.isPending}
                  iconStart={<Send className="w-4 h-4" />}
                  onClick={handleSend}
                >
                  إرسال
                </Button>
              </div>
            </div>
          ) : null}
        </Card>
      )}
    </div>
  );
}
