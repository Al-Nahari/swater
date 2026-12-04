import type { Metadata } from 'next';
import { absoluteUrlFor, DEFAULT_OG_IMAGE, resolveOgImage, resolvePublicImageUrl, type SiteConfig } from '@/lib/site-config';
import {
  CANONICAL_SITE_ALTERNATE_NAME,
  CANONICAL_SITE_DESCRIPTION,
  CANONICAL_SITE_NAME,
  normalizeBrandName,
  normalizeHomeTitle,
  normalizeSeoText,
} from '@/lib/seo-identity';

type FaqItem = { question: string; answer: string };

export function buildPageMetadata(
  site: SiteConfig,
  {
    title,
    description,
    path = '',
    keywords = [],
    image,
    noIndex = false,
    type = 'website',
    publishedTime,
    modifiedTime,
  }: {
    title: string;
    description: string;
    path?: string;
    keywords?: string[];
    /** مسار أو رابط صورة المشاركة — الافتراضي صورة OG من الإعدادات */
    image?: string | null;
    noIndex?: boolean;
    type?: 'website' | 'article';
    publishedTime?: Date | string | null;
    modifiedTime?: Date | string | null;
  }
): Metadata {
  const url = absoluteUrlFor(site, path);
  // صورة افتراضية صالحة دائمًا: لا نسمح لمسار Blob بلا نطاق أن يتحول إلى 404.
  const imageUrl = image ? resolvePublicImageUrl(site, image, DEFAULT_OG_IMAGE) : resolveOgImage(site);
  const iso = (d?: Date | string | null) => (d ? new Date(d).toISOString() : undefined);
  // لا نسمح لعنوان أو وصف فارغ/متكرر المسافات بالوصول إلى metadata.
  const safeTitle = normalizeSeoText(title) || normalizeHomeTitle('');
  const safeDescription =
    normalizeSeoText(description) ||
    normalizeSeoText(site.company_seo_description) ||
    normalizeSeoText(site.company_tagline) ||
    CANONICAL_SITE_DESCRIPTION;
  const safeSiteName = normalizeBrandName(site.siteName);

  return {
    title: { absolute: safeTitle },
    description: safeDescription,
    keywords: keywords.length > 0 ? keywords : undefined,
    alternates: {
      canonical: url,
      languages: { 'ar-SA': url, 'x-default': url },
    },
    openGraph: {
      type,
      locale: 'ar_SA',
      url,
      title: safeTitle,
      description: safeDescription,
      siteName: safeSiteName,
      images: [{ url: imageUrl, alt: safeTitle }],
      ...(type === 'article'
        ? { publishedTime: iso(publishedTime), modifiedTime: iso(modifiedTime) }
        : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: safeTitle,
      description: safeDescription,
      images: [imageUrl],
      ...(site.twitter_handle ? { site: site.twitter_handle } : {}),
    },
    robots: noIndex
      ? { index: false, follow: false }
      : {
          index: true,
          follow: true,
          googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
        },
  };
}

/** WebSite schema مع SearchAction */
export function webSiteSchema(site: SiteConfig) {
  const name = normalizeBrandName(site.siteName);
  const alternateName = name === CANONICAL_SITE_NAME ? CANONICAL_SITE_ALTERNATE_NAME : undefined;
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${site.siteUrl}/#website`,
    name,
    ...(alternateName ? { alternateName } : {}),
    url: site.siteUrl,
    inLanguage: 'ar-SA',
  };
}

const DAY_NAMES = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

/** LocalBusiness schema — كل القيم من إعدادات الموقع (لا قيم ثابتة) */
export function localBusinessSchema(site: SiteConfig) {
  const phone = site.company_whatsapp.replace(/\D/g, '') || site.company_phone.replace(/\D/g, '');
  const logo = absoluteUrlFor(site, '/icon.png');
  const areas = site.serviceAreas.length ? site.serviceAreas : site.city ? [site.city] : [];

  return {
    '@context': 'https://schema.org',
    '@type': ['LocalBusiness', 'HomeAndConstructionBusiness'],
    '@id': `${site.siteUrl}/#organization`,
    name: normalizeBrandName(site.company_name || site.siteName),
    description:
      normalizeSeoText(site.company_seo_description) ||
      normalizeSeoText(site.company_tagline) ||
      undefined,
    url: site.siteUrl,
    ...(phone ? { telephone: `+${phone}` } : {}),
    ...(site.company_email ? { email: site.company_email } : {}),
    logo: { '@type': 'ImageObject', url: logo, width: 512, height: 512 },
    image: resolveOgImage(site),
    // Service-Area Business: لا نضع عنوان شارع وهمي، نكتفي بالمدينة ونطاق الخدمة
    address: {
      '@type': 'PostalAddress',
      addressLocality: site.city || undefined,
      addressCountry: 'SA',
    },
    ...(areas.length ? { areaServed: areas.map((name) => ({ '@type': 'City', name })) } : {}),
    priceRange: '$$',
    currenciesAccepted: 'SAR',
    paymentAccepted: 'Cash, Bank Transfer',
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        // السبت - الخميس
        dayOfWeek: DAY_NAMES.filter((d) => d !== 'Friday'),
        opens: site.hours_opens,
        closes: site.hours_closes,
      },
    ],
    sameAs: site.socialLinks.map((s) => s.url),
  };
}

export function serviceSchema(
  site: SiteConfig,
  {
    name,
    description,
    slug,
    image,
  }: { name: string; description: string; slug: string; image?: string }
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name,
    description,
    provider: { '@id': `${site.siteUrl}/#organization` },
    ...(site.serviceAreas.length || site.city
      ? { areaServed: (site.serviceAreas.length ? site.serviceAreas : [site.city]).map((name) => ({ '@type': 'City', name })) }
      : {}),
    url: absoluteUrlFor(site, `/${slug}`),
    image: image ? resolvePublicImageUrl(site, image, DEFAULT_OG_IMAGE) : resolveOgImage(site),
  };
}

export function faqPageSchema(faq: FaqItem[]) {
  if (!faq.length) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

export function breadcrumbSchema(site: SiteConfig, items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrlFor(site, item.path),
    })),
  };
}

export function collectionPageSchema(
  site: SiteConfig,
  {
    name,
    description,
    path,
    numberOfItems,
  }: { name: string; description: string; path: string; numberOfItems: number }
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    description,
    url: absoluteUrlFor(site, path),
    numberOfItems,
    inLanguage: 'ar-SA',
    publisher: { '@id': `${site.siteUrl}/#organization` },
  };
}

export function imageGallerySchema(
  site: SiteConfig,
  {
    name,
    description,
    path,
    images,
  }: { name: string; description: string; path: string; images: { url: string; caption: string }[] }
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ImageGallery',
    name,
    description,
    url: absoluteUrlFor(site, path),
    inLanguage: 'ar-SA',
    publisher: { '@id': `${site.siteUrl}/#organization` },
    associatedMedia: images.map((img) => ({
      '@type': 'ImageObject',
      contentUrl: absoluteUrlFor(site, img.url),
      caption: img.caption,
    })),
  };
}

export function articleSchema(
  site: SiteConfig,
  {
    headline,
    description,
    path,
    image,
    datePublished,
    dateModified,
  }: {
    headline: string;
    description: string;
    path: string;
    image?: string | null;
    datePublished?: Date | string | null;
    dateModified?: Date | string | null;
  }
) {
  const iso = (d?: Date | string | null) => (d ? new Date(d).toISOString() : undefined);
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline,
    description,
    image: [image ? resolvePublicImageUrl(site, image, DEFAULT_OG_IMAGE) : resolveOgImage(site)],
    url: absoluteUrlFor(site, path),
    inLanguage: 'ar-SA',
    ...(datePublished ? { datePublished: iso(datePublished) } : {}),
    dateModified: iso(dateModified ?? datePublished),
    author: { '@id': `${site.siteUrl}/#organization` },
    publisher: { '@id': `${site.siteUrl}/#organization` },
    mainEntityOfPage: { '@type': 'WebPage', '@id': absoluteUrlFor(site, path) },
  };
}

/** يمنع إغلاق وسم <script> من داخل بيانات JSON-LD (محتوى يأتي من لوحة الإدارة) */
export function serializeJsonLd(data: object | object[] | null) {
  if (!data) return '[]';
  const list = Array.isArray(data) ? data : [data];
  return JSON.stringify(list).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}
