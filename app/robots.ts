import type { MetadataRoute } from 'next';
import { getSiteConfig } from '@/lib/site-config';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const site = await getSiteConfig();
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // ملاحظة: لا نحجب /_next/ حتى يتمكن Googlebot من تحميل CSS/JS وعرض الصفحة بالكامل
        disallow: ['/admin/', '/api/'],
      },
    ],
    sitemap: `${site.siteUrl}/sitemap.xml`,
    host: site.siteUrl,
  };
}
