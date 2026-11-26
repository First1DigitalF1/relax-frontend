import { useState } from 'react';
import { RefreshCw, Save, Shield, UserCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '@/src/components/ui/Avatar';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { Input } from '@/src/components/ui/Input';
import { RealAdminProfile } from '@/src/components/feature/profile/RealAdminProfile';
import { MyAccessCard } from '@/src/components/feature/rbac/MyAccessCard';
import { useAuth } from '@/src/hooks/useAuth';
import { useToast } from '@/src/hooks/useToast';
import { api } from '@/src/lib/api';
import { USE_REAL_API } from '@/src/lib/http';

/** Batch D: real-API mode shows the signed-in account and a real password change; mock mode keeps the existing screen. */
export function AdminProfilePage() {
  if (USE_REAL_API) {
    return (
      <div className="space-y-6 pb-20">
        <h1 className="text-[28px] font-bold text-[#2B151F]">الملف الشخصي</h1>
        <RealAdminProfile />
        <div className="max-w-3xl">
          <MyAccessCard />
        </div>
      </div>
    );
  }
  return <MockAdminProfilePage />;
}

function MockAdminProfilePage() {
  const { user, updateProfile, quickSignInAs } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [name, setName] = useState(user?.name ?? 'سارة المنصور');
  const [email, setEmail] = useState(user?.email ?? 'admin@letsrelax.sa');
  const [phone, setPhone] = useState(user?.phone ?? '0500001111');
  const [resetOpen, setResetOpen] = useState(false);

  const handleSave = () => {
    updateProfile({ name, email, phone });
    toast.success('تم تحديث بيانات الحساب الشخصي');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-[28px] font-bold text-[#2B151F]">الملف الشخصي للإدارة</h1>
        <p className="text-[13px] text-[#5A3F4B] mt-0.5">
          تحديث بياناتك الشخصية أو التبديل السريع بين بوابات المنصة
        </p>
      </div>

      <Card className="space-y-5">
        <div className="flex items-center gap-4 pb-4 border-b border-[#F3E8EC]">
          <Avatar name={name} size="lg" />
          <div>
            <div className="text-[18px] font-bold text-[#2B151F]">{name}</div>
            <div className="text-[13px] text-[#CF3A69] font-medium">مديرة النظام · Let&apos;s Relax</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="الاسم الكامل" value={name} onChange={(e) => setName(e.target.value)} />
          <Input variant="phone" label="رقم الجوال" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <Input variant="email" label="البريد الإلكتروني" value={email} onChange={(e) => setEmail(e.target.value)} />

        <div className="flex justify-end">
          <Button variant="primary" iconStart={<Save className="w-4 h-4" />} onClick={handleSave}>
            حفظ التغييرات
          </Button>
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center gap-2 text-[16px] font-bold text-[#2B151F]">
          <Shield className="w-5 h-5 text-[#CF3A69]" />
          <span>التبديل السريع بين البوابات</span>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            iconStart={<UserCheck className="w-4 h-4" />}
            onClick={() => {
              quickSignInAs('STAFF');
              navigate('/staff');
            }}
          >
            الدخول كبوابة الأخصائية (مريم)
          </Button>
          <Button
            variant="secondary"
            iconStart={<UserCheck className="w-4 h-4" />}
            onClick={() => {
              quickSignInAs('CLIENT');
              navigate('/client');
            }}
          >
            الدخول كبوابة العميلة (نورة)
          </Button>
          <Button
            variant="danger"
            iconStart={<RefreshCw className="w-4 h-4" />}
            onClick={() => setResetOpen(true)}
          >
            استعادة البيانات الافتراضية
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          api.resetDatabase();
          setResetOpen(false);
          toast.success('تمت استعادة البيانات التجريبية الأصلية');
          window.location.reload();
        }}
        title="استعادة البيانات الافتراضية؟"
        message="سيتم مسح أي حجوزات أو عميلات قمتِ بإضافتها محلياً والعودة لبيانات العرض الأولية."
        confirmLabel="نعم، استعادة"
        variant="danger"
      />
    </div>
  );
}
