import { notFound } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ContactButton from '@/components/Contact';
import Breadcrumbs from '@/components/Breadcrumbs';
import JsonLd from '@/components/JsonLd';
import {
  getAllPublishedArticleSlugs,
  getPublishedArticleBySlug,
  getRelatedPublishedArticles,
} from '@/features/articles/queries';
import { articleSchema, breadcrumbSchema, buildPageMetadata } from '@/lib/seo';
import { getSiteConfig } from '@/lib/site-config';
import {
  getServiceViewModels,
  pickServicesForKeywords,
  redirectIfMoved,
} from '@/lib/content/public';

export const dynamicParams = true;
export const revalidate = 3600;

export async function generateStaticParams() {
  const slugs = await getAllPublishedArticleSlugs();
  return slugs.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [site, article] = await Promise.all([getSiteConfig(), getPublishedArticleBySlug(slug)]);

  if (!article) {
    return buildPageMetadata(site, { title: 'مقال غير موجود', description: 'الصفحة غير متوفرة', path: `/blog/${slug}`, noIndex: true });
  }

  return buildPageMetadata(site, {
    title: article.metaTitle || article.title,
    description: article.metaDescription || article.excerpt,
    path: `/blog/${article.slug}`,
    keywords: article.keywords,
    image: article.coverImage,
    type: 'article',
    publishedTime: article.publishedAt ?? article.createdAt,
    modifiedTime: article.updatedAt,
  });
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [site, article] = await Promise.all([getSiteConfig(), getPublishedArticleBySlug(slug)]);
  if (!article) {
    await redirectIfMoved(`/blog/${slug}`);
    notFound();
  }

  const [allServices, relatedArticles] = await Promise.all([
    getServiceViewModels(),
    getRelatedPublishedArticles(article.keywords, { excludeSlug: article.slug, limit: 3 }),
  ]);
  const relatedServices = pickServicesForKeywords(article.keywords, allServices, 3);
  const lastUpdated = new Intl.DateTimeFormat('ar-SA-u-ca-gregory', { dateStyle: 'long' }).format(
    article.updatedAt
  );

  const jsonLd = [
    articleSchema(site, {
      headline: article.title,
      description: article.excerpt,
      path: `/blog/${article.slug}`,
      image: article.coverImage || site.og_image,
      datePublished: article.publishedAt ?? article.createdAt,
      dateModified: article.updatedAt,
    }),
    breadcrumbSchema(site, [
      { name: 'الرئيسية', path: '/' },
      { name: 'المدونة', path: '/blog' },
      { name: article.title, path: `/blog/${article.slug}` },
    ]),
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      <Header />
      <main className="pt-4" id="main-content">
        <section className="bg-gradient-desert py-12 md:py-16">
          <div className="container mx-auto px-4">
            <div className="max-w-3xl mx-auto">
              <Breadcrumbs
                items={[{ label: 'الرئيسية', href: '/' }, { label: 'المدونة', href: '/blog' }, { label: article.title }]}
              />
              {article.category && (
                <span className="inline-block rounded-full bg-coffee-medium/95 px-3 py-1 text-xs font-medium text-white mb-4">
                  {article.category.name}
                </span>
              )}
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-6 leading-tight">{article.title}</h1>
              {article.coverImage && (
                <figure className="relative aspect-[16/9] rounded-2xl overflow-hidden shadow-2xl mb-4">
                  <Image src={article.coverImage} alt={article.coverImageAlt ?? article.title} fill className="object-cover" priority />
                </figure>
              )}
            </div>
          </div>
        </section>

        <section className="py-14 md:py-16 bg-white">
          <div className="container mx-auto px-4">
            <div className="max-w-3xl mx-auto">
              <article
                className="prose-content text-lg text-muted-foreground leading-relaxed space-y-5"
                // المحتوى معقّم مسبقًا (sanitize-html) في features/articles/actions.ts قبل الحفظ في قاعدة البيانات
                dangerouslySetInnerHTML={{ __html: article.content }}
              />

              <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-coffee-medium/15 pt-6 text-sm text-muted-foreground">
                <p>
                  آخر تحديث: <time dateTime={article.updatedAt.toISOString()}>{lastUpdated}</time>
                </p>
                <Link
                  href="/blog"
                  className="font-semibold text-coffee-medium underline decoration-coffee-medium/30 underline-offset-4 hover:text-coffee-dark"
                >
                  العودة إلى كل المقالات
                </Link>
              </div>
            </div>
          </div>
        </section>

        {relatedServices.length > 0 && (
          <section className="py-14 md:py-16 bg-gradient-desert" aria-labelledby="article-services-heading">
            <div className="container mx-auto px-4">
              <div className="max-w-5xl mx-auto">
                <h2
                  id="article-services-heading"
                  className="text-2xl md:text-3xl font-bold text-foreground mb-3 text-center"
                >
                  الخدمات المرتبطة بهذا الدليل
                </h2>
                <p className="text-muted-foreground text-center max-w-2xl mx-auto mb-10">
                  تفاصيل التنفيذ والخامات والأسعار التقديرية لكل خدمة، مع أمثلة من مشاريعنا في جدة ومكة.
                </p>
                <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-6">
                  {relatedServices.map((service) => (
                    <Link
                      key={service.id}
                      href={`/${service.slug}`}
                      className="group flex flex-col bg-white rounded-2xl overflow-hidden border border-coffee-medium/15 hover:border-coffee-medium/40 hover:shadow-lg transition-all"
                    >
                      {service.image && (
                        <div className="relative aspect-[16/10] overflow-hidden">
                          <Image
                            src={service.image}
                            alt={service.imageAlt}
                            fill
                            className="object-cover group-hover:scale-105 transition-transform duration-500"
                            sizes="(max-width: 768px) 100vw, 33vw"
                            quality={70}
                          />
                        </div>
                      )}
                      <div className="p-5">
                        <h3 className="font-bold text-foreground mb-2 group-hover:text-coffee-medium transition-colors">
                          {service.shortTitle}
                        </h3>
                        <p className="text-sm text-muted-foreground line-clamp-2">{service.description}</p>
                        <span className="inline-block mt-3 text-sm font-semibold text-coffee-medium">
                          تفاصيل الخدمة ←
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {relatedArticles.length > 0 && (
          <section className="py-14 md:py-16 bg-white" aria-labelledby="article-related-heading">
            <div className="container mx-auto px-4">
              <div className="max-w-5xl mx-auto">
                <h2
                  id="article-related-heading"
                  className="text-2xl md:text-3xl font-bold text-foreground mb-8 text-center"
                >
                  مقالات ذات صلة
                </h2>
                <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-6">
                  {relatedArticles.map((item) => (
                    <Link
                      key={item.id}
                      href={`/blog/${item.slug}`}
                      className="group flex flex-col rounded-2xl border border-coffee-medium/15 p-5 hover:border-coffee-medium/40 hover:shadow-lg transition-all"
                    >
                      <h3 className="font-bold text-foreground mb-2 group-hover:text-coffee-medium transition-colors">
                        {item.title}
                      </h3>
                      <p className="text-sm text-muted-foreground line-clamp-3">{item.excerpt}</p>
                      <span className="inline-block mt-3 text-sm font-semibold text-coffee-medium">
                        اقرأ المقال ←
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="py-14 md:py-16 bg-gradient-primary text-white">
          <div className="container mx-auto px-4">
            <div className="max-w-3xl mx-auto text-center">
              <h2 className="text-2xl md:text-3xl font-bold mb-3">تحتاج عرض سعر لمساحتك؟</h2>
              <p className="text-white/85 mb-8">
                أرسل مقاسات المساحة وصورة للموقع، ونعود إليك بخيارات الخامة والتكلفة ومدة التنفيذ.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Link
                  href="/#contact"
                  className="inline-flex justify-center rounded-xl bg-white px-6 py-3 font-semibold text-coffee-dark hover:shadow-lg transition-shadow"
                >
                  اطلب عرض سعر
                </Link>
                <Link
                  href="/gallery"
                  className="inline-flex justify-center rounded-xl border border-white/40 px-6 py-3 font-semibold text-white hover:bg-white/10 transition-colors"
                >
                  تصفح معرض الأعمال
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <ContactButton />
    </>
  );
}
