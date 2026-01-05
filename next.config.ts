import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  // Allow iframe embedding for development streaming
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN', // Allows embedding from same origin (via proxy)
          },
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'self' https://fathomtheabyss.xyz https://www.fathomtheabyss.xyz;",
          },
        ],
      },
    ];
  },
  webpack: (config) => {
    config.externals.push('pino-pretty', 'lokijs', 'encoding');
    return config;
  },
};

export default withNextIntl(nextConfig);
