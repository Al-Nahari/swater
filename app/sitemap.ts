import type { MetadataRoute } from 'next';
import { prisma } from '@/lib/db/prisma';
import { getSiteConfig } from '@/lib/site-config';

/**
 * خريطة الموقع تُبنى عند كل طلب (force-dynamic) لأن محتواها يأتي من قاعدة البيانات
 * ويتغيّر من لوحة الإدارة. التخزين المؤقت الثابت كان يترك روابط قديمة/محوّلة في الخريطة.
 */
export const dynamic = 'force-dynamic';

const normalizePath = (path: string) => path.trim().replace(/\/+$/, '') || '/';

/** كل التواريخ (lastModified) حقيقية من قاعدة البيانات — لا تواريخ ثابتة */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await getSiteConfig();
  const base = site.siteUrl.replace(/\/+$/, '');

  const [services, projects, articles, latestGallery, latestSettings, redirects] = await Promise.all([
    prisma.service.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { slug: true, priority: true, updatedAt: true },
    }),
    prisma.project.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { slug: true, updatedAt: true },
    }),
    prisma.article.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { slug: true, updatedAt: true },
    }),
    prisma.galleryItem.findFirst({ where: { isActive: true }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } }),
    prisma.siteSetting.findFirst({ orderBy: { updatedAt: 'desc' }, select: { updatedAt: true } }),
    prisma.redirect.findMany({ select: { fromPath: true } }),
  ]);

  // لا نضع في الخريطة أي رابط معروف أنه يحوّل إلى رابط آخر (301/308).
  const redirectedPaths = new Set(redirects.map((r) => normalizePath(r.fromPath)));

  const newest = (dates: (Date | undefined)[]) =>
    dates.filter((d): d is Date => Boolean(d)).sort((a, b) => b.getTime() - a.getTime())[0];

  const homeDate = newest([latestSettings?.updatedAt, ...services.map((s) => s.updatedAt)]);
  const galleryDate = newest([latestGallery?.createdAt, ...projects.map((p) => p.updatedAt)]);
  const blogDate = newest(articles.map((a) => a.updatedAt));

  const serviceUrls = services
    .filter((s) => !redirectedPaths.has(normalizePath(`/${s.slug}`)))
    .map((s) => ({
      url: `${base}/${s.slug}`,
      lastModified: s.updatedAt,
      changeFrequency: 'monthly' as const,
      priority: s.priority === 1 ? 0.85 : s.priority === 2 ? 0.75 : 0.65,
    }));

  const projectUrls = projects
    .filter((p) => !redirectedPaths.has(normalizePath(`/gallery/${p.slug}`)))
    .map((p) => ({
      url: `${base}/gallery/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: 'yearly' as const,
      priority: 0.6,
    }));

  const articleUrls = articles
    .filter((a) => !redirectedPaths.has(normalizePath(`/blog/${a.slug}`)))
    .map((a) => ({
      url: `${base}/blog/${a.slug}`,
      lastModified: a.updatedAt,
      changeFrequency: 'monthly' as const,
      priority: 0.5,
    }));

  return [
    { url: base, lastModified: homeDate, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/gallery`, lastModified: galleryDate, changeFrequency: 'weekly', priority: 0.9 },
    ...(articles.length > 0 && !redirectedPaths.has('/blog')
      ? [{ url: `${base}/blog`, lastModified: blogDate, changeFrequency: 'weekly' as const, priority: 0.7 }]
      : []),
    ...serviceUrls,
    ...projectUrls,
    ...articleUrls,
  ];
}
