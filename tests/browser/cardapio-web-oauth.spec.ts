import { test, expect } from './helpers/fixtures';

test.skip(process.env.PASSIRA_TEST_CW_PROVIDER !== '1', 'Uses the isolated CW HTTP fixture config.');
test('administrator connects through cross-site Strict return, tests, reconnects and revokes', async ({ page }) => {
  const origin = 'http://127.0.0.1:3100';
  expect((await page.request.post('/api/admin/login/', { headers: { origin }, data: { email: 'teste@passira.local', password: 'senha-apenas-para-testes-123456' } })).ok()).toBe(true);
  await page.route('https://portal.sandbox.cardapioweb.com/cw-apps?**', async route => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get('redirect_uri')).toBe(`${origin}/api/integrations/cardapio-web/oauth/callback`);
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    const callback = new URL(url.searchParams.get('redirect_uri')!);
    callback.searchParams.set('state', url.searchParams.get('state')!);
    callback.searchParams.set('code', 'browser-fixture-code');
    await route.fulfill({ contentType: 'text/html', body: `<html><body><a href="${callback.toString().replaceAll('&', '&amp;')}">Autorizar loja de teste</a></body></html>` });
  });
  await page.goto('/admin/');
  await page.getByRole('link', { name: 'Integrações', exact: true }).click();
  await expect(page).toHaveURL(`${origin}/admin/integracoes/cardapio-web`);
  await expect(page.getByText('Desconectado', { exact: true })).toBeVisible();
  const authorize = async (button: string) => {
    await page.getByRole('button', { name: button, exact: true }).click();
    await page.getByRole('link', { name: 'Autorizar loja de teste' }).click();
    await expect(page.getByRole('heading', { name: 'Confirmar conexão Cardápio Web' })).toBeVisible();
    expect(await page.content()).not.toContain('browser-fixture-code');
    await page.getByRole('button', { name: 'Concluir conexão', exact: true }).click();
    await expect(page).toHaveURL(`${origin}/admin/integracoes/cardapio-web`);
    await expect(page.getByText('Conectado', { exact: true })).toBeVisible();
  };
  await authorize('Conectar Cardápio Web');
  await page.goto('/admin/');
  await page.getByRole('link', { name: 'Integrações', exact: true }).click();
  await expect(page.getByText('Conectado', { exact: true })).toBeVisible();
  await expect(page.getByText('Loja do teste de integração', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Testar conexão', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Conexão verificada com sucesso.' })).toBeVisible();
  await page.getByText('Histórico técnico da integração').click();
  await expect(page.getByText('Credenciais Cardápio Web renovadas', { exact: true })).toBeVisible();
  for (const width of [375, 768, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await authorize('Reconectar');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Desconectar', exact: true }).click();
  await expect(page.getByText('Desconectado', { exact: true })).toBeVisible();
  const status = await (await page.request.get('/api/admin/integrations/cardapio-web/status/')).json();
  expect(status.canDisconnect).toBe(false);
  expect(JSON.stringify(status)).not.toContain('test-browser-access');
  expect(JSON.stringify(status)).not.toContain('test-browser-refresh');
});
