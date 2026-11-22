import { useState } from 'react';
import { RealCustomerPortal } from '@/src/components/feature/client/RealCustomerPortal';
import { USE_REAL_API } from '@/src/lib/http';
import { MapPin, Save } from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { useAuth } from '@/src/hooks/useAuth';
import { useToast } from '@/src/hooks/useToast';

/** P8: real-API mode uses the real customer APIs; mock mode keeps the existing page unchanged. */
export function ClientProfilePage() {
  return USE_REAL_API ? <RealCustomerPortal section="profile" /> : <MockClientProfilePage />;
}

function MockClientProfilePage() {
  const toast = useToast();
  const { user, updateProfile } = useAuth();

  const [name, setName] = useState(user?.name ?? 'نورة القحطاني');
  const [email, setEmail] = useState(user?.email ?? 'noura@relax.sa');
  const [address, setAddress] = useState('حي النرجس، شارع ريحانة بنت زيد، فيلا 14');
  const [pinCoords, setPinCoords] = useState({ lat: 24.8404, lng: 46.6341, x: 52, y: 42 });

  const handleSave = () => {
    updateProfile({ name, email });
    toast.success('تم تحديث بيانات ملفك الشخصي وموقع المنزل');
  };

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div>
        <h1 className="text-[28px] font-bold text-[#2B151F]">الملف الشخصي والعناوين</h1>
        <p className="text-[14px] text-[#5A3F4B]">حدّثي بياناتك وموقع منزلك بدقة لوصول الأخصائية بسهولة</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6">
          <Card className="space-y-4">
            <h2 className="text-[17px] font-bold text-[#2B151F]">البيانات الأساسية</h2>
            <Input label="الاسم الكامل" value={name} onChange={(e) => setName(e.target.value)} />
            <Input label="رقم الجوال" variant="phone" value={user?.phone ?? '0501234567'} disabled />
            <Input label="البريد الإلكتروني" variant="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input label="تفاصيل العنوان" value={address} onChange={(e) => setAddress(e.target.value)} />
            <Button variant="primary" iconStart={<Save className="w-4 h-4" />} onClick={handleSave}>
              حفظ التعديلات
            </Button>
          </Card>
        </div>

        <div className="lg:col-span-6">
          <Card className="space-y-3 h-full flex flex-col">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-bold text-[#2B151F]">تحديد الموقع على الخريطة</h2>
              <span className="text-[12px] text-[#8E717D] tabular-nums" dir="ltr">
                {pinCoords.lat.toFixed(4)}, {pinCoords.lng.toFixed(4)}
              </span>
            </div>
            <p className="text-[12px] text-[#8E717D]">اضغطي على الخريطة لتحريك دبوس موقع المنزل</p>

            {/* Interactive SVG City Grid Map */}
            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const xPct = Math.round(((e.clientX - rect.left) / rect.width) * 100);
                const yPct = Math.round(((e.clientY - rect.top) / rect.height) * 100);
                setPinCoords({
                  x: Math.min(92, Math.max(8, xPct)),
                  y: Math.min(90, Math.max(10, yPct)),
                  lat: Number((24.7 + (50 - yPct) * 0.004).toFixed(4)),
                  lng: Number((46.6 + (xPct - 50) * 0.004).toFixed(4)),
                });
              }}
              className="relative flex-1 min-h-[260px] rounded-[12px] border border-[#F3E8EC] bg-[#FFF9FA] overflow-hidden cursor-crosshair select-none"
            >
              <svg className="w-full h-full opacity-40" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <pattern id="mapGrid" width="32" height="32" patternUnits="userSpaceOnUse">
                    <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#E8D5DD" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#mapGrid)" />
                <path d="M0 120 Q 180 90 450 150" stroke="#CF3A69" strokeOpacity="0.35" strokeWidth="4" fill="none" />
                <path d="M160 0 Q 190 150 220 300" stroke="#B02652" strokeOpacity="0.25" strokeWidth="3" fill="none" />
              </svg>

              <div
                style={{ left: `${pinCoords.x}%`, top: `${pinCoords.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-full transition-all duration-200 pointer-events-none flex flex-col items-center"
              >
                <div className="px-2.5 py-1 rounded-[8px] bg-[#2B151F] text-white text-[11px] font-bold shadow-md mb-1 whitespace-nowrap">
                  موقع الزيارة
                </div>
                <MapPin className="w-7 h-7 text-[#CF3A69] fill-[#F4D4DE]" />
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
