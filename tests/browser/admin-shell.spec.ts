import { test, expect } from './helpers/fixtures';
const origin = 'http://127.0.0.1:3100';
test('administrative modules load independently with accessible responsive navigation', async ({ page }) => {
  await page.clock.install();
  expect((await page.request.post('/api/admin/login/', { headers: { origin }, data: { email: 'teste@passira.local', password: 'senha-apenas-para-testes-123456' } })).ok()).toBe(true);
  const requests: string[] = [];
  page.on('request', request => { if (request.url().includes('/api/admin/')) requests.push(new URL(request.url()).pathname); });
  await page.goto('/admin/');
  await expect(page.getByRole('heading', { name: 'Sua operação, à vista.' })).toBeVisible();
  await expect(page.getByText('Servidor conectado', { exact: true })).toBeVisible();
  expect(requests).not.toContain('/api/admin/catalog/'); expect(requests).not.toContain('/api/admin/dashboard/');
  await page.getByRole('button', { name: 'Recolher menu', exact: true }).click();
  await expect(page.locator('.module-shell')).toHaveClass(/collapsed/);
  await page.getByRole('button', { name: 'Expandir menu', exact: true }).click();
  requests.length = 0;
  await page.getByRole('link', { name: 'Produtos', exact: true }).click();
  await expect(page.getByRole('table', { name: 'Produtos do cardápio' })).toBeVisible();
  expect(requests).toContain('/api/admin/products/'); expect(requests).not.toContain('/api/admin/catalog/');
  expect(await page.locator('.staff-table tbody tr').count()).toBeLessThanOrEqual(20);
  for (const [width, height] of [[375, 812], [390, 844], [768, 1024], [1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.getByRole('button', { name: 'Novo produto', exact: true })).toBeVisible();
    if (width < 900) {
      await page.getByRole('button', { name: 'Abrir menu', exact: true }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Abrir menu', exact: true })).toBeFocused();
    }
    await page.screenshot({ path: `test-results/admin-shell-${width}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.getByRole('link', { name: 'Despesas', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Despesas do dia', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Histórico', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Histórico de pedidos', exact: true })).toBeVisible();
  await page.context().setOffline(true);
  await page.clock.fastForward(31000);
  await expect(page.getByText('Sem comunicação com o servidor')).toBeVisible();
  await page.context().setOffline(false); await page.clock.fastForward(6000);
  await expect(page.getByText('Servidor conectado', { exact: true })).toBeVisible();
});
