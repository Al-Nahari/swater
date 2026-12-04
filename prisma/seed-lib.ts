/**
 * منطق الـ Seed المشترك بين `prisma/seed.ts` وسكربت إصلاح الإنتاج.
 * كل الدوال idempotent: آمنة للتشغيل أكثر من مرة ولا تكتب فوق تعديلات لوحة الإدارة.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const DATA_DIR = path.join(__dirname, 'seed-data');

function readJson<T>(name: string): T {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), 'utf8')) as T;
}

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

export function readSiteSeed(): SeedSiteData {
  return readJson<SeedSiteData>('site.json');
}

export function readServicesSeed(): SeedService[] {
  return readJson<SeedService[]>('services.json');
}

export function readProjectsSeed(): SeedProject[] {
  return readJson<SeedProject[]>('projects.json');
}

export function readGallerySeed(): SeedGalleryItem[] {
  return readJson<SeedGalleryItem[]>('gallery.json');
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
  const services = readJson<SeedService[]>('services.json');
  let created = 0;
  let imagesAdded = 0;

  for (const [index, s] of services.entries()) {
    let service = await prisma.service.findUnique({ where: { slug: s.slug }, include: { images: true } });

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

    // صور ناقصة فقط (مقارنة بالرابط)
    const have = new Set(service.images.map((i) => decode(i.url)));
    let order = service.images.reduce((max, i) => Math.max(max, i.order + 1), service.images.length);
    for (const g of s.gallery) {
      if (have.has(decode(g.image))) continue;
      have.add(decode(g.image));
      await prisma.serviceImage.create({
        data: {
          serviceId: service.id,
          url: g.image,
          alt: g.alt || s.title,
          caption: g.caption || null,
          order: order++,
        },
      });
      imagesAdded++;
    }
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

  console.log(`✅ الخدمات: أضيفت ${created} خدمة، و${imagesAdded} صورة ناقصة`);
}

export async function seedProjects(prisma: PrismaClient) {
  const projects = readJson<SeedProject[]>('projects.json');
  let created = 0;
  let imagesAdded = 0;

  for (const p of projects) {
    const existing = await prisma.project.findUnique({ where: { slug: p.slug }, include: { images: true } });

    if (existing) {
      const have = new Set(existing.images.map((i) => decode(i.url)));
      let order = existing.images.reduce((max, i) => Math.max(max, i.order + 1), existing.images.length);
      for (const g of p.gallery) {
        if (have.has(decode(g.image))) continue;
        have.add(decode(g.image));
        await prisma.projectImage.create({
          data: { projectId: existing.id, url: g.image, alt: g.alt, caption: g.caption, order: order++ },
        });
        imagesAdded++;
      }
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
    for (const [i, g] of p.gallery.entries()) {
      await prisma.projectImage.create({
        data: { projectId: project.id, url: g.image, alt: g.alt, caption: g.caption, order: i },
      });
    }
    created++;
  }
  console.log(`✅ المشاريع: أضيف ${created} مشروع، و${imagesAdded} صورة ناقصة`);
}

export async function seedGallery(prisma: PrismaClient) {
  const items = readJson<SeedGalleryItem[]>('gallery.json');
  const services = await prisma.service.findMany({ select: { id: true, slug: true } });
  const idBySlug = new Map(services.map((s) => [s.slug, s.id]));

  const existing = await prisma.galleryItem.findMany({ select: { url: true, order: true } });
  const have = new Set(existing.map((i) => decode(i.url)));
  let order = existing.reduce((max, i) => Math.max(max, i.order + 1), existing.length);
  let added = 0;

  for (const g of items) {
    if (have.has(decode(g.image))) continue;
    have.add(decode(g.image));
    await prisma.galleryItem.create({
      data: {
        url: g.image,
        alt: g.alt,
        caption: g.description,
        type: g.type,
        serviceId: g.serviceSlug ? (idBySlug.get(g.serviceSlug) ?? null) : null,
        order: order++,
      },
    });
    added++;
  }

  if (added === 0) {
    console.log(`✔️  المعرض: مكتمل (${items.length} صورة) — لا شيء ناقص`);
  } else {
    console.log(`✅ المعرض: أضيفت ${added} صورة ناقصة من أصل ${items.length}`);
  }
}

export async function runSeed(prisma: PrismaClient, { admin = true } = {}) {
  if (admin) await seedAdminUser(prisma);
  await seedSite(prisma);
  await seedServices(prisma);
  await seedProjects(prisma);
  await seedGallery(prisma);
}
