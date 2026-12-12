/**
 * دمج مسودات المحتوى (content-drafts) داخل بذرة الخدمات مع الحفاظ على الحقول
 * غير الموجودة في المسودة (العنوان، الوصف المختصر، الكلمات المفتاحية، المعرض...).
 *
 * يُشغَّل مرة واحدة عند تحديث المحتوى، وليس جزءًا من البناء.
 *   node scripts/merge-service-drafts.mjs
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const seedPath = 'prisma/seed-data/services.json';
const seed = JSON.parse(readFileSync(seedPath, 'utf8'));
const bySlug = new Map(seed.map((service) => [service.slug, service]));

const draftFiles = ['services-a.json', 'services-b.json', 'services-c.json'];
let merged = 0;

for (const file of draftFiles) {
  const fullPath = `content-drafts/${file}`;
  if (!existsSync(fullPath)) {
    console.log(`skip (missing): ${file}`);
    continue;
  }

  const drafts = JSON.parse(readFileSync(fullPath, 'utf8'));
  for (const draft of drafts) {
    const target = bySlug.get(draft.slug);
    if (!target) {
      console.log(`skip (unknown slug): ${draft.slug}`);
      continue;
    }

    const words = String(draft.fullDescription ?? '').trim().split(/\s+/).filter(Boolean).length;
    if (words < 450) {
      console.log(`skip (too short: ${words} words): ${draft.slug}`);
      continue;
    }

    target.fullDescription = draft.fullDescription;
    if (Array.isArray(draft.features) && draft.features.length >= 5) target.features = draft.features;
    if (Array.isArray(draft.faq) && draft.faq.length >= 4) target.faq = draft.faq;
    if (Array.isArray(draft.article) && draft.article.length >= 2) target.article = draft.article;
    if (draft.comparison?.rows?.length) target.comparison = draft.comparison;
    if (Array.isArray(draft.relatedServices) && draft.relatedServices.length >= 2) {
      target.relatedServices = draft.relatedServices;
    }
    if (draft.metaTitle) target.metaTitle = draft.metaTitle;
    if (draft.metaDescription) target.metaDescription = draft.metaDescription;

    merged += 1;
    console.log(`merged ${draft.slug} — ${words} words, ${draft.faq?.length ?? 0} faqs`);
  }
}

writeFileSync(seedPath, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');
console.log(`\n✅ merged ${merged}/${seed.length} services into ${seedPath}`);
