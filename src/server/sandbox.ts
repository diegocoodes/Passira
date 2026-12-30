import { createHash, timingSafeEqual } from 'node:crypto';

export const sandboxEnabled = () => process.env.PASSIRA_SANDBOX_MODE === 'true';
export const sandboxCookie = (normal: string, isolated: string) => sandboxEnabled() ? `__Host-${isolated}` : normal;
export const sandboxHeaders = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Cache-Control': 'private, no-store',
};

function equal(actual: string, expected: string) {
  return timingSafeEqual(createHash('sha256').update(actual).digest(), createHash('sha256').update(expected).digest());
}

// Independent perimeter. Administrative sessions remain mandatory behind it.
// The browser keeps Basic credentials when returning from the CW portal.
export function sandboxGate(request: Request): Response | null {
  if (!sandboxEnabled()) return null;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '') || '/';
  if (path === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', {
    headers: { ...sandboxHeaders, 'Content-Type': 'text/plain; charset=utf-8' },
  });
  // Machine-to-machine webhook auth belongs to the existing X-Webhook-Token
  // receiver. Disabled flags still produce 503; no Basic password is shared.
  if (path === '/api/webhooks/cardapio-web' && request.method === 'POST') return null;
  const user = process.env.ADMIN_EMAIL || '', password = process.env.ADMIN_PASSWORD || '';
  const authorization = request.headers.get('authorization') || '';
  let valid = false;
  if (user && password.length >= 12 && authorization.length <= 2048 && authorization.startsWith('Basic ')) {
    const decoded = Buffer.from(authorization.slice(6), 'base64').toString('utf8');
    valid = equal(decoded, `${user}:${password}`);
  }
  if (!valid) return new Response('Ambiente de homologação restrito.', { status: 401, headers: {
    ...sandboxHeaders, 'WWW-Authenticate': 'Basic realm="Passira Sandbox", charset="UTF-8"',
  } });
  if (path === '/') return new Response(null, { status: 303, headers: {
    ...sandboxHeaders, Location: new URL('/admin/integracoes/cardapio-web', process.env.APP_PUBLIC_URL || request.url).href,
  } });
  if (path === '/api/webhooks/cardapio-web' && ['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return null;
  const admin = path === '/admin' || path.startsWith('/admin/');
  const api = path.startsWith('/api/admin/');
  const oauth = path.startsWith('/api/integrations/cardapio-web/oauth/');
  if (!admin && !api && !oauth && !path.startsWith('/_next/')) return blocked();
  // No storefront, customer registration, orders, notifications, payments,
  // scheduler, catalog updates or printing can be activated via this perimeter.
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    const permitted = [
      '/api/admin/login', '/api/admin/logout', '/api/admin/password',
      '/api/admin/integrations/cardapio-web/connect', '/api/admin/integrations/cardapio-web/reconnect',
      '/api/admin/integrations/cardapio-web/test', '/api/admin/integrations/cardapio-web/disconnect',
      '/api/integrations/cardapio-web/oauth/complete',
    ];
    if (request.method !== 'POST' || !permitted.includes(path)) return blocked();
  }
  return null;
}

function blocked() {
  return new Response('Operação indisponível neste ambiente de homologação.', { status: 403, headers: sandboxHeaders });
}
