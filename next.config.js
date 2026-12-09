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
    // خطة Vercel Hobby تسمح بـ 5,000 تحويلة صور شهريًا. لدينا 211 صورة، وNext
    // يولّد لكل صورة نحو 14 عرضًا × صيغتين (AVIF/WebP) = أكثر من 5,800 تحويلة،
    // لذلك كان المحسّن يعيد 402 Payment Required بعد استهلاك الحصة، وتنكسر الصور.
    // نقدّم الصور الأصلية مباشرة بعد ضغطها عبر `npm run images:optimize`،
    // مع كاش طويل على /img و /newphoto، وبدون أي حصة تحويل.
    unoptimized: true,
    remotePatterns: [{ protocol: 'https', hostname: '*.public.blob.vercel-storage.com' }],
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
