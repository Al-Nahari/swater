import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
import '@fontsource/ibm-plex-sans-arabic/latin-400.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css';
import '@fontsource/ibm-plex-sans-arabic/latin-500.css';
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
import '@fontsource/ibm-plex-sans-arabic/latin-600.css';
import '@fontsource-variable/cairo/wght.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import ConversionTracker from '@/components/ConversionTracker';
import JsonLd from '@/components/JsonLd';
import ScrollProgress from '@/components/ScrollProgress';
import { localBusinessSchema, webSiteSchema } from '@/lib/seo';
import { getSiteConfig } from '@/lib/site-config';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteConfig();
  const name = site.company_name || site.siteName;

  return {
    metadataBase: new URL(site.siteUrl),
    title: {
      default: site.home_title || name,
      template: `%s | ${site.siteName}`,
    },
    description: site.company_seo_description || undefined,
    applicationName: site.siteName || undefined,
    authors: [{ name, url: site.siteUrl }],
    referrer: 'origin-when-cross-origin',
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
    },
    verification: site.google_site_verification
      ? { google: site.google_site_verification }
      : undefined,
  };
}

/** المعرّفات تُتحقق من صيغتها حتى لا تُحمَّل نصوص غير صالحة كسكربتات. */
function analyticsIds(site: Awaited<ReturnType<typeof getSiteConfig>>) {
  const ads = /^AW-[A-Z0-9-]+$/i.test(site.google_ads_id.trim()) ? site.google_ads_id.trim() : '';
  // توافق خلفي: بعض الإصدارات القديمة حفظت GTM داخل حقل Google Ads.
  const gtm = /^GTM-[A-Z0-9-]+$/i.test(site.google_tag_manager_id.trim())
    ? site.google_tag_manager_id.trim()
    : /^GTM-[A-Z0-9-]+$/i.test(site.google_ads_id.trim())
      ? site.google_ads_id.trim()
      : '';
  const ga4 = /^G-[A-Z0-9-]+$/i.test(site.ga4_measurement_id.trim()) ? site.ga4_measurement_id.trim() : '';
  return { ads, gtm, ga4 };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const site = await getSiteConfig();
  const { ads, gtm, ga4 } = analyticsIds(site);

  return (
    <html lang="ar" dir="rtl">
      <head>
        {site.ahrefs_key && (
          <Script
            src="https://analytics.ahrefs.com/analytics.js"
            data-key={site.ahrefs_key}
            strategy="lazyOnload"
          />
        )}
        {gtm && (
          <Script id="google-tag-manager" strategy="lazyOnload">
            {`
              (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
              new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
              j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
              'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
              })(window,document,'script','dataLayer',${JSON.stringify(gtm)});
            `}
          </Script>
        )}
        {(ga4 || ads) && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4 || ads)}`}
              strategy="lazyOnload"
            />
            <Script id="google-gtag" strategy="lazyOnload">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                ${ga4 ? `gtag('config', ${JSON.stringify(ga4)});` : ''}
                ${ads ? `gtag('config', ${JSON.stringify(ads)});` : ''}
              `}
            </Script>
          </>
        )}
      </head>
      <body className="bg-background text-foreground antialiased font-sans pb-28 md:pb-8">
        {gtm && (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(gtm)}`}
              height="0"
              width="0"
              style={{ display: 'none', visibility: 'hidden' }}
              title="Google Tag Manager"
            />
          </noscript>
        )}
        <JsonLd data={[localBusinessSchema(site), webSiteSchema(site)]} />
        <ScrollProgress />
        <ConversionTracker />
        {children}
      </body>
    </html>
  );
}
