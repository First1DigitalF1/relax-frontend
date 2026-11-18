import { useState } from 'react';
import { Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { useAuth } from '@/src/hooks/useAuth';
import { useToast } from '@/src/hooks/useToast';

export function StaffLoginPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { loginWithEmail, quickSignInAs } = useAuth();

  const [email, setEmail] = useState('mariam.saleh@relax.sa');
  const [password, setPassword] = useState('Staff123!');
  const [error, setError] = useState('');

  const handleSubmit = () => {
    const res = loginWithEmail(email, password, 'STAFF');
    if (!res.ok) {
      setError(res.error ?? 'بيانات الدخول غير صحيحة');
      return;
    }
    setError('');
    toast.success('مرحباً بكِ في بوابة الأخصائيات');
    navigate('/staff');
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-[#FFF9FA]">
      <Card variant="feature" padding="featured" className="w-full max-w-[440px] space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-[#2B151F] text-white flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-[24px] font-bold text-[#2B151F]">بوابة الأخصائيات</h1>
          <p className="text-[13px] text-[#5A3F4B]">تسجيل دخول مزودات الخدمة لمتابعة جدول اليوم والعمولات</p>
        </div>

        <div className="space-y-4">
          <Input
            label="البريد الإلكتروني"
            variant="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label="كلمة المرور"
            variant="password"
            value={password}
            error={error}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button variant="primary" size="lg" fullWidth onClick={handleSubmit}>
            تسجيل الدخول
          </Button>
        </div>

        <div className="pt-4 border-t border-[#F3E8EC] space-y-2">
          <div className="text-[12px] text-[#8E717D] text-center">دخول سريع للأخصائيات</div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { name: 'مريم', email: 'mariam.saleh@relax.sa' },
              { name: 'فاطمة', email: 'fatima.bannani@relax.sa' },
              { name: 'نورة', email: 'noura.otaibi@relax.sa' },
            ].map((st) => (
              <Button
                key={st.email}
                variant="secondary"
                size="sm"
                onClick={() => {
                  quickSignInAs('STAFF', st.email);
                  navigate('/staff');
                }}
              >
                {st.name}
              </Button>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
