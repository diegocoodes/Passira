import type { z } from 'zod';
import type { CardapioWebConfig } from './config';
import { CardapioWebError } from './errors';
import { identitySchema, refreshSchema, tokenSchema } from './schemas';

type Endpoint = '/api/partner/oauth/token' | '/api/partner/oauth/revoke' | '/api/partner/v1/identity/context' | '/api/partner/v1/catalog' | `/api/partner/v1/catalog/items?${string}` | '/api/partner/v1/merchant/payment_methods' | '/api/partner/v1/orders' | `/api/partner/v1/orders/${string}` | `/api/partner/v1/orders?${string}`;
export async function cardapioWebRequest(config: CardapioWebConfig, path: Endpoint, options: { form?: Record<string, string>; token?: string; json?: unknown; method?: 'GET'|'POST'; expectedStatus?:number }) {
  if (!/^\/api\/partner\/(?:oauth\/(?:token|revoke)|v1\/(?:identity\/context|catalog(?:\/items)?|merchant\/payment_methods|orders(?:\/[A-Za-z0-9_.%-]+(?:\/cancel)?)?))(?:\?[^#]*)?$/.test(path)) throw new CardapioWebError('CARDAPIO_WEB_INVALID_PATH', 400, 'Endpoint externo não permitido.');
  const signal = AbortSignal.timeout(config.timeoutMs);
  try {
    const response = await fetch(`${config.apiOrigin}${path}`, {
      method: options.method || (options.form || options.json !== undefined ? 'POST' : 'GET'), redirect: 'error', cache: 'no-store', signal,
      headers: { Accept: 'application/json', ...(options.form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
        ...(options.json !== undefined ? { 'Content-Type':'application/json' } : {}), ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}) },
      body: options.form ? new URLSearchParams(options.form) : options.json !== undefined ? JSON.stringify(options.json) : undefined,
    });
    if (!response.ok) {
      // Provider messages may contain credentials; only status is used.
      const retryHeader = response.headers.get('retry-after');
      const retryAfter = retryHeader ? Math.max(1, Math.min(86400, /^\d+$/.test(retryHeader)
        ? Number(retryHeader) : Math.ceil((Date.parse(retryHeader) - Date.now()) / 1000))) : 60;
      await response.body?.cancel();
      throw new CardapioWebError(`CARDAPIO_WEB_HTTP_${response.status}`, response.status === 429 ? 429 : response.status === 401 ? 401 : 502,
        response.status === 401 ? 'A autorização do Cardápio Web expirou ou foi revogada. Reconecte a integração.'
          : response.status === 403 ? 'O aplicativo não possui as permissões necessárias. Solicite o escopo auth no CW Devs.'
            : response.status === 429 ? 'O Cardápio Web limitou as solicitações. Aguarde antes de tentar novamente.'
              : 'O Cardápio Web não conseguiu atender à solicitação. Tente novamente mais tarde.',
        response.status === 429 || response.status === 503 ? Number.isFinite(retryAfter) ? retryAfter : 60 : undefined);
    }
    if(options.expectedStatus!==undefined&&response.status!==options.expectedStatus){await response.body?.cancel();throw new CardapioWebError(`CW_UNEXPECTED_HTTP_${response.status}`,502,'Resposta HTTP incompatível com o contrato externo.');}
    if (path.endsWith('/revoke') || response.status === 204) { await response.body?.cancel(); return null; }
    // Bound the payload while streaming; do not buffer arbitrary remote bodies.
    const reader = response.body?.getReader();
    if (!reader) throw new Error();
    const chunks: Uint8Array[] = []; let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > (path === '/api/partner/v1/catalog' ? 10000000 : 1000000)) { await reader.cancel(); throw new Error(); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
  } catch (error) {
    if (error instanceof CardapioWebError) throw error;
    throw new CardapioWebError(signal.aborted ? 'CARDAPIO_WEB_TIMEOUT' : 'CARDAPIO_WEB_INVALID_RESPONSE', 502,
      signal.aborted ? 'O Cardápio Web demorou para responder. Tente novamente mais tarde.' : 'Não foi possível validar a resposta do Cardápio Web.');
  }
}
async function validated<T>(schema: z.ZodType<T>, operation: Promise<unknown>) {
  const parsed = schema.safeParse(await operation);
  if (!parsed.success) throw new CardapioWebError('CARDAPIO_WEB_INVALID_RESPONSE', 502, 'O Cardápio Web retornou dados incompletos ou inválidos.');
  return parsed.data;
}
export const exchangeCode = (config: CardapioWebConfig, code: string, verifier: string, redirectUri: string) => validated(tokenSchema,
  cardapioWebRequest(config, '/api/partner/oauth/token', { form: { grant_type: 'authorization_code', client_id: config.clientId, code, code_verifier: verifier, redirect_uri: redirectUri } }));
export const refreshToken = (config: CardapioWebConfig, token: string) => validated(refreshSchema,
  cardapioWebRequest(config, '/api/partner/oauth/token', { form: { grant_type: 'refresh_token', client_id: config.clientId, refresh_token: token } }));
export const readIdentity = (config: CardapioWebConfig, token: string) => validated(identitySchema,
  cardapioWebRequest(config, '/api/partner/v1/identity/context', { token }));
export const revokeToken = (config: CardapioWebConfig, token: string) => cardapioWebRequest(config, '/api/partner/oauth/revoke', { form: { client_id: config.clientId, token } });
