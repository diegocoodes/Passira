// Registration endpoint. OAuth transaction validation and token exchange ship
// in CW-02. Never consume or echo an unsolicited code or state here.
export const runtime = 'nodejs';
export async function GET() {
  return Response.json({
    code: 'CARDAPIO_WEB_OAUTH_UNAVAILABLE',
    error: 'A conexão com o Cardápio Web ainda não está disponível. Acesse o painel administrativo para acompanhar a configuração.',
  }, { status: 503, headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}
