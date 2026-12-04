import 'server-only';
import { cache } from 'react';
import { prisma } from '@/lib/db/prisma';
import { normalizeBrandName, normalizeHomeTitle, normalizeSeoText } from '@/lib/seo-identity';

/**
 * كل نصوص وبيانات الموقع العامة تأتي من جدول site_settings.
 * القيم الافتراضية هنا "محايدة" فقط (لا تحتوي أي محتوى تسويقي) حتى لا يظهر
 * نص قديم ثابت إن لم تُحفظ القيمة بعد من لوحة الإدارة.
 */
export const SETTING_DEFAULTS = {
  site_url: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
  site_name: '',
  city: '',
  service_areas: '',
  company_name: '',
  company_tagline: '',
  company_seo_description: '',
  company_phone: '',
  company_whatsapp: '',
  company_email: '',
  company_address: '',
  company_working_hours: '',
  hours_opens: '08:00',
  hours_closes: '20:00',
  social_instagram: '',
  social_twitter: '',
  social_facebook: '',
  social_tiktok: '',
  social_snapchat: '',
  twitter_handle: '',
  og_image: '',
  home_title: '',
  home_keywords: '',
  hero_badge: '',
  hero_title_line1: '',
  hero_title_line2: '',
  hero_description: '',
  hero_warranty_years: '',
  hero_projects_count: '',
  hero_projects_caption: '',
  services_badge: '',
  services_title: '',
  services_subtitle: '',
  process_badge: '',
  process_title: '',
  features_badge: '',
  features_title: '',
  features_subtitle: '',
  testimonials_badge: '',
  testimonials_title: '',
  testimonials_subtitle: '',
  contact_title: '',
  contact_subtitle: '',
  footer_cta_title: '',
  footer_cta_subtitle: '',
  gallery_title: '',
  gallery_description: '',
  blog_title: '',
  blog_description: '',
  google_tag_manager_id: '',
  ga4_measurement_id: '',
  google_ads_id: '',
  ahrefs_key: '',
  google_site_verification: '',
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;
export type SettingsMap = Record<SettingKey, string>;

export const SETTING_KEYS = Object.keys(SETTING_DEFAULTS) as SettingKey[];

export type SiteConfig = SettingsMap & {
  siteUrl: string;
  siteName: string;
  phoneHref: string;
  whatsappHref: string;
  serviceAreas: string[];
  socialLinks: { key: string; label: string; url: string }[];
};

function normalizeUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

const SOCIAL_LABELS: Record<string, string> = {
  social_instagram: 'انستغرام',
  social_twitter: 'إكس (تويتر)',
  social_facebook: 'فيسبوك',
  social_tiktok: 'تيك توك',
  social_snapchat: 'سناب شات',
};

/** يُخزَّن لكل طلب (React cache) — الصفحات نفسها تُخزَّن وتُجدَّد عبر revalidatePath من لوحة الإدارة. */
export const getSiteConfig = cache(async (): Promise<SiteConfig> => {
  const rows = await prisma.siteSetting.findMany();
  const map: SettingsMap = { ...SETTING_DEFAULTS };
  for (const row of rows) {
    if (row.key in map) map[row.key as SettingKey] = row.value;
  }

  const siteUrl = normalizeUrl(map.site_url || SETTING_DEFAULTS.site_url);
  const phoneDigits = map.company_phone.replace(/[^\d+]/g, '');
  const waDigits = map.company_whatsapp.replace(/\D/g, '');
  // القيم الفعّالة: تصحيح الأسماء القديمة/الفارغة وتطبيع المسافات فقط.
  // أي اسم مخصص سليم يبقى كما هو ولا يُستبدل.
  const effectiveSiteName = normalizeBrandName(map.site_name || map.company_name);
  const effectiveCompanyName = normalizeBrandName(map.company_name || map.site_name);

  return {
    ...map,
    site_name: effectiveSiteName,
    company_name: effectiveCompanyName,
    home_title: normalizeHomeTitle(map.home_title),
    company_tagline: normalizeSeoText(map.company_tagline),
    company_seo_description: normalizeSeoText(map.company_seo_description),
    siteUrl,
    siteName: effectiveSiteName,
    phoneHref: phoneDigits ? `tel:${phoneDigits}` : '',
    whatsappHref: waDigits ? `https://wa.me/${waDigits}` : '',
    serviceAreas: map.service_areas.split(/[,،]/).map((a) => a.trim()).filter(Boolean),
    socialLinks: Object.keys(SOCIAL_LABELS)
      .map((key) => ({ key, label: SOCIAL_LABELS[key], url: map[key as SettingKey].trim() }))
      .filter((s) => /^https?:\/\//.test(s.url)),
  };
});

export function absoluteUrlFor(site: Pick<SiteConfig, 'siteUrl'>, path = ''): string {
  if (/^https?:\/\//.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${site.siteUrl}${normalized}`;
}

/** صورة OG محلية مضمونة الوجود — تُستخدم عندما تكون قيمة الإعداد مسار Blob بلا نطاق. */
export const DEFAULT_OG_IMAGE = '/og-default.jpg';

function blobPublicHost(): string {
  const explicit = process.env.NEXT_PUBLIC_BLOB_HOST?.trim();
  if (explicit) return explicit.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const storeId = process.env.BLOB_STORE_ID?.trim();
  // معرّف المتجر يبدأ بـ store_ بينما النطاق العام لا يحتويه:
  // store_abc123 → abc123.public.blob.vercel-storage.com
  return storeId ? `${storeId.replace(/^store_/, '')}.public.blob.vercel-storage.com` : '';
}

/**
 * يحوّل أي قيمة صورة إلى رابط مطلق صالح:
 * - رابط كامل → كما هو
 * - مسار محلي (/img/...) → يضاف نطاق الموقع
 * - مسار Blob عارٍ (بلا / وبلا نطاق) → نطاق متجر Blob إن عُرف، وإلا صورة OG المحلية
 */
export function resolvePublicImageUrl(
  site: Pick<SiteConfig, 'siteUrl'>,
  image?: string | null,
  fallback = DEFAULT_OG_IMAGE
): string {
  const value = image?.trim();
  if (!value) return absoluteUrlFor(site, fallback);
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/')) return absoluteUrlFor(site, value);
  // أي قيمة أخرى هي مسار داخل متجر Blob — وقد يكون بلا امتداد ملف.
  const host = blobPublicHost();
  if (host) return `https://${host}/${value.replace(/^\/+/, '')}`;
  return absoluteUrlFor(site, fallback);
}

/**
 * صورة المشاركة الافتراضية (OG): يجب أن تكون صالحة دائمًا. مسار Blob العاري
 * قد يكون محذوفًا أو غير قابل للتحقق، لذا نستخدم الصورة المحلية المضمونة
 * بدلًا منه. الصور الصريحة للخدمات والمقالات تمر عبر resolvePublicImageUrl.
 */
export function resolveOgImage(site: Pick<SiteConfig, 'siteUrl' | 'og_image'>): string {
  const value = site.og_image?.trim();
  const isBareBlobPath = !!value && !/^(https?:\/\/|\/)/i.test(value);
  if (isBareBlobPath) return absoluteUrlFor(site, DEFAULT_OG_IMAGE);
  return resolvePublicImageUrl(site, value, DEFAULT_OG_IMAGE);
}

/** يستبدل {city} داخل أي نص بقيمة المدينة من الإعدادات */
export function withCity(text: string, city: string): string {
  return text.replaceAll('{city}', city);
}
