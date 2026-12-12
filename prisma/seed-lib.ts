/**
 * منطق الـ Seed المشترك بين `prisma/seed.ts` وسكربت إصلاح الإنتاج وزر المزامنة
 * داخل لوحة الإدارة. كل الدوال idempotent: آمنة للتشغيل أكثر من مرة، تضيف الناقص
 * فقط، وتحافظ على ترتيب الصور المرجعي دون حذف إضافات لوحة الإدارة.
 */
import type { Prisma, PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import gallerySeedJson from './seed-data/gallery.json';
import projectsSeedJson from './seed-data/projects.json';
import servicesSeedJson from './seed-data/services.json';
import siteSeedJson from './seed-data/site.json';
import { repairCityContent } from './lib/repair-content';
import {
  normalizeSeoText,
  STALE_HOME_TITLES,
  STALE_SITE_NAME_ALIASES,
} from '../lib/seo-identity';

export type SeedService = {
  slug: string;
  title: string;
  shortTitle?: string;
  description: string;
  fullDescription: string;
  keywords: string[];
  features: string[];
  regions: string[];
  priority: number;
  coverImage?: string;
  relatedServices: string[];
  article: object[] | null;
  comparison: object | null;
  faq: { question: string; answer: string }[];
  gallery: { image: string; alt: string; caption?: string }[];
  metaTitle?: string;
  metaDescription?: string;
};

export type SeedProject = {
  slug: string;
  title: string;
  serviceSlug: string;
  region: string;
  summary: string;
  description: string;
  coverImage: string;
  coverAlt: string;
  completedLabel: string;
  gallery: { image: string; alt: string; caption: string }[];
};

export type SeedGalleryItem = {
  image: string;
  alt: string;
  description: string;
  type: string;
  serviceSlug: string | null;
};

export type SeedSiteData = {
  settings: Record<string, string>;
  stats: { value: string; label: string }[];
  heroBadges: string[];
  trustBadges: { title: string; description: string; icon: string }[];
  processSteps: { title: string; description: string }[];
  features: { icon: string; title: string; description: string }[];
  testimonials: { name: string; location: string; rating: number; text: string }[];
};

function groupFor(slug: string): string {
  if (slug.startsWith('mazallat')) return 'canopies';
  if (slug.startsWith('sawatr')) return 'screens';
  return 'other';
}

const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

type OrderedRow = { id: string; url: string; order: number };

/**
 * يزامن صفوف الصور مع قائمة مرجعية مرتّبة:
 * - يضيف الناقص في موضعه الصحيح (دفعة واحدة).
 * - يعيد ترتيب الصور المرجعية حسب القائمة الأصلية (دفعة واحدة).
 * - يبقي أي صور أضافها المدير من لوحة التحكم بعد الصور المرجعية بترتيبها النسبي.
 */
async function syncOrderedImages<TRow extends OrderedRow, TSeed extends { image: string }>({
  seed,
  existing,
  createMany,
  updateOrders,
}: {
  seed: TSeed[];
  existing: TRow[];
  createMany: (items: { item: TSeed; order: number }[]) => Promise<unknown>;
  updateOrders: (updates: { id: string; order: number }[]) => Promise<unknown>;
}): Promise<{ added: number; reordered: number }> {
  const byUrl = new Map(existing.map((row) => [decode(row.url), row]));
  const seedUrls = new Set(seed.map((item) => decode(item.image)));
  const missing: { item: TSeed; order: number }[] = [];
  const updates: { id: string; order: number }[] = [];

  for (const [index, item] of seed.entries()) {
    const row = byUrl.get(decode(item.image));
    if (!row) {
      missing.push({ item, order: index });
      continue;
    }
    if (row.order !== index) updates.push({ id: row.id, order: index });
  }

  const extras = existing
    .filter((row) => !seedUrls.has(decode(row.url)))
    .sort((a, b) => a.order - b.order);

  for (const [index, row] of extras.entries()) {
    const target = seed.length + index;
    if (row.order !== target) updates.push({ id: row.id, order: target });
  }

  if (missing.length) await createMany(missing);
  if (updates.length) await updateOrders(updates);

  return { added: missing.length, reordered: updates.length };
}

export function readSiteSeed(): SeedSiteData {
  return siteSeedJson as unknown as SeedSiteData;
}

export function readServicesSeed(): SeedService[] {
  return servicesSeedJson as unknown as SeedService[];
}

export function readProjectsSeed(): SeedProject[] {
  return projectsSeedJson as unknown as SeedProject[];
}

export function readGallerySeed(): SeedGalleryItem[] {
  return gallerySeedJson as unknown as SeedGalleryItem[];
}

export async function seedAdminUser(prisma: PrismaClient) {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!email || !password) {
    console.log('⚠️  تخطّي إنشاء المدير: عرّف SEED_ADMIN_EMAIL و SEED_ADMIN_PASSWORD قبل تشغيل seed.');
    return;
  }
  if (password.length < 10) {
    throw new Error('SEED_ADMIN_PASSWORD يجب ألا تقل عن 10 أحرف');
  }

  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) {
    console.log(`✔️  المدير موجود مسبقًا: ${email}`);
    return;
  }
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.create({
    data: { name: 'المدير العام', email: email.toLowerCase(), passwordHash, role: 'ADMIN' },
  });
  console.log(`✅ تم إنشاء المدير: ${email}`);
}

export async function seedSite(prisma: PrismaClient) {
  const site = readSiteSeed();

  // الإعدادات: المفاتيح الناقصة فقط
  const existingKeys = new Set((await prisma.siteSetting.findMany({ select: { key: true } })).map((r) => r.key));
  const missing = Object.entries(site.settings).filter(([key]) => !existingKeys.has(key));
  if (missing.length) {
    await prisma.siteSetting.createMany({ data: missing.map(([key, value]) => ({ key, value })) });
  }
  console.log(`✅ الإعدادات: أضيف ${missing.length} مفتاح جديد`);

  async function fillIfEmpty(label: string, count: () => Promise<number>, create: () => Promise<unknown>) {
    if ((await count()) > 0) {
      console.log(`✔️  ${label}: موجود مسبقًا — تم التخطي`);
      return;
    }
    await create();
    console.log(`✅ ${label}: تمت التعبئة`);
  }

  await fillIfEmpty('الإحصائيات', () => prisma.stat.count(), () =>
    prisma.stat.createMany({ data: site.stats.map((s, order) => ({ ...s, order })) })
  );
  await fillIfEmpty('نقاط الهيرو', () => prisma.heroBadge.count(), () =>
    prisma.heroBadge.createMany({ data: site.heroBadges.map((text, order) => ({ text, order })) })
  );
  await fillIfEmpty('شارات الثقة', () => prisma.trustBadge.count(), () =>
    prisma.trustBadge.createMany({ data: site.trustBadges.map((b, order) => ({ ...b, order })) })
  );
  await fillIfEmpty('خطوات العمل', () => prisma.processStep.count(), () =>
    prisma.processStep.createMany({ data: site.processSteps.map((p, order) => ({ ...p, order })) })
  );
  await fillIfEmpty('المميزات', () => prisma.feature.count(), () =>
    prisma.feature.createMany({ data: site.features.map((f, order) => ({ ...f, order })) })
  );
  await fillIfEmpty('آراء العملاء', () => prisma.testimonial.count(), () =>
    prisma.testimonial.createMany({ data: site.testimonials.map((t, order) => ({ ...t, order })) })
  );
}

export async function seedServices(prisma: PrismaClient) {
  const services = readServicesSeed();
  let created = 0;
  let imagesAdded = 0;
  let imagesReordered = 0;

  for (const [index, s] of services.entries()) {
    let service = await prisma.service.findUnique({
      where: { slug: s.slug },
      include: { images: { orderBy: [{ order: 'asc' }, { createdAt: 'asc' }] } },
    });

    if (!service) {
      service = await prisma.service.create({
        data: {
          slug: s.slug,
          title: s.title,
          shortTitle: s.shortTitle ?? s.title,
          description: s.description,
          fullDescription: s.fullDescription,
          keywords: s.keywords,
          features: s.features,
          regions: s.regions,
          priority: s.priority,
          group: groupFor(s.slug),
          coverImage: s.coverImage ?? null,
          coverImageAlt: s.title,
          status: 'PUBLISHED',
          order: index,
          articleBlocks: s.article ?? undefined,
          comparisonTable: s.comparison ?? undefined,
          metaTitle: s.metaTitle ?? null,
          metaDescription: s.metaDescription ?? null,
        },
        include: { images: true },
      });
      for (const [i, f] of s.faq.entries()) {
        await prisma.faq.create({ data: { serviceId: service.id, question: f.question, answer: f.answer, order: i } });
      }
      created++;
    } else if (service.group === 'other' && groupFor(s.slug) !== 'other') {
      await prisma.service.update({ where: { id: service.id }, data: { group: groupFor(s.slug) } });
    }

    // مزامنة المحتوى الغني للخدمات القائمة.
    // قاعدة الحماية: لا نكتب فوق أي شيء أضافه المحرر من لوحة الإدارة.
    // - الأسئلة الشائعة: تُضاف فقط إذا كانت القائمة فارغة.
    // - المقال والجدول: يُضافان فقط إذا كانا فارغين.
    // - الوصف: يُرقّى فقط عندما يكون نص البذرة أطول بوضوح (ترقية محتوى، لا استبدال تعديل).
    if (service) {
      const current = await prisma.service.findUnique({
        where: { id: service.id },
        select: {
          fullDescription: true,
          articleBlocks: true,
          comparisonTable: true,
          metaTitle: true,
          metaDescription: true,
        },
      });
      const counts = await prisma.faq.count({ where: { serviceId: service.id } });
      const words = (text: string | null | undefined) =>
        (text ?? '').trim().split(/\s+/).filter(Boolean).length;

      const enrichment: {
        fullDescription?: string;
        articleBlocks?: Prisma.InputJsonValue;
        comparisonTable?: Prisma.InputJsonValue;
        metaTitle?: string;
        metaDescription?: string;
      } = {};

      if (words(s.fullDescription) > words(current?.fullDescription) + 120) {
        enrichment.fullDescription = s.fullDescription;
      }
      if (s.article?.length && (!current?.articleBlocks || current.articleBlocks === null)) {
        enrichment.articleBlocks = s.article;
      }
      if (s.comparison && !current?.comparisonTable) {
        enrichment.comparisonTable = s.comparison;
      }
      if (!current?.metaTitle && s.metaTitle) enrichment.metaTitle = s.metaTitle;
      if (!current?.metaDescription && s.metaDescription) enrichment.metaDescription = s.metaDescription;

      if (Object.keys(enrichment).length > 0) {
        await prisma.service.update({ where: { id: service.id }, data: enrichment });
      }

      if (counts === 0 && s.faq.length > 0) {
        await prisma.faq.createMany({
          data: s.faq.map((f, order) => ({ serviceId: service!.id, question: f.question, answer: f.answer, order })),
        });
      }
    }

    const synced = await syncOrderedImages({
      seed: s.gallery,
      existing: service.images,
      createMany: (items) =>
        prisma.serviceImage.createMany({
          data: items.map(({ item: g, order }) => ({
            serviceId: service!.id,
            url: g.image,
            alt: g.alt || s.title,
            caption: g.caption || null,
            order,
          })),
        }),
      updateOrders: (updates) =>
        prisma.$transaction(
          updates.map(({ id, order }) => prisma.serviceImage.update({ where: { id }, data: { order } }))
        ),
    });
    imagesAdded += synced.added;
    imagesReordered += synced.reordered;
  }

  // الخدمات ذات الصلة: slug → id
  const all = await prisma.service.findMany({ select: { id: true, slug: true, relatedServiceIds: true } });
  const idBySlug = new Map(all.map((s) => [s.slug, s.id]));
  const ids = new Set(all.map((s) => s.id));
  for (const s of services) {
    const row = all.find((r) => r.slug === s.slug);
    if (!row) continue;
    const hasValidIds = row.relatedServiceIds.some((id) => ids.has(id));
    if (hasValidIds || s.relatedServices.length === 0) continue;
    const related = s.relatedServices.map((slug) => idBySlug.get(slug)).filter((x): x is string => Boolean(x));
    if (related.length) await prisma.service.update({ where: { id: row.id }, data: { relatedServiceIds: related } });
  }

  console.log(`✅ الخدمات: أضيفت ${created} خدمة، و${imagesAdded} صورة، وأُعيد ترتيب ${imagesReordered} صورة`);
  return { created, imagesAdded, imagesReordered };
}

export async function seedProjects(prisma: PrismaClient) {
  const projects = readProjectsSeed();
  let created = 0;
  let imagesAdded = 0;
  let imagesReordered = 0;

  for (const p of projects) {
    const existing = await prisma.project.findUnique({
      where: { slug: p.slug },
      include: { images: { orderBy: [{ order: 'asc' }, { createdAt: 'asc' }] } },
    });

    if (existing) {
      const synced = await syncOrderedImages({
        seed: p.gallery,
        existing: existing.images,
        createMany: (items) =>
          prisma.projectImage.createMany({
            data: items.map(({ item: g, order }) => ({
              projectId: existing.id,
              url: g.image,
              alt: g.alt,
              caption: g.caption,
              order,
            })),
          }),
        updateOrders: (updates) =>
          prisma.$transaction(
            updates.map(({ id, order }) => prisma.projectImage.update({ where: { id }, data: { order } }))
          ),
      });
      imagesAdded += synced.added;
      imagesReordered += synced.reordered;
      continue;
    }

    const service = await prisma.service.findUnique({ where: { slug: p.serviceSlug } });

    const project = await prisma.project.create({
      data: {
        slug: p.slug,
        title: p.title,
        summary: p.summary,
        description: p.description,
        region: p.region,
        coverImage: p.coverImage,
        coverImageAlt: p.coverAlt,
        completedAt: p.completedLabel ? new Date(`${p.completedLabel}-06-01T00:00:00Z`) : undefined,
        status: 'PUBLISHED',
        ...(service ? { service: { connect: { id: service.id } } } : {}),
      },
    });

    const synced = await syncOrderedImages({
      seed: p.gallery,
      existing: [],
      createMany: (items) =>
        prisma.projectImage.createMany({
          data: items.map(({ item: g, order }) => ({
            projectId: project.id,
            url: g.image,
            alt: g.alt,
            caption: g.caption,
            order,
          })),
        }),
      updateOrders: (updates) =>
        prisma.$transaction(
          updates.map(({ id, order }) => prisma.projectImage.update({ where: { id }, data: { order } }))
        ),
    });
    imagesAdded += synced.added;
    created++;
  }

  console.log(`✅ المشاريع: أضيف ${created} مشروع، و${imagesAdded} صورة، وأُعيد ترتيب ${imagesReordered} صورة`);
  return { created, imagesAdded, imagesReordered };
}

export async function seedGallery(prisma: PrismaClient) {
  const items = readGallerySeed();
  const services = await prisma.service.findMany({ select: { id: true, slug: true } });
  const idBySlug = new Map(services.map((s) => [s.slug, s.id]));

  const existing = await prisma.galleryItem.findMany({
    select: { id: true, url: true, order: true },
    orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
  });
  const synced = await syncOrderedImages({
    seed: items,
    existing,
    createMany: (missing) =>
      prisma.galleryItem.createMany({
        data: missing.map(({ item: g, order }) => ({
          url: g.image,
          alt: g.alt,
          caption: g.description,
          type: g.type,
          serviceId: g.serviceSlug ? (idBySlug.get(g.serviceSlug) ?? null) : null,
          order,
        })),
      }),
    updateOrders: (updates) =>
      prisma.$transaction(
        updates.map(({ id, order }) => prisma.galleryItem.update({ where: { id }, data: { order } }))
      ),
  });

  if (synced.added === 0 && synced.reordered === 0) {
    console.log(`✔️  المعرض: مكتمل ومرتّب (${items.length} صورة) — لا شيء ناقص`);
  } else {
    console.log(`✅ المعرض: أضيفت ${synced.added} صورة وأُعيد ترتيب ${synced.reordered} صورة من أصل ${items.length}`);
  }
  return { added: synced.added, reordered: synced.reordered, total: items.length };
}

/** أسماء قديمة/ناقصة يُصححها زر المزامنة دون المساس بأي اسم مخصص أحدث. */
export const STALE_SITE_NAMES = STALE_SITE_NAME_ALIASES;

/**
 * يصحح هوية الموقع فقط عند وجود قيمة قديمة/ناقصة:
 * اسم الموقع، اسم الشركة، المدينة، عنوان الرئيسية، الوصف، وصورة المشاركة.
 * لا يكتب فوق أي قيمة مخصصة سليمة.
 */
export async function syncSiteIdentity(prisma: PrismaClient) {
  const seed = readSiteSeed().settings;
  const keys = [
    'site_name',
    'company_name',
    'city',
    'og_image',
    'home_title',
    'company_seo_description',
  ] as const;
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: [...keys] } } });
  const current = new Map(rows.map((r) => [r.key, r.value]));
  const updates: { key: string; from: string; to: string }[] = [];

  for (const key of ['site_name', 'company_name'] as const) {
    const value = normalizeSeoText(current.get(key));
    if (!value || STALE_SITE_NAMES.has(value)) {
      updates.push({ key, from: value || '(غير موجود)', to: seed[key] });
    }
  }

  const homeTitle = normalizeSeoText(current.get('home_title'));
  if (!homeTitle || STALE_HOME_TITLES.has(homeTitle)) {
    updates.push({
      key: 'home_title',
      from: homeTitle || '(غير موجود)',
      to: seed.home_title,
    });
  }

  const description = current.get('company_seo_description');
  if (!description?.trim() || /\s{2,}/.test(description)) {
    updates.push({
      key: 'company_seo_description',
      from: description?.trim() || '(غير موجود)',
      to: normalizeSeoText(description) || seed.company_seo_description,
    });
  }

  if (current.get('city')?.trim() === 'جده') {
    updates.push({ key: 'city', from: 'جده', to: seed.city });
  }

  const ogImage = current.get('og_image')?.trim();
  if (!ogImage || !/^(https?:\/\/|\/)/i.test(ogImage)) {
    updates.push({ key: 'og_image', from: ogImage ?? '(غير موجود)', to: seed.og_image });
  }

  for (const update of updates) {
    await prisma.siteSetting.upsert({
      where: { key: update.key },
      update: { value: update.to },
      create: { key: update.key, value: update.to },
    });
  }

  if (updates.length === 0) {
    console.log('✔️  هوية الموقع: سليمة — لا تغيير');
  } else {
    console.log(`✅ هوية الموقع: صُحح ${updates.length} إعداد`);
    for (const update of updates) console.log(`   - ${update.key}: "${update.from}" → "${update.to}"`);
  }

  return updates;
}

/**
 * يضيف صور الخدمات غير الموجودة في المعرض إلى نهايته، دون تكرار أي رابط.
 * هذا يجعل كل عمل يُرفع داخل خدمة يظهر أيضًا في معرض الأعمال.
 */
export async function mirrorServiceImagesToGallery(prisma: PrismaClient) {
  const services = await prisma.service.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      title: true,
      shortTitle: true,
      images: {
        select: { url: true, alt: true, caption: true },
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      },
    },
    orderBy: [{ order: 'asc' }, { title: 'asc' }],
  });

  const existing = await prisma.galleryItem.findMany({
    select: { url: true },
    orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
  });
  const have = new Set(existing.map((row) => decode(row.url)));
  const last = await prisma.galleryItem.aggregate({ _max: { order: true } });
  let order = (last._max.order ?? -1) + 1;
  const missing: {
    url: string;
    alt: string;
    caption: string;
    type: string;
    serviceId: string;
    order: number;
  }[] = [];

  for (const service of services) {
    for (const image of service.images) {
      if (have.has(decode(image.url))) continue;
      have.add(decode(image.url));
      missing.push({
        url: image.url,
        alt: image.alt,
        caption: image.caption ?? image.alt,
        type: service.shortTitle ?? service.title,
        serviceId: service.id,
        order: order++,
      });
    }
  }

  if (missing.length) await prisma.galleryItem.createMany({ data: missing });
  console.log(
    missing.length
      ? `✅ المعرض: أضيفت ${missing.length} صورة خدمة غير موجودة في المعرض`
      : '✔️  المعرض: كل صور الخدمات موجودة مسبقًا'
  );
  return missing.length;
}

/** المزامنة الكاملة المستخدمة من زر لوحة الإدارة وسكربت الإنتاج. */
export async function syncSeedContent(prisma: PrismaClient) {
  await seedSite(prisma);
  const services = await seedServices(prisma);
  const projects = await seedProjects(prisma);
  const gallery = await seedGallery(prisma);
  const mirrored = await mirrorServiceImagesToGallery(prisma);
  const identity = await syncSiteIdentity(prisma);
  // إصلاح النصوص التي فقدت اسم المدينة (مثل «ب  |») حتى لا تظهر في العناوين والأوصاف.
  const cityRow = await prisma.siteSetting.findUnique({ where: { key: 'city' } });
  const city = cityRow?.value.trim() || readSiteSeed().settings.city;
  const cityContent = await repairCityContent(prisma, city, true);
  return { services, projects, gallery: { ...gallery, mirrored }, identity, cityContent };
}

export async function runSeed(prisma: PrismaClient, { admin = true } = {}) {
  if (admin) await seedAdminUser(prisma);
  await syncSeedContent(prisma);
}
