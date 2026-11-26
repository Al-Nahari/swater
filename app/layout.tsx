import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import '@fontsource/noto-sans-arabic/400.css';
import '@fontsource/noto-sans-arabic/700.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import '@fontsource/cairo/900.css';
import '@fontsource/jetbrains-mono/500.css';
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

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const site = await getSiteConfig();

  return (
    <html lang="ar" dir="rtl">
      <head>
        {site.ahrefs_key && (
          <Script
            src="https://analytics.ahrefs.com/analytics.js"
            data-key={site.ahrefs_key}
            strategy="afterInteractive"
          />
        )}
        {site.google_ads_id && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(site.google_ads_id)}`}
              strategy="afterInteractive"
            />
            <Script id="google-ads" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', ${JSON.stringify(site.google_ads_id)});
              `}
            </Script>
          </>
        )}
      </head>
      <body className="bg-background text-foreground antialiased font-sans pb-28 md:pb-8">
        <JsonLd data={[localBusinessSchema(site), webSiteSchema(site)]} />
        <ScrollProgress />
        {children}
      </body>
    </html>
  );
}
