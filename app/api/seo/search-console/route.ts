import { NextResponse, type NextRequest } from 'next/server';
import { getSiteConfig } from '@/lib/site-config';
import { collectPublishedUrls } from '@/lib/indexnow-schedule';
import {
  inspectUrl,
  searchConsoleConfigured,
  submitSitemapToSearchConsole,
} from '@/lib/search-console';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function isAuthorized(request: NextRequest): boolean {
  const secret = (process.env.CRON_SECRET ?? '').trim();
  if (!secret) return false;
  return request.headers.get('authorization') === `Bearer ${secret}`;
}

async function run(request: NextRequest) {
  if (!searchConsoleConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Search Console غير مضبوط. أضف GSC_SERVICE_ACCOUNT_EMAIL و GSC_PRIVATE_KEY (و GSC_SITE_URL عند الحاجة).',
      },
      { status: 503 }
    );
  }

  const params = request.nextUrl.searchParams;
  const shouldInspect = params.get('inspect') === '1';

  if (!shouldInspect) {
    const result = await submitSitemapToSearchConsole();
    return NextResponse.json(
      { action: 'submit-sitemap', ...result, timestamp: new Date().toISOString() },
      { status: result.ok ? 200 : 502 }
    );
  }

  const site = await getSiteConfig();
  const urls = await collectPublishedUrls(site.siteUrl);
  const limit = Math.min(Math.max(Number(params.get('limit')) || 10, 1), 25);
  const selected = urls.slice(0, limit);

  const results = [];
  for (let index = 0; index < selected.length; index += 3) {
    results.push(...(await Promise.all(selected.slice(index, index + 3).map(inspectUrl))));
  }

  return NextResponse.json({
    ok: true,
    action: 'inspect',
    siteUrl: site.siteUrl,
    inspected: results.length,
    totalPublished: urls.length,
    results,
    timestamp: new Date().toISOString(),
  });
}

/** Vercel Cron أسبوعي: إعادة إرسال خريطة الموقع. */
export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized — اضبط CRON_SECRET وأرسل Authorization: Bearer' },
      { status: 401 }
    );
  }
  return run(request);
}

/** فحص عند الطلب: POST /api/seo/search-console?inspect=1&limit=15 */
export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized — اضبط CRON_SECRET وأرسل Authorization: Bearer' },
      { status: 401 }
    );
  }
  return run(request);
}
