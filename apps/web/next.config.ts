import type { NextConfig } from 'next';

const internalApiUrl = process.env.API_INTERNAL_URL?.replace(/\/+$/, '');

const nextConfig: NextConfig = {
  transpilePackages: ['@buildtrack/shared'],
  async rewrites() {
    if (!internalApiUrl) {
      return [];
    }
    return [
      {
        source: '/api/v1/:path*',
        destination: `${internalApiUrl}/api/v1/:path*`,
      },
      {
        source: '/api/docs/:path*',
        destination: `${internalApiUrl}/api/docs/:path*`,
      },
    ];
  },
};

export default nextConfig;
