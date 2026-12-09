/**
 * إرسال روابط الموقع إلى IndexNow يدويًا أو من CI بعد النشر.
 * التشغيل: npm run seo:indexnow
 * خيارات: --site https://example.com  --url https://example.com/page
 */

import { resolvePublicSiteUrl } from '../lib/site-url';
import { normalizeSiteUrl, submitIndexNow } from '../lib/indexnow';

const args = process.argv.slice(2);

function valueOf(flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}

async function sitemapUrls(siteUrl: string): Promise<string[]> {
  const response = await fetch(`${siteUrl}/sitemap.xml`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`تعذر تحميل sitemap.xml: HTTP ${response.status}`);
  const xml = await response.text();
  return Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (match) =>
    match[1].replace(/&amp;/g, '&').trim()
  ).filter(Boolean);
}

async function main() {
  const siteUrl = normalizeSiteUrl(resolvePublicSiteUrl(valueOf('--site')));
  const single = valueOf('--url');
  const urls = single ? [single] : await sitemapUrls(siteUrl);

  console.log(`IndexNow → ${siteUrl} (${urls.length} رابط)`);
  const result = await submitIndexNow({ siteUrl, urls });
  console.log(JSON.stringify(result, null, 2));
  if (result.error || result.skipped) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
