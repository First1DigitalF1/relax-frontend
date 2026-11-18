import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Circle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/src/components/ui/Badge';
import { Card } from '@/src/components/ui/Card';
import { Progress } from '@/src/components/ui/Progress';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';

const GROUP_LABELS: Record<'BASIC' | 'RECOMMENDED' | 'OPTIONAL', string> = {
  BASIC: 'الخطوات الأساسية للإطلاق',
  RECOMMENDED: 'خطوات موصى بها لنمو المبيعات',
  OPTIONAL: 'تخصيصات اختيارية',
};

export function AdminOnboardingPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['onboarding'],
    queryFn: () => api.getOnboarding(),
  });

  const toggleTask = useMutation({
    mutationFn: (id: string) => api.toggleOnboarding(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['onboarding'] });
      toast.success('تم تحديث حالة خطوة الإعداد');
    },
  });

  const completedCount = tasks.filter((t) => t.completed).length;
  const percent = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-[28px] font-bold text-[#2B151F]">إعداد الحساب وجاهزية المتجر</h1>
        <p className="text-[13px] text-[#5A3F4B] mt-0.5">
          أكملي الخطوات التالية لضمان تجربة حجز مثالية ومتكاملة لعميلات ليتس ريلاكس
        </p>
      </div>

      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[16px] font-bold text-[#2B151F]">نسبة اكتمال الإعداد</div>
            <div className="text-[12px] text-[#8E717D] tabular-nums">
              أنجزتِ {completedCount} من أصل {tasks.length} خطوات
            </div>
          </div>
          <span className="text-[24px] font-bold text-[#CF3A69] tabular-nums">{percent}%</span>
        </div>
        <Progress value={percent} />
      </Card>

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-[12px]" />
      ) : (
        (['BASIC', 'RECOMMENDED', 'OPTIONAL'] as const).map((group) => {
          const groupTasks = tasks.filter((t) => t.group === group);
          if (groupTasks.length === 0) return null;
          return (
            <div key={group} className="space-y-3">
              <h2 className="text-[16px] font-bold text-[#2B151F]">{GROUP_LABELS[group]}</h2>
              <div className="space-y-2.5">
                {groupTasks.map((task) => (
                  <Card
                    key={task.id}
                    padding="compact"
                    className="flex flex-wrap items-center justify-between gap-4"
                  >
                    <button
                      type="button"
                      onClick={() => void toggleTask.mutateAsync(task.id)}
                      className="flex items-start gap-3 text-start flex-1 min-w-0 cursor-pointer"
                    >
                      {task.completed ? (
                        <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-5 h-5 text-[#B5A0A8] shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[14px] font-bold ${
                              task.completed ? 'text-[#8E717D] line-through' : 'text-[#2B151F]'
                            }`}
                          >
                            {task.titleAr}
                          </span>
                          {task.badge && <Badge variant="rose">{task.badge}</Badge>}
                        </div>
                        <p className="text-[12px] text-[#8E717D] mt-0.5">{task.descriptionAr}</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate(task.link)}
                      className="inline-flex items-center gap-1 text-[13px] font-bold text-[#CF3A69] hover:underline cursor-pointer shrink-0"
                    >
                      <span>انتقال</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                  </Card>
                ))}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
