/**
 * فحص صور الموقع المنشور: يتأكد أن كل صورة تُقدَّم مباشرة (بدون /_next/image)،
 * وأنها تعيد 200 بمحتوى صورة صالح — وليس 402 أو text/plain.
 *
 * التشغيل:
 *   SEO_BASE_URL=https://www.shadeksa.com npm run seo:images
 *
 * المتغيرات:
 *   SEO_BASE_URL     عنوان الموقع (افتراضيًا https://www.shadeksa.com)
 *   SEO_CONCURRENCY  عدد الطلبات المتوازية (افتراضيًا 6)
 *   SEO_LIMIT        فحص أول N صورة فقط (اختياري)
 */

const BASE_URL = (process.env.SEO_BASE_URL || 'https://www.shadeksa.com').replace(/\/+$/, '');
const CONCURRENCY = Math.min(
  12,
  Math.max(1, Number.parseInt(process.env.SEO_CONCURRENCY || '6', 10) || 6)
);
const LIMIT = Number.parseInt(process.env.SEO_LIMIT || '0', 10) || 0;

const failures = [];
let checked = 0;

function fail(url, message) {
  failures.push({ url, message });
}

async function fetchWithRetry(url, options = {}, attempts = 3) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await fetch(url, {
        ...options,
        cache: 'no-store',
        signal: AbortSignal.timeout(45_000),
      });
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, 800 * attempt));
    }
  }
  throw lastError;
}

async function sitemapPages() {
  const response = await fetchWithRetry(`${BASE_URL}/sitemap.xml`);
  if (!response.ok) throw new Error(`sitemap.xml: HTTP ${response.status}`);
  const xml = await response.text();
  return Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (match) =>
    match[1].replace(/&amp;/g, '&').trim()
  ).filter(Boolean);
}

function imageSources(html) {
  const sources = new Set();
  for (const match of html.matchAll(/<img\b[^>]*>/g)) {
    const tag = match[0];
    for (const attribute of ['src', 'srcset']) {
      const value = tag.match(new RegExp(`${attribute}="([^"]*)"`))?.[1];
      if (!value) continue;
      for (const candidate of value.split(',')) {
        const url = candidate.trim().split(/\s+/)[0];
        if (url && !url.startsWith('data:')) sources.add(url.replace(/&amp;/g, '&'));
      }
    }
  }
  return sources;
}

async function checkImage(rawUrl) {
  if (rawUrl.includes('/_next/image')) {
    fail(rawUrl, 'ما زالت الصورة تمر عبر محسّن Vercel (/_next/image)');
    return;
  }

  let url;
  try {
    url = new URL(rawUrl, BASE_URL).toString();
  } catch {
    fail(rawUrl, 'رابط غير صالح');
    return;
  }

  try {
    const response = await fetchWithRetry(url, {
      headers: {
        accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        range: 'bytes=0-0',
      },
    });
    const contentType = response.headers.get('content-type') || '';
    await response.body?.cancel?.();

    checked += 1;
    if (![200, 206].includes(response.status)) {
      fail(url, `HTTP ${response.status}`);
      return;
    }
    if (!contentType.toLowerCase().startsWith('image/')) {
      fail(url, `نوع محتوى غير صالح: ${contentType || '(فارغ)'}`);
    }
  } catch (error) {
    fail(url, error instanceof Error ? error.message : 'خطأ غير متوقع');
  }
}

async function main() {
  console.log(`Image audit: ${BASE_URL}\n`);

  const pages = await sitemapPages();
  console.log(`Pages from sitemap: ${pages.length}`);

  const sources = new Set();
  for (const page of pages) {
    const response = await fetchWithRetry(page);
    if (!response.ok) {
      fail(page, `الصفحة نفسها تعيد HTTP ${response.status}`);
      continue;
    }
    const html = await response.text();
    for (const source of imageSources(html)) sources.add(source);
  }

  const list = LIMIT ? [...sources].slice(0, LIMIT) : [...sources];
  console.log(`Unique image URLs: ${list.length}\n`);

  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, list.length || 1) }, async () => {
      while (cursor < list.length) {
        const source = list[cursor];
        cursor += 1;
        await checkImage(source);
      }
    })
  );

  if (failures.length) {
    console.log(`❌ ${failures.length} مشكلة من ${checked} صورة:\n`);
    for (const item of failures.slice(0, 25)) {
      console.log(`  • ${item.message}\n    ${item.url}`);
    }
    if (failures.length > 25) console.log(`  … و${failures.length - 25} مشكلة أخرى`);
    process.exitCode = 1;
    return;
  }

  console.log(`✅ كل الصور سليمة — ${checked} صورة عبر ${pages.length} صفحة، بدون /_next/image`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
