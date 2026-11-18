import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Lightbulb,
  Plus,
  Search,
  Sparkles,
  ThumbsUp,
  Wrench,
  Zap,
} from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatNumber } from '@/src/lib/formatters';
import { cn } from '@/src/lib/utils';
import type { ChangelogCategory } from '@/src/types/domain';

const CATEGORY_META: Record<
  ChangelogCategory,
  { label: string; variant: 'rose' | 'info' | 'success' }
> = {
  FEATURE: { label: 'ميزة جديدة', variant: 'rose' },
  IMPROVEMENT: { label: 'تحسين أداء', variant: 'info' },
  FIX: { label: 'إصلاح تقني', variant: 'success' },
};

export function AdminChangelogPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ChangelogCategory>('ALL');
  const [search, setSearch] = useState('');
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [sugTitle, setSugTitle] = useState('');
  const [sugDetails, setSugDetails] = useState('');

  const changelogQuery = useQuery({
    queryKey: ['changelog-hub'],
    queryFn: api.getChangelogHub,
  });

  const submitSugMut = useMutation({
    mutationFn: api.submitFeatureSuggestion,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['changelog-hub'] });
      setSuggestOpen(false);
      setSugTitle('');
      setSugDetails('');
      toast.success('شكراً لكِ! تم إرسال اقتراحك لفريق تطوير المنصة');
    },
  });

  const voteMut = useMutation({
    mutationFn: api.upvoteFeatureSuggestion,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['changelog-hub'] });
      toast.success('تم تسجيل تصويتك على الميزة المقترحة');
    },
  });

  const entries = changelogQuery.data?.entries ?? [];
  const suggestions = changelogQuery.data?.suggestions ?? [];

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (categoryFilter !== 'ALL' && entry.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.version.toLowerCase().includes(q)
      );
    });
  }, [entries, categoryFilter, search]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">آخر التحديثات (Changelog)</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            سجل الإطلاقات والميزات الجديدة والتحسينات المستمرة على منصة ليتس ريلاكس
          </p>
        </div>
        <Button iconStart={<Plus className="w-4 h-4" />} onClick={() => setSuggestOpen(true)}>
          اقتراح ميزة جديدة
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'ALL', label: 'جميع التحديثات' },
              { id: 'FEATURE', label: 'ميزات جديدة' },
              { id: 'IMPROVEMENT', label: 'تحسينات' },
              { id: 'FIX', label: 'إصلاحات' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCategoryFilter(f.id)}
              className={cn(
                'px-3.5 py-1.5 rounded-[8px] text-[13px] font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                categoryFilter === f.id
                  ? 'bg-[#CF3A69] text-white border-[#CF3A69]'
                  : 'bg-white text-[#5A3F4B] border-[#F3E8EC] hover:border-[#E8D5DD]'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-[270px]">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم الإصدار أو اسم الميزة..."
            iconStart={<Search className="w-4 h-4" />}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Release Timeline Left */}
        <div className="lg:col-span-8 space-y-4">
          {changelogQuery.isLoading ? (
            [1, 2, 3].map((i) => <Skeleton key={i} className="h-[160px] rounded-[14px]" />)
          ) : filteredEntries.length === 0 ? (
            <Card className="p-10 text-center">
              <Sparkles className="w-8 h-8 text-[#CF3A69] mx-auto mb-2" />
              <p className="text-[14px] text-[#5A3F4B]">لا توجد تحديثات مطابقة لبحثك.</p>
            </Card>
          ) : (
            filteredEntries.map((entry) => {
              const meta = CATEGORY_META[entry.category];
              return (
                <Card key={entry.id} className="p-6 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[12.5px] text-[#8E717D] tabular-nums">
                      <span className="font-bold text-[#CF3A69]" dir="ltr">
                        {entry.version}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{entry.date}</span>
                    </div>
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                  </div>

                  <h2 className="text-[17px] font-bold text-[#2B151F]">{entry.title}</h2>
                  <p className="text-[13.5px] text-[#5A3F4B] leading-relaxed">{entry.summary}</p>

                  <ul className="pt-2 border-t border-[#F3E8EC] space-y-2">
                    {entry.highlights.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-[13px] text-[#2B151F]"
                      >
                        {entry.category === 'FEATURE' ? (
                          <Zap className="w-4 h-4 text-[#CF3A69] shrink-0 mt-0.5" />
                        ) : entry.category === 'FIX' ? (
                          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                        ) : (
                          <Wrench className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                        )}
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              );
            })
          )}
        </div>

        {/* Feature Requests & Voting Right */}
        <Card className="lg:col-span-4 p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#F3E8EC]">
            <Lightbulb className="w-5 h-5 text-[#CF3A69]" />
            <div>
              <h2 className="text-[15.5px] font-bold text-[#2B151F]">خارطة الطريق والاقتراحات</h2>
              <p className="text-[12px] text-[#8E717D]">صوّتي للميزات القادمة أو اقترحي إضافة جديدة</p>
            </div>
          </div>

          <div className="space-y-3">
            {suggestions.map((sug) => (
              <div
                key={sug.id}
                className="p-3.5 rounded-[12px] bg-[#FFF9FA] border border-[#F3E8EC] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[13.5px] font-bold text-[#2B151F] leading-snug">
                    {sug.title}
                  </h3>
                  <Badge variant={sug.status === 'PLANNED' ? 'info' : 'neutral'}>
                    {sug.status === 'PLANNED' ? 'مخطط لها' : 'قيد الدراسة'}
                  </Badge>
                </div>
                <p className="text-[12px] text-[#5A3F4B] leading-relaxed">{sug.details}</p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-[#8E717D] tabular-nums">{sug.createdAt}</span>
                  <Button
                    size="sm"
                    variant="secondary"
                    iconStart={<ThumbsUp className="w-3.5 h-3.5 text-[#CF3A69]" />}
                    onClick={() => voteMut.mutate(sug.id)}
                  >
                    تأييد ({formatNumber(sug.votes)})
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Suggest Feature Modal */}
      <Modal
        open={suggestOpen}
        onClose={() => setSuggestOpen(false)}
        title="اقتراح ميزة جديدة للمنصة"
        subtitle="شاركينا الفكرة التي تساعد فريقك على خدمة الضيفات بشكل أسرع"
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSuggestOpen(false)}>
              إلغاء
            </Button>
            <Button
              loading={submitSugMut.isPending}
              onClick={() => {
                if (!sugTitle.trim()) {
                  toast.error('يرجى كتابة عنوان الميزة المقترحة');
                  return;
                }
                submitSugMut.mutate({ title: sugTitle, details: sugDetails });
              }}
            >
              إرسال الاقتراح
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="عنوان الميزة"
            requiredMark
            value={sugTitle}
            onChange={(e) => setSugTitle(e.target.value)}
            placeholder="مثال: ربط نقاط الولاء ببطاقات الهدايا تلقائياً"
          />
          <Textarea
            label="شرح الفائدة وسيناريو الاستخدام"
            rows={4}
            value={sugDetails}
            onChange={(e) => setSugDetails(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
