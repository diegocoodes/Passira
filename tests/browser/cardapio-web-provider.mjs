// Loaded only by playwright.cardapio-web.config.ts, never by application code.
if (process.env.PASSIRA_TEST_CW_PROVIDER !== '1'
  || !/^file:\.\/test-results\/cw-browser-[a-f0-9-]+\.db$/.test(process.env.DATABASE_URL || '')
  || process.env.APP_PUBLIC_URL !== 'http://127.0.0.1:3100') throw new Error('CW fixture requires its isolated local test environment.');
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, options = {}) => {
  const url = String(input);
  if (!url.includes('cardapioweb.com')) return originalFetch(input, options);
  if (!url.startsWith('https://integracao.sandbox.cardapioweb.com/')) throw new Error('Unexpected CW host in test.');
  if (url.endsWith('/token')) return Response.json({ access_token: 'test-browser-access', refresh_token: 'test-browser-refresh',
    token_type: 'Bearer', expires_in: 1, scope: 'auth orders' });
  if (url.endsWith('/context')) return Response.json({ user: { id: '10', name: 'Teste', email: 'fixture@example.test' },
    company: { id: 'browser-store', name: 'Loja do teste de integração' }, application: { id: 'browser-test-app', name: 'Teste' }, scopes: ['auth', 'orders'] });
  if (url.endsWith('/revoke')) return new Response(null, { status: 200 });
  throw new Error('Unexpected CW endpoint in test.');
};
