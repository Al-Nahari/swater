import Image from 'next/image';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ContactButton from '@/components/Contact';
import Breadcrumbs from '@/components/Breadcrumbs';
import JsonLd from '@/components/JsonLd';
import { getPublishedArticles } from '@/features/articles/queries';
import { getServiceViewModels } from '@/lib/content/public';
import { breadcrumbSchema, buildPageMetadata, collectionPageSchema } from '@/lib/seo';
import { getSiteConfig } from '@/lib/site-config';

export const revalidate = 3600;

const FALLBACK_BLOG_TITLE = 'المدونة';
const FALLBACK_BLOG_DESCRIPTION = 'مقالات ونصائح حول المظلات والسواتر والبرجولات — اختيار الخامة، الصيانة، والأسعار.';

export async function generateMetadata() {
  const [site, articles] = await Promise.all([getSiteConfig(), getPublishedArticles()]);
  const hasArticles = articles.length > 0;

  return buildPageMetadata(site, {
    // لا نكرر اسم الموقع: القالب في layout يضيفه تلقائيًا.
    title: site.blog_title.trim() || FALLBACK_BLOG_TITLE,
    description: site.blog_description.trim() || FALLBACK_BLOG_DESCRIPTION,
    path: '/blog',
    // صفحة فارغة لا يجب أن تُفهرس — تُفتح للفهرسة تلقائيًا عند نشر أول مقال.
    noIndex: !hasArticles,
  });
}

export default async function BlogPage() {
  const [site, articles, services] = await Promise.all([
    getSiteConfig(),
    getPublishedArticles(),
    getServiceViewModels(),
  ]);
  const blogTitle = site.blog_title.trim() || FALLBACK_BLOG_TITLE;
  const blogDescription = site.blog_description.trim() || FALLBACK_BLOG_DESCRIPTION;

  const featuredServices = [...services]
    .sort((a, b) => a.priority - b.priority)
    .slice(0, 6);

  const categories = [...new Set(articles.map((article) => article.category?.name).filter(Boolean))];

  return (
    <>
      <JsonLd
        data={[
          ...(articles.length > 0
            ? [
                collectionPageSchema(site, {
                  name: `${blogTitle} — ${site.siteName}`,
                  description: blogDescription,
                  path: '/blog',
                  numberOfItems: articles.length,
                }),
              ]
            : []),
          breadcrumbSchema(site, [
            { name: 'الرئيسية', path: '/' },
            { name: 'المدونة', path: '/blog' },
          ]),
        ]}
      />
      <Header />
      <main className="pt-4" id="main-content">
        <section className="bg-gradient-desert py-12 md:py-16">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto">
              <Breadcrumbs items={[{ label: 'الرئيسية', href: '/' }, { label: 'المدونة' }]} />
              <h1 className="text-3xl md:text-5xl font-bold text-foreground mb-4">{blogTitle}</h1>
              <p className="text-lg text-muted-foreground max-w-3xl">{blogDescription}</p>
            </div>
          </div>
        </section>

        {articles.length > 0 && (
          <section className="py-10 md:py-12 bg-white border-b border-coffee-medium/10">
            <div className="container mx-auto px-4">
              <div className="max-w-3xl mx-auto space-y-5 text-base md:text-lg leading-relaxed text-muted-foreground">
                <p>
                  اختيار المظلة أو الساتر في جدة لا يعتمد على الشكل وحده. الهواء المالح القادم من البحر،
                  والرطوبة العالية صيفًا، والأمطار الموسمية المفاجئة، وحرارة الأسطح المعدنية، كلها عوامل
                  تحدد الخامة التي تدوم سنوات بدل أن تحتاج صيانة كل موسم. الدليل هنا يشرح الفرق بين
                  الخامات عمليًا: الحديد المجلفن والملون، والألمنيوم، والقماش المشدود PVC، وألواح
                  الساندويش بنل، والخشب المعالج، حتى تعرف ما تطلبه في عرض السعر.
                </p>
                <p>
                  ستجد أيضًا تفاصيل التصريف وميول الأسطح، والمسافات بين الأعمدة، وطريقة تثبيت القواعد
                  في أرضيات مختلفة، ونطاقات الأسعار التقريبية لكل نوع، والأخطاء الشائعة التي ترفع
                  التكلفة لاحقًا. إن كنت في مرحلة المقارنة، ابدأ من{' '}
                  <Link href="/mazallat-sayarat-Jeddah" className="font-semibold text-coffee-medium underline decoration-coffee-medium/30 underline-offset-4 hover:text-coffee-dark">
                    مظلات السيارات
                  </Link>{' '}
                  أو{' '}
                  <Link href="/sawatr-hadid-Jeddah" className="font-semibold text-coffee-medium underline decoration-coffee-medium/30 underline-offset-4 hover:text-coffee-dark">
                    السواتر الحديد
                  </Link>
                  ، وإن كان اهتمامك بالخصوصية والجلسات الخارجية فاقرأ عن{' '}
                  <Link href="/jalsat-borjolat-Jeddah" className="font-semibold text-coffee-medium underline decoration-coffee-medium/30 underline-offset-4 hover:text-coffee-dark">
                    جلسات البرجولات
                  </Link>
                  . كل مقال مرتبط بصفحة الخدمة المناسبة حتى تنتقل من الفكرة إلى التنفيذ مباشرة.
                </p>
              </div>

              {categories.length > 1 && (
                <div className="max-w-3xl mx-auto mt-8 flex flex-wrap gap-2">
                  {categories.map((category) => (
                    <span
                      key={category}
                      className="rounded-full border border-coffee-medium/25 bg-white px-4 py-1.5 text-sm font-medium text-coffee-dark"
                    >
                      {category}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        <section className="py-14 md:py-16 bg-white">
          <div className="container mx-auto px-4">
            {articles.length === 0 ? (
              <div className="text-center max-w-xl mx-auto">
                <p className="text-lg font-medium text-foreground mb-2">لا توجد مقالات منشورة حاليًا.</p>
                <p className="text-muted-foreground mb-6">نعمل على تجهيز محتوى مفيد عن المظلات والسواتر — يمكنك الآن تصفح أعمالنا أو طلب استشارة مجانية.</p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Link href="/gallery" className="inline-flex justify-center rounded-xl bg-gradient-primary px-6 py-3 font-semibold text-white hover:shadow-lg transition-shadow">
                    تصفح معرض الأعمال
                  </Link>
                  <Link href="/#contact" className="inline-flex justify-center rounded-xl border border-coffee-medium/30 px-6 py-3 font-semibold text-foreground hover:bg-white transition-colors">
                    اطلب عرض سعر
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
                {articles.map((article) => (
                  <Link
                    key={article.id}
                    href={`/blog/${article.slug}`}
                    className="group flex flex-col bg-gradient-desert rounded-2xl overflow-hidden border border-coffee-medium/15 hover:border-coffee-medium/40 hover:shadow-lg transition-all"
                  >
                    {article.coverImage && (
                      <div className="relative aspect-[16/9] overflow-hidden">
                        <Image
                          src={article.coverImage}
                          alt={article.coverImageAlt ?? article.title}
                          fill
                          className="object-cover group-hover:scale-105 transition-transform duration-500"
                          sizes="(max-width: 768px) 100vw, 33vw"
                        />
                      </div>
                    )}
                    <div className="p-5">
                      {article.category && (
                        <span className="inline-block text-xs font-medium text-coffee-medium mb-2">{article.category.name}</span>
                      )}
                      <h2 className="font-bold text-foreground mb-2 group-hover:text-coffee-medium transition-colors">{article.title}</h2>
                      <p className="text-sm text-muted-foreground line-clamp-2">{article.excerpt}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        {featuredServices.length > 0 && (
          <section className="py-14 md:py-16 bg-white border-t border-coffee-medium/10" aria-labelledby="blog-services-heading">
            <div className="container mx-auto px-4">
              <div className="max-w-4xl mx-auto text-center mb-10">
                <h2 id="blog-services-heading" className="text-2xl md:text-3xl font-bold text-foreground mb-3">
                  ابدأ من الخدمة التي تحتاجها
                </h2>
                <p className="text-muted-foreground max-w-2xl mx-auto">
                  صفحة كل خدمة تعرض الخامات والمقاسات وخطوات التنفيذ و أمثلة منفذة في جدة ومكة.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4 max-w-6xl mx-auto">
                {featuredServices.map((service) => (
                  <Link
                    key={service.id}
                    href={`/${service.slug}`}
                    className="group rounded-xl border border-coffee-medium/15 bg-white p-5 hover:border-coffee-medium/40 hover:shadow-md transition-all"
                  >
                    <span className="font-semibold text-foreground group-hover:text-coffee-medium transition-colors">
                      {service.shortTitle}
                    </span>
                    <p className="mt-1.5 text-sm text-muted-foreground line-clamp-2">{service.description}</p>
                  </Link>
                ))}
              </div>
              <div className="text-center mt-8">
                <Link
                  href="/gallery"
                  className="inline-flex justify-center rounded-xl border border-coffee-medium/30 px-6 py-3 font-semibold text-foreground hover:bg-gradient-desert transition-colors"
                >
                  شاهد المشاريع المنفذة
                </Link>
              </div>
            </div>
          </section>
        )}
      </main>
      <Footer />
      <ContactButton />
    </>
  );
}
