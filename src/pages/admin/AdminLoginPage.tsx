import { useState, type FormEvent } from 'react';
import { Crown, Lock, Mail } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { useAuth } from '@/src/hooks/useAuth';
import { useToast } from '@/src/hooks/useToast';
import { USE_REAL_API } from '@/src/lib/http';
import { useAuthStore } from '@/src/stores/authStore';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { loginWithEmail, quickSignInAs } = useAuth();
  const loginWithEmailRemote = useAuthStore((s) => s.loginWithEmailRemote);

  const [email, setEmail] = useState(USE_REAL_API ? '' : 'admin@letsrelax.sa');
  const [password, setPassword] = useState(USE_REAL_API ? '' : '123456');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = USE_REAL_API
      ? await loginWithEmailRemote(email, password, 'ADMIN')
      : loginWithEmail(email, password, 'ADMIN');
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'تعذر تسجيل الدخول');
      return;
    }
    toast.success('مرحباً بكِ في لوحة إدارة ليتس ريلاكس');
    navigate(USE_REAL_API ? '/admin/bookings' : '/admin'); // real mode: open real bookings, not the mock overview
  };

  return (
    <div className="min-h-screen bg-[#FFF9FA] flex items-center justify-center p-4">
      <div className="w-full max-w-[440px] space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="w-11 h-11 rounded-[12px] bg-[#CF3A69] text-white flex items-center justify-center shadow-[0_8px_20px_rgba(207,58,105,0.28)]">
              <Crown className="w-6 h-6" />
            </span>
          </Link>
          <h1 className="text-[24px] font-bold text-[#2B151F]">لوحة إدارة ليتس ريلاكس</h1>
          <p className="text-[13px] text-[#5A3F4B]">تسجيل دخول الإدارة وفريق العمليات</p>
        </div>

        <Card padding="featured" className="space-y-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              variant="email"
              label="البريد الإلكتروني"
              iconStart={<Mail className="w-4 h-4" />}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              variant="password"
              label="كلمة المرور"
              iconStart={<Lock className="w-4 h-4" />}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={error}
            />
            <Button type="submit" variant="primary" fullWidth size="lg" disabled={submitting}>
              دخول للوحة التحكم
            </Button>
          </form>

          {!USE_REAL_API && (
          <div className="pt-4 border-t border-[#F3E8EC] space-y-2.5 text-center">
            <div className="text-[12px] text-[#8E717D]">أو الدخول السريع بحساب العرض</div>
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                quickSignInAs('ADMIN');
                navigate('/admin');
              }}
            >
              دخول فوري كمديرة النظام
            </Button>
          </div>
          )}
        </Card>

        <div className="text-center text-[13px] text-[#8E717D]">
          <Link to="/" className="text-[#CF3A69] font-medium hover:underline">
            العودة إلى المتجر الإلكتروني
          </Link>
        </div>
      </div>
    </div>
  );
}
