import { useState } from 'react';
import { Phone, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { RealCustomerLogin } from '@/src/components/feature/client/RealCustomerAuth';
import { USE_REAL_API } from '@/src/lib/http';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { useAuth } from '@/src/hooks/useAuth';
import { useToast } from '@/src/hooks/useToast';

/** P8: real-API mode uses the real customer APIs; mock mode keeps the existing page unchanged. */
export function ClientLoginPage() {
  return USE_REAL_API ? <RealCustomerLogin /> : <MockClientLoginPage />;
}

function MockClientLoginPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { loginClientByPhone, quickSignInAs } = useAuth();
  const [phone, setPhone] = useState('0501234567');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('1234');
  const [error, setError] = useState('');

  const handleContinue = () => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 9) {
      setError('يرجى إدخال رقم جوال سعودي صحيح');
      return;
    }
    setError('');
    if (!otpSent) {
      setOtpSent(true);
      toast.info('تم إرسال رمز التحقق إلى جوالك (استخدمي 1234)');
      return;
    }
    const res = loginClientByPhone(phone);
    if (res.ok) {
      toast.success(`أهلاً بعودتكِ ${res.user?.name ?? ''}`);
      navigate('/client');
    }
  };

  return (
    <div className="max-w-[460px] mx-auto px-4 py-16">
      <Card variant="feature" padding="featured" className="space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-[#F4D4DE] text-[#CF3A69] flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <h1 className="text-[24px] font-bold text-[#2B151F]">بوابة العميلات</h1>
          <p className="text-[13px] text-[#5A3F4B]">
            سجّلي الدخول لمتابعة حجوزاتك، عناوينك، ورصيد نقاط الولاء
          </p>
        </div>

        <div className="space-y-4">
          <Input
            label="رقم الجوال"
            variant="phone"
            value={phone}
            error={error}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="5XXXXXXXX"
          />

          {otpSent && (
            <Input
              label="رمز التحقق (OTP)"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              hint="للتجربة السريعة: 1234"
            />
          )}

          <Button
            variant="primary"
            size="lg"
            fullWidth
            iconStart={<Phone className="w-4 h-4" />}
            onClick={handleContinue}
          >
            {otpSent ? 'تأكيد الدخول' : 'إرسال رمز التحقق'}
          </Button>
        </div>

        <div className="pt-4 border-t border-[#F3E8EC] space-y-2.5">
          <div className="text-[12px] text-[#8E717D] text-center">دخول تجريبي سريع</div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { name: 'نورة', phone: '0501234567' },
              { name: 'سارة', phone: '0507654321' },
              { name: 'منى', phone: '0509999999' },
            ].map((demo) => (
              <Button
                key={demo.phone}
                variant="secondary"
                size="sm"
                onClick={() => {
                  quickSignInAs('CLIENT', demo.phone);
                  toast.success(`تم تسجيل الدخول كـ ${demo.name}`);
                  navigate('/client');
                }}
              >
                {demo.name}
              </Button>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
