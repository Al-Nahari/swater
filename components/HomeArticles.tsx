import Link from 'next/link';
import { getPublishedArticles } from '@/features/articles/queries';

/** أحدث المقالات على الصفحة الرئيسية — روابط مباشرة من الصفحة الأكثر زيارة إلى الأدلة الطويلة. */
export default async function HomeArticles() {
  const articles = (await getPublishedArticles()).slice(0, 4);
  if (articles.length === 0) return null;

  return (
    <section className="py-14 md:py-16 bg-white border-t border-coffee-medium/10" aria-labelledby="home-articles-heading">
      <div className="container mx-auto px-4">
        <div className="max-w-3xl mx-auto text-center mb-10">
          <h2 id="home-articles-heading" className="text-2xl md:text-3xl font-bold text-foreground mb-3">
            أدلة عملية قبل أن تطلب عرض سعر
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            مقالات تشرح الفرق بين الخامات، ونطاقات الأسعار، وأخطاء التنفيذ الشائعة في جدة ومكة والطائف.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 max-w-6xl mx-auto">
          {articles.map((article) => (
            <Link
              key={article.id}
              href={`/blog/${article.slug}`}
              className="group flex flex-col rounded-2xl border border-coffee-medium/15 bg-gradient-desert p-5 hover:border-coffee-medium/40 hover:shadow-md transition-all"
            >
              {article.category && (
                <span className="text-xs font-medium text-coffee-medium mb-2">{article.category.name}</span>
              )}
              <h3 className="font-bold text-foreground mb-2 group-hover:text-coffee-medium transition-colors">
                {article.title}
              </h3>
              <p className="text-sm text-muted-foreground line-clamp-3">{article.excerpt}</p>
            </Link>
          ))}
        </div>

        <div className="text-center mt-8">
          <Link
            href="/blog"
            className="inline-flex justify-center rounded-xl border border-coffee-medium/30 px-6 py-3 font-semibold text-foreground hover:bg-gradient-desert transition-colors"
          >
            كل المقالات والأدلة
          </Link>
        </div>
      </div>
    </section>
  );
}
