/** @type {import('next').NextConfig} */
const isDev = process.env.NODE_ENV === 'development';
const frappeUrl = process.env.FRAPPE_URL || 'http://localhost:8007';
const nextConfig = {
  reactStrictMode: true,
  // Static export only for production builds. In dev we keep a normal server so
  // the optional catch-all route can render arbitrary deep links (e.g.
  // /SPACE/PAGE/) on demand instead of 404ing. Production deep links are served
  // index.html via Frappe's www fallback (see livro_docs/www/frontend.py).
  ...(isDev ? {} : { output: 'export' }),
  trailingSlash: true,
  images: { unoptimized: true },
  basePath: isDev ? '' : '/livro_docs',
  assetPrefix: isDev ? undefined : '/assets/livro_docs/frontend/',
  experimental: {
    optimizePackageImports: [
      'lucide-react',
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-label',
      '@radix-ui/react-select',
      '@radix-ui/react-toast',
      '@radix-ui/react-slot',
    ],
  },
  async headers() {
    return [
      {
        source: '/_next/static/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
    ];
  },
  ...(isDev && {
    async rewrites() {
      return [
        { source: '/api/:path*', destination: `${frappeUrl}/api/:path*` },
        { source: '/assets/:path*', destination: `${frappeUrl}/assets/:path*` },
        { source: '/files/:path*', destination: `${frappeUrl}/files/:path*` },
        { source: '/private/files/:path*', destination: `${frappeUrl}/private/files/:path*` },
      ];
    },
  }),
};

module.exports = nextConfig;
