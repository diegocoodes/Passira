// Shared paths only. Configuration and credentials stay on the server.
export const cardapioWebPaths = {
  callback: '/api/integrations/cardapio-web/oauth/callback',
  installation: '/admin/integracoes/cardapio-web',
  login: '/admin/entrar/',
  webhook: '/api/webhooks/cardapio-web',
} as const;

export function preservesCardapioWebPath(pathname: string) {
  return [cardapioWebPaths.callback, cardapioWebPaths.installation, cardapioWebPaths.webhook]
    .some(path => pathname === path || pathname === `${path}/`);
}
