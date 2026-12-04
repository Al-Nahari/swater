/**
 * إصلاح/مزامنة بيانات الإنتاج مع ملفات seed-data — آمن ويعمل أكثر من مرة.
 *
 *   npm run db:repair-production                       ← معاينة فقط (لا يكتب شيئًا)
 *   npm run db:repair-production -- --apply            ← إصلاح آمن (المفاتيح الفارغة/التالفة فقط)
 *   npm run db:repair-production -- --apply --force-settings ← تطبيق قيم الإعدادات المرجعية كاملة
 *
 * ما يفعله عند --apply:
 *  1. إصلاح إعدادات الموقع الحرجة (الاسم، المدينة، الوصف، OG، التحليلات...).
 *  2. توحيد روابط الخدمات القديمة `-riyadh` إلى `-Jeddah` مع إنشاء تحويلات 301.
 *  3. إضافة الصور الناقصة للخدمات والمشاريع والمعرض وإعادة ترتيبها حسب المرجع (لا يحذف شيئًا).
 *  4. إعادة اسم المدينة إلى النصوص التي فقدته (مسافات مزدوجة).
 */
import { PrismaClient } from '@prisma/client';
import { repairCityContent } from '../prisma/lib/repair-content';
import {
  mirrorServiceImagesToGallery,
  readGallerySeed,
  readProjectsSeed,
  readServicesSeed,
  readSiteSeed,
  seedGallery,
  seedProjects,
  seedServices,
  seedSite,
  STALE_SITE_NAMES,
} from '../prisma/seed-lib';
import { normalizeSeoText, STALE_HOME_TITLES } from '../lib/seo-identity';

const prisma = new PrismaClient();
const APPLY = process.argv.includes('--apply');
const FORCE_SETTINGS = process.argv.includes('--force-settings');

const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

// مسارات Blob قد تأتي بلا امتداد ملف (اسم عشوائي فقط)، لذا أي قيمة ليست رابطًا
// كاملًا ولا مسارًا محليًا يبدأ بـ / تُعد مسار Blob يحتاج نطاقًا أو بديلًا محليًا.
const isBareBlobPath = (value: string) => !/^(https?:\/\/|\/)/i.test(value);

/** المفاتيح التي تُستخدم في الصفحات العامة والسيو — نتحقق منها دائمًا. */
const CRITICAL_SETTINGS = [
  'site_url',
  'site_name',
  'city',
  'service_areas',
  'company_name',
  'company_tagline',
  'company_seo_description',
  'company_phone',
  'company_whatsapp',
  'company_email',
  'company_address',
  'company_working_hours',
  'hours_opens',
  'hours_closes',
  'og_image',
  'home_title',
  'home_keywords',
  'hero_badge',
  'hero_title_line1',
  'hero_title_line2',
  'hero_description',
  'hero_warranty_years',
  'hero_projects_count',
  'hero_projects_caption',
  'services_badge',
  'services_title',
  'services_subtitle',
  'process_badge',
  'process_title',
  'features_badge',
  'features_title',
  'features_subtitle',
  'testimonials_badge',
  'testimonials_title',
  'testimonials_subtitle',
  'contact_title',
  'contact_subtitle',
  'footer_cta_title',
  'footer_cta_subtitle',
  'gallery_title',
  'gallery_description',
  'blog_title',
  'blog_description',
  'google_tag_manager_id',
  'ga4_measurement_id',
  'google_ads_id',
  'ahrefs_key',
  'google_site_verification',
] as const;

async function repairSettings(): Promise<string> {
  const seed = readSiteSeed().settings;
  const rows = await prisma.siteSetting.findMany();
  const current = new Map(rows.map((r) => [r.key, r.value]));
  const updates: { key: string; from: string; to: string }[] = [];

  for (const key of CRITICAL_SETTINGS) {
    const target = seed[key];
    // القيم الفارغة في المرجع تعني "اتركها للوحة الإدارة" ولا نمسح قيمة موجودة.
    if (target === undefined || target.trim() === '') continue;
    const value = current.get(key);

    if (value === undefined || value.trim() === '') {
      updates.push({ key, from: value ?? '(غير موجود)', to: target });
      continue;
    }
    if (value === target) continue;

    const normalizedValue = normalizeSeoText(value);
    const safeToFix =
      FORCE_SETTINGS ||
      (key === 'city' && value.trim() === 'جده') ||
      (key === 'og_image' && isBareBlobPath(value.trim())) ||
      ((key === 'site_name' || key === 'company_name') && STALE_SITE_NAMES.has(normalizedValue)) ||
      (key === 'home_title' && STALE_HOME_TITLES.has(normalizedValue)) ||
      /\s{2,}/.test(value);

    if (safeToFix) updates.push({ key, from: value, to: target });
  }

  if (updates.length === 0) {
    console.log('✅ الإعدادات: لا فروق تحتاج إصلاحًا');
  } else {
    console.log(`${APPLY ? '🔧' : '🔎'} الإعدادات: ${updates.length} مفتاح ${APPLY ? 'سيتم تحديثه' : 'يحتاج تحديثًا'}`);
    for (const u of updates) {
      const from = u.from.length > 70 ? `${u.from.slice(0, 67)}...` : u.from;
      const to = u.to.length > 70 ? `${u.to.slice(0, 67)}...` : u.to;
      console.log(`   - ${u.key}: "${from}" → "${to}"`);
    }
    if (!APPLY) {
      console.log('     (أضف --apply للتطبيق، و--force-settings لتطبيق كل القيم المرجعية)');
    }
  }

  if (APPLY) {
    for (const u of updates) {
      await prisma.siteSetting.upsert({
        where: { key: u.key },
        update: { value: u.to },
        create: { key: u.key, value: u.to },
      });
    }
  }

  return FORCE_SETTINGS || current.get('city')?.trim() === 'جده' ? seed.city : current.get('city')?.trim() || seed.city;
}

async function repairServiceSlugs() {
  const seedServices = readServicesSeed();
  const all = await prisma.service.findMany({ select: { id: true, slug: true } });
  const bySlug = new Map(all.map((s) => [s.slug, s]));
  const byLower = new Map(all.map((s) => [s.slug.toLowerCase(), s]));
  let renamed = 0;
  let redirects = 0;

  for (const seedService of seedServices) {
    const target = seedService.slug;
    const base = target.replace(/-Jeddah$/i, '');
    const legacySlug = `${base}-riyadh`;
    const exists = bySlug.get(target);

    if (exists) {
      // الرابط القديم `-riyadh` قد يكون مفهرسًا — نحوّله دائمًا إلى الرابط الحالي.
      if (legacySlug !== target) {
        if (APPLY) {
          await prisma.redirect.upsert({
            where: { fromPath: `/${legacySlug}` },
            update: { toPath: `/${target}`, permanent: true },
            create: { fromPath: `/${legacySlug}`, toPath: `/${target}`, permanent: true },
          });
        }
        redirects++;
      }
      continue;
    }

    const old =
      bySlug.get(legacySlug) ??
      byLower.get(`${base}-riyadh`.toLowerCase()) ??
      bySlug.get(`${base}-Riyadh`) ??
      bySlug.get(`${base}-الرياض`);

    if (!old) continue;

    renamed++;
    if (!APPLY) {
      console.log(`🔎 رابط خدمة قديم: /${old.slug} → /${target}`);
      continue;
    }

    // نحفظ التحويل قبل تغيير الـ slug حتى لا يفقد الرابط القديم أثره.
    await prisma.redirect.upsert({
      where: { fromPath: `/${old.slug}` },
      update: { toPath: `/${target}`, permanent: true },
      create: { fromPath: `/${old.slug}`, toPath: `/${target}`, permanent: true },
    });
    await prisma.service.update({ where: { id: old.id }, data: { slug: target } });
  }

  console.log(
    `${APPLY ? '✅' : '🔎'} روابط الخدمات: ${renamed} إعادة تسمية، ${redirects} تحويل قديم ${APPLY ? 'تم ضبطها' : 'جاهزة للتطبيق'}`
  );
}

async function previewMissingContent() {
  const [gallerySeed, servicesSeed, projectsSeed] = [readGallerySeed(), readServicesSeed(), readProjectsSeed()];

  const galleryHave = new Set((await prisma.galleryItem.findMany({ select: { url: true } })).map((r) => decode(r.url)));
  const missingGallery = gallerySeed.filter((g) => !galleryHave.has(decode(g.image))).length;

  // صور الخدمات التي ستُنسخ إلى المعرض بعد إضافة صور المعرض المرجعية.
  const galleryAfterSeed = new Set([...galleryHave, ...gallerySeed.map((g) => decode(g.image))]);
  const missingServiceInGallery = new Set(
    servicesSeed.flatMap((s) => s.gallery.map((g) => decode(g.image))).filter((url) => !galleryAfterSeed.has(url))
  ).size;

  const dbServices = await prisma.service.findMany({ select: { slug: true, images: { select: { url: true } } } });
  const serviceMap = new Map(dbServices.map((s) => [s.slug, new Set(s.images.map((i) => decode(i.url)))]));
  let missingServiceImages = 0;
  for (const s of servicesSeed) {
    const have = serviceMap.get(s.slug);
    if (!have) {
      missingServiceImages += s.gallery.length;
      continue;
    }
    missingServiceImages += s.gallery.filter((g) => !have.has(decode(g.image))).length;
  }

  const dbProjects = await prisma.project.findMany({ select: { slug: true, images: { select: { url: true } } } });
  const projectMap = new Map(dbProjects.map((p) => [p.slug, new Set(p.images.map((i) => decode(i.url)))]));
  let missingProjectImages = 0;
  for (const p of projectsSeed) {
    const have = projectMap.get(p.slug);
    if (!have) {
      missingProjectImages += p.gallery.length;
      continue;
    }
    missingProjectImages += p.gallery.filter((g) => !have.has(decode(g.image))).length;
  }

  console.log(`🔎 المعرض: ${missingGallery} صورة ناقصة`);
  console.log(`🔎 صور الخدمات: ${missingServiceImages} صورة ناقصة`);
  console.log(`🔎 صور خدمات غير موجودة في المعرض: ${missingServiceInGallery} صورة ستُنسخ`);
  console.log(`🔎 صور المشاريع: ${missingProjectImages} صورة ناقصة`);
}

async function main() {
  console.log(
    `\nوضع الإصلاح: ${APPLY ? 'تطبيق' : 'معاينة فقط'}${FORCE_SETTINGS ? ' + فرض إعدادات المرجع' : ''}\n`
  );

  const city = await repairSettings();
  await repairServiceSlugs();

  if (APPLY) {
    // seed آمن: يضيف المفاتيح/الصور الناقصة، يعيد الترتيب المرجعي، ويحافظ على إضافات لوحة الإدارة في النهاية.
    await seedSite(prisma);
    await seedServices(prisma);
    await seedProjects(prisma);
    await seedGallery(prisma);
    await mirrorServiceImagesToGallery(prisma);
  } else {
    await previewMissingContent();
  }

  console.log(`\n— إصلاح نصوص المدينة (${city}) —`);
  const fixed = await repairCityContent(prisma, city, APPLY);
  console.log(
    `\n${APPLY ? '✅ تم الإصلاح' : '🔎 معاينة'}: ${fixed} سجل ${APPLY ? 'تم تحديثه' : 'يحتاج إصلاحًا'}`
  );

  if (!APPLY) {
    console.log('\nللتطبيق الفعلي:');
    console.log('  npm run db:repair-production -- --apply --force-settings\n');
  }
}

main()
  .catch((error) => {
    console.error('❌ فشل إصلاح الإنتاج:', error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
