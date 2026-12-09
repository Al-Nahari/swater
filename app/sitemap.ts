import type { MetadataRoute } from 'next';
import { prisma } from '@/lib/db/prisma';
import { getSiteConfig, resolveOgImage, resolvePublicImageUrl } from '@/lib/site-config';

/**
 * خريطة الموقع تُبنى عند كل طلب (force-dynamic) لأن محتواها يأتي من قاعدة البيانات
 * ويتغيّر من لوحة الإدارة. التخزين المؤقت الثابت كان يترك روابط قديمة/محوّلة في الخريطة.
 * تتضمن صور الصفحات (Image Sitemap) لتحسين ظهورها في بحث الصور.
 */
export const dynamic = 'force-dynamic';
export const revalidate = 0;

const normalizePath = (path: string) => path.trim().replace(/\/+$/, '') || '/';

type ImageSite = Awaited<ReturnType<typeof getSiteConfig>>;

/** يبني روابط صور مطلقة وفريدة، ويتجاهل القيم الفارغة. */
function imageUrls(site: ImageSite, values: (string | null | undefined)[]): string[] {
  return Array.from(
    new Set(
      values
        .map((value) => value?.trim())
        .filter((value): value is string => Boolean(value))
        .map((value) => resolvePublicImageUrl(site, value))
    )
  );
}

/** كل التواريخ (lastModified) حقيقية من قاعدة البيانات — لا تواريخ ثابتة */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await getSiteConfig();
  const base = site.siteUrl.replace(/\/+$/, '');

  const [services, projects, articles, galleryItems, latestGallery, latestSettings, latestTestimonial, redirects] =
    await Promise.all([
      prisma.service.findMany({
        where: { status: 'PUBLISHED', deletedAt: null },
        select: {
          slug: true,
          priority: true,
          updatedAt: true,
          coverImage: true,
          images: {
            select: { url: true, createdAt: true },
            orderBy: { order: 'asc' },
            take: 5,
          },
        },
      }),
      prisma.project.findMany({
        where: { status: 'PUBLISHED', deletedAt: null },
        select: {
          slug: true,
          updatedAt: true,
          coverImage: true,
          images: {
            select: { url: true, createdAt: true },
            orderBy: { order: 'asc' },
            take: 5,
          },
        },
      }),
      prisma.article.findMany({
        where: { status: 'PUBLISHED', deletedAt: null },
        select: { slug: true, updatedAt: true, coverImage: true },
      }),
      prisma.galleryItem.findMany({
        where: { isActive: true },
        orderBy: { order: 'asc' },
        take: 20,
        select: { url: true },
      }),
      prisma.galleryItem.findFirst({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
      prisma.siteSetting.findFirst({
        orderBy: { updatedAt: 'desc' },
        select: { updatedAt: true },
      }),
      prisma.testimonial.findFirst({
        where: { isActive: true },
        orderBy: { updatedAt: 'desc' },
        select: { updatedAt: true },
      }),
      prisma.redirect.findMany({ select: { fromPath: true } }),
    ]);

  // لا نضع في الخريطة أي رابط معروف أنه يحوّل إلى رابط آخر (301/308).
  const redirectedPaths = new Set(redirects.map((r) => normalizePath(r.fromPath)));

  const newest = (dates: (Date | undefined)[]) =>
    dates.filter((d): d is Date => Boolean(d)).sort((a, b) => b.getTime() - a.getTime())[0];

  const homeDate = newest([
    latestSettings?.updatedAt,
    latestTestimonial?.updatedAt,
    ...services.map((s) => s.updatedAt),
  ]);
  const galleryDate = newest([latestGallery?.createdAt, ...projects.map((p) => p.updatedAt)]);
  const blogDate = newest(articles.map((a) => a.updatedAt));

  const serviceUrls = services
    .filter((s) => !redirectedPaths.has(normalizePath(`/${s.slug}`)))
    .map((s) => ({
      url: `${base}/${s.slug}`,
      lastModified: newest([s.updatedAt, ...s.images.map((image) => image.createdAt)]),
      changeFrequency: 'monthly' as const,
      priority: s.priority === 1 ? 0.85 : s.priority === 2 ? 0.75 : 0.65,
      images: imageUrls(site, [s.coverImage, ...s.images.map((image) => image.url)]),
    }));

  const projectUrls = projects
    .filter((p) => !redirectedPaths.has(normalizePath(`/gallery/${p.slug}`)))
    .map((p) => ({
      url: `${base}/gallery/${p.slug}`,
      lastModified: newest([p.updatedAt, ...p.images.map((image) => image.createdAt)]),
      changeFrequency: 'yearly' as const,
      priority: 0.6,
      images: imageUrls(site, [p.coverImage, ...p.images.map((image) => image.url)]),
    }));

  const articleUrls = articles
    .filter((a) => !redirectedPaths.has(normalizePath(`/blog/${a.slug}`)))
    .map((a) => ({
      url: `${base}/blog/${a.slug}`,
      lastModified: a.updatedAt,
      changeFrequency: 'monthly' as const,
      priority: 0.5,
      ...(a.coverImage ? { images: imageUrls(site, [a.coverImage]) } : {}),
    }));

  return [
    {
      url: base,
      lastModified: homeDate,
      changeFrequency: 'weekly',
      priority: 1,
      images: [resolveOgImage(site)],
    },
    {
      url: `${base}/gallery`,
      lastModified: galleryDate,
      changeFrequency: 'weekly',
      priority: 0.9,
      images: imageUrls(site, galleryItems.map((item) => item.url)),
    },
    ...(articles.length > 0 && !redirectedPaths.has('/blog')
      ? [{ url: `${base}/blog`, lastModified: blogDate, changeFrequency: 'weekly' as const, priority: 0.7 }]
      : []),
    ...serviceUrls,
    ...projectUrls,
    ...articleUrls,
  ];
}
