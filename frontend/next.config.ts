import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // الأيقونة بتغطي زرار الإرسال على الموبايل. الأخطاء بتفضل تظهر عادي.
  devIndicators: false,
  // الواجهة مشروع مستقل عن الـ backend
  turbopack: { root: import.meta.dirname },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'same-origin' },
        ],
      },
    ];
  },
};

export default config;
