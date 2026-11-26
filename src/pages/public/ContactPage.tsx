import { useState } from 'react';
import { Mail, MapPin, Phone, Send } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input, Textarea } from '@/src/components/ui/Input';
import { Select } from '@/src/components/ui/Select';
import { useToast } from '@/src/hooks/useToast';
import { USE_REAL_API } from '@/src/lib/http';

export function ContactPage() {
  const toast = useToast();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('الرياض');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = () => {
    if (!name.trim() || phone.trim().length < 9 || message.trim().length < 5) {
      toast.error('يرجى إكمال جميع الحقول المطلوبة');
      return;
    }
    setSending(true);
    setTimeout(() => {
      setSending(false);
      setName('');
      setPhone('');
      setMessage('');
      toast.success('تم استلام رسالتك بنجاح', 'سيتواصل معك فريق خدمة الضيفات خلال ساعات العمل.');
    }, 350);
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <h1 className="text-[32px] font-bold text-[#2B151F]">تواصل معنا</h1>
        <p className="text-[15px] text-[#5A3F4B] mt-1">يسعد فريق خدمة ضيفات ليتس ريلاكس بالإجابة على استفساراتكم</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <Card className="space-y-4">
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#CF3A69] shrink-0 mt-0.5" />
              <div>
                <div className="text-[14px] font-bold text-[#2B151F]">الهاتف الموحد والواتساب</div>
                <div dir="ltr" className="text-[14px] text-[#5A3F4B] tabular-nums">+966 50 012 3456</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#CF3A69] shrink-0 mt-0.5" />
              <div>
                <div className="text-[14px] font-bold text-[#2B151F]">البريد الإلكتروني</div>
                <div dir="ltr" className="text-[14px] text-[#5A3F4B]">care@relax.sa</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#CF3A69] shrink-0 mt-0.5" />
              <div>
                <div className="text-[14px] font-bold text-[#2B151F]">نطاق الخدمة</div>
                <div className="text-[14px] text-[#5A3F4B]">الرياض، جدة، الدمام والخبر، ومكة المكرمة</div>
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-7">
          {USE_REAL_API ? <ContactFormComingSoon /> : (
          <Card className="space-y-4">
            <h2 className="text-[18px] font-bold text-[#2B151F]">أرسلي رسالة مباشرة</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="الاسم" requiredMark value={name} onChange={(e) => setName(e.target.value)} />
              <Input label="رقم الجوال" variant="phone" requiredMark value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <Select
              label="المدينة"
              value={city}
              onChange={setCity}
              options={[
                { value: 'الرياض', label: 'الرياض' },
                { value: 'جدة', label: 'جدة' },
                { value: 'الدمام', label: 'الدمام والخبر' },
                { value: 'مكة المكرمة', label: 'مكة المكرمة' },
              ]}
            />
            <Textarea
              label="الرسالة"
              requiredMark
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="كيف يمكننا مساعدتك اليوم؟"
            />
            <Button
              variant="primary"
              loading={sending}
              iconStart={<Send className="w-4 h-4" />}
              onClick={handleSubmit}
            >
              إرسال الرسالة
            </Button>
          </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * A.5: in Real API mode there is no messages backend yet, so the form must not pretend a message was received.
 * Mock mode keeps the demo form unchanged.
 */
export function ContactFormComingSoon() {
  return (
    <Card className="space-y-3">
      <h2 className="text-[18px] font-bold text-[#2B151F]">أرسلي رسالة مباشرة</h2>
      <p className="text-[15px] text-[#5A3F4B] leading-relaxed">
        استقبال الرسائل عبر الموقع قريبًا. يسعدنا تواصلك معنا حاليًا عبر الهاتف أو البريد الإلكتروني الموضّحين في هذه الصفحة.
      </p>
      <Link to="/booking" className="inline-block">
        <Button variant="primary">احجزي جلستك</Button>
      </Link>
    </Card>
  );
}
