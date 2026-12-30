import { cookies } from 'next/headers';
import { currentAdmin } from '@/server/auth';
import { getCardapioWebConfig } from '@/server/integrations/cardapio-web/config';
import { CardapioWebError } from '@/server/integrations/cardapio-web/errors';
import { integrationApi } from '@/server/integrations/cardapio-web/http';
import { completeOAuth, returnCookie, stageOAuthReturn } from '@/server/integrations/cardapio-web/oauth';
import { callbackSchema } from '@/server/integrations/cardapio-web/schemas';
import { callbackDocument } from '@/server/integrations/cardapio-web/callback-document';

export const runtime = 'nodejs';
export async function GET(request: Request) {
  return integrationApi(request, async () => {
    const config = getCardapioWebConfig(), url = new URL(request.url);
    if (url.pathname !== new URL(config.urls.callback).pathname || ['state', 'code', 'error'].some(key => url.searchParams.getAll(key).length > 1)) {
      throw new CardapioWebError('CARDAPIO_WEB_INVALID_CALLBACK', 400, 'O retorno da autorização é inválido. Inicie uma nova conexão.');
    }
    const parsed = callbackSchema.safeParse(Object.fromEntries(url.searchParams));
    if (!parsed.success) throw new CardapioWebError('CARDAPIO_WEB_INVALID_CALLBACK', 400, 'O retorno da autorização está incompleto. Inicie uma nova conexão.');
    if (await currentAdmin()) {
      await completeOAuth(parsed.data);
      return new Response(null, { status: 303, headers: { Location: config.urls.installation, 'Cache-Control': 'no-store' } });
    }
    const staged = await stageOAuthReturn(parsed.data);
    (await cookies()).set(returnCookie, staged.receipt, { httpOnly: true, secure: new URL(config.urls.callback).protocol === 'https:',
      sameSite: 'strict', path: returnCookie.startsWith('__Host-') ? '/' : '/api/integrations/cardapio-web/oauth/', maxAge: staged.maxAge });
    // A user initiated same-origin POST restores the existing Strict session.
    // No code, state, credentials or external markup enters this document.
    return new Response(callbackDocument, {
      // Origin-only referrers exclude OAuth parameters and allow the browser to
      // send an Origin header on the same-origin confirmation form POST.
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'origin' },
    });
  });
}
