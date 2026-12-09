#!/usr/bin/env node
/**
 * مدقّق SEO العام — يفحص السطح العام للموقع كما يراه الزاحف:
 * robots.txt، sitemap.xml، كل صفحة في الخريطة، canonical، metadata، JSON-LD،
 * وصور OG/Next Image. لا يحتاج أي بيانات دخول إلى Search Console.
 *
 * التشغيل:
 *   npm run seo:verify
 *   SEO_BASE_URL=http://localhost:3000 SEO_REWRITE_ORIGIN=1 npm run seo:verify
 *
 * متغيرات اختيارية:
 *   SEO_BASE_URL                 أساس الموقع (افتراضي https://www.shadeksa.com)
 *   SEO_EXPECTED_NAME            الاسم الرسمي المتوقع في WebSite/og:site_name
 *   SEO_EXPECTED_ALT_NAME        الاسم القصير المتوقع في alternateName
 *   SEO_CONCURRENCY              عدد الطلبات المتوازية (افتراضي 6، الحد 12)
 *   SEO_REWRITE_ORIGIN=1         يحوّل روابط أصل الموقع إلى SEO_BASE_URL (للفحص المحلي)
 */

import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);

const BASE = (process.env.SEO_BASE_URL || 'https://www.shadeksa.com').replace(/\/+$/, '');const EXPECTED_NAME =
  process.env.SEO_EXPECTED_NAME || 'الظل الراقي للمظلات والسواتر';
const EXPECTED_ALT_NAME = process.env.SEO_EXPECTED_ALT_NAME || 'الظل الراقي';
const CONCURRENCY = Math.min(
  12,
  Math.max(1, Number.parseInt(process.env.SEO_CONCURRENCY || '6', 10) || 6)
);
const REWRITE_ORIGIN = process.env.SEO_REWRITE_ORIGIN === '1';
const USER_AGENT = 'ShadeksaSEOAudit/1.0 (+https://www.shadeksa.com)';

const failures = [];
const warnings = [];
let checks = 0;
let siteOrigin = '';

function check(condition, scope, message) {
  checks += 1;
  if (!condition) failures.push({ scope, message });
  return Boolean(condition);
}

function fail(scope, message) {
  checks += 1;
  failures.push({ scope, message });
}

function warn(scope, message) {
  warnings.push({ scope, message });
}

const squash = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();

function decodeEntities(value) {
  return String(value ?? '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&#x0*27;/gi, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

function attr(tag, name) {
  return (
    tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1] ?? ''
  );
}

function metaContent(html, key, attrName = 'name') {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    if (attr(tag, attrName).toLowerCase() === key.toLowerCase()) {
      return decodeEntities(attr(tag, 'content'));
    }
  }
  return '';
}

function linkHref(html, rel) {
  const tags = html.match(/<link\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    const rels = attr(tag, 'rel').toLowerCase().split(/\s+/);
    if (rels.includes(rel)) return decodeEntities(attr(tag, 'href'));
  }
  return '';
}

function normalizeUrl(value) {
  try {
    const url = new URL(String(value));
    return `${url.origin}${url.pathname.replace(/\/+$/, '')}${url.search}`;
  } catch {
    return String(value ?? '').replace(/\/+$/, '');
  }
}

function sameUrl(a, b) {
  return normalizeUrl(a) === normalizeUrl(b);
}

function originOf(value) {
  try {
    return new URL(String(value)).origin;
  } catch {
    return '';
  }
}

function rewriteUrl(value) {
  if (!REWRITE_ORIGIN || !siteOrigin) return value;
  try {
    const url = new URL(value);
    if (url.origin !== siteOrigin) return value;
    const base = new URL(BASE);
    url.protocol = base.protocol;
    url.host = base.host;
    return url.href;
  } catch {
    return value;
  }
}

async function fetchResource(url, { method = 'GET', headers = {} } = {}) {
  try {
    return await fetch(url, {
      method,
      redirect: 'manual',
      headers: {
        'user-agent': USER_AGENT,
        'cache-control': 'no-cache',
        ...headers,
      },
    });
  } catch (error) {
    fail(url, `network error: ${error.message}`);
    return null;
  }
}

function statusFailure(res, url) {
  if (!res) return true;
  if (res.status >= 300 && res.status < 400) {
    fail(url, `redirect ${res.status} → ${res.headers.get('location') || '(unknown)'}`);
    return true;
  }
  if (res.status !== 200) {
    fail(url, `HTTP ${res.status}`);
    return true;
  }
  return false;
}

function parseLocs(xml) {
  return [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)]
    .map((match) => decodeEntities(match[1].trim()))
    .filter(Boolean);
}

function parseJsonLd(html, scope) {
  const blocks = [
    ...html.matchAll(
      /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
    ),
  ];
  const nodes = [];
  for (const [, raw] of blocks) {
    try {
      const parsed = JSON.parse(raw);
      const queue = Array.isArray(parsed) ? [...parsed] : [parsed];
      while (queue.length > 0) {
        const node = queue.shift();
        if (!node || typeof node !== 'object') continue;
        nodes.push(node);
        if (Array.isArray(node['@graph'])) queue.push(...node['@graph']);
      }
    } catch (error) {
      fail(scope, `invalid JSON-LD: ${error.message}`);
    }
  }
  return nodes;
}

function hasType(node, type) {
  const value = node?.['@type'];
  return value === type || (Array.isArray(value) && value.includes(type));
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let nextIndex = 0;
  async function worker() {
    while (true) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= items.length) return;
      results[index] = await fn(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** فحوص المصدر التي لا تظهر في HTML لكنها تحدد سلوك العرض والزحف. */
async function staticChecks() {
  const config = require('../next.config.js');
  // محسّن Vercel معطّل: الصور تُقدَّم مباشرة بعد ضغطها محليًا. الحصة المجانية
  // (5,000 تحويلة/شهر) كانت تُستنزف، فتتحول الطلبات غير المخزّنة إلى 402.
  const unoptimized = config.images?.unoptimized === true;
  check(
    unoptimized,
    'next.config.js',
    'images.unoptimized must be true (Vercel Hobby image quota returns 402)'
  );

  if (!unoptimized) {
    check(
      config.images?.contentDispositionType === 'inline',
      'next.config.js',
      'images.contentDispositionType must be "inline"'
    );

    const headerRules = typeof config.headers === 'function' ? await config.headers() : [];
    const imageRule = headerRules.find((rule) => rule.source === '/_next/image');
    check(
      Boolean(
        imageRule?.headers?.some(
          (header) =>
            header.key.toLowerCase() === 'content-disposition' &&
            header.value.toLowerCase() === 'inline'
        )
      ),
      'next.config.js',
      'headers() must force Content-Disposition: inline for /_next/image'
    );
  }

  const footer = readFileSync(new URL('../components/Footer.tsx', import.meta.url), 'utf8');
  check(
    !footer.includes('output=embed'),
    'Footer.tsx',
    'footer must not embed the redirecting maps.google.com output=embed endpoint'
  );
  check(
    !footer.includes('maps.google.com/maps?q='),
    'Footer.tsx',
    'footer must not use the legacy maps.google.com iframe URL'
  );
  check(
    footer.includes('https://www.google.com/maps/search/?api=1&query='),
    'Footer.tsx',
    'footer must expose a stable Google Maps search link'
  );
  check(
    footer.includes('noopener noreferrer'),
    'Footer.tsx',
    'external map link must use rel="noopener noreferrer"'
  );

  if (!unoptimized) {
    // كل قيمة quality في <Image> يجب أن تكون مسجلة في images.qualities، وإلا
    // فقد يرفض محسّن Next الطلب المباشر من الزاحف بـ 400 Bad Request.
    const configuredQualities = new Set((config.images?.qualities ?? [75]).map(Number));
    const projectRoot = fileURLToPath(new URL('../', import.meta.url));
    const walk = (directory) => {
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        const fullPath = join(directory, entry.name);
        if (entry.isDirectory()) {
          walk(fullPath);
        } else if (entry.name.endsWith('.tsx')) {
          const source = readFileSync(fullPath, 'utf8');
          for (const match of source.matchAll(/quality=\{(\d+)\}/g)) {
            const quality = Number(match[1]);
            check(
              configuredQualities.has(quality),
              fullPath.slice(projectRoot.length).replaceAll('\\', '/'),
              `quality ${quality} is not listed in images.qualities`
            );
          }
        }
      }
    };
    walk(join(projectRoot, 'app'));
    walk(join(projectRoot, 'components'));
  }

  console.log('✅ static rendering configuration');
}

async function auditPage(pageUrl) {
  const fetchUrl = rewriteUrl(pageUrl);
  const res = await fetchResource(fetchUrl);
  if (statusFailure(res, pageUrl)) return null;

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) {
    fail(pageUrl, `expected HTML, got ${contentType || '(missing content-type)'}`);
  }
  if (/noindex/i.test(res.headers.get('x-robots-tag') || '')) {
    fail(pageUrl, 'X-Robots-Tag contains noindex');
  }

  const html = await res.text();
  check(
    !html.includes('/_next/image?'),
    pageUrl,
    'page still references the exhausted Vercel image optimizer (/_next/image)'
  );
  const rawTitle = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '';
  const title = squash(decodeEntities(rawTitle));
  const rawDescription = metaContent(html, 'description');
  const description = squash(rawDescription);
  const canonical = linkHref(html, 'canonical').trim();
  const ogUrl = metaContent(html, 'og:url', 'property').trim();
  const ogSiteName = squash(metaContent(html, 'og:site_name', 'property'));
  const ogTitle = squash(metaContent(html, 'og:title', 'property'));
  const ogDescription = squash(metaContent(html, 'og:description', 'property'));
  const ogImage = metaContent(html, 'og:image', 'property').trim();

  check(Boolean(title), pageUrl, 'missing <title>');
  check(!/\s{2,}/.test(rawTitle), pageUrl, 'title contains repeated whitespace');
  check(!/(?:^|\s)ب(?:\s|$)/.test(title), pageUrl, 'title contains a placeholder «ب»');
  check(Boolean(description), pageUrl, 'missing meta description');
  check(!/\s{2,}/.test(rawDescription), pageUrl, 'description contains repeated whitespace');
  check(!/(?:^|\s)ب(?:\s|$)/.test(description), pageUrl, 'description contains a placeholder «ب»');

  check(Boolean(canonical), pageUrl, 'missing canonical link');
  if (canonical) {
    check(/^https?:\/\//i.test(canonical), pageUrl, `canonical is not absolute: ${canonical}`);
    check(sameUrl(canonical, pageUrl), pageUrl, `canonical mismatch: ${canonical} != ${pageUrl}`);
  }
  if (ogUrl) {
    check(
      sameUrl(ogUrl, canonical || pageUrl),
      pageUrl,
      `og:url mismatch: ${ogUrl} != ${canonical || pageUrl}`
    );
  }
  check(Boolean(ogSiteName), pageUrl, 'missing og:site_name');
  if (ogSiteName) {
    check(ogSiteName === EXPECTED_NAME, pageUrl, `og:site_name is "${ogSiteName}" not "${EXPECTED_NAME}"`);
  }
  check(Boolean(ogTitle), pageUrl, 'missing og:title');
  check(Boolean(ogDescription), pageUrl, 'missing og:description');
  check(/^https?:\/\//i.test(ogImage), pageUrl, `og:image is not absolute: ${ogImage || '(missing)'}`);

  const htmlTag = html.match(/<html\b[^>]*>/i)?.[0] ?? '';
  check(attr(htmlTag, 'lang').toLowerCase().startsWith('ar'), pageUrl, 'html lang is not Arabic');
  check(attr(htmlTag, 'dir').toLowerCase() === 'rtl', pageUrl, 'html dir is not rtl');

  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)]
    .map((match) => squash(decodeEntities(match[1].replace(/<[^>]+>/g, ' '))))
    .filter(Boolean);
  check(h1s.length >= 1, pageUrl, 'missing H1');
  if (h1s.length > 1) warn(pageUrl, `multiple H1 elements (${h1s.length})`);

  const nodes = parseJsonLd(html, pageUrl);
  const website = nodes.find((node) => hasType(node, 'WebSite'));
  if (!website) {
    fail(pageUrl, 'missing WebSite JSON-LD');
  } else {
    const websiteName = squash(website.name);
    check(
      websiteName === EXPECTED_NAME,
      pageUrl,
      `WebSite.name is "${websiteName}" not "${EXPECTED_NAME}"`
    );
    check(
      sameUrl(website.url || '', siteOrigin || BASE),
      pageUrl,
      `WebSite.url mismatch: ${website.url || '(missing)'}`
    );
    if (websiteName === EXPECTED_NAME) {
      check(
        squash(website.alternateName) === EXPECTED_ALT_NAME,
        pageUrl,
        `WebSite.alternateName is "${squash(website.alternateName)}" not "${EXPECTED_ALT_NAME}"`
      );
    }
  }
  const organization = nodes.find(
    (node) => hasType(node, 'LocalBusiness') || hasType(node, 'Organization')
  );
  if (organization && squash(organization.name) !== EXPECTED_NAME) {
    warn(
      pageUrl,
      `organization name is "${squash(organization.name)}" not "${EXPECTED_NAME}"`
    );
  }

  if (sameUrl(pageUrl, siteOrigin)) {
    check(
      title.includes(EXPECTED_NAME),
      pageUrl,
      `homepage title must include the brand "${EXPECTED_NAME}": "${title}"`
    );
    check(
      description.length >= 80,
      pageUrl,
      `homepage description is too short (${description.length} chars)`
    );
  }

  return { pageUrl, title, canonical, html };
}

function collectImageUrls(html, pageUrl) {
  const urls = new Set();
  const ogImage = metaContent(html, 'og:image', 'property').trim();
  if (ogImage) {
    try {
      urls.add(new URL(ogImage, pageUrl).href);
    } catch {
      // سيُفحص غياب og:image ضمن فحوص الصفحة.
    }
  }

  for (const match of html.matchAll(/(?:src|srcset)=["']([^"']+)["']/gi)) {
    for (const candidate of match[1].split(',')) {
      const value = decodeEntities(candidate.trim().split(/\s+/)[0]);
      if (!value || value.startsWith('data:')) continue;
      if (!value.includes('/_next/image?') && !/\.(?:jpe?g|png|webp|avif)(?:\?|$)/i.test(value)) {
        continue;
      }
      try {
        urls.add(new URL(value, pageUrl).href);
      } catch {
        // رابط صورة غير صالح — يُتجاهل هنا، وفحص og:image يغطي الحالة الحرجة.
      }
    }
  }
  return [...urls];
}

async function auditImage(imageUrl) {
  let res = await fetchResource(rewriteUrl(imageUrl), { method: 'HEAD' });
  if (res && (res.status === 405 || res.status === 501)) {
    res = await fetchResource(rewriteUrl(imageUrl), {
      headers: { range: 'bytes=0-0' },
    });
  }
  if (statusFailure(res, imageUrl)) return;
  await res.body?.cancel().catch(() => {});

  const contentType = res.headers.get('content-type') || '';
  const disposition = (res.headers.get('content-disposition') || '').toLowerCase();
  check(contentType.startsWith('image/'), imageUrl, `expected an image, got ${contentType || '(missing)'}`);
  check(
    !disposition.startsWith('attachment'),
    imageUrl,
    'Content-Disposition is attachment; images must be inline'
  );
}

async function main() {
  console.log(`SEO audit: ${BASE}`);
  if (REWRITE_ORIGIN) console.log('↪ rewriting canonical-origin URLs to this base for local checks');
  await staticChecks();

  // robots.txt
  const robotsRes = await fetchResource(`${BASE}/robots.txt`);
  let robots = '';
  if (!statusFailure(robotsRes, `${BASE}/robots.txt`)) {
    robots = await robotsRes.text();
    check(/^User-Agent:\s*\*/im.test(robots), 'robots.txt', 'missing User-Agent: *');
    check(/^Allow:\s*\/\s*$/im.test(robots), 'robots.txt', 'missing Allow: /');
    check(/^Disallow:\s*\/admin\//im.test(robots), 'robots.txt', 'missing Disallow: /admin/');
    check(/^Disallow:\s*\/api\//im.test(robots), 'robots.txt', 'missing Disallow: /api/');
    check(!/^Disallow:\s*\/\s*$/im.test(robots), 'robots.txt', 'robots.txt blocks the whole site');
    const sitemapLines = [...robots.matchAll(/^Sitemap:\s*(\S+)/gim)].map((match) => match[1]);
    check(
      sitemapLines.some((value) => {
        try {
          return new URL(value).pathname === '/sitemap.xml';
        } catch {
          return false;
        }
      }),
      'robots.txt',
      'missing Sitemap: .../sitemap.xml'
    );
    if (sitemapLines.length === 0) warn('robots.txt', 'no sitemap declaration found');
  }

  // sitemap.xml
  const sitemapRes = await fetchResource(`${BASE}/sitemap.xml`);
  if (statusFailure(sitemapRes, `${BASE}/sitemap.xml`)) {
    report();
    return;
  }
  const sitemapXml = await sitemapRes.text();
  const locs = parseLocs(sitemapXml);
  check(locs.length > 0, 'sitemap.xml', 'sitemap contains no URLs');
  if (locs.length < 5) warn('sitemap.xml', `only ${locs.length} URLs found`);
  check(
    new Set(locs.map(normalizeUrl)).size === locs.length,
    'sitemap.xml',
    'sitemap contains duplicate URLs'
  );

  siteOrigin = originOf(locs[0]) || originOf(BASE);
  check(Boolean(siteOrigin), 'sitemap.xml', 'cannot determine the canonical site origin');
  check(
    locs.some((loc) => sameUrl(loc, siteOrigin)),
    'sitemap.xml',
    'sitemap does not include the homepage'
  );
  for (const loc of locs) {
    check(originOf(loc) === siteOrigin, 'sitemap.xml', `URL is outside the canonical origin: ${loc}`);
    check(
      !/\/(?:admin|api)(?:\/|$)/i.test(new URL(loc).pathname),
      'sitemap.xml',
      `private path leaked into sitemap: ${loc}`
    );
  }

  console.log(`✅ robots.txt`);
  console.log(`✅ sitemap.xml — ${locs.length} URLs`);

  let completed = 0;
  const pages = await mapLimit(locs, CONCURRENCY, async (loc) => {
    const result = await auditPage(loc);
    completed += 1;
    if (completed % 10 === 0 || completed === locs.length) {
      console.log(`… checked ${completed}/${locs.length} pages`);
    }
    return result;
  });

  const validPages = pages.filter(Boolean);
  const titles = new Map();
  const canonicals = new Map();
  for (const page of validPages) {
    if (page.title) {
      if (titles.has(page.title)) {
        warn(page.pageUrl, `duplicate title with ${titles.get(page.title)}: "${page.title}"`);
      } else {
        titles.set(page.title, page.pageUrl);
      }
    }
    if (page.canonical) {
      const key = normalizeUrl(page.canonical);
      if (canonicals.has(key)) {
        warn(page.pageUrl, `duplicate canonical with ${canonicals.get(key)}: ${page.canonical}`);
      } else {
        canonicals.set(key, page.pageUrl);
      }
    }
  }
  console.log(`✅ pages — ${validPages.length}/${locs.length} parsed`);

  // الصور: OG + عينة من الصور المباشرة المحلية وصور Blob.
  // محسّن Vercel معطّل، وأي عودة إلى /_next/image تفشل فحصًا في auditPage.
  const home = validPages.find((page) => sameUrl(page.pageUrl, siteOrigin));
  if (home) {
    const allImages = collectImageUrls(home.html, home.pageUrl);
    const local = allImages
      .filter((url) => !url.includes('.public.blob.vercel-storage.com'))
      .slice(0, 2);
    const blob = allImages
      .filter((url) => url.includes('.public.blob.vercel-storage.com'))
      .slice(0, 2);

    const selected = [...new Set([...local, ...blob, allImages[0]].filter(Boolean))].slice(0, 6);
    if (selected.length === 0) {
      fail('images', 'no representative images found on the homepage');
    } else {
      await mapLimit(selected, Math.min(6, CONCURRENCY), auditImage);
      console.log(`✅ images — ${selected.length} checked`);
    }
  } else {
    warn('images', 'homepage was not parsed; image checks skipped');
  }

  report();
}

function report() {
  console.log('');
  if (failures.length > 0) {
    console.log(`❌ ${failures.length} failed check(s):`);
    for (const failure of failures) {
      console.log(`   - [${failure.scope}] ${failure.message}`);
    }
  }
  if (warnings.length > 0) {
    console.log(`⚠️  ${warnings.length} warning(s):`);
    for (const warning of warnings) {
      console.log(`   - [${warning.scope}] ${warning.message}`);
    }
  }
  if (failures.length > 0) {
    console.log(`\nSEO audit FAILED — ${checks - failures.length}/${checks} checks passed`);
    process.exitCode = 1;
  } else {
    console.log(`\n✅ SEO audit passed — ${checks} checks`);
  }
}

main().catch((error) => {
  console.error('SEO audit crashed:', error);
  process.exitCode = 1;
});
