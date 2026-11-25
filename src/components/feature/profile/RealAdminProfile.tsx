import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { isStrongPassword } from '@/src/components/feature/staff/RealStaffPanel';
import { Avatar } from '@/src/components/ui/Avatar';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { useToast } from '@/src/hooks/useToast';
import { authApi } from '@/src/lib/realApi';
import { useAuthStore } from '@/src/stores/authStore';

export interface PasswordForm {
  current: string;
  next: string;
  repeat: string;
}

/** Field errors shown while typing, and whether the form may be sent (same policy the backend enforces). */
export function passwordFormState(f: PasswordForm): { nextError?: string; repeatError?: string; valid: boolean } {
  const nextError = !f.next
    ? undefined
    : !isStrongPassword(f.next)
      ? '10 أحرف على الأقل وتحتوي على حرف ورقم'
      : f.next === f.current
        ? 'اختاري كلمة مرور مختلفة عن الحالية'
        : undefined;
  const repeatError = f.repeat && f.repeat !== f.next ? 'كلمتا المرور غير متطابقتين' : undefined;
  return { nextError, repeatError, valid: f.current.length > 0 && isStrongPassword(f.next) && f.next !== f.current && f.repeat === f.next };
}

const EMPTY: PasswordForm = { current: '', next: '', repeat: '' };

/** POST /auth/change-password, then store the fresh session (earlier tokens are revoked by the backend). */
export async function changeAdminPassword(form: PasswordForm): Promise<void> {
  const session = await authApi.changePassword(form.current, form.next);
  useAuthStore.getState().applySession(session);
}

/**
 * Batch D: real-API admin profile. Shows the signed-in account (read-only: there is no profile-update endpoint) and
 * changes the password through POST /auth/change-password. The backend revokes earlier sessions and returns a fresh
 * token, which replaces the stored one so this tab stays signed in. No demo portal switching or data reset here.
 */
export function RealAdminProfile() {
  const toast = useToast();
  const user = useAuthStore((s) => s.user);
  const [form, setForm] = useState<PasswordForm>(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const state = passwordFormState(form);

  const submit = async () => {
    setSaving(true);
    setError('');
    try {
      await changeAdminPassword(form);
      setForm(EMPTY);
      toast.success('تم تغيير كلمة المرور', 'سُجّل خروجك من الأجهزة الأخرى.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر تغيير كلمة المرور');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <Card className="space-y-4">
        <div className="flex items-center gap-4">
          <Avatar name={user?.name ?? ''} size="lg" />
          <div className="min-w-0">
            <div className="text-[18px] font-bold text-[#2B151F] truncate">{user?.name}</div>
            <div className="text-[13px] text-[#5A3F4B]" dir="ltr">{user?.email ?? ''}</div>
            <div className="text-[13px] text-[#CF3A69] font-medium">مديرة النظام</div>
          </div>
        </div>
        <p className="text-[12px] text-[#8E717D]">تعديل الاسم والبريد غير متاح في نسخة Beta حاليًا.</p>
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center gap-2 text-[16px] font-bold text-[#2B151F]">
          <KeyRound className="w-5 h-5 text-[#CF3A69]" />
          <span>تغيير كلمة المرور</span>
        </div>
        <Input label="كلمة المرور الحالية" variant="password" autoComplete="current-password" value={form.current}
          onChange={(e) => setForm((p) => ({ ...p, current: e.target.value }))} />
        <Input label="كلمة المرور الجديدة" variant="password" autoComplete="new-password" value={form.next}
          onChange={(e) => setForm((p) => ({ ...p, next: e.target.value }))} error={state.nextError} />
        <Input label="تأكيد كلمة المرور الجديدة" variant="password" autoComplete="new-password" value={form.repeat}
          onChange={(e) => setForm((p) => ({ ...p, repeat: e.target.value }))} error={state.repeatError ?? (error || undefined)} />
        <div className="flex justify-end">
          <Button variant="primary" disabled={!state.valid} loading={saving} onClick={() => void submit()}>حفظ كلمة المرور</Button>
        </div>
      </Card>
    </div>
  );
}
