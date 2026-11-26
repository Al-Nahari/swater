import type { MetadataRoute } from 'next';
import { prisma } from '@/lib/db/prisma';
import { getSiteConfig } from '@/lib/site-config';

export const revalidate = 3600;

/** كل التواريخ (lastModified) حقيقية من قاعدة البيانات — لا تواريخ ثابتة */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await getSiteConfig();
  const base = site.siteUrl;

  const [services, projects, articles, latestGallery, latestSettings] = await Promise.all([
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
  ]);

  const newest = (dates: (Date | undefined)[]) =>
    dates.filter((d): d is Date => Boolean(d)).sort((a, b) => b.getTime() - a.getTime())[0];

  const homeDate = newest([latestSettings?.updatedAt, ...services.map((s) => s.updatedAt)]);
  const galleryDate = newest([latestGallery?.createdAt, ...projects.map((p) => p.updatedAt)]);
  const blogDate = newest(articles.map((a) => a.updatedAt));

  return [
    { url: base, lastModified: homeDate, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/gallery`, lastModified: galleryDate, changeFrequency: 'weekly', priority: 0.9 },
    ...(articles.length > 0
      ? [{ url: `${base}/blog`, lastModified: blogDate, changeFrequency: 'weekly' as const, priority: 0.7 }]
      : []),
    ...services.map((s) => ({
      url: `${base}/${s.slug}`,
      lastModified: s.updatedAt,
      changeFrequency: 'monthly' as const,
      priority: s.priority === 1 ? 0.85 : s.priority === 2 ? 0.75 : 0.65,
    })),
    ...projects.map((p) => ({
      url: `${base}/gallery/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: 'yearly' as const,
      priority: 0.6,
    })),
    ...articles.map((a) => ({
      url: `${base}/blog/${a.slug}`,
      lastModified: a.updatedAt,
      changeFrequency: 'monthly' as const,
      priority: 0.5,
    })),
  ];
}
