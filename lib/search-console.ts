/**
 * Google Search Console API — إرسال خريطة الموقع وفحص حالة الفهرسة برمجيًا،
 * دون الحاجة لفتح Search Console يدويًا.
 *
 * الإعداد لمرة واحدة:
 * 1) أنشئ Service Account في Google Cloud وفعّل Search Console API.
 * 2) أضف بريد الحساب كمالك (Owner) في Search Console الخاص بالموقع.
 * 3) اضبط GSC_SERVICE_ACCOUNT_EMAIL و GSC_PRIVATE_KEY و GSC_SITE_URL.
 *
 * ملاحظة: هذا الملف يعمل على Node.js فقط (يستخدم node:crypto).
 */

import { createSign } from 'node:crypto';
import { resolvePublicSiteUrl } from './site-url';

const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const WEBMASTERS_SCOPE = 'https://www.googleapis.com/auth/webmasters';
const SITEMAP_API = 'https://www.googleapis.com/webmasters/v3/sites';
const INSPECTION_API = 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect';

type CachedToken = { value: string; expiresAt: number };
let cachedToken: CachedToken | null = null;

export type SearchConsoleConfig = {
  email: string;
  privateKey: string;
  /** خاصية Search Console: رابط بالذيل / أو sc-domain:example.com */
  siteUrl: string;
  sitemapUrl: string;
};

function publicSiteUrl(): string {
  return resolvePublicSiteUrl();
}

/** يقرأ الإعدادات ويعيد null إذا لم تُضبط بعد. */
export function getSearchConsoleConfig(): SearchConsoleConfig | null {
  const email = (process.env.GSC_SERVICE_ACCOUNT_EMAIL ?? '').trim();
  const privateKey = (process.env.GSC_PRIVATE_KEY ?? '')
    .replace(/\\n/g, '\n')
    .replace(/^["']|["']$/g, '')
    .trim();
  if (!email || !privateKey) return null;

  const siteUrl =
    (process.env.GSC_SITE_URL ?? '').trim() ||
    `${publicSiteUrl()}/`;
  const sitemapUrl =
    (process.env.GSC_SITEMAP_URL ?? '').trim() ||
    `${publicSiteUrl()}/sitemap.xml`;

  return { email, privateKey, siteUrl, sitemapUrl };
}

export function searchConsoleConfigured(): boolean {
  return getSearchConsoleConfig() !== null;
}

function base64url(value: string | Buffer): string {
  return Buffer.from(value).toString('base64url');
}

async function getAccessToken(config: SearchConsoleConfig): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.expiresAt - 60 > now) return cachedToken.value;

  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64url(
    JSON.stringify({
      iss: config.email,
      scope: WEBMASTERS_SCOPE,
      aud: TOKEN_ENDPOINT,
      iat: now,
      exp: now + 3600,
    })
  );
  const unsigned = `${header}.${claims}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(config.privateKey, 'base64url');
  const assertion = `${unsigned}.${signature}`;

  const response = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
    cache: 'no-store',
  });
  const data = (await response.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
  };
  if (!response.ok || !data.access_token) {
    throw new Error(
      `تعذر الحصول على توكن Google: ${data.error_description ?? `HTTP ${response.status}`}`
    );
  }

  cachedToken = {
    value: data.access_token,
    expiresAt: now + (data.expires_in ?? 3600),
  };
  return cachedToken.value;
}

export type SearchConsoleSite = {
  siteUrl: string;
  permissionLevel?: string;
};

/** يسرد الخصائص التي يملك حساب الخدمة صلاحية عليها. */
export async function listSearchConsoleSites(): Promise<SearchConsoleSite[]> {
  const config = getSearchConsoleConfig();
  if (!config) throw new Error('إعدادات Search Console غير مضبوطة');

  const token = await getAccessToken(config);
  const response = await fetch(SITEMAP_API, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`تعذر قراءة خصائص Search Console: HTTP ${response.status}${detail ? ` — ${detail.slice(0, 200)}` : ''}`);
  }
  const data = (await response.json().catch(() => ({}))) as {
    siteEntry?: SearchConsoleSite[];
  };
  return data.siteEntry ?? [];
}

type DetectedSite = { value: string; expiresAt: number };
let detectedSite: DetectedSite | null = null;

/**
 * يختار الخاصية المطابقة للموقع تلقائيًا عندما لا يُضبط GSC_SITE_URL:
 * يفضّل خاصية النطاق (sc-domain:) ثم خاصية البادئة (https://.../).
 * هذا يجعل الأتمتة تعمل مهما كان نوع الخاصية في Search Console.
 */
export async function resolveSearchConsoleSiteUrl(config: SearchConsoleConfig): Promise<string> {
  const explicit = (process.env.GSC_SITE_URL ?? '').trim();
  if (explicit) return explicit;

  if (detectedSite && detectedSite.expiresAt > Date.now()) return detectedSite.value;

  const siteUrl = publicSiteUrl();
  let host = '';
  try {
    host = new URL(siteUrl).hostname.toLowerCase();
  } catch {
    // عنوان غير صالح — ستظهر رسالة واضحة أدناه.
  }
  const apex = host.replace(/^www\./, '');
  const sites = await listSearchConsoleSites();
  const available = sites.map((site) => site.siteUrl);
  const preferred = [
    `sc-domain:${apex}`,
    `${siteUrl}/`,
    `https://${apex}/`,
    `http://${apex}/`,
  ];
  const match = preferred.find((candidate) => available.includes(candidate));

  if (!match) {
    throw new Error(
      `حساب الخدمة لا يملك صلاحية على ${apex || siteUrl}. أضِفه في Search Console → الإعدادات → المستخدمون والصلاحيات (Owner أو Full).`
    );
  }

  detectedSite = { value: match, expiresAt: Date.now() + 10 * 60_000 };
  return match;
}

export type SitemapSubmitResult = {
  ok: boolean;
  status: number;
  siteUrl: string;
  sitemapUrl: string;
  error?: string;
};

/** يرسل/يعيد إرسال خريطة الموقع إلى Search Console (PUT idempotent). */
export async function submitSitemapToSearchConsole(
  sitemapUrl?: string
): Promise<SitemapSubmitResult> {
  const config = getSearchConsoleConfig();
  if (!config) {
    return {
      ok: false,
      status: 0,
      siteUrl: '',
      sitemapUrl: sitemapUrl ?? '',
      error: 'إعدادات Search Console غير مضبوطة (GSC_SERVICE_ACCOUNT_EMAIL/GSC_PRIVATE_KEY)',
    };
  }

  const target = sitemapUrl ?? config.sitemapUrl;
  try {
    const siteUrl = await resolveSearchConsoleSiteUrl(config);
    const token = await getAccessToken(config);
    const endpoint = `${SITEMAP_API}/${encodeURIComponent(siteUrl)}/sitemaps/${encodeURIComponent(target)}`;
    const response = await fetch(endpoint, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      return {
        ok: false,
        status: response.status,
        siteUrl,
        sitemapUrl: target,
        error: `HTTP ${response.status}${detail ? `: ${detail.slice(0, 300)}` : ''}`,
      };
    }
    return { ok: true, status: response.status, siteUrl, sitemapUrl: target };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      siteUrl: config.siteUrl,
      sitemapUrl: target,
      error: error instanceof Error ? error.message : 'خطأ غير متوقع',
    };
  }
}

export type UrlInspectionSummary = {
  url: string;
  verdict?: string;
  coverageState?: string;
  indexingState?: string;
  pageFetchState?: string;
  robotsTxtState?: string;
  lastCrawlTime?: string;
  error?: string;
};

type InspectionResponse = {
  inspectionResult?: {
    indexStatusResult?: {
      verdict?: string;
      coverageState?: string;
      indexingState?: string;
      pageFetchState?: string;
      robotsTxtState?: string;
      lastCrawlTime?: string;
    };
  };
  error?: { message?: string };
};

/** فحص رابط واحد عبر URL Inspection API وإرجاع ملخص مفهوم. */
export async function inspectUrl(url: string): Promise<UrlInspectionSummary> {
  const config = getSearchConsoleConfig();
  if (!config) return { url, error: 'إعدادات Search Console غير مضبوطة' };

  try {
    const siteUrl = await resolveSearchConsoleSiteUrl(config);
    const token = await getAccessToken(config);
    const response = await fetch(INSPECTION_API, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        inspectionUrl: url,
        siteUrl,
        languageCode: 'ar',
      }),
      cache: 'no-store',
    });
    const data = (await response.json().catch(() => ({}))) as InspectionResponse;
    if (!response.ok) {
      return {
        url,
        error: data.error?.message ?? `HTTP ${response.status}`,
      };
    }

    const result = data.inspectionResult?.indexStatusResult;
    return {
      url,
      verdict: result?.verdict,
      coverageState: result?.coverageState,
      indexingState: result?.indexingState,
      pageFetchState: result?.pageFetchState,
      robotsTxtState: result?.robotsTxtState,
      lastCrawlTime: result?.lastCrawlTime,
    };
  } catch (error) {
    return { url, error: error instanceof Error ? error.message : 'خطأ غير متوقع' };
  }
}
