import Link from 'next/link';
import { getSiteConfig } from '@/lib/site-config';
import { getServiceViewModels } from '@/lib/content/public';

export default async function Footer() {
  const [site, services] = await Promise.all([getSiteConfig(), getServiceViewModels()]);
  const canopies = services.filter((s) => s.group === 'canopies');
  const shades = services.filter((s) => s.group === 'screens');
  const additional = services.filter((s) => s.group !== 'canopies' && s.group !== 'screens');

  const currentYear = new Date().getFullYear();
  const companyName = site.company_name || site.siteName;
  const mapQuery = encodeURIComponent(
    [companyName, site.company_address, site.city].filter(Boolean).join(' ')
  );
  const mapHref = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;

  return (
    <footer className="bg-night texture-grain text-white/70">
      {/* شريط دعوة ختامي — قبل الأعمدة، ليكون آخر ما يقرأه الزائر فعلياً هو دعوة للتواصل */}
      <div className="border-b border-white/10">
        <div className="container mx-auto px-4 py-14">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="text-center lg:text-right">
              <h3 className="font-display text-3xl md:text-4xl font-extrabold text-white mb-2">
                {site.footer_cta_title}
              </h3>
              <p className="text-white/60">{site.footer_cta_subtitle}</p>
            </div>
            <div className="flex gap-3 shrink-0">
              <a
                href={site.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-2xl bg-gradient-sun text-night px-7 py-3.5 font-bold hover:-translate-y-0.5 transition-transform duration-300"
              >
                تواصل واتساب
              </a>
              <a
                href={site.phoneHref}
                className="rounded-2xl border border-white/20 text-white px-7 py-3.5 font-bold hover:border-sun hover:text-sun transition-colors duration-300"
              >
                {site.company_phone}
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-16">
        <div className="grid lg:grid-cols-[1.3fr_0.7fr_0.7fr_0.7fr_1.1fr] gap-10">
          {/* عن الشركة — أوسع عمود، بدل التساوي الآلي */}
          <div>
            <h3 className="font-display text-xl font-bold mb-4 text-white">{companyName}</h3>
            <p className="text-white/55 mb-6 text-sm leading-relaxed max-w-xs">
              {site.company_seo_description}
            </p>
            <div className="flex items-center gap-2 text-xs text-sun-light/80 border border-white/10 rounded-full px-4 py-2 w-fit">
              <span className="w-2 h-2 rounded-full bg-sun animate-pulse-glow" />
              متاحون الآن — {site.company_working_hours}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold mb-5 text-sun-light tracking-wide">مظلات</h4>
            <ul className="space-y-3">
              {canopies.slice(0, 3).map((service) => (
                <li key={service.id}>
                  <Link href={`/${service.slug}`} className="text-white/55 hover:text-white transition-colors text-sm">
                    {service.shortTitle}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold mb-5 text-sun-light tracking-wide">سواتر</h4>
            <ul className="space-y-3">
              {shades.slice(0, 3).map((service) => (
                <li key={service.id}>
                  <Link href={`/${service.slug}`} className="text-white/55 hover:text-white transition-colors text-sm">
                    {service.shortTitle}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold mb-5 text-sun-light tracking-wide">خدمات أخرى</h4>
            <ul className="space-y-3">
              {additional.slice(0, 2).map((service) => (
                <li key={service.id}>
                  <Link href={`/${service.slug}`} className="text-white/55 hover:text-white transition-colors text-sm">
                    {service.shortTitle}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/#services" className="text-white/55 hover:text-white transition-colors text-sm">
                  جميع الخدمات
                </Link>
              </li>
              <li>
                <Link href="/gallery" className="text-white/55 hover:text-white transition-colors text-sm">
                  معرض الأعمال
                </Link>
              </li>
              <li>
                <Link href="/blog" className="text-white/55 hover:text-white transition-colors text-sm">
                  المدونة
                </Link>
              </li>
            </ul>
          </div>

          {/* رابط خرائط مباشر بدل iframe خارجي يعيد التوجيه ويسبب أخطاء عرض */}
          <div>
            <h4 className="text-sm font-bold mb-5 text-sun-light tracking-wide">موقعنا</h4>
            <a
              href={mapHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`فتح موقع ${companyName} على خرائط Google`}
              className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 mb-4 hover:border-sun/40 hover:bg-white/[0.05] transition-colors"
            >
              <span
                className="grid place-items-center w-10 h-10 rounded-xl bg-sun/10 text-sun-light shrink-0"
                aria-hidden="true"
              >
                <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5">
                  <path
                    d="M12 21s7-5.1 7-11a7 7 0 1 0-14 0c0 5.9 7 11 7 11Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <circle cx="12" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.8" />
                </svg>
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-white">موقعنا على الخريطة</span>
                <span className="block text-xs text-white/50 truncate">
                  {site.company_address || site.city || 'جدة'}
                </span>
              </span>
            </a>
            <address className="not-italic space-y-1.5 text-sm text-white/55">
              <p>{site.company_address}</p>
              {site.company_email && (
                <p>
                  <a href={`mailto:${site.company_email}`} className="hover:text-white transition-colors">
                    {site.company_email}
                  </a>
                </p>
              )}
              {site.socialLinks.length > 0 && (
                <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-2">
                  {site.socialLinks.map((s) => (
                    <li key={s.key}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer me" className="hover:text-white transition-colors">
                        {s.label}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </address>
          </div>
        </div>

        <div className="border-t border-white/10 mt-14 pt-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-white/40">
          <p>© {currentYear} {companyName}. جميع الحقوق محفوظة.</p>
          <p>{site.company_tagline}</p>
        </div>
      </div>
    </footer>
  );
}