import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ContactButton from '@/components/Contact';
import GalleryBrowser from '@/components/GalleryBrowser';
import Breadcrumbs from '@/components/Breadcrumbs';
import JsonLd from '@/components/JsonLd';
import { getGalleryImages, getGalleryTypes, getProjectViewModels, getServiceViewModels } from '@/lib/content/public';
import { getSiteConfig } from '@/lib/site-config';
import {
  breadcrumbSchema,
  buildPageMetadata,
  collectionPageSchema,
} from '@/lib/seo';

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteConfig();
  return buildPageMetadata(site, {
    title: `${site.gallery_title} | ${site.siteName}`,
    description: site.gallery_description,
    path: '/gallery',
  });
}

export default async function GalleryPage() {
  const [site, images, projects, services] = await Promise.all([
    getSiteConfig(),
    getGalleryImages(),
    getProjectViewModels(),
    getServiceViewModels(),
  ]);
  const types = getGalleryTypes(images);
  const inCity = site.city ? ` في ${site.city}` : '';
  const featuredServices = [...services].sort((a, b) => a.priority - b.priority).slice(0, 6);

  return (
    <>
      <JsonLd
        data={[
          collectionPageSchema(site, {
            name: `${site.gallery_title} — ${site.siteName}`,
            description: site.gallery_description,
            path: '/gallery',
            numberOfItems: images.length,
          }),
          breadcrumbSchema(site, [
            { name: 'الرئيسية', path: '/' },
            { name: 'معرض الأعمال', path: '/gallery' },
          ]),
        ]}
      />
      <Header />
      <main className="pt-4" id="main-content">
        <section className="bg-gradient-desert py-12 md:py-16">
          <div className="container mx-auto px-4">
            <div className="max-w-6xl mx-auto">
              <Breadcrumbs
                items={[
                  { label: 'الرئيسية', href: '/' },
                  { label: 'معرض الأعمال' },
                ]}
              />
              <div className="text-center mb-10">
                <h1 className="text-3xl md:text-5xl font-bold text-foreground mb-4">
                  {site.gallery_title}
                </h1>
                <p className="text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
                  {images.length} صورة من مشاريعنا{inCity}. كل صورة تعرض{' '}
                  <strong className="text-foreground font-medium">اسم العمل</strong> و{' '}
                  <strong className="text-foreground font-medium">نوعه</strong> — يمكنك
                  التصفية حسب التصنيف أو فتح الصورة للمعاينة الكاملة.
                </p>
              </div>

              <div className="max-w-3xl mx-auto space-y-4 text-base md:text-lg text-muted-foreground leading-relaxed">
                <p>
                  الصور هنا ليست لقطات عشوائية. كل مشروع يوضح كيف تعاملنا مع مساحة حقيقية في جدة أو مكة:
                  اتجاه الشمس، ومسارات الحركة، ونوع الأرضية، وطريقة تصريف الماء. ستلاحظ الفرق في
                  التفاصيل بين مظلة مواقف كاملة ومظلة مدخل صغيرة، وبين ساتر حديدي مغلق وساتر ليزر
                  يمر منه الضوء. هذه التفاصيل هي ما يحدد العمر والتكلفة على المدى الطويل.
                </p>
                <p>
                  استخدم المعرض للمقارنة قبل طلب عرض السعر: هل تريد شكلًا هرميًا أم مقوسًا؟ هل تحتاج
                  خصوصية كاملة أم حجبًا جزئيًا؟ وهل الموقع قريب من البحر بحيث يحتاج مقاومة صدأ أعلى؟
                  كل مشروع في المعرض مرتبط بصفحة الخدمة المنفذة، ويمكنك الانتقال منها إلى تفاصيل
                  الخامات والأسئلة الشائعة قبل التواصل معنا.
                </p>
              </div>

            </div>
          </div>
        </section>

        {/* Featured Projects — Portfolio مع وصف تفصيلي لكل مشروع */}
        <section className="py-14 md:py-16 bg-white" aria-labelledby="projects-heading">
          <div className="container mx-auto px-4">
            <div className="max-w-6xl mx-auto">
              <div className="text-center mb-10">
                <h2 id="projects-heading" className="text-2xl md:text-3xl font-bold text-foreground mb-3">
                  مشاريع مميزة — دراسات حالة تفصيلية
                </h2>
                <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                  تفاصيل كاملة عن كل مشروع: التصميم، الخامات المستخدمة، ومدة التنفيذ
                </p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {projects.map((project) => (
                  <Link
                    key={project.slug}
                    href={`/gallery/${project.slug}`}
                    className="group flex flex-col bg-gradient-desert rounded-2xl overflow-hidden border border-coffee-medium/15 hover:border-coffee-medium/40 hover:shadow-lg transition-all"
                  >
                    <div className="relative aspect-[16/9] overflow-hidden">
                      <Image
                        src={project.coverImage}
                        alt={project.coverAlt}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                        sizes="(max-width: 768px) 100vw, 33vw"
                        quality={80}
                      />
                      <span className="absolute top-3 right-3 rounded-full bg-coffee-medium/95 px-3 py-1 text-xs font-medium text-white">
                        {project.serviceLabel}
                      </span>
                    </div>
                    <div className="p-5">
                      <h3 className="font-bold text-foreground mb-2 group-hover:text-coffee-medium transition-colors">
                        {project.title}
                      </h3>
                      <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                        {project.summary}
                      </p>
                      <span className="inline-block text-sm font-semibold text-coffee-medium">
                        تفاصيل المشروع ←
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Services linked from the gallery */}
        {featuredServices.length > 0 && (
          <section className="py-12 bg-white border-t border-coffee-medium/10" aria-labelledby="gallery-services-heading">
            <div className="container mx-auto px-4">
              <div className="max-w-6xl mx-auto">
                <h2 id="gallery-services-heading" className="text-xl md:text-2xl font-bold text-foreground mb-6 text-center">
                  الخدمات التي تنفذها هذه المشاريع
                </h2>
                <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {featuredServices.map((service) => (
                    <Link
                      key={service.id}
                      href={`/${service.slug}`}
                      className="rounded-xl border border-coffee-medium/15 bg-white px-4 py-3 text-sm font-semibold text-foreground hover:border-coffee-medium/40 hover:text-coffee-medium transition-colors"
                    >
                      {service.shortTitle}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Full photo browser */}
        <section className="py-14 md:py-16 bg-gradient-desert" aria-labelledby="all-photos-heading">
          <div className="container mx-auto px-4">
            <div className="max-w-6xl mx-auto">
              <div className="text-center mb-10">
                <h2 id="all-photos-heading" className="text-2xl md:text-3xl font-bold text-foreground mb-3">
                  جميع الصور
                </h2>
                <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                  {images.length} صورة من مشاريعنا{inCity} — تصفية حسب النوع
                </p>
              </div>
              <GalleryBrowser images={images} types={types} />
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <ContactButton />
    </>
  );
}
