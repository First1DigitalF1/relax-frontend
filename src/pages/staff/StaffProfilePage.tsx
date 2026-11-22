import { Award, ArrowRight, Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '@/src/components/ui/Avatar';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { useAuth } from '@/src/hooks/useAuth';
import { formatCurrency } from '@/src/lib/formatters';
import { RealStaffHome } from '@/src/components/feature/staff/RealStaffHome';
import { USE_REAL_API } from '@/src/lib/http';

export function StaffProfilePage() {
  return USE_REAL_API ? <RealStaffHome section="profile" /> : <MockStaffProfilePage />;
}

function MockStaffProfilePage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <div className="max-w-[820px] mx-auto px-4 py-10 space-y-6">
      <Button variant="ghost" size="sm" iconStart={<ArrowRight className="w-4 h-4" />} onClick={() => navigate('/staff')}>
        العودة لجدولي
      </Button>

      <Card variant="feature" className="space-y-6">
        <div className="flex flex-wrap items-center gap-4 pb-6 border-b border-[#F3E8EC]">
          <Avatar name={user?.name ?? 'مريم صالح'} size="xl" />
          <div className="space-y-1">
            <h1 className="text-[24px] font-bold text-[#2B151F]">{user?.name ?? 'مريم صالح'}</h1>
            <div className="text-[14px] text-[#5A3F4B]">{user?.specialty ?? 'أخصائية الحمام المغربي والعناية الملكية'}</div>
            <div className="flex items-center gap-2 pt-1">
              <Badge variant="success">متاحة للعمل</Badge>
              <span className="inline-flex items-center gap-1 text-[13px] font-bold text-[#2B151F] tabular-nums">
                <Star className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B]" />
                {user?.rating ?? 4.95}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC]">
            <div className="text-[12px] text-[#8E717D]">نسبة العمولة</div>
            <div className="text-[20px] font-bold text-[#CF3A69] tabular-nums mt-1">{user?.commissionRate ?? 30}%</div>
          </div>
          <div className="p-4 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC]">
            <div className="text-[12px] text-[#8E717D]">الجلسات المكتملة</div>
            <div className="text-[20px] font-bold text-[#2B151F] tabular-nums mt-1">412</div>
          </div>
          <div className="p-4 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC]">
            <div className="text-[12px] text-[#8E717D]">أرباح الشهر الحالي</div>
            <div className="text-[20px] font-bold text-[#10B981] tabular-nums mt-1 flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              {formatCurrency(8420, false)}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
