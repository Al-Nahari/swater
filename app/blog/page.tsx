import Image from 'next/image';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import ContactButton from '@/components/Contact';
import Breadcrumbs from '@/components/Breadcrumbs';
import JsonLd from '@/components/JsonLd';
import { getPublishedArticles } from '@/features/articles/queries';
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
  const [site, articles] = await Promise.all([getSiteConfig(), getPublishedArticles()]);
  const blogTitle = site.blog_title.trim() || FALLBACK_BLOG_TITLE;
  const blogDescription = site.blog_description.trim() || FALLBACK_BLOG_DESCRIPTION;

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
              <p className="text-lg text-muted-foreground max-w-2xl">{blogDescription}</p>
            </div>
          </div>
        </section>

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
      </main>
      <Footer />
      <ContactButton />
    </>
  );
}
