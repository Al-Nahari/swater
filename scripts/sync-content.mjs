/**
 * مزامنة المحتوى إلى قاعدة البيانات أثناء البناء على Vercel.
 *
 * لماذا سكربت منفصل؟
 * - المحتوى التحريري (وصف الخدمات، الأسئلة الشائعة، المقالات) لا يصل إلى الإنتاج
 *   بمجرد تعديل ملفات البذرة، لأن البذرة تُكتب مرة واحدة عند الإنشاء.
 * - هذا السكربت يملأ الناقص فقط، ولا يكتب فوق أي تعديل أُجري من لوحة الإدارة:
 *     · الأسئلة الشائعة: تُضاف فقط إذا كانت فارغة.
 *     · المقال والجدول: يُضافان فقط إذا كانا فارغين.
 *     · الوصف: يُرقّى فقط عندما يكون نص البذرة أطول بوضوح.
 *     · المقالات: تُحدَّث فقط إذا كان نص الملف أطول من النص الحالي.
 *
 * التشغيل:
 *   node scripts/sync-content.mjs
 *   SKIP_CONTENT_SYNC=1 node scripts/sync-content.mjs
 */
import { PrismaClient } from '@prisma/client';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const SKIP = process.env.SKIP_CONTENT_SYNC === '1';
const SITE = 'https://www.shadeksa.com';
const words = (text) => String(text ?? '').trim().split(/\s+/).filter(Boolean).length;

function escapeHtml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function inline(value) {
  return escapeHtml(value)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((\/[^)\s]*|https:\/\/[^)\s]+)\)/g, (_match, label, href) => {
      const url = href.startsWith('/') ? `${SITE}${href}` : href;
      return `<a href="${url}">${label}</a>`;
    });
}

/** محوّل Markdown مبسّط إلى HTML مطابق لوسوم المحرر المسموحة. */
function markdownToHtml(markdown) {
  const blocks = [];
  let paragraph = [];
  let list = null;

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push(`<p>${inline(paragraph.join(' '))}</p>`);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      blocks.push(`<${list.type}>${list.items.map((item) => `<li>${inline(item)}</li>`).join('')}</${list.type}>`);
      list = null;
    }
  };

  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();

    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    if (line.startsWith('### ')) {
      flushParagraph();
      flushList();
      blocks.push(`<h3>${inline(line.slice(4))}</h3>`);
      continue;
    }
    if (line.startsWith('## ')) {
      flushParagraph();
      flushList();
      blocks.push(`<h2>${inline(line.slice(3))}</h2>`);
      continue;
    }
    if (line.startsWith('- ')) {
      flushParagraph();
      if (!list || list.type !== 'ul') {
        flushList();
        list = { type: 'ul', items: [] };
      }
      list.items.push(line.slice(2));
      continue;
    }
    const ordered = line.match(/^\d+\.\s+(.*)$/);
    if (ordered) {
      flushParagraph();
      if (!list || list.type !== 'ol') {
        flushList();
        list = { type: 'ol', items: [] };
      }
      list.items.push(ordered[1]);
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();
  return blocks.join('\n');
}

function parseArticleFile(filePath) {
  const raw = readFileSync(filePath, 'utf8');
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) return null;

  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const index = line.indexOf(':');
    if (index === -1) continue;
    meta[line.slice(0, index).trim()] = line.slice(index + 1).trim();
  }

  const content = markdownToHtml(match[2]);
  return {
    slug: meta.slug,
    title: meta.title,
    excerpt: meta.excerpt,
    metaTitle: meta.metaTitle || null,
    metaDescription: meta.metaDescription || null,
    keywords: (meta.keywords || '').split(',').map((k) => k.trim()).filter(Boolean),
    content,
    words: words(match[2]),
    category: meta.category || null,
  };
}

async function syncServices(prisma) {
  const seed = JSON.parse(readFileSync('prisma/seed-data/services.json', 'utf8'));

  // خدمات موجودة في قاعدة البيانات لكنها ليست في البذرة (أُنشئت من لوحة الإدارة).
  const extraFile = 'content-drafts/services-extra.json';
  if (existsSync(extraFile)) {
    const known = new Set(seed.map((item) => item.slug));
    for (const extra of JSON.parse(readFileSync(extraFile, 'utf8'))) {
      if (extra?.slug && !known.has(extra.slug)) {
        seed.push(extra);
        known.add(extra.slug);
      }
    }
  }

  const all = await prisma.service.findMany({
    select: {
      id: true,
      slug: true,
      fullDescription: true,
      articleBlocks: true,
      comparisonTable: true,
      metaTitle: true,
      metaDescription: true,
      relatedServiceIds: true,
      features: true,
    },
  });
  const bySlug = new Map(all.map((service) => [service.slug, service]));
  const idBySlug = new Map(all.map((service) => [service.slug, service.id]));

  let faqAdded = 0;
  let richUpdated = 0;
  let descriptionsUpgraded = 0;

  for (const item of seed) {
    const current = bySlug.get(item.slug);
    if (!current) continue;

    const enrichment = {};

    if (words(item.fullDescription) > words(current.fullDescription) + 120) {
      enrichment.fullDescription = item.fullDescription;
      descriptionsUpgraded += 1;
    }
    if (Array.isArray(item.article) && item.article.length && current.articleBlocks == null) {
      enrichment.articleBlocks = item.article;
    }
    if (item.comparison && current.comparisonTable == null) {
      enrichment.comparisonTable = item.comparison;
    }
    if (!current.metaTitle && item.metaTitle) enrichment.metaTitle = item.metaTitle;
    if (!current.metaDescription && item.metaDescription) enrichment.metaDescription = item.metaDescription;
    if (!current.features?.length && Array.isArray(item.features) && item.features.length) {
      enrichment.features = item.features;
    }
    if (!current.relatedServiceIds?.length && Array.isArray(item.relatedServices)) {
      const related = item.relatedServices.map((slug) => idBySlug.get(slug)).filter(Boolean);
      if (related.length) enrichment.relatedServiceIds = related;
    }

    if (Object.keys(enrichment).length) {
      await prisma.service.update({ where: { id: current.id }, data: enrichment });
      richUpdated += 1;
    }

    const faqCount = await prisma.faq.count({ where: { serviceId: current.id } });
    if (faqCount === 0 && Array.isArray(item.faq) && item.faq.length) {
      await prisma.faq.createMany({
        data: item.faq.map((faq, order) => ({
          serviceId: current.id,
          question: faq.question,
          answer: faq.answer,
          order,
        })),
      });
      faqAdded += item.faq.length;
    }
  }

  console.log(`[content] services: ${richUpdated} updated, ${descriptionsUpgraded} descriptions upgraded, ${faqAdded} FAQs added`);
}

async function syncArticles(prisma) {
  const dir = 'content-drafts/articles';
  if (!existsSync(dir)) {
    console.log('[content] articles: no content-drafts/articles directory — skipped');
    return;
  }

  const files = readdirSync(dir).filter((file) => file.endsWith('.md'));
  let created = 0;
  let updated = 0;

  for (const file of files) {
    const article = parseArticleFile(path.join(dir, file));
    if (!article?.slug || !article.title || !article.content) continue;

    const existing = await prisma.article.findUnique({
      where: { slug: article.slug },
      select: { id: true, content: true, deletedAt: true },
    });

    const category = article.category
      ? await prisma.category.findFirst({ where: { name: article.category }, select: { id: true } })
      : null;

    const base = {
      title: article.title,
      excerpt: article.excerpt,
      content: article.content,
      metaTitle: article.metaTitle,
      metaDescription: article.metaDescription,
      keywords: article.keywords,
      status: 'PUBLISHED',
      deletedAt: null,
      ...(category ? { categoryId: category.id } : {}),
    };

    if (!existing) {
      await prisma.article.create({
        data: {
          ...base,
          slug: article.slug,
          publishedAt: new Date(),
        },
      });
      created += 1;
      console.log(`[content] article created: ${article.slug} (${article.words} words)`);
      continue;
    }

    // لا نستبدل نصًا أطول أو مساويًا كتبه المحرر.
    if (words(article.content) <= words(existing.content) + 50) {
      continue;
    }

    await prisma.article.update({
      where: { id: existing.id },
      data: { ...base, publishedAt: new Date() },
    });
    updated += 1;
    console.log(`[content] article rewritten: ${article.slug} (${words(existing.content)} → ${article.words} words)`);
  }

  console.log(`[content] articles: ${created} created, ${updated} rewritten`);
}

async function main() {
  if (SKIP) {
    console.log('[content] SKIP_CONTENT_SYNC=1 — skipped');
    return;
  }
  if (!process.env.DATABASE_URL) {
    console.log('[content] DATABASE_URL missing — skipped');
    return;
  }

  const prisma = new PrismaClient();
  try {
    await syncServices(prisma);
    await syncArticles(prisma);
  } catch (error) {
    // فشل مزامنة المحتوى لا يجب أن يمنع النشر — البيانات الحالية تبقى كما هي.
    console.error('[content] sync failed (deployment continues):', error);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
