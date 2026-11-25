import { Link } from 'react-router-dom';
import { Card } from '@/src/components/ui/Card';
import { REAL_MODE_ADMIN_HOME } from '@/src/router/adminBetaPages';

/** Batch A: shown in Real API mode for admin pages that are not connected to the real API yet (no mock data). */
export function AdminBetaUnavailablePage() {
  return (
    <div className="max-w-xl mx-auto pt-10">
      <Card className="space-y-3 text-center">
        <h1 className="text-[22px] font-bold text-[#2B151F]">غير متاح في نسخة Beta حاليًا</h1>
        <p className="text-[14px] text-[#5A3F4B]">
          هذه الصفحة غير مربوطة بالبيانات الحقيقية بعد، لذلك أُخفيت في النسخة التجريبية.
        </p>
        <Link
          to={REAL_MODE_ADMIN_HOME}
          className="inline-block text-[14px] font-medium text-[#CF3A69] hover:underline"
        >
          الانتقال إلى الحجوزات
        </Link>
      </Card>
    </div>
  );
}
