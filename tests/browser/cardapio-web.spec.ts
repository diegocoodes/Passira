import { test, expect } from './helpers/fixtures';

test('CW registration routes preserve exact paths and existing administrative login', async ({ page, browser }) => {
  const callback = await page.request.get('/api/integrations/cardapio-web/oauth/callback?code=private-code&state=private-state', { maxRedirects: 0 });
  expect(callback.status()).toBe(503);
  expect(callback.headers().location).toBeUndefined();
  const body = await callback.text();
  expect(body).not.toContain('private-code');
  expect(body).not.toContain('private-state');
  expect((await page.request.get('/api/webhooks/cardapio-web', { maxRedirects: 0 })).status()).toBe(404);
  await page.goto('/admin/integracoes/cardapio-web');
  await expect(page).toHaveURL(/\/admin\/entrar\/$/);
  await expect(page.getByRole('button', { name: 'Entrar no painel' })).toBeVisible();
  const login = await page.request.post('/api/admin/login/', {
    headers: { origin: 'http://127.0.0.1:3100' },
    data: { email: 'teste@passira.local', password: 'senha-apenas-para-testes-123456' },
  });
  expect(login.ok()).toBe(true);
  await page.goto('/admin/integracoes/cardapio-web');
  await expect(page).toHaveURL(/\/admin\/integracoes\/cardapio-web$/);
  await expect(page.getByRole('heading', { name: 'Cardápio Web', exact: true })).toBeVisible();
  await expect(page.getByText('Não configurado', { exact: true })).toBeVisible();
  if (process.env.APP_PUBLIC_URL) {
    await expect(page.locator('.cw-registration code')).toHaveCount(4);
    await expect(page.locator('.cw-registration code').first()).toHaveText(`${new URL(process.env.APP_PUBLIC_URL).origin}/api/integrations/cardapio-web/oauth/callback`);
  }
  await expect(page.getByRole('button', { name: 'Conectar Cardápio Web', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Atualizar status', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Atualizar status', exact: true })).toBeEnabled();
  for (const width of [375, 768, 1366]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  const origin = 'http://127.0.0.1:3100';
  const employee = { name: 'Cozinha CW', email: 'cw-kitchen@passira.local', roleSlug: 'KITCHEN', enabled: true, password: 'cw-kitchen-test-password-123' };
  expect((await page.request.post('/api/admin/employees/', { headers: { origin }, data: employee })).ok()).toBe(true);
  const kitchen = await browser.newContext();
  try {
    expect((await kitchen.request.post(`${origin}/api/admin/login/`, { headers: { origin }, data: { email: employee.email, password: employee.password } })).ok()).toBe(true);
    const response = await kitchen.request.get(`${origin}/admin/integracoes/cardapio-web`, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toBe('/admin/');
  } finally { await kitchen.close(); }
});
