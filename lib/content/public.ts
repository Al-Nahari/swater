import 'server-only';
import { cache } from 'react';
import { permanentRedirect, redirect } from 'next/navigation';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';

type ServiceWithRelations = Prisma.ServiceGetPayload<{ include: { images: true; faqs: true } }>;
type ProjectWithRelations = Prisma.ProjectGetPayload<{
  include: { images: true; service: { select: { slug: true; title: true; shortTitle: true } } };
}>;

// ============================================================================
// Services
// ============================================================================

export type ArticleBlock = { heading: string; body: string };
export type ComparisonTableData = {
  title: string;
  leftLabel: string;
  rightLabel: string;
  rows: { feature: string; left: string | boolean; right: string | boolean }[];
};

export type ServiceViewModel = {
  id: string;
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  fullDescription: string;
  keywords: string[];
  features: string[];
  image: string;
  imageAlt: string;
  priority: number;
  group: string;
  regions: string[];
  relatedServiceIds: string[];
  gallery: { image: string; description: string; alt: string }[];
  faq: { question: string; answer: string }[];
  article: ArticleBlock[];
  comparison: ComparisonTableData | null;
  metaTitle: string | null;
  metaDescription: string | null;
  updatedAt: Date;
};

function asArticleBlocks(value: Prisma.JsonValue | null): ArticleBlock[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const { heading, body } = item as Record<string, unknown>;
      if (typeof heading === 'string' && typeof body === 'string') return [{ heading, body }];
    }
    return [];
  });
}

function asComparison(value: Prisma.JsonValue | null): ComparisonTableData | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (!Array.isArray(v.rows) || v.rows.length === 0) return null;
  return {
    title: String(v.title ?? ''),
    leftLabel: String(v.leftLabel ?? ''),
    rightLabel: String(v.rightLabel ?? ''),
    rows: (v.rows as Record<string, unknown>[]).map((r) => ({
      feature: String(r.feature ?? ''),
      left: typeof r.left === 'boolean' ? r.left : String(r.left ?? ''),
      right: typeof r.right === 'boolean' ? r.right : String(r.right ?? ''),
    })),
  };
}

function toServiceViewModel(s: ServiceWithRelations): ServiceViewModel {
  const cover = s.images.find((i) => i.isCover) ?? s.images[0];
  return {
    id: s.id,
    slug: s.slug,
    title: s.title,
    shortTitle: s.shortTitle || s.title,
    description: s.description,
    fullDescription: s.fullDescription,
    keywords: s.keywords,
    features: s.features,
    image: s.coverImage || cover?.url || '',
    imageAlt: s.coverImageAlt || cover?.alt || s.title,
    priority: s.priority,
    group: s.group,
    regions: s.regions,
    relatedServiceIds: s.relatedServiceIds,
    gallery: s.images.map((i) => ({ image: i.url, description: i.caption || i.alt, alt: i.alt })),
    faq: s.faqs.map((f) => ({ question: f.question, answer: f.answer })),
    article: asArticleBlocks(s.articleBlocks),
    comparison: asComparison(s.comparisonTable),
    metaTitle: s.metaTitle,
    metaDescription: s.metaDescription,
    updatedAt: s.updatedAt,
  };
}

const serviceInclude = {
  images: { orderBy: { order: 'asc' } },
  faqs: { orderBy: { order: 'asc' } },
} satisfies Prisma.ServiceInclude;

export const getServiceViewModels = cache(async (): Promise<ServiceViewModel[]> => {
  const rows = await prisma.service.findMany({
    where: { status: 'PUBLISHED', deletedAt: null },
    orderBy: [{ order: 'asc' }, { priority: 'asc' }, { title: 'asc' }],
    include: serviceInclude,
  });
  return rows.map(toServiceViewModel);
});

export const getServiceViewModelBySlug = cache(async (slug: string): Promise<ServiceViewModel | null> => {
  const row = await prisma.service.findFirst({
    where: { slug, status: 'PUBLISHED', deletedAt: null },
    include: serviceInclude,
  });
  return row ? toServiceViewModel(row) : null;
});

/** تُستدعى وقت البناء — فشل الاتصال لا يُسقط البناء، وتُبنى الصفحات عند أول طلب (dynamicParams) */
export async function getServiceSlugsForStaticParams(): Promise<string[]> {
  try {
    const rows = await prisma.service.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { slug: true },
    });
    return rows.map((r) => r.slug);
  } catch (error) {
    console.error('[getServiceSlugsForStaticParams]', error);
    return [];
  }
}

export function resolveRelatedServices(ids: string[], all: ServiceViewModel[]): ServiceViewModel[] {
  return ids
    .map((id) => all.find((s) => s.id === id || s.slug === id))
    .filter((s): s is ServiceViewModel => Boolean(s));
}

/**
 * يختار خدمات ذات صلة لمقال بحسب تطابق كلماته المفتاحية مع كلمات الخدمة وعنوانها ووصفها.
 * يُستخدم في صفحة المقال لمنع «الطريق المسدود» وربط المحتوى التحريري بصفحات الخدمات.
 * عند عدم كفاية التطابق نُكمل بالخدمات الأعلى أولوية، فلا تعود الصفحة بلا روابط.
 */
export function pickServicesForKeywords(
  keywords: string[],
  all: ServiceViewModel[],
  limit = 3
): ServiceViewModel[] {
  const seeds = Array.from(new Set(keywords.map((k) => k.trim()).filter((k) => k.length >= 3)));

  const scored = all.map((service) => {
    const haystack = [service.title, service.shortTitle, service.description, ...service.keywords]
      .join(' ')
      .toLowerCase();

    let score = 0;
    for (const seed of seeds) {
      if (haystack.includes(seed.toLowerCase())) score += 2;
      // تطابق جزئي على الكلمات الطويلة (مثال: «سواتر» داخل «سواتر حديد»)
      for (const token of seed.split(/\s+/)) {
        if (token.length >= 4 && haystack.includes(token.toLowerCase())) score += 1;
      }
    }

    return { service, score };
  });

  return scored
    .sort((a, b) => b.score - a.score || a.service.priority - b.service.priority)
    .slice(0, limit)
    .map((row) => row.service);
}

// ============================================================================
// Projects
// ============================================================================

export type ProjectViewModel = {
  id: string;
  slug: string;
  title: string;
  serviceSlug: string;
  serviceLabel: string;
  region: string;
  summary: string;
  description: string;
  coverImage: string;
  coverAlt: string;
  completedAt: Date | null;
  completedLabel: string;
  gallery: { image: string; alt: string; caption: string }[];
  keywords: string[];
  metaTitle: string | null;
  metaDescription: string | null;
  createdAt: Date;
  updatedAt: Date;
};

const projectInclude = {
  images: { orderBy: { order: 'asc' } },
  service: { select: { slug: true, title: true, shortTitle: true } },
} satisfies Prisma.ProjectInclude;

function toProjectViewModel(p: ProjectWithRelations): ProjectViewModel {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    serviceSlug: p.service?.slug ?? '',
    serviceLabel: p.service?.shortTitle || p.service?.title || '',
    region: p.region ?? '',
    summary: p.summary,
    description: p.description,
    coverImage: p.coverImage,
    coverAlt: p.coverImageAlt,
    completedAt: p.completedAt,
    completedLabel: p.completedAt ? String(p.completedAt.getUTCFullYear()) : '',
    gallery: p.images.map((i) => ({ image: i.url, alt: i.alt, caption: i.caption || i.alt })),
    keywords: p.keywords,
    metaTitle: p.metaTitle,
    metaDescription: p.metaDescription,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export const getProjectViewModels = cache(async (): Promise<ProjectViewModel[]> => {
  const rows = await prisma.project.findMany({
    where: { status: 'PUBLISHED', deletedAt: null },
    orderBy: { createdAt: 'desc' },
    include: projectInclude,
  });
  return rows.map(toProjectViewModel);
});

export const getProjectViewModelBySlug = cache(async (slug: string): Promise<ProjectViewModel | null> => {
  const row = await prisma.project.findFirst({
    where: { slug, status: 'PUBLISHED', deletedAt: null },
    include: projectInclude,
  });
  return row ? toProjectViewModel(row) : null;
});

export async function getProjectSlugsForStaticParams(): Promise<string[]> {
  try {
    const rows = await prisma.project.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { slug: true },
    });
    return rows.map((r) => r.slug);
  } catch (error) {
    console.error('[getProjectSlugsForStaticParams]', error);
    return [];
  }
}

// ============================================================================
// Global gallery (/gallery)
// ============================================================================

export type GalleryImage = { image: string; description: string; alt: string; type: string };

export const getGalleryImages = cache(async (): Promise<GalleryImage[]> => {
  const rows = await prisma.galleryItem.findMany({
    where: { isActive: true },
    orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
  });
  return rows.map((r) => ({
    image: r.url,
    description: r.caption || r.alt,
    alt: r.alt,
    type: r.type,
  }));
});

export function getGalleryTypes(images: GalleryImage[]): string[] {
  return [...new Set(images.map((i) => i.type).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar'));
}

// ============================================================================
// Redirects (301 عند تغيير slug)
// ============================================================================

export async function redirectIfMoved(path: string): Promise<void> {
  const row = await prisma.redirect.findUnique({ where: { fromPath: path } });
  if (!row || row.toPath === path) return;
  if (row.permanent) permanentRedirect(row.toPath);
  redirect(row.toPath);
}
