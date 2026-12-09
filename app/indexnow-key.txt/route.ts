import { getIndexNowKey } from '@/lib/indexnow';

export const dynamic = 'force-dynamic';

/**
 * ملف مفتاح IndexNow العام. العنوان يُمرَّر كـ keyLocation، ويجب أن يطابق
 * محتواه المفتاح المرسل في الطلب. المفتاح عام بطبيعته وليس سرًّا.
 */
export function GET() {
  const key = getIndexNowKey();
  if (!key) {
    return new Response('IndexNow key is not configured.', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  return new Response(key, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=300',
    },
  });
}
