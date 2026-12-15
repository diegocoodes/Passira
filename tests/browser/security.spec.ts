import { test, expect } from './helpers/fixtures';

const origin = 'http://127.0.0.1:3100';
const credentials = { email: 'teste@passira.local', password: 'senha-apenas-para-testes-123456' };

test('security headers and fresh script nonces protect pages while the application hydrates', async ({ page, request }) => {
  // Inject into the parsed HTML response. DevTools evaluation is a trusted
  // execution context and does not simulate an injected HTML script.
  await page.route('**/admin/entrar/', async route => {
    const response = await route.fetch();
    const html = await response.text();
    await route.fulfill({ response, body: html.replace('</body>', '<script>document.body.dataset.untrustedScriptExecuted = "yes"</script></body>') });
  });
  const response = await page.goto('/admin/entrar/');
  const headers = response!.headers();
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('no-referrer');
  expect(headers['strict-transport-security']).toBe('max-age=31536000');
  const policy = headers['content-security-policy'];
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).not.toContain("'unsafe-eval'");
  expect(policy.split(';').find(directive => directive.trim().startsWith('script-src '))).not.toContain("'unsafe-inline'");
  const nonce = policy.match(/'nonce-([^']+)'/)?.[1];
  expect(nonce).toBeTruthy();
  expect(await page.locator('script[src]').evaluateAll(scripts => scripts.every(script => Boolean(script.nonce)))).toBe(true);
  const other = await request.get('/admin/entrar/');
  expect(other.headers()['content-security-policy']).not.toContain(`'nonce-${nonce}'`);
  expect(await page.evaluate(() => document.body.dataset.untrustedScriptExecuted)).toBeUndefined();
  await page.getByLabel('Email', { exact: true }).fill(credentials.email);
  await page.getByLabel('Senha', { exact: true }).fill(credentials.password);
  await page.getByRole('button', { name: 'Entrar no painel', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sua operação, à vista.' })).toBeVisible();
});

test('administrator sessions rotate and cannot authorize a cross origin change', async ({ playwright }) => {
  const context = await playwright.request.newContext({ baseURL: origin });
  try {
    expect((await context.post('/api/admin/login/', { headers: { origin }, data: credentials })).status()).toBe(200);
    const first = (await context.storageState()).cookies.find(cookie => cookie.name === 'passira-admin')!;
    expect(first.httpOnly).toBe(true);
    expect(first.secure).toBe(true);
    expect(first.sameSite).toBe('Strict');
    expect((await context.post('/api/admin/login/', { headers: { origin }, data: credentials })).status()).toBe(200);
    const second = (await context.storageState()).cookies.find(cookie => cookie.name === 'passira-admin')!;
    expect(second.value).not.toBe(first.value);
    for (let index = 0; index < 10; index++) expect((await context.post('/api/admin/login/', { headers: { origin }, data: credentials })).status()).toBe(200);
    const stale = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { cookie: `passira-admin=${first.value}` } });
    try { expect((await stale.get('/api/admin/catalog/')).status()).toBe(401); } finally { await stale.dispose(); }
    expect((await context.put('/api/admin/settings/', { headers: { origin: 'https://attacker.example' }, data: {} })).status()).toBe(403);
    expect((await context.get('/api/admin/catalog/')).status()).toBe(200);
    expect((await context.post('/api/admin/logout/', { headers: { origin } })).status()).toBe(200);
    expect((await context.get('/api/admin/catalog/')).status()).toBe(401);
  } finally { await context.dispose(); }
});
