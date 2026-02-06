import createMDX from '@next/mdx';
import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';
import path from 'path';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
const withMDX = createMDX({
  options: {
    remarkPlugins: [],
    rehypePlugins: [],
  },
});

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  pageExtensions: ['ts', 'tsx', 'js', 'jsx', 'md', 'mdx'],
  // Allow iframe embedding for development streaming
  async headers() {
    return [
      // Miniapp routes - stricter CSP, NO direct Base RPC (must use Farcaster SDK)
      {
        source: '/miniapp/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "frame-ancestors 'self' https://fathomtheabyss.xyz https://www.fathomtheabyss.xyz https://farcaster.xyz https://warpcast.com",
              // Miniapp uses Farcaster SDK for RPC - NO direct Base RPC URLs needed
              "connect-src 'self' https://farcaster.xyz https://client.farcaster.xyz https://warpcast.com https://client.warpcast.com https://wrpcd.net https://*.wrpcd.net https://privy.farcaster.xyz https://privy.warpcast.com https://auth.privy.io https://*.rpc.privy.systems https://explorer-api.walletconnect.com https://*.walletconnect.com https://pulse.walletconnect.org https://api.web3modal.org https://cloudflareinsights.com",
              "img-src 'self' data: https: blob:",
              "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' data: https://fonts.gstatic.com",
            ].join('; '),
          },
        ],
      },
      // Regular webpage routes - allow Base RPC for RainbowKit/Wagmi
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "frame-ancestors 'self' https://fathomtheabyss.xyz https://www.fathomtheabyss.xyz https://farcaster.xyz https://warpcast.com",
              // Regular webpage uses RainbowKit - needs Base RPC URLs
              "connect-src 'self' https://farcaster.xyz https://client.farcaster.xyz https://warpcast.com https://client.warpcast.com https://wrpcd.net https://*.wrpcd.net https://privy.farcaster.xyz https://privy.warpcast.com https://auth.privy.io https://*.rpc.privy.systems https://explorer-api.walletconnect.com https://*.walletconnect.com https://pulse.walletconnect.org https://api.web3modal.org https://cloudflareinsights.com https://mainnet.base.org https://*.base.org https://base-mainnet.g.alchemy.com https://base-mainnet.publicnode.com https://base.publicnode.com https://base.llamarpc.com https://base.drpc.org",
              "img-src 'self' data: https: blob:",
              "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' data: https://fonts.gstatic.com",
            ].join('; '),
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://127.0.0.1:5101/api/:path*',
      },
      {
        source: '/socket',
        destination: 'http://127.0.0.1:5101/socket',
      },
    ];
  },
  webpack: (config, { isServer }) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@elizaos/core': path.resolve(__dirname, 'packages/core/src'),
    };
    config.externals.push('pino-pretty', 'lokijs', 'encoding');

    // CRITICAL: Configure chunk splitting to prevent RainbowKit from being in shared chunks
    // This ensures RainbowKit is only loaded for website routes, not miniapp routes
    if (!isServer) {
      config.optimization = {
        ...config.optimization,
        splitChunks: {
          ...config.optimization?.splitChunks,
          cacheGroups: {
            ...config.optimization?.splitChunks?.cacheGroups,
            // Create a separate chunk for RainbowKit that only loads for website routes
            rainbowkit: {
              test: /[\\/]node_modules[\\/]@rainbow-me[\\/]rainbowkit[\\/]/,
              name: 'rainbowkit',
              chunks: 'async', // Only load async (via dynamic imports), never in initial chunk
              enforce: true,
            },
          },
        },
      };
    }

    return config;
  },
};

export default withNextIntl(withMDX(nextConfig));
