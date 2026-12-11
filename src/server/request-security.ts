import { isIP } from 'node:net';

// Hosting proxies append the observed address. Client supplied prefixes must
// never create new rate limit buckets. Do not retain or log these addresses.
export function clientAddress(request: Request) {
  const forwarded = request.headers.get('x-forwarded-for');
  const address = forwarded?.split(',').at(-1)?.trim() || '';
  if (isIP(address) === 4) return address;
  if (isIP(address) === 6) {
    try { return new URL(`http://[${address}]/`).hostname.slice(1, -1); }
    catch { return 'unknown'; }
  }
  return 'unknown';
}

export function requestProtocol(request: Request) {
  const forwarded = request.headers.get('x-forwarded-proto')?.split(',').at(-1)?.trim();
  return forwarded === 'https' || forwarded === 'http' ? `${forwarded}:` : new URL(request.url).protocol;
}
