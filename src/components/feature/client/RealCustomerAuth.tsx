import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MailCheck, Sparkles } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { isStrongPassword } from '@/src/components/feature/staff/RealStaffPanel';
import { AlertBanner } from '@/src/components/ui/AlertBanner';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { cleanEmail } from '@/src/lib/email';
import { ApiError } from '@/src/lib/http';
import { customerAuthApi } from '@/src/lib/realApi';
import { useAuthStore } from '@/src/stores/authStore';

const PASSWORD_HINT = '10 أحرف على الأقل وتحتوي على حرف ورقم';
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const errorText = (e: unknown) => (e instanceof Error ? e.message : 'حدث خطأ غير متوقع');
/** Only same-site paths are accepted as a post-login destination (no open redirects). */
export const safeNext = (next: string | null): string =>
  next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/client';

function Shell({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="max-w-[460px] mx-auto px-4 py-16">
      <Card variant="feature" padding="featured" className="space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-[#F4D4DE] text-[#CF3A69] flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <h1 className="text-[24px] font-bold text-[#2B151F]">{title}</h1>
          {subtitle && <p className="text-[13px] text-[#5A3F4B]">{subtitle}</p>}
        </div>
        {children}
      </Card>
    </div>
  );
}

/** P8 (real API): customer email + password login; unverified accounts can request a new verification email. */
export function RealCustomerLogin() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const loginWithEmailRemote = useAuthStore((s) => s.loginWithEmailRemote);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [unverified, setUnverified] = useState(false);
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError('');
    setUnverified(false);
    const res = await loginWithEmailRemote(email, password, 'CLIENT');
    setBusy(false);
    if (res.ok) {
      navigate(safeNext(params.get('next')), { replace: true });
      return;
    }
    if (res.error === new ApiError('AUTH_EMAIL_NOT_VERIFIED', 403).message) setUnverified(true);
    setError(res.error ?? 'تعذر تسجيل الدخول');
  };
  const resend = async () => {
    setBusy(true);
    try {
      await customerAuthApi.resendVerification(cleanEmail(email));
      setResent(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell title="بوابة العميلات" subtitle="سجّلي الدخول لمتابعة حجوزاتك ومدفوعاتك">
      <div className="space-y-4">
        <Input label="البريد الإلكتروني" variant="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label="كلمة المرور" variant="password" autoComplete="current-password" value={password} error={error || undefined} onChange={(e) => setPassword(e.target.value)} />
        {unverified && (
          <AlertBanner variant="warning" title="لم يتم تأكيد بريدك الإلكتروني بعد">
            {resent ? 'إذا كان الحساب بحاجة للتأكيد فستصلك رسالة جديدة خلال دقائق.' : (
              <Button variant="link" size="sm" loading={busy} onClick={() => void resend()}>إرسال رابط التأكيد من جديد</Button>
            )}
          </AlertBanner>
        )}
        <Button variant="primary" size="lg" fullWidth disabled={!isEmail(email) || !password} loading={busy} onClick={() => void submit()}>تسجيل الدخول</Button>
        <div className="flex justify-between text-[13px]">
          <Link to="/client/register" className="text-[#CF3A69] font-bold">إنشاء حساب جديد</Link>
          <Link to="/reset-password" className="text-[#5A3F4B]">نسيت كلمة المرور؟</Link>
        </div>
      </div>
    </Shell>
  );
}

/** P8 (real API): registration. The backend answers the same way for new and existing emails (no enumeration). */
export function RealCustomerRegister() {
  const [form, setForm] = useState({ name: '', email: '', password: '', repeat: '' });
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const valid = form.name.trim().length >= 2 && isEmail(form.email) && isStrongPassword(form.password) && form.repeat === form.password;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await customerAuthApi.register(form.name.trim(), cleanEmail(form.email), form.password);
      setDone(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Shell title="تحققي من بريدك" subtitle="أرسلنا رابط تأكيد إلى بريدك الإلكتروني إذا كان الحساب جديداً. افتحي الرابط ثم سجّلي الدخول.">
        <Link to="/client/login"><Button variant="primary" size="lg" fullWidth>الذهاب لتسجيل الدخول</Button></Link>
      </Shell>
    );
  }
  return (
    <Shell title="إنشاء حساب" subtitle="سيصلك رابط لتأكيد بريدك قبل أول حجز">
      <div className="space-y-4">
        <Input label="الاسم" value={form.name} maxLength={100} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
        <Input label="البريد الإلكتروني" variant="email" autoComplete="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} />
        <Input label="كلمة المرور" variant="password" autoComplete="new-password" hint={PASSWORD_HINT} value={form.password}
          error={form.password && !isStrongPassword(form.password) ? PASSWORD_HINT : undefined} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} />
        <Input label="تأكيد كلمة المرور" variant="password" autoComplete="new-password" value={form.repeat}
          error={(form.repeat && form.repeat !== form.password ? 'كلمتا المرور غير متطابقتين' : undefined) ?? (error || undefined)}
          onChange={(e) => setForm((p) => ({ ...p, repeat: e.target.value }))} />
        {error && <p className="text-[13px] text-[#991B1B]">{error}</p>}
        <Button variant="primary" size="lg" fullWidth disabled={!valid} loading={busy} onClick={() => void submit()}>إنشاء الحساب</Button>
        <p className="text-center text-[13px]"><Link to="/client/login" className="text-[#CF3A69] font-bold">لديكِ حساب؟ سجّلي الدخول</Link></p>
      </div>
    </Shell>
  );
}

/** P8 (real API): /verify-email?token=… from the verification email. Verified once (single-use token). */
export function RealVerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [state, setState] = useState<'working' | 'ok' | 'failed'>(token ? 'working' : 'failed');
  const [message, setMessage] = useState('');
  const started = useRef(false);
  useEffect(() => {
    if (!token || started.current) return; // never submit a single-use token twice
    started.current = true;
    customerAuthApi.verifyEmail(token)
      .then(() => setState('ok'))
      .catch((e: unknown) => { setMessage(errorText(e)); setState('failed'); });
  }, [token]);

  return (
    <Shell title="تأكيد البريد الإلكتروني">
      {state === 'working' && <p className="text-center text-[14px] text-[#5A3F4B]">جارٍ التأكيد…</p>}
      {state === 'ok' && (
        <div className="space-y-4 text-center">
          <MailCheck className="w-10 h-10 mx-auto text-[#065F46]" />
          <p className="text-[14px] text-[#2B151F]">تم تأكيد بريدك الإلكتروني. يمكنك تسجيل الدخول الآن.</p>
          <Link to="/client/login"><Button variant="primary" size="lg" fullWidth>تسجيل الدخول</Button></Link>
        </div>
      )}
      {state === 'failed' && (
        <div className="space-y-4">
          <AlertBanner variant="danger" title="الرابط غير صالح أو منتهي الصلاحية">
            {message || 'اطلبي رابط تأكيد جديد من صفحة تسجيل الدخول.'}
          </AlertBanner>
          <Link to="/client/login"><Button variant="secondary" size="lg" fullWidth>صفحة تسجيل الدخول</Button></Link>
        </div>
      )}
    </Shell>
  );
}

/** P8 (real API): /reset-password (request a link) and /reset-password?token=… (set a new password). */
export function RealResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [state, setState] = useState<'form' | 'requested' | 'reset'>('form');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>, next: 'requested' | 'reset') => {
    setBusy(true);
    setError('');
    try {
      await fn();
      setState(next);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  if (state === 'requested') {
    return <Shell title="تحققي من بريدك" subtitle="إذا كان هناك حساب بهذا البريد فستصلك رسالة لإعادة تعيين كلمة المرور خلال دقائق." />;
  }
  if (state === 'reset') {
    return (
      <Shell title="تم تغيير كلمة المرور" subtitle="تم إنهاء الجلسات السابقة. سجّلي الدخول بكلمة المرور الجديدة.">
        <Link to="/client/login"><Button variant="primary" size="lg" fullWidth>تسجيل الدخول</Button></Link>
      </Shell>
    );
  }
  if (!token) {
    return (
      <Shell title="نسيت كلمة المرور" subtitle="أدخلي بريدك لنرسل لكِ رابط إعادة التعيين">
        <div className="space-y-4">
          <Input label="البريد الإلكتروني" variant="email" autoComplete="email" value={email} error={error || undefined} onChange={(e) => setEmail(e.target.value)} />
          <Button variant="primary" size="lg" fullWidth disabled={!isEmail(email)} loading={busy}
            onClick={() => void run(() => customerAuthApi.requestPasswordReset(cleanEmail(email)), 'requested')}>إرسال الرابط</Button>
        </div>
      </Shell>
    );
  }
  const valid = isStrongPassword(password) && repeat === password;
  return (
    <Shell title="كلمة مرور جديدة">
      <div className="space-y-4">
        <Input label="كلمة المرور الجديدة" variant="password" autoComplete="new-password" hint={PASSWORD_HINT} value={password}
          error={password && !isStrongPassword(password) ? PASSWORD_HINT : undefined} onChange={(e) => setPassword(e.target.value)} />
        <Input label="تأكيد كلمة المرور" variant="password" autoComplete="new-password" value={repeat}
          error={(repeat && repeat !== password ? 'كلمتا المرور غير متطابقتين' : undefined) ?? (error || undefined)} onChange={(e) => setRepeat(e.target.value)} />
        <Button variant="primary" size="lg" fullWidth disabled={!valid} loading={busy}
          onClick={() => void run(() => customerAuthApi.confirmPasswordReset(token, password), 'reset')}>حفظ كلمة المرور</Button>
      </div>
    </Shell>
  );
}
