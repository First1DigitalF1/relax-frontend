import { ArrowLeft, CalendarCheck2, Check, MapPin, ShieldCheck, Sparkles, Star } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Accordion } from '@/src/components/ui/Accordion';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { catalogListState } from '@/src/components/feature/catalog/catalogState';
import { CatalogGridSkeleton, CatalogLoadError } from '@/src/components/feature/catalog/CatalogStates';
import { PackageBookingUnavailable } from '@/src/components/feature/packages/PackageBookingUnavailable';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { SEED_FAQS } from '@/src/data/cms';
import { SEED_REVIEWS } from '@/src/data/reviews';
import { useCities } from '@/src/hooks/useCities';
import { usePublicPackages, usePublicServices } from '@/src/hooks/useServices';
import { formatDuration } from '@/src/lib/formatters';
import { formatPrice, priceDisplay } from '@/src/lib/pricing';
import { cn } from '@/src/lib/utils';
import { useCartStore } from '@/src/stores/cartStore';

export function HomePage() {
  const navigate = useNavigate();
  // S7-4: every catalog block on the home page comes from the public catalog (S1/D1 filtered) with the S5 states.
  const servicesQuery = usePublicServices();
  const packagesQuery = usePublicPackages();
  const services = servicesQuery.data ?? [];
  const packages = packagesQuery.data ?? [];
  const servicesView = catalogListState(servicesQuery);
  const packagesView = catalogListState(packagesQuery);
  const { data: citiesData } = useCities();
  const addService = useCartStore((s) => s.addService);

  const featuredServices = services.slice(0, 6);
  // Hero: the first popular service in display order, shown only from a confirmed list (not while loading, and not
  // from older cached data after a failed request), so it never links to an inactive or missing service.
  const heroService = servicesView === 'ready' && !servicesQuery.isError ? services.find((s) => s.popular) : undefined;
  // Storefront: active cities only (also in mock mode and for an admin browsing the storefront).
  const cities = (citiesData?.cities ?? []).filter((c) => c.active);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white border-b border-[#F3E8EC]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className={cn('flex flex-col justify-center space-y-6', heroService ? 'lg:col-span-7' : 'lg:col-span-12')}>
              <div className="text-[13px] font-medium text-[#CF3A69]">
                سبا منزلي فاخر للسيدات · الرياض · جدة · الدمام · مكة
              </div>
              <h1 className="text-[34px] sm:text-[44px] lg:text-[48px] font-bold text-[#2B151F] leading-[1.2] tracking-[-0.02em]">
                دلّلي نفسكِ بتجربة سبا ملكية في خصوصية منزلك
              </h1>
              <p className="text-[16px] text-[#5A3F4B] leading-[1.65] max-w-[580px]">
                تصل أخصائيات ليتس ريلاكس المعتمدات إليكِ بكل تجهيزات المنتجع من سرير مساج فاخر وخيمة بخار معقمة وزيوت عضوية دافئة — لتعيشي لحظات من السكينة دون مغادرة بيتك.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  variant="primary"
                  size="lg"
                  iconEnd={<ArrowLeft className="w-4.5 h-4.5" />}
                  onClick={() => navigate('/booking')}
                >
                  احجزي جلستك الآن
                </Button>
                <Button variant="secondary" size="lg" onClick={() => navigate('/services')}>
                  استكشفي الخدمات
                </Button>
                <Link
                  to="/admin"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[14px] font-medium text-[#5A3F4B] hover:text-[#CF3A69] px-3 py-2 transition-colors"
                >
                  دخول الإدارة
                </Link>
              </div>
            </div>

            {heroService && (
              <div className="lg:col-span-5" data-testid="home-hero-service">
                <div className="h-full min-h-[340px] rounded-[24px] bg-gradient-to-br from-[#2B151F] via-[#4B2335] to-[#CF3A69] p-8 text-white flex flex-col justify-between shadow-[0_24px_48px_rgba(43,21,31,0.16)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] text-[#F4D4DE] font-medium">الجلسة الأكثر طلباً</span>
                    {heroService.rating > 0 && (
                      <span className="inline-flex items-center gap-1 text-[13px] font-bold tabular-nums">
                        <Star className="w-4 h-4 fill-[#F4D4DE] text-[#F4D4DE]" />
                        {heroService.rating}
                      </span>
                    )}
                  </div>

                  <div className="my-8 space-y-3">
                    <h2 className="text-[26px] font-bold leading-snug">{heroService.nameAr}</h2>
                    <p className="text-[14px] text-[#F4D4DE]/90 leading-relaxed">
                      {formatDuration(heroService.durationMinutes)} · {heroService.shortDescription}
                    </p>
                  </div>

                  <div className="pt-5 border-t border-white/15 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-[12px] text-[#F4D4DE]">تبدأ من</div>
                      <div className="text-[24px] font-bold tabular-nums">{formatPrice(heroService.price)}</div>
                    </div>
                    <Button
                      variant="secondary"
                      size="md"
                      onClick={() => navigate(`/services/${heroService.slug}`)}
                    >
                      عرض التفاصيل
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 4-column Trust & Cities Strip */}
          <div className="mt-12 pt-8 border-t border-[#F3E8EC] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] text-[#CF3A69] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" strokeWidth={1.65} />
              </span>
              <div>
                <div className="text-[15px] font-bold text-[#2B151F]">طاقم نسائي 100%</div>
                <div className="text-[13px] text-[#8E717D] mt-0.5">أخصائيات معتمدات ومُدرّبات على أعلى مستوى</div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] text-[#CF3A69] flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" strokeWidth={1.65} />
              </span>
              <div>
                <div className="text-[15px] font-bold text-[#2B151F]">تعقيم وأدوات مغلفة</div>
                <div className="text-[13px] text-[#8E717D] mt-0.5">ملاءات وليفة أحادية الاستخدام تفتح أمامك</div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] text-[#CF3A69] flex items-center justify-center shrink-0">
                <CalendarCheck2 className="w-5 h-5" strokeWidth={1.65} />
              </span>
              <div>
                <div className="text-[15px] font-bold text-[#2B151F]">حجز فوري وموعد مرن</div>
                <div className="text-[13px] text-[#8E717D] mt-0.5">يصل فريقنا خلال 3 ساعات من تأكيد الطلب</div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-[10px] bg-[#FFF9FA] border border-[#F3E8EC] text-[#CF3A69] flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" strokeWidth={1.65} />
              </span>
              <div>
                <div className="text-[15px] font-bold text-[#2B151F]">{cities.length} مدن رئيسية</div>
                <div className="text-[13px] text-[#8E717D] mt-0.5">الرياض، جدة، الدمام والخبر، ومكة المكرمة</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Services Grid */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-[28px] font-bold text-[#2B151F]">قائمة الجلسات الفاخرة</h2>
            <p className="text-[14px] text-[#5A3F4B] mt-1">اختاري الجلسة التي تناسب احتياجك اليوم من المساج والحمام المغربي والعناية بالبشرة</p>
          </div>
          <Link to="/services" className="text-[14px] font-bold text-[#CF3A69] hover:underline inline-flex items-center gap-1">
            <span>{servicesView === 'ready' ? `عرض جميع الخدمات (${services.length})` : 'عرض جميع الخدمات'}</span>
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>

        {servicesView === 'loading' ? (
          <CatalogGridSkeleton />
        ) : servicesView === 'error' ? (
          <CatalogLoadError kind="services" onRetry={() => void servicesQuery.refetch()} />
        ) : services.length === 0 ? (
          <EmptyState
            title="لا توجد خدمات متاحة حالياً"
            description="نعمل على تجهيز خدماتنا، يمكنكِ التواصل معنا للاستفسار."
            actionLabel="تواصلي معنا"
            onAction={() => navigate('/contact')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredServices.map((srv) => (
              <Card key={srv.id} variant="action" className="flex flex-col justify-between gap-5">
                <div className="space-y-3" onClick={() => navigate(`/services/${srv.slug}`)}>
                  <div className="flex items-center justify-between text-[12px] text-[#8E717D]">
                    <span>{srv.category} · {formatDuration(srv.durationMinutes)}</span>
                    <span className="inline-flex items-center gap-1 text-[#2B151F] font-bold tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                      {srv.rating}
                    </span>
                  </div>
                  <h3 className="text-[18px] font-bold text-[#2B151F]">{srv.nameAr}</h3>
                  <p className="text-[13px] text-[#5A3F4B] leading-relaxed line-clamp-2">{srv.shortDescription}</p>
                </div>

                <div className="pt-4 border-t border-[#F3E8EC] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[18px] font-bold text-[#CF3A69] tabular-nums">{formatPrice(srv.price)}</div>
                    {priceDisplay(srv.price, srv.originalPrice).originalPrice !== undefined && (
                      <div className="text-[12px] text-[#B5A0A8] line-through tabular-nums">
                        {formatPrice(srv.originalPrice)}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={() => navigate(`/services/${srv.slug}`)}>
                      التفاصيل
                    </Button>
                    <Button variant="primary" size="sm" onClick={() => addService(srv)}>
                      احجزي
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Packages Showcase */}
      <section className="bg-white border-y border-[#F3E8EC] py-14">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-[28px] font-bold text-[#2B151F]">باقات الاسترخاء والتوفير</h2>
              <p className="text-[14px] text-[#5A3F4B] mt-1">جلسات متكاملة مصممة ليوم دلال استثنائي بأسعار مخفضة</p>
            </div>
            <Link to="/packages" className="text-[14px] font-bold text-[#CF3A69] hover:underline">
              جميع الباقات
            </Link>
          </div>

          {packagesView === 'loading' ? (
            <CatalogGridSkeleton count={3} columns="md:grid-cols-3" />
          ) : packagesView === 'error' ? (
            <CatalogLoadError kind="packages" onRetry={() => void packagesQuery.refetch()} />
          ) : packages.length === 0 ? (
            <EmptyState
              title="لا توجد باقات متاحة حالياً"
              description="يمكنكِ استعراض خدماتنا الفردية وحجزها، وسنضيف باقات جديدة قريباً."
              actionLabel="تصفحي الخدمات"
              onAction={() => navigate('/services')}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {packages.map((pkg) => (
                <Card key={pkg.id} variant="feature" className="flex flex-col justify-between gap-5">
                  <div className="space-y-3">
                    <div className="text-[12px] font-medium text-[#CF3A69]">
                      {pkg.badgeText} · {formatDuration(pkg.durationMinutes)}
                    </div>
                    <h3 className="text-[20px] font-bold text-[#2B151F]">{pkg.nameAr}</h3>
                    <p className="text-[13px] text-[#5A3F4B] leading-relaxed">{pkg.description}</p>
                    <ul className="space-y-1.5 pt-2">
                      {pkg.serviceNames.map((name) => (
                        <li key={name} className="flex items-center gap-2 text-[13px] text-[#2B151F]">
                          <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                          <span>{name}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
  
                  <div className="pt-4 border-t border-[#F3E8EC] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[20px] font-bold text-[#2B151F] tabular-nums">{formatPrice(pkg.price)}</div>
                      {priceDisplay(pkg.price, pkg.originalPrice).discountAmount > 0 && (
                        <div className="text-[12px] text-[#10B981] font-medium tabular-nums">
                          وفّري {formatPrice(priceDisplay(pkg.price, pkg.originalPrice).discountAmount)}
                        </div>
                      )}
                    </div>
                    <PackageBookingUnavailable />
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Reviews & FAQ */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6 space-y-5">
            <div>
              <h2 className="text-[24px] font-bold text-[#2B151F]">تجارب ضيفات ليتس ريلاكس</h2>
              <p className="text-[14px] text-[#5A3F4B] mt-1">أكثر من 1,200 جلسة منزلية بتقييم 4.9 من 5</p>
            </div>
            <div className="space-y-4">
              {SEED_REVIEWS.slice(0, 3).map((rev) => (
                <Card key={rev.id} padding="compact" className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-bold text-[#2B151F]">{rev.clientName}</span>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                      ))}
                    </div>
                  </div>
                  <p className="text-[13px] text-[#5A3F4B] leading-relaxed">{rev.comment}</p>
                  <div className="text-[11px] text-[#8E717D]">
                    {rev.serviceName} · الأخصائية {rev.staffName}
                  </div>
                </Card>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div>
              <h2 className="text-[24px] font-bold text-[#2B151F]">الأسئلة الشائعة</h2>
              <p className="text-[14px] text-[#5A3F4B] mt-1">إجابات سريعة حول التجهيزات، التعقيم، والحجز المنزلي</p>
            </div>
            <Accordion
              items={SEED_FAQS.slice(0, 5).map((f) => ({
                id: f.id,
                title: f.question,
                content: f.answer,
                badge: f.category,
              }))}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
