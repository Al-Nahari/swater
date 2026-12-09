/**
 * IndexNow — إشعار محركات البحث (Bing, Yandex, Seznam, Naver...) بالروابط
 * الجديدة أو المحدّثة. لا علاقة له بـ Google Indexing API المخصصة للوظائف
 * والبث المباشر فقط؛ Google تكتشف الصفحات عبر خريطة الموقع والزحف العادي.
 */

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const MAX_URLS_PER_REQUEST = 1000;

/** مفتاح IndexNow يجب أن يكون 8–128 حرفًا [a-zA-Z0-9-] حسب المواصفة. */
export function getIndexNowKey(): string | null {
  const key = (process.env.INDEXNOW_KEY ?? '').trim();
  return /^[A-Za-z0-9-]{8,128}$/.test(key) ? key : null;
}

export function indexNowEnabled(): boolean {
  return getIndexNowKey() !== null;
}

export function normalizeSiteUrl(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

function absoluteUrl(siteUrl: string, value: string): string {
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${siteUrl}/${trimmed.replace(/^\/+/, '')}`;
}

export type IndexNowResult = {
  submitted: number;
  status?: number;
  /** سبب التخطي عندما لا يكون المفتاح مضبوطًا */
  skipped?: string;
  error?: string;
};

/**
 * يرسل قائمة روابط إلى IndexNow. يقسّمها تلقائيًا إلى دفعات، ويعيد عدد
 * الروابط المقبولة وحالة آخر استجابة. لا يرفع استثناءً عند فشل الشبكة حتى
 * لا يُفشل عملية نشر المحتوى.
 */
export async function submitIndexNow({
  siteUrl,
  urls,
  key = getIndexNowKey(),
}: {
  siteUrl: string;
  urls: string[];
  key?: string | null;
}): Promise<IndexNowResult> {
  if (!key) return { submitted: 0, skipped: 'INDEXNOW_KEY غير مضبوط أو غير صالح' };

  const base = normalizeSiteUrl(siteUrl);
  let host: string;
  try {
    host = new URL(base).host;
  } catch {
    return { submitted: 0, error: 'siteUrl غير صالح' };
  }

  const unique = Array.from(
    new Set(urls.map((url) => absoluteUrl(base, url)).filter((url) => url.startsWith('http')))
  );
  if (unique.length === 0) return { submitted: 0 };

  const keyLocation =
    (process.env.INDEXNOW_KEY_LOCATION ?? '').trim() || `${base}/indexnow-key.txt`;

  let status: number | undefined;
  for (let index = 0; index < unique.length; index += MAX_URLS_PER_REQUEST) {
    const batch = unique.slice(index, index + MAX_URLS_PER_REQUEST);
    try {
      const response = await fetch(INDEXNOW_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ host, key, keyLocation, urlList: batch }),
        cache: 'no-store',
      });
      status = response.status;
      // 200 = تم القبول، 202 = قيد التحقق من المفتاح. كلاهما نجاح.
      if (!response.ok && response.status !== 202) {
        const detail = await response.text().catch(() => '');
        return {
          submitted: index,
          status,
          error: `IndexNow HTTP ${status}${detail ? `: ${detail.slice(0, 200)}` : ''}`,
        };
      }
    } catch (error) {
      return {
        submitted: index,
        status,
        error: error instanceof Error ? error.message : 'تعذر الاتصال بـ IndexNow',
      };
    }
  }

  return { submitted: unique.length, status };
}
