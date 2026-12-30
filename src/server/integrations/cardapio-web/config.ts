import { z } from 'zod';
import { cardapioWebPaths } from '@/lib/cardapio-web-paths';
import { unavailable } from './errors';

type Environment = Readonly<Record<string, string | undefined>>;

const publicUrlSchema = z.string().refine(value => {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
      && (value === url.origin || value === `${url.origin}/`);
  } catch { return false; }
}, 'Configure APP_PUBLIC_URL com o protocolo e domínio públicos, sem caminho, parâmetros ou fragmentos.');

export function getCardapioWebUrls(env: Environment = process.env) {
  const publicUrl = publicUrlSchema.parse(env.APP_PUBLIC_URL);
  const origin = new URL(publicUrl).origin;
  const callback = env.CARDAPIO_WEB_REDIRECT_URI || `${origin}${cardapioWebPaths.callback}`;
  // Reject silent URL normalization and differences in protocol, host or path.
  if (callback !== `${origin}${cardapioWebPaths.callback}` && callback !== `${origin}${cardapioWebPaths.callback}/`) {
    throw new Error('CARDAPIO_WEB_REDIRECT_URI deve corresponder ao domínio de APP_PUBLIC_URL e ao caminho oficial do callback, respeitando a barra final cadastrada.');
  }
  return {
    callback,
    installation: `${origin}${cardapioWebPaths.installation}`,
    login: `${origin}${cardapioWebPaths.login}`,
    webhook: `${origin}${cardapioWebPaths.webhook}`,
  };
}

// Called only after persisting a session bound OAuth transaction.
export function buildCardapioWebAuthorizationUrl(
  transaction: { state: string; codeChallenge: string },
  env: Environment = process.env,
) {
  const environment = z.enum(['sandbox', 'production']).parse(env.CARDAPIO_WEB_ENVIRONMENT || 'sandbox');
  const clientId = z.string().trim().min(1).parse(env.CARDAPIO_WEB_CLIENT_ID);
  const state = z.string().min(32).max(256).parse(transaction.state);
  const challenge = z.string().regex(/^[A-Za-z0-9_-]{43}$/).parse(transaction.codeChallenge);
  const urls = getCardapioWebUrls(env);
  const url = new URL(environment === 'sandbox'
    ? 'https://portal.sandbox.cardapioweb.com/cw-apps'
    : 'https://portal.cardapioweb.com/cw-apps');
  url.search = new URLSearchParams({ client_id: clientId, state, redirect_uri: urls.callback,
    code_challenge: challenge, code_challenge_method: 'S256' }).toString();
  return url.toString();
}

export const configSchema = z.object({
  CARDAPIO_WEB_ENABLED: z.literal('true'),
  CARDAPIO_WEB_ENVIRONMENT: z.enum(['sandbox', 'production']).default('sandbox'),
  CARDAPIO_WEB_CLIENT_ID: z.string().trim().min(1).max(191),
  CARDAPIO_WEB_ENCRYPTION_KEY: z.string().regex(/^[A-Za-z0-9+/]{43}=$/).refine(value => Buffer.from(value, 'base64').length === 32),
  CARDAPIO_WEB_HTTP_TIMEOUT_MS: z.coerce.number().int().min(100).max(30000).default(10000),
  CARDAPIO_WEB_OAUTH_STATE_TTL_SECONDS: z.coerce.number().int().min(60).max(1800).default(600),
});
export function getCardapioWebConfig(env: Environment = process.env) {
  try {
    const parsed = configSchema.parse(env);
    const urls = getCardapioWebUrls(env);
    const publicOrigin = new URL(urls.callback);
    if (env.NODE_ENV === 'production' && publicOrigin.protocol !== 'https:'
      && !['localhost', '127.0.0.1', '[::1]'].includes(publicOrigin.hostname)) throw unavailable();
    return { ...parsed, urls, environment: parsed.CARDAPIO_WEB_ENVIRONMENT,
      clientId: parsed.CARDAPIO_WEB_CLIENT_ID, key: Buffer.from(parsed.CARDAPIO_WEB_ENCRYPTION_KEY, 'base64'),
      timeoutMs: parsed.CARDAPIO_WEB_HTTP_TIMEOUT_MS, stateTtlSeconds: parsed.CARDAPIO_WEB_OAUTH_STATE_TTL_SECONDS,
      apiOrigin: parsed.CARDAPIO_WEB_ENVIRONMENT === 'sandbox'
        ? 'https://integracao.sandbox.cardapioweb.com' : 'https://integracao.cardapioweb.com',
    };
  } catch { throw unavailable(); }
}
export type CardapioWebConfig = ReturnType<typeof getCardapioWebConfig>;

export function getCardapioWebRegistration(env: Environment = process.env) {
  try {
    return { urls: getCardapioWebUrls(env), error: null };
  } catch (error) {
    return { urls: null, error: error instanceof z.ZodError
      ? 'Configure APP_PUBLIC_URL com o protocolo e domínio públicos, sem caminho, parâmetros ou fragmentos.'
      : 'Revise CARDAPIO_WEB_REDIRECT_URI. O protocolo, domínio e caminho devem corresponder à URL pública e ao callback documentado.' };
  }
}
