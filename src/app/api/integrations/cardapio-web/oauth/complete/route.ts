import { cookies } from 'next/headers';
import { getCardapioWebConfig } from '@/server/integrations/cardapio-web/config';
import { integrationApi } from '@/server/integrations/cardapio-web/http';
import { completeStagedOAuth, returnCookie } from '@/server/integrations/cardapio-web/oauth';

export const runtime = 'nodejs';
export async function POST(request: Request) {
  return integrationApi(request, async () => {
    const jar = await cookies();
    try {
      await completeStagedOAuth(jar.get(returnCookie)?.value || '');
      return new Response(null, { status: 303, headers: { Location: getCardapioWebConfig().urls.installation, 'Cache-Control': 'no-store' } });
    } finally { jar.set(returnCookie, '', { maxAge: 0, secure: returnCookie.startsWith('__Host-'), path: returnCookie.startsWith('__Host-') ? '/' : '/api/integrations/cardapio-web/oauth/' }); }
  }, true);
}
