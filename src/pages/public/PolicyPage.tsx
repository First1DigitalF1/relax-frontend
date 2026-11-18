import { Card } from '@/src/components/ui/Card';
import { SEED_CMS_PAGES } from '@/src/data/cms';

export function PolicyPage({ slug }: { slug: 'terms' | 'privacy' | 'cancellation' }) {
  const page = SEED_CMS_PAGES.find((p) => p.slug === slug);

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
      <div>
        <h1 className="text-[32px] font-bold text-[#2B151F]">{page?.titleAr}</h1>
        <p className="text-[14px] text-[#8E717D] mt-1">
          {page?.subtitleAr} · آخر تحديث: {page?.updatedAt}
        </p>
      </div>

      <div className="space-y-4">
        {page?.sections.map((sec) => (
          <Card key={sec.heading} className="space-y-2">
            <h2 className="text-[18px] font-bold text-[#2B151F]">{sec.heading}</h2>
            <p className="text-[15px] text-[#5A3F4B] leading-relaxed">{sec.body}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
