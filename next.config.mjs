// @ts-check

/** @type {import('next').NextConfig} */
const config = {
  serverExternalPackages: ['@libsql/client', 'mariadb'],
  trailingSlash: true,
  skipTrailingSlashRedirect: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  devIndicators: false,
  headers() {
    return [{
      source: '/:path*',
      headers: [
        ...(process.env.PASSIRA_SANDBOX_MODE === 'true'
          ? [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }]
          : []),
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
        ...(process.env.NODE_ENV === 'production'
          ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }]
          : []),
      ],
    }, {
      // An origin-only referrer keeps OAuth parameters private while allowing
      // the browser's same-origin confirmation POST to retain its Origin.
      source: '/api/integrations/cardapio-web/oauth/:path*',
      headers: [{ key: 'Referrer-Policy', value: 'origin' }],
    }];
  },
};

export default config;
