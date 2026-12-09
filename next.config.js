/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  productionBrowserSourceMaps: false,
  staticPageGenerationTimeout: 120,
  poweredByHeader: false, // إخفاء X-Powered-By لأسباب أمنية
  compress: true,

  // تحديد جذر المشروع صراحةً حتى لا يبحث Turbopack عن ملف قفل خارج المستودع.
  turbopack: {
    root: __dirname,
  },

  experimental: {
    // دمج CSS في HTML يزيل طلب CSS الحاجب للعرض (تحسين FCP/LCP للزيارة الأولى).
    inlineCss: true,
  },

  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error', 'warn'] } : false,
  },

  images: {
    formats: ['image/avif', 'image/webp'],
    // Next 16 يسمح افتراضيًا بجودة 75 فقط، وأي جودة أخرى في رابط _next/image
    // تُرفض بـ 400 عند طلبها مباشرة من الزاحف. نسجّل القيم المستخدمة فعليًا.
    qualities: [70, 75, 80],
    deviceSizes: [360, 480, 640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 365,
    remotePatterns: [{ protocol: 'https', hostname: '*.public.blob.vercel-storage.com' }],
    dangerouslyAllowSVG: false,
    contentDispositionType: 'inline',
  },

  headers: async () => {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
       {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' https://analytics.ahrefs.com https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net",
              "style-src 'self' 'unsafe-inline'",
              "font-src 'self' data:",
              "img-src 'self' data: blob: https:",
              "connect-src 'self' https://analytics.ahrefs.com https://www.googletagmanager.com https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com",
              "frame-src https://www.googletagmanager.com https://www.google.com https://td.doubleclick.net",
              "frame-ancestors 'none'",
            ].join('; '),
          },
        ],
      },
      {
        // يفرض العرض داخل المتصفح حتى للصور التي خُزّنت سابقًا بهيدر attachment.
        source: '/_next/image',
        headers: [{ key: 'Content-Disposition', value: 'inline' }],
      },
      {
        source: '/img/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/newphoto/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
    ];
  },

  redirects: async () => {
    return [];
  },
};

module.exports = nextConfig;
