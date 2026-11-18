import { Link } from 'react-router-dom';

export function PublicFooter() {
  return (
    <footer className="bg-[#2B151F] text-white border-t border-white/10">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="text-[20px] font-bold">ليتس ريلاكس</div>
            <p className="text-[13px] text-[#B5A0A8] leading-relaxed">
              تجربة سبا منزلي فاخرة مخصصة للسيدات في الرياض وجدة والدمام ومكة المكرمة بأعلى معايير التعقيم والخصوصية.
            </p>
          </div>

          <div>
            <h4 className="text-[14px] font-bold mb-3">الخدمات والباقات</h4>
            <ul className="space-y-2 text-[13px] text-[#B5A0A8]">
              <li><Link to="/services" className="hover:text-white transition-colors">جميع الخدمات</Link></li>
              <li><Link to="/packages" className="hover:text-white transition-colors">باقات الاسترخاء</Link></li>
              <li><Link to="/booking" className="hover:text-white transition-colors">احجزي موعدك</Link></li>
              <li><Link to="/gallery" className="hover:text-white transition-colors">معرض التجهيزات</Link></li>
              <li><Link to="/reviews" className="hover:text-white transition-colors">آراء الضيفات</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-[14px] font-bold mb-3">الشركة والسياسات</h4>
            <ul className="space-y-2 text-[13px] text-[#B5A0A8]">
              <li><Link to="/about" className="hover:text-white transition-colors">من نحن</Link></li>
              <li><Link to="/contact" className="hover:text-white transition-colors">تواصل معنا</Link></li>
              <li><Link to="/terms" className="hover:text-white transition-colors">الشروط والأحكام</Link></li>
              <li><Link to="/privacy" className="hover:text-white transition-colors">سياسة الخصوصية</Link></li>
              <li><Link to="/cancellation" className="hover:text-white transition-colors">سياسة الإلغاء</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-[14px] font-bold mb-3">البوابات والحسابات</h4>
            <ul className="space-y-2 text-[13px] text-[#B5A0A8]">
              <li><Link to="/client" className="hover:text-white transition-colors">بوابة العميلات</Link></li>
              <li><Link to="/staff" className="hover:text-white transition-colors">بوابة الأخصائيات</Link></li>
              <li><Link to="/admin" className="hover:text-white transition-colors">لوحة إدارة المنصة</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-[12px] text-[#B5A0A8]">
          <span>© 2026 ليتس ريلاكس (Let&apos;s Relax). جميع الحقوق محفوظة.</span>
          <span className="tabular-nums">الرقم الضريبي: 310150098800003</span>
        </div>
      </div>
    </footer>
  );
}
