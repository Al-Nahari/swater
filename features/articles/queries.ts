import 'server-only';
import { cache } from 'react';
import { prisma } from '@/lib/db/prisma';
import type { ContentStatus, Prisma } from '@prisma/client';

export const getPublishedArticles = cache(async () =>
  prisma.article.findMany({
    where: { status: 'PUBLISHED', deletedAt: null },
    orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    include: { category: true },
  })
);

export const getPublishedArticleBySlug = cache(async (slug: string) =>
  prisma.article.findFirst({
    where: { slug, status: 'PUBLISHED', deletedAt: null },
    include: { category: true },
  })
);

export type PublishedArticle = Prisma.ArticleGetPayload<{ include: { category: true } }>;

type RelatedArticleOptions = {
  /** استثناء المقال الحالي حتى لا يظهر في قائمة «مقالات ذات صلة» */
  excludeSlug?: string;
  limit?: number;
};

/**
 * مقالات ذات صلة تُختار بمطابقة الكلمات المفتاحية مع العنوان والمقتطف.
 * إن لم يتوفر تطابق كافٍ نكمل من أحدث المقالات، فلا تعود أي صفحة بلا روابط تحريرية.
 */
export async function getRelatedPublishedArticles(
  keywords: string[],
  { excludeSlug, limit = 3 }: RelatedArticleOptions = {}
): Promise<PublishedArticle[]> {
  const seeds = Array.from(
    new Set(
      keywords
        .map((keyword) => keyword.trim())
        .filter((keyword) => keyword.length >= 3)
    )
  ).slice(0, 12);

  const excluded = excludeSlug ? [excludeSlug] : [];

  const matches =
    seeds.length > 0
      ? await prisma.article.findMany({
          where: {
            status: 'PUBLISHED',
            deletedAt: null,
            ...(excluded.length ? { slug: { notIn: excluded } } : {}),
            OR: seeds.flatMap((seed) => [
              { keywords: { has: seed } },
              { title: { contains: seed, mode: 'insensitive' as const } },
              { excerpt: { contains: seed, mode: 'insensitive' as const } },
            ]),
          },
          include: { category: true },
          orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
          take: limit,
        })
      : [];

  if (matches.length >= limit) return matches;

  const usedSlugs = [...excluded, ...matches.map((article) => article.slug)];
  const fill = await prisma.article.findMany({
    where: {
      status: 'PUBLISHED',
      deletedAt: null,
      ...(usedSlugs.length ? { slug: { notIn: usedSlugs } } : {}),
    },
    include: { category: true },
    orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    take: limit - matches.length,
  });

  return [...matches, ...fill];
}

/** تُستدعى وقت البناء فقط — فشل الاتصال لا يُسقط البناء (الصفحات تُبنى عند أول طلب). */
export async function getAllPublishedArticleSlugs() {
  try {
    return await prisma.article.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { slug: true, updatedAt: true },
    });
  } catch (error) {
    console.error('[getAllPublishedArticleSlugs]', error);
    return [];
  }
}

export async function listArticlesForAdmin({
  page = 1,
  pageSize = 20,
  search,
  status,
}: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: ContentStatus;
}) {
  const where: Prisma.ArticleWhereInput = {
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(search
      ? { OR: [{ title: { contains: search, mode: 'insensitive' } }, { slug: { contains: search, mode: 'insensitive' } }] }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.article.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { category: { select: { name: true } } },
    }),
    prisma.article.count({ where }),
  ]);

  return { items, total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getArticleById(id: string) {
  return prisma.article.findUnique({ where: { id } });
}

export async function getArticleCount() {
  return prisma.article.count({ where: { deletedAt: null } });
}

export async function getAllCategories() {
  return prisma.category.findMany({ orderBy: { name: 'asc' } });
}