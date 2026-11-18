import { ShieldCheck, Sparkles, Users } from 'lucide-react';
import { Card } from '@/src/components/ui/Card';
import { SEED_CMS_PAGES } from '@/src/data/cms';

export function AboutPage() {
  const page = SEED_CMS_PAGES.find((p) => p.slug === 'about');

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="space-y-3">
        <h1 className="text-[34px] font-bold text-[#2B151F]">{page?.titleAr ?? 'من نحن'}</h1>
        <p className="text-[16px] text-[#5A3F4B] max-w-[680px] leading-relaxed">
          {page?.subtitleAr}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="space-y-2">
          <ShieldCheck className="w-6 h-6 text-[#CF3A69]" />
          <h2 className="text-[17px] font-bold text-[#2B151F]">تعقيم بمعايير طبية</h2>
          <p className="text-[13px] text-[#5A3F4B]">تعقيم كامل للأدوات بعد كل جلسة واستخدام ملاءات وليف مغلف حديثاً.</p>
        </Card>
        <Card className="space-y-2">
          <Users className="w-6 h-6 text-[#CF3A69]" />
          <h2 className="text-[17px] font-bold text-[#2B151F]">نخبة من الأخصائيات</h2>
          <p className="text-[13px] text-[#5A3F4B]">فريق نسائي معتمد بخبرات دولية في المساج العلاجي والحمام المغربي.</p>
        </Card>
        <Card className="space-y-2">
          <Sparkles className="w-6 h-6 text-[#CF3A69]" />
          <h2 className="text-[17px] font-bold text-[#2B151F]">تجربة فندقية في منزلك</h2>
          <p className="text-[13px] text-[#5A3F4B]">كل تفاصيل الإضاءة، الرائحة، والموسيقى الهادئة تأتي معكِ أينما كنتِ.</p>
        </Card>
      </div>

      <div className="space-y-6">
        {page?.sections.map((sec) => (
          <Card key={sec.heading} className="space-y-2">
            <h2 className="text-[20px] font-bold text-[#2B151F]">{sec.heading}</h2>
            <p className="text-[15px] text-[#5A3F4B] leading-relaxed">{sec.body}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
