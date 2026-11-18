import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, MapPin, Navigation, Plus, Truck } from 'lucide-react';
import { AddonActivationBanner } from '@/src/components/admin/AddonActivationBanner';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Select } from '@/src/components/ui/Select';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Tabs } from '@/src/components/ui/Tabs';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatNumber } from '@/src/lib/formatters';
import type { CourierMissionStatus } from '@/src/types/domain';

const STATUS_META: Record<
  CourierMissionStatus,
  { label: string; variant: 'neutral' | 'warning' | 'info' | 'success'; next?: CourierMissionStatus; nextLabel?: string }
> = {
  PENDING_PICKUP: {
    label: 'بانتظار الاستلام',
    variant: 'neutral',
    next: 'EN_ROUTE',
    nextLabel: 'انطلاق السائق',
  },
  EN_ROUTE: {
    label: 'في الطريق للعميلة',
    variant: 'warning',
    next: 'ARRIVED',
    nextLabel: 'تأكيد الوصول',
  },
  ARRIVED: {
    label: 'وصل للموقع',
    variant: 'info',
    next: 'DELIVERED',
    nextLabel: 'إتمام التسليم',
  },
  DELIVERED: { label: 'تم التسليم', variant: 'success' },
};

export function AdminCourierPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [previewActive, setPreviewActive] = useState(true);
  const [statusTab, setStatusTab] = useState<'ALL' | CourierMissionStatus>('ALL');
  const [dispatchOpen, setDispatchOpen] = useState(false);

  const [orderNumber, setOrderNumber] = useState('#2811');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('+96650');
  const [cityName, setCityName] = useState('الرياض');
  const [district, setDistrict] = useState('حي حطين');
  const [driverId, setDriverId] = useState('drv-1');
  const [kitItemsSummary, setKitItemsSummary] = useState('حقيبة السبا الفاخرة + مدفأة الزيوت');

  const courierQuery = useQuery({
    queryKey: ['courier-missions'],
    queryFn: api.getCourierMissions,
  });

  const advanceMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: CourierMissionStatus }) =>
      api.updateCourierMissionStatus(id, status),
    onSuccess: (m) => {
      queryClient.invalidateQueries({ queryKey: ['courier-missions'] });
      toast.success(`تم تحديث حالة رحلة ${m.orderNumber} إلى "${STATUS_META[m.status].label}"`);
    },
  });

  const dispatchMut = useMutation({
    mutationFn: api.dispatchCourierMission,
    onSuccess: (m) => {
      queryClient.invalidateQueries({ queryKey: ['courier-missions'] });
      toast.success(`تم إسناد رحلة الطلب ${m.orderNumber} للسائق ${m.driverName}`);
      setDispatchOpen(false);
      setClientName('');
    },
  });

  const missions = courierQuery.data?.missions ?? [];
  const drivers = courierQuery.data?.drivers ?? [];
  const filtered =
    statusTab === 'ALL' ? missions : missions.filter((m) => m.status === statusTab);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">مراسل الطلب وتوزيع السائقين</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            إدارة توصيل حقائب السبا والمعدات الساخنة لمنازل العميلات ومتابعة حالة الأسطول
          </p>
        </div>
        <Button iconStart={<Plus className="w-4 h-4" />} onClick={() => setDispatchOpen(true)}>
          إسناد مهمة توصيل
        </Button>
      </div>

      <AddonActivationBanner
        slug="courier"
        previewActive={previewActive}
        onTogglePreview={() => setPreviewActive((v) => !v)}
      />

      {previewActive && (
        <>
          {courierQuery.isLoading ? (
            <Skeleton className="h-[340px] rounded-[14px]" />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>رحلات نشطة الآن</span>
                    <Navigation className="w-4 h-4 text-[#CF3A69]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
                    {formatNumber(missions.filter((m) => m.status !== 'DELIVERED').length)}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">قيد التجهيز أو في الطريق</div>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>السائقون المتاحون</span>
                    <Truck className="w-4 h-4 text-[#10B981]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
                    {formatNumber(drivers.filter((d) => d.active).length)} / {formatNumber(drivers.length)}
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">مركبات مجهزة لنقل المعدات</div>
                </Card>

                <Card className="p-4">
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>متوسط زمن الوصول</span>
                    <Clock className="w-4 h-4 text-[#B02652]" />
                  </div>
                  <div className="text-[22px] font-bold text-[#2B151F] mt-2 tabular-nums">
                    19 دقيقة
                  </div>
                  <div className="text-[11.5px] text-[#8E717D] mt-1">ضمن نطاق أحياء الخدمة</div>
                </Card>
              </div>

              <Tabs
                variant="segment"
                activeId={statusTab}
                onChange={(id) => setStatusTab(id as 'ALL' | CourierMissionStatus)}
                items={[
                  { id: 'ALL', label: 'الكل', count: missions.length },
                  {
                    id: 'PENDING_PICKUP',
                    label: 'بانتظار الاستلام',
                    count: missions.filter((m) => m.status === 'PENDING_PICKUP').length,
                  },
                  {
                    id: 'EN_ROUTE',
                    label: 'في الطريق',
                    count: missions.filter((m) => m.status === 'EN_ROUTE').length,
                  },
                  {
                    id: 'DELIVERED',
                    label: 'مكتمل',
                    count: missions.filter((m) => m.status === 'DELIVERED').length,
                  },
                ]}
              />

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filtered.map((m) => {
                  const meta = STATUS_META[m.status];
                  return (
                    <Card key={m.id} className="p-5 flex flex-col justify-between gap-4">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-[12px] text-[#8E717D] tabular-nums">
                              طلب {m.orderNumber} · انطلق {m.dispatchedAt}
                            </div>
                            <h3 className="text-[16px] font-bold text-[#2B151F] mt-0.5">
                              {m.clientName}
                            </h3>
                          </div>
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                        </div>

                        <div className="text-[13px] text-[#5A3F4B] space-y-1.5">
                          <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-[#CF3A69] shrink-0" />
                            <span>
                              {m.cityName} — {m.district}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Truck className="w-4 h-4 text-[#8E717D] shrink-0" />
                            <span>
                              السائق: <strong>{m.driverName}</strong> ({m.vehicleType})
                            </span>
                          </div>
                          <div className="text-[12.5px] text-[#8E717D] pt-1">
                            المحتويات: {m.kitItemsSummary}
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#F3E8EC] flex items-center justify-between gap-3">
                        <span className="text-[12px] font-medium text-[#5A3F4B] tabular-nums">
                          {m.status === 'DELIVERED'
                            ? 'تم التسليم بنجاح'
                            : m.etaMinutes > 0
                              ? `الوصول المتوقع خلال ${formatNumber(m.etaMinutes)} دقيقة`
                              : 'وصل للموقع'}
                        </span>
                        {meta.next ? (
                          <Button
                            size="sm"
                            iconStart={<CheckCircle2 className="w-3.5 h-3.5" />}
                            onClick={() =>
                              advanceMut.mutate({ id: m.id, status: meta.next! })
                            }
                          >
                            {meta.nextLabel}
                          </Button>
                        ) : (
                          <Badge variant="success">مؤرشف</Badge>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}

      <Modal
        open={dispatchOpen}
        onClose={() => setDispatchOpen(false)}
        title="إسناد رحلة توصيل جديدة"
        size="md"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => setDispatchOpen(false)}>
              إلغاء
            </Button>
            <Button
              loading={dispatchMut.isPending}
              onClick={() => {
                if (!clientName.trim()) {
                  toast.error('يرجى إدخال اسم العميلة');
                  return;
                }
                dispatchMut.mutate({
                  orderNumber,
                  clientName,
                  clientPhone,
                  cityName,
                  district,
                  driverId,
                  kitItemsSummary,
                });
              }}
            >
              إسناد وإشعار السائق
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="رقم الطلب"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              dir="ltr"
            />
            <Input
              label="اسم العميلة"
              requiredMark
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="مثال: ريم العبدالله"
            />
            <Input
              label="جوال العميلة"
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
              dir="ltr"
            />
            <Select
              label="السائق المكلّف"
              value={driverId}
              onChange={setDriverId}
              options={drivers.map((d) => ({
                value: d.id,
                label: `${d.name} (${d.branchName})`,
              }))}
            />
            <Select
              label="المدينة"
              value={cityName}
              onChange={setCityName}
              options={[
                { value: 'الرياض', label: 'الرياض' },
                { value: 'جدة', label: 'جدة' },
                { value: 'الخبر', label: 'الخبر' },
              ]}
            />
            <Input
              label="الحي / العنوان"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
            />
          </div>
          <Input
            label="محتويات الحقيبة والأجهزة"
            value={kitItemsSummary}
            onChange={(e) => setKitItemsSummary(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
