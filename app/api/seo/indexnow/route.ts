import { NextResponse, type NextRequest } from 'next/server';
import { submitAllIndexNow } from '@/lib/indexnow-schedule';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function isAuthorized(request: NextRequest): boolean {
  const secret = (process.env.CRON_SECRET ?? '').trim();
  if (!secret) return false;
  return request.headers.get('authorization') === `Bearer ${secret}`;
}

async function run(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const all = params.get('all') === '1';
  const days = Math.min(Math.max(Number(params.get('days')) || 3, 1), 90);

  const result = await submitAllIndexNow(
    all ? {} : { since: new Date(Date.now() - days * 24 * 60 * 60 * 1000) }
  );

  const ok = !result.error;
  return NextResponse.json(
    {
      ok,
      mode: all ? 'all' : `changed-last-${days}-days`,
      ...result,
      timestamp: new Date().toISOString(),
    },
    { status: ok ? 200 : 502 }
  );
}

/** Vercel Cron يستدعي GET مع Authorization: Bearer CRON_SECRET */
export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized — اضبط CRON_SECRET وأرسل Authorization: Bearer' },
      { status: 401 }
    );
  }
  return run(request);
}

/** تشغيل يدوي: POST /api/seo/indexnow?all=1 */
export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { ok: false, error: 'Unauthorized — اضبط CRON_SECRET وأرسل Authorization: Bearer' },
      { status: 401 }
    );
  }
  return run(request);
}
