import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { requestProtocol } from './server/request-security';
import { canSendMetaEvents } from './lib/meta-pixel';
import { preservesCardapioWebPath } from './lib/cardapio-web-paths';
import { sandboxEnabled, sandboxGate, sandboxHeaders } from './server/sandbox';

export function proxy(request: NextRequest) {
  const gated = sandboxGate(request);
  if (gated) return gated;
  const pathname = request.nextUrl.pathname;
  // Keep the existing trailingSlash policy except for exact CW registration URLs.
  if (!preservesCardapioWebPath(pathname) && !pathname.startsWith('/.well-known/')) {
    const isFile = /\/[^/]+\.[^/]+\/?$/.test(pathname);
    const canonical = isFile ? pathname.replace(/\/$/, '') : pathname.endsWith('/') ? pathname : `${pathname}/`;
    if (canonical !== pathname) {
      const destination = new URL(request.url);
      destination.pathname = canonical;
      return NextResponse.redirect(destination, 308);
    }
  }
  const nonce = randomBytes(18).toString('base64');
  const development = process.env.NODE_ENV === 'development';
  const pixel = !sandboxEnabled() && canSendMetaEvents(request.nextUrl.pathname);
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${pixel ? ' https://connect.facebook.net' : ''}${development ? " 'unsafe-eval'" : ''}`,
    "script-src-attr 'none'",
    // React styles and the receipt printer create inline styles at runtime.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' https: data: blob:",
    "font-src 'self'",
    `connect-src 'self'${pixel ? ' https://connect.facebook.net https://www.facebook.com' : ''}${development ? ' ws: wss:' : ''}`,
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    pixel ? 'frame-src https://www.facebook.com' : "frame-src 'none'",
    "frame-ancestors 'none'",
    ...(!development && requestProtocol(request) === 'https:' ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
  const headers = new Headers(request.headers);
  // Always replace client supplied values before Next.js extracts the nonce.
  headers.set('x-nonce', nonce);
  headers.set('x-passira-path', request.nextUrl.pathname);
  headers.set('Content-Security-Policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', policy);
  if (sandboxEnabled()) for (const [key, value] of Object.entries(sandboxHeaders)) response.headers.set(key, value);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|images/|fonts/|favicon.ico).*)'],
};
