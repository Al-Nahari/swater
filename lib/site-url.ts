/**
 * عنوان الموقع العام المستخدم في أدوات SEO (IndexNow / Search Console).
 *
 * أثناء التطوير يكون `NEXT_PUBLIC_SITE_URL` غالبًا `http://localhost:3000`،
 * وهذا عنوان غير صالح لإرسال الإشعارات أو قراءة الخريطة المنشورة. لذلك نتجاهل
 * عناوين localhost ونعود إلى النطاق الإنتاجي، ما لم يمرّر المستخدم `--site`.
 */
const FALLBACK_SITE_URL = 'https://www.shadeksa.com';

export function resolvePublicSiteUrl(explicit?: string): string {
  const candidate = (
    explicit ??
    process.env.SITE_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    ''
  ).trim();

  if (!candidate || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(candidate)) {
    return FALLBACK_SITE_URL;
  }

  return candidate.replace(/\/+$/, '');
}
