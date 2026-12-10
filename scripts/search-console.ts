/**
 * أدوات Search Console من سطر الأوامر — بديل عن فتح لوحة Search Console.
 *
 * التشغيل:
 *   npm run seo:gsc -- --submit                 إعادة إرسال خريطة الموقع
 *   npm run seo:gsc -- --inspect <url>          فحص رابط واحد
 *   npm run seo:gsc -- --report --limit 20      تقرير فهرسة لأول 20 رابطًا
 *   npm run seo:gsc -- --sites                  عرض الخصائص المتاحة لحساب الخدمة
 *
 * المتغيرات المطلوبة في .env.local أو بيئة Vercel:
 *   GSC_SERVICE_ACCOUNT_EMAIL
 *   GSC_PRIVATE_KEY
 *   GSC_SITE_URL (اختياري؛ يُكتشف تلقائيًا من الخصائص المتاحة)
 */

import { resolvePublicSiteUrl } from '../lib/site-url';
import {
  getSearchConsoleConfig,
  inspectUrl,
  listSearchConsoleSites,
  resolveSearchConsoleSiteUrl,
  searchConsoleConfigured,
  submitSitemapToSearchConsole,
  type UrlInspectionSummary,
} from '../lib/search-console';

const args = process.argv.slice(2);

function has(flag: string): boolean {
  return args.includes(flag);
}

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

function statusLabel(result: UrlInspectionSummary): string {
  if (result.error) return `خطأ: ${result.error}`;
  const parts = [result.verdict, result.coverageState].filter(Boolean);
  return parts.length ? parts.join(' — ') : 'غير معروف';
}

function printReport(results: UrlInspectionSummary[]) {
  for (const result of results) {
    console.log(`\n${result.url}`);
    console.log(`  الحالة: ${statusLabel(result)}`);
    if (result.indexingState) console.log(`  حالة الفهرسة: ${result.indexingState}`);
    if (result.pageFetchState) console.log(`  جلب الصفحة: ${result.pageFetchState}`);
    if (result.robotsTxtState) console.log(`  robots.txt: ${result.robotsTxtState}`);
    if (result.lastCrawlTime) console.log(`  آخر زحف: ${result.lastCrawlTime}`);
  }
}

async function main() {
  if (!searchConsoleConfigured()) {
    console.error(
      'Search Console غير مضبوط. أضف GSC_SERVICE_ACCOUNT_EMAIL و GSC_PRIVATE_KEY إلى .env.local.'
    );
    process.exitCode = 1;
    return;
  }

  const config = getSearchConsoleConfig()!;

  if (has('--sites')) {
    const sites = await listSearchConsoleSites();
    if (!sites.length) {
      console.log('لا توجد خصائص متاحة لحساب الخدمة. أضِفه في Search Console أولًا.');
      process.exitCode = 1;
      return;
    }
    for (const site of sites) {
      console.log(`- ${site.siteUrl} (${site.permissionLevel ?? 'غير معروف'})`);
    }
    return;
  }

  const siteUrl = await resolveSearchConsoleSiteUrl(config);
  console.log(`خاصية Search Console: ${siteUrl}`);
  console.log(`خريطة الموقع: ${config.sitemapUrl}`);

  if (has('--submit')) {
    const result = await submitSitemapToSearchConsole();
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
    return;
  }

  const inspectTarget = valueOf('--inspect');
  if (inspectTarget) {
    const result = await inspectUrl(inspectTarget);
    printReport([result]);
    if (result.error) process.exitCode = 1;
    return;
  }

  if (has('--report')) {
    const publicUrl = resolvePublicSiteUrl(valueOf('--site'));
    const limit = Math.min(Math.max(Number(valueOf('--limit')) || 20, 1), 50);
    const urls = (await sitemapUrls(publicUrl)).slice(0, limit);
    console.log(`\nفحص ${urls.length} رابطًا...\n`);

    const results: UrlInspectionSummary[] = [];
    for (let index = 0; index < urls.length; index += 3) {
      results.push(...(await Promise.all(urls.slice(index, index + 3).map(inspectUrl))));
    }
    printReport(results);

    const indexed = results.filter(
      (result) =>
        !result.error &&
        (result.verdict === 'PASS' || /indexed/i.test(result.coverageState ?? ''))
    ).length;
    const errors = results.filter((r) => r.error).length;
    console.log(`\nالملخص: ${indexed} مفهرس، ${results.length - indexed - errors} غير مفهرس، ${errors} خطأ.`);
    if (errors) process.exitCode = 1;
    return;
  }

  console.log('\nاستخدم --submit أو --inspect <url> أو --report [--limit N] أو --sites.');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
