import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BatteryCharging, KeyRound, Lock, LockOpen, ShieldCheck, Wifi } from 'lucide-react';
import { AddonActivationBanner } from '@/src/components/admin/AddonActivationBanner';
import { Badge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { formatNumber } from '@/src/lib/formatters';
import type { SmartLockDevice } from '@/src/types/domain';

export function AdminSmartLocksPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [previewActive, setPreviewActive] = useState(true);
  const [pinModalLock, setPinModalLock] = useState<SmartLockDevice | null>(null);
  const [actorName, setActorName] = useState('');
  const [generatedPin, setGeneratedPin] = useState<string | null>(null);

  const locksQuery = useQuery({
    queryKey: ['smart-locks'],
    queryFn: api.getSmartLocks,
  });

  const toggleMut = useMutation({
    mutationFn: api.toggleSmartLockState,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['smart-locks'] });
      toast.success(
        res.lock.locked
          ? `تم قفل "${res.lock.nameAr}" عن بُعد`
          : `تم فتح "${res.lock.nameAr}" عن بُعد`
      );
    },
  });

  const pinMut = useMutation({
    mutationFn: ({ lockId, name }: { lockId: string; name: string }) =>
      api.generateSmartLockPin(lockId, name),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['smart-locks'] });
      setGeneratedPin(res.pin);
      toast.success(`تم توليد كود دخول مؤقت (${res.pin})`);
    },
  });

  const locks = locksQuery.data?.locks ?? [];
  const logs = locksQuery.data?.logs ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#2B151F]">الأقفال الذكية والتحكم بالدخول</h1>
          <p className="text-[13px] text-[#8E717D] mt-0.5">
            التحكم بأقفال مستودعات الزيوت وخزائن الأجهزة عن بُعد وتوليد أكواد دخول مؤقتة للفريق
          </p>
        </div>
        <div className="flex items-center gap-2 text-[12.5px] text-[#5A3F4B]">
          <ShieldCheck className="w-4 h-4 text-[#10B981]" />
          <span>مزامنة مشفرة مع بوابات Yale وAqara وTTLlock</span>
        </div>
      </div>

      <AddonActivationBanner
        slug="smart-locks"
        previewActive={previewActive}
        onTogglePreview={() => setPreviewActive((v) => !v)}
      />

      {previewActive && (
        <>
          {locksQuery.isLoading ? (
            <Skeleton className="h-[340px] rounded-[14px]" />
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {locks.map((lock) => (
                  <Card key={lock.id} className="p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11.5px] text-[#8E717D]">
                            {lock.provider} · {lock.branchName}
                          </div>
                          <h2 className="text-[15.5px] font-bold text-[#2B151F] mt-0.5">
                            {lock.nameAr}
                          </h2>
                        </div>
                        <Badge variant={lock.locked ? 'success' : 'warning'}>
                          {lock.locked ? 'مقفل' : 'مفتوح'}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-[12px] text-[#5A3F4B] tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Wifi className="w-3.5 h-3.5 text-[#10B981]" />
                          <span>متصل</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <BatteryCharging
                            className={
                              lock.batteryPercent < 40
                                ? 'w-3.5 h-3.5 text-[#D97706]'
                                : 'w-3.5 h-3.5 text-[#10B981]'
                            }
                          />
                          <span>بطارية {formatNumber(lock.batteryPercent)}%</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatNumber(lock.activePinCodesCount)} أكواد نشطة</span>
                      </div>

                      <div className="p-3 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] text-[12px] text-[#5A3F4B]">
                        <div className="font-medium text-[#2B151F]">{lock.lastAccessText}</div>
                        <div className="text-[#8E717D] mt-0.5 tabular-nums">{lock.lastAccessAt}</div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#F3E8EC] flex items-center justify-between gap-2">
                      <Button
                        size="sm"
                        variant={lock.locked ? 'secondary' : 'primary'}
                        iconStart={
                          lock.locked ? (
                            <LockOpen className="w-3.5 h-3.5" />
                          ) : (
                            <Lock className="w-3.5 h-3.5" />
                          )
                        }
                        loading={toggleMut.isPending}
                        onClick={() => toggleMut.mutate(lock.id)}
                      >
                        {lock.locked ? 'فتح القفل' : 'إقفال الآن'}
                      </Button>

                      <Button
                        size="sm"
                        variant="ghost"
                        iconStart={<KeyRound className="w-3.5 h-3.5" />}
                        onClick={() => {
                          setPinModalLock(lock);
                          setGeneratedPin(null);
                          setActorName('');
                        }}
                      >
                        كود PIN مؤقت
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>

              {/* Access Audit Log */}
              <Card className="p-5 space-y-3">
                <h2 className="text-[15.5px] font-bold text-[#2B151F]">سجل حركات الدخول الأخير</h2>
                <div className="divide-y divide-[#F3E8EC]">
                  {logs.slice(0, 6).map((log) => (
                    <div
                      key={log.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-[13px]"
                    >
                      <div>
                        <span className="font-semibold text-[#2B151F]">{log.actorName}</span>
                        <span className="text-[#8E717D]"> — {log.lockName}</span>
                      </div>
                      <div className="flex items-center gap-3 tabular-nums">
                        <Badge variant={log.action === 'UNLOCK' ? 'warning' : 'success'}>
                          {log.action === 'UNLOCK' ? 'فتح' : 'إقفال'} · {log.method}
                        </Badge>
                        <span className="text-[12px] text-[#8E717D]">{log.timestamp}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </>
          )}
        </>
      )}

      <Modal
        open={Boolean(pinModalLock)}
        onClose={() => setPinModalLock(null)}
        title={`توليد رمز دخول مؤقت — ${pinModalLock?.nameAr ?? ''}`}
        size="sm"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={() => setPinModalLock(null)}>
              إغلاق
            </Button>
            {!generatedPin && pinModalLock && (
              <Button
                loading={pinMut.isPending}
                onClick={() => pinMut.mutate({ lockId: pinModalLock.id, name: actorName })}
              >
                إصدار كود لمرة واحدة
              </Button>
            )}
          </div>
        }
      >
        <div className="space-y-4">
          {generatedPin ? (
            <div className="p-5 rounded-[12px] bg-[#FFF9FA] border border-[#E8D5DD] text-center space-y-2">
              <div className="text-[12.5px] text-[#5A3F4B]">كود الدخول المؤقت الصالح لمدة ساعتين</div>
              <div
                className="text-[30px] font-bold tracking-[0.25em] text-[#CF3A69] font-mono tabular-nums"
                dir="ltr"
              >
                {generatedPin}
              </div>
              <div className="text-[11.5px] text-[#8E717D]">تم تسجيله في سجل الأمان باسم {actorName || 'عضوة فريق'}</div>
            </div>
          ) : (
            <Input
              label="اسم المستلمة (أخصائية / سائق)"
              value={actorName}
              onChange={(e) => setActorName(e.target.value)}
              placeholder="مثال: مريم القحطاني"
            />
          )}
        </div>
      </Modal>
    </div>
  );
}
