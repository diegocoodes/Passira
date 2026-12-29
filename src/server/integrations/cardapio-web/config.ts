import { z } from 'zod';
import { cardapioWebPaths } from '@/lib/cardapio-web-paths';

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

// URL construction only. CW-02 must persist and validate the OAuth transaction
// before exposing an action that uses this URL.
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

export function getCardapioWebRegistration(env: Environment = process.env) {
  try {
    return { urls: getCardapioWebUrls(env), error: null };
  } catch (error) {
    return { urls: null, error: error instanceof z.ZodError
      ? 'Configure APP_PUBLIC_URL com o protocolo e domínio públicos, sem caminho, parâmetros ou fragmentos.'
      : 'Revise CARDAPIO_WEB_REDIRECT_URI. O protocolo, domínio e caminho devem corresponder à URL pública e ao callback documentado.' };
  }
}
