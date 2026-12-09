import 'server-only';
import { after } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { indexNowEnabled, normalizeSiteUrl, submitIndexNow, type IndexNowResult } from './indexnow';

async function getSiteUrl(): Promise<string> {
  const row = await prisma.siteSetting.findUnique({
    where: { key: 'site_url' },
    select: { value: true },
  });
  return normalizeSiteUrl(
    row?.value?.trim() || process.env.NEXT_PUBLIC_SITE_URL || ''
  );
}

/**
 * يجمع روابط المحتوى المنشور فقط. عند تمرير since نعيد ما تغيّر فعليًا،
 * حتى لا نرسل الموقع كاملًا إلى IndexNow في كل تشغيل يومي.
 */
export async function collectPublishedUrls(
  siteUrl: string,
  options: { since?: Date; extraPaths?: string[] } = {}
): Promise<string[]> {
  const { since, extraPaths = [] } = options;
  const changed = since ? { updatedAt: { gte: since } } : {};

  const [services, projects, articles, recentGallery, latestSetting] = await Promise.all([
    prisma.service.findMany({
      where: { status: 'PUBLISHED', deletedAt: null, ...changed },
      select: { slug: true },
      orderBy: { priority: 'asc' },
    }),
    prisma.project.findMany({
      where: { status: 'PUBLISHED', deletedAt: null, ...changed },
      select: { slug: true },
    }),
    prisma.article.findMany({
      where: { status: 'PUBLISHED', deletedAt: null, ...changed },
      select: { slug: true },
    }),
    prisma.galleryItem.findFirst({
      where: { isActive: true, ...(since ? { createdAt: { gte: since } } : {}) },
      select: { id: true },
    }),
    prisma.siteSetting.findFirst({
      orderBy: { updatedAt: 'desc' },
      select: { updatedAt: true },
    }),
  ]);

  const contentChanged = services.length + projects.length + articles.length > 0;
  const settingsChanged = !since || Boolean(latestSetting && latestSetting.updatedAt >= since);
  const galleryChanged = !since || Boolean(recentGallery) || projects.length > 0;

  const urls: string[] = [];
  if (settingsChanged || contentChanged) urls.push(siteUrl);
  if (galleryChanged) urls.push(`${siteUrl}/gallery`);
  if (articles.length > 0) urls.push(`${siteUrl}/blog`);
  urls.push(...services.map((service) => `${siteUrl}/${service.slug}`));
  urls.push(...projects.map((project) => `${siteUrl}/gallery/${project.slug}`));
  urls.push(...articles.map((article) => `${siteUrl}/blog/${article.slug}`));
  urls.push(...extraPaths.map((path) => (path.startsWith('http') ? path : `${siteUrl}/${path.replace(/^\/+/, '')}`)));

  return Array.from(new Set(urls.filter(Boolean)));
}

/** إرسال فوري (يُستخدم من سكربتات CLI ومسار الـ cron). */
export async function submitAllIndexNow(options: {
  since?: Date;
  siteUrl?: string;
  extraPaths?: string[];
} = {}): Promise<IndexNowResult> {
  const siteUrl = options.siteUrl ? normalizeSiteUrl(options.siteUrl) : await getSiteUrl();
  if (!siteUrl) return { submitted: 0, error: 'site_url غير مضبوط' };
  const urls = await collectPublishedUrls(siteUrl, {
    since: options.since,
    extraPaths: options.extraPaths,
  });
  return submitIndexNow({ siteUrl, urls });
}

/**
 * جدولة الإشعار بعد انتهاء استجابة النشر/الحفظ — لا يبطئ لوحة الإدارة.
 * عند عدم ضبط المفتاح لا ننفذ أي شيء.
 */
export function scheduleIndexNow(extraPaths: string[] = []): void {
  if (!indexNowEnabled()) return;
  after(async () => {
    try {
      const result = await submitAllIndexNow({ extraPaths });
      if (result.error) console.warn('[indexnow]', result.error);
    } catch (error) {
      console.warn('[indexnow]', error instanceof Error ? error.message : error);
    }
  });
}
