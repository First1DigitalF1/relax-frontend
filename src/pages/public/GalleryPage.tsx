import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Card } from '@/src/components/ui/Card';
import { Modal } from '@/src/components/ui/Modal';

const GALLERY_ITEMS = [
  {
    id: 'gal-1',
    title: 'تجهيز السرير المنزلي والشموع العطرية',
    category: 'التجهيزات',
    description: 'نحوّل زاوية غرفتك إلى ملاذ هادئ بملاءات قطنية فاخرة وشموع الصويا الدافئة.',
    gradient: 'from-[#2B151F] to-[#CF3A69]',
  },
  {
    id: 'gal-2',
    title: 'ركن الحمام المغربي الملكي بالبخار',
    category: 'الحمام المغربي',
    description: 'خيمة بخار محمولة ومعقمة مع الصابون البلدي والنيلة المغربية الأصلية.',
    gradient: 'from-[#5A3F4B] to-[#B02652]',
  },
  {
    id: 'gal-3',
    title: 'مجموعة الزيوت العضوية الدافئة',
    category: 'الزيوت العطرية',
    description: 'خزامى بروفانس، المسك الأبيض، وزيت الأرغان البكر للعناية بالبشرة.',
    gradient: 'from-[#CF3A69] to-[#F4D4DE]',
  },
  {
    id: 'gal-4',
    title: 'أحجار البازلت البركانية الساخنة',
    category: 'العلاج الحراري',
    description: 'أحجار طبيعية مصقولة ومعقمة بدرجات حرارة مضبوطة لإرخاء العضلات.',
    gradient: 'from-[#3B1E2B] to-[#8E3A59]',
  },
  {
    id: 'gal-5',
    title: 'حقيبة الأدوات أحادية الاستخدام',
    category: 'التعقيم',
    description: 'تُفتح العبوة المعقمة أمامك عند بدء كل جلسة لضمان أقصى درجات النظافة.',
    gradient: 'from-[#7B2D48] to-[#CF3A69]',
  },
  {
    id: 'gal-6',
    title: 'بطاقات الهدايا الفاخرة',
    category: 'الهدايا',
    description: 'أهدي من تحبين لحظات دلال فاخرة تصل لباب منزلها.',
    gradient: 'from-[#2B151F] to-[#7B2D48]',
  },
];

export function GalleryPage() {
  const [selected, setSelected] = useState<(typeof GALLERY_ITEMS)[number] | null>(null);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div>
        <h1 className="text-[32px] font-bold text-[#2B151F]">معرض تجهيزات السبا المنزلي</h1>
        <p className="text-[15px] text-[#5A3F4B] mt-1">نظرة عن قرب على أدواتنا المعقمة وتفاصيل تجربة ليتس ريلاكس</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {GALLERY_ITEMS.map((item) => (
          <Card
            key={item.id}
            variant="action"
            padding="none"
            className="overflow-hidden"
            onClick={() => setSelected(item)}
          >
            <div className={`h-52 bg-gradient-to-br ${item.gradient} p-6 flex flex-col justify-between text-white`}>
              <span className="text-[12px] text-white/85">{item.category}</span>
              <Sparkles className="w-7 h-7 text-white/75" strokeWidth={1.5} />
            </div>
            <div className="p-5 space-y-1.5">
              <h2 className="text-[17px] font-bold text-[#2B151F]">{item.title}</h2>
              <p className="text-[13px] text-[#5A3F4B] line-clamp-2">{item.description}</p>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title}
        subtitle={selected?.category}
        size="md"
      >
        {selected && (
          <div className="space-y-4">
            <div className={`h-60 rounded-[14px] bg-gradient-to-br ${selected.gradient} flex items-center justify-center text-white`}>
              <Sparkles className="w-12 h-12 opacity-80" />
            </div>
            <p className="text-[15px] text-[#2B151F] leading-relaxed">{selected.description}</p>
          </div>
        )}
      </Modal>
    </div>
  );
}
