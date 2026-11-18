import { useState } from 'react';
import { Building2, Clock, MapPin, Phone, Users } from 'lucide-react';
import { Badge } from '@/src/components/ui/Badge';
import { Card } from '@/src/components/ui/Card';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Switch } from '@/src/components/ui/Switch';
import { Tabs } from '@/src/components/ui/Tabs';
import { useCities, useToggleBranchActive } from '@/src/hooks/useCities';
import { useToast } from '@/src/hooks/useToast';
import { formatCurrency } from '@/src/lib/formatters';

export function AdminCitiesPage() {
  const toast = useToast();
  const [tab, setTab] = useState('branches');
  const { data, isLoading } = useCities();
  const toggleBranch = useToggleBranchActive();

  const cities = data?.cities ?? [];
  const branches = data?.branches ?? [];

  const handleToggleBranch = async (id: string) => {
    const updated = await toggleBranch.mutateAsync(id);
    toast.success(updated.active ? `تم تفعيل فرع ${updated.nameAr}` : `تم إيقاف فرع ${updated.nameAr} مؤقتاً`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold text-[#2B151F]">المدن والفروع</h1>
        <p className="text-[13px] text-[#5A3F4B] mt-0.5">
          إدارة نطاقات التغطية المنزلية، الفروع التشغيلية، والموارد المشتركة
        </p>
      </div>

      <Tabs
        activeId={tab}
        onChange={setTab}
        items={[
          { id: 'branches', label: 'الفروع والمدن', count: branches.length },
          { id: 'zones', label: 'النطاقات الجغرافية', count: cities.length },
          { id: 'resources', label: 'الموارد المشتركة' },
          { id: 'waitlist', label: 'قائمة الانتظار' },
        ]}
      />

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-44 rounded-[12px]" />
          <Skeleton className="h-44 rounded-[12px]" />
        </div>
      ) : tab === 'branches' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {branches.map((branch) => (
            <Card key={branch.id} className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-[10px] bg-[#F4D4DE]/50 text-[#CF3A69] flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[16px] font-bold text-[#2B151F]">{branch.nameAr}</div>
                    <div className="text-[12px] text-[#8E717D]">{branch.cityName}</div>
                  </div>
                </div>
                <Switch
                  checked={branch.active}
                  onChange={() => void handleToggleBranch(branch.id)}
                />
              </div>

              <div className="space-y-2 text-[13px] text-[#5A3F4B]">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#CF3A69] shrink-0" />
                  <span>{branch.address}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#CF3A69] shrink-0" />
                  <span>{branch.workingHoursSummary}</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#F3E8EC]">
                  <span dir="ltr" className="inline-flex items-center gap-1.5 tabular-nums text-[12px]">
                    <Phone className="w-3.5 h-3.5 text-[#CF3A69]" />
                    {branch.phone}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#2B151F]">
                    <Users className="w-3.5 h-3.5 text-[#CF3A69]" />
                    {branch.staffCount} أخصائيات
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : tab === 'zones' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cities.map((city) => (
            <Card key={city.id} className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[17px] font-bold text-[#2B151F]">{city.nameAr}</div>
                  <div className="text-[12px] text-[#8E717D]">{city.nameEn}</div>
                </div>
                <Badge variant={city.active ? 'success' : 'neutral'}>
                  {city.active ? 'خدمة مفعّلة' : 'غير متاحة حالياً'}
                </Badge>
              </div>

              <div className="flex items-center justify-between text-[13px] py-2.5 px-3 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC]">
                <span className="text-[#5A3F4B]">رسوم التوصيل المنزلي</span>
                <span className="font-bold text-[#2B151F] tabular-nums">
                  {city.deliveryFee === 0 ? 'مجاناً' : formatCurrency(city.deliveryFee)}
                </span>
              </div>

              <div>
                <div className="text-[12px] font-bold text-[#8E717D] mb-2">الأحياء المخدومة</div>
                <div className="flex flex-wrap gap-1.5">
                  {city.neighborhoods.map((nb) => (
                    <span
                      key={nb}
                      className="px-2.5 py-1 rounded-[7px] bg-[#FFF9FA] border border-[#F3E8EC] text-[12px] text-[#5A3F4B]"
                    >
                      {nb}
                    </span>
                  ))}
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : tab === 'resources' ? (
        <Card>
          <EmptyState
            title="لا توجد موارد مشتركة مقيدة"
            description="تعتمد جلسات ليتس ريلاكس المنزلية على حقائب تجهيز خاصة بكل أخصائية، ويمكنكِ إضافة أجهزة متخصصة مشتركة عند الحاجة."
            actionLabel="استعراض الفروع"
            onAction={() => setTab('branches')}
          />
        </Card>
      ) : (
        <Card>
          <EmptyState
            title="قائمة الانتظار فارغة حالياً"
            description="جميع طلبات اليوم والأسبوع الحالي تم تأكيدها وتوزيعها على الأخصائيات المتاحات."
          />
        </Card>
      )}
    </div>
  );
}
