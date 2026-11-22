import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { isStrongPassword } from '@/src/components/feature/staff/RealStaffPanel';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { useToast } from '@/src/hooks/useToast';
import { authApi } from '@/src/lib/realApi';
import { useAuthStore } from '@/src/stores/authStore';

/**
 * P6 (real API): change the account's password. Required after an admin-issued temporary password; the backend
 * revokes earlier sessions and returns a fresh token, which replaces the stored one.
 */
export function StaffChangePasswordPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const user = useAuthStore((s) => s.user);
  const applySession = useAuthStore((s) => s.applySession);
  const logout = useAuthStore((s) => s.logout);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const nextError = next && !isStrongPassword(next) ? '10 أحرف على الأقل وتحتوي على حرف ورقم' : undefined;
  const repeatError = repeat && repeat !== next ? 'كلمتا المرور غير متطابقتين' : undefined;
  const valid = current.length > 0 && isStrongPassword(next) && repeat === next;

  const submit = async () => {
    setSaving(true);
    setError('');
    try {
      const session = await authApi.changePassword(current, next);
      applySession(session);
      toast.success('تم تغيير كلمة المرور');
      navigate('/staff', { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر تغيير كلمة المرور');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-[#FFF9FA]">
      <Card variant="feature" padding="featured" className="w-full max-w-[440px] space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-[#2B151F] text-white flex items-center justify-center mx-auto">
            <KeyRound className="w-5 h-5" />
          </div>
          <h1 className="text-[24px] font-bold text-[#2B151F]">تغيير كلمة المرور</h1>
          <p className="text-[13px] text-[#5A3F4B]">
            {user?.mustChangePassword ? 'كلمة المرور الحالية مؤقتة. اختاري كلمة مرور جديدة للمتابعة.' : 'اختاري كلمة مرور جديدة لحسابك.'}
          </p>
        </div>
        <div className="space-y-4">
          <Input label="كلمة المرور الحالية" variant="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          <Input label="كلمة المرور الجديدة" variant="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} error={nextError} />
          <Input label="تأكيد كلمة المرور الجديدة" variant="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} error={repeatError ?? (error || undefined)} />
          <Button variant="primary" size="lg" fullWidth disabled={!valid} loading={saving} onClick={() => void submit()}>حفظ كلمة المرور</Button>
          <Button variant="ghost" size="sm" fullWidth onClick={() => { logout(); navigate('/staff/login', { replace: true }); }}>تسجيل الخروج</Button>
        </div>
      </Card>
    </div>
  );
}
