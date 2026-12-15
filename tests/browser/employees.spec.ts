import { test, expect } from './helpers/fixtures';
const origin = 'http://127.0.0.1:3100';
const rootCredentials = { email: 'teste@passira.local', password: 'senha-apenas-para-testes-123456' };
const initialPassword = 'senha-inicial-equipe-123';
test.use({ reducedMotion: 'reduce', extraHTTPHeaders: { 'x-forwarded-for': '203.0.113.83' } });

test('administrator manages employees and kitchen receives only authorized data at every viewport', async ({ page, browser }) => {
  expect((await page.request.post('/api/admin/login/', { headers: { origin }, data: rootCredentials })).ok()).toBe(true);
  await page.goto('/admin/funcionarios/');
  await expect(page.getByRole('heading', { name: 'Funcionários', exact: true })).toBeVisible();
  await expect(page.getByText(rootCredentials.email, { exact: true })).toBeVisible();
  for (const [width, height] of [[375, 812], [390, 844], [768, 1024], [1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    await expect(page.getByRole('button', { name: 'Cadastrar funcionário', exact: true })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const headerOverlap = await page.evaluate(() => {
      const title = document.querySelector('.staff-heading')!.getBoundingClientRect();
      const account = document.querySelector('.staff-account')!.getBoundingClientRect();
      return title.left < account.right && title.right > account.left && title.top < account.bottom && title.bottom > account.top;
    });
    expect(headerOverlap).toBe(false);
    await page.screenshot({ path: `test-results/employees-${width}.png`, fullPage: true });
  }
  await page.getByRole('button', { name: 'Cadastrar funcionário', exact: true }).click();
  await page.getByLabel('Nome do funcionário', { exact: true }).fill('Cozinha da homologação local');
  await page.getByLabel('Email do funcionário', { exact: true }).fill('kitchen-browser@passira.local');
  await page.getByLabel('Perfil de acesso').selectOption('KITCHEN');
  await page.getByLabel('Senha inicial', { exact: true }).fill(initialPassword);
  await page.getByRole('button', { name: 'Salvar funcionário', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Cozinha da homologação local', { exact: true })).toBeVisible();
  const employeeList = await (await page.request.get('/api/admin/employees/?role=KITCHEN')).json();
  const employee = employeeList.entries.find((entry: { email: string }) => entry.email === 'kitchen-browser@passira.local');
  expect(employee).toBeTruthy(); expect(JSON.stringify(employee)).not.toContain('passwordHash');

  const created = await page.request.post('/api/admin/products/', { headers: { origin }, data: {
    name: 'Prato da equipe local', description: 'Fixture isolada', categoryId: '274522', kind: 'food', photoUrl: '', enabled: true, blocked: false, optionGroupIds: [],
    variants: [{ sizeId: null, name: 'Individual', cents: 5000, pickupCents: 5000, deliveryCents: 5000, unitCostCents: 2000, enabled: true, pickupEnabled: true, deliveryEnabled: true }],
  } }); expect(created.ok()).toBe(true);
  const productId = (await created.json()).id;
  const menu = await (await page.request.get('/api/menu/')).json();
  const priceId = menu.prices.find((price: { productId: string }) => price.productId === productId).id;
  const customer = { name: 'Pessoa privada de teste', email: 'kitchen-customer@passira.local', phone: '81999999999', cpf: '52998224725', password: 'senha-cliente-equipe-123' };
  expect((await page.request.post('/api/account/register/', { headers: { origin }, data: customer })).ok()).toBe(true);
  const ordered = await page.request.post('/api/orders/', { headers: { origin }, data: {
    requestKey: crypto.randomUUID(), fulfillment: 'pickup', expectedTotalCents: 5000,
    customer: { ...customer, cep: '', street: '', number: '', neighborhood: '', complement: '', note: '', payment: 'pix' },
    items: [{ id: crypto.randomUUID(), productId, priceId, quantity: 1, flavorIds: [], selections: [], note: 'Sem cebola' }],
  } }); expect(ordered.ok()).toBe(true); const order = await ordered.json();
  expect((await page.request.patch(`/api/admin/orders/${order.number}/`, { headers: { origin }, data: { expected: 'received', status: 'accepted' } })).ok()).toBe(true);

  const kitchen = await browser.newContext({ baseURL: origin });
  expect((await kitchen.request.post('/api/admin/login/', { headers: { origin }, data: { email: employee.email, password: initialPassword } })).ok()).toBe(true);
  const kitchenPage = await kitchen.newPage(); await kitchenPage.goto('/admin/');
  await expect(kitchenPage.getByRole('heading', { name: 'Cozinha', exact: true })).toBeVisible();
  expect((await kitchen.request.get('/api/admin/dashboard/')).status()).toBe(403);
  expect((await kitchen.request.get('/api/admin/catalog/')).status()).toBe(403);
  expect((await kitchen.request.get('/api/admin/employees/')).status()).toBe(403);
  const projection = JSON.stringify(await (await kitchen.request.get('/api/admin/orders/')).json());
  for (const field of ['"cpf"', '"phone"', '"customer"', '"totalCents"', '"unitCents"', '"street"']) expect(projection).not.toContain(field);
  const card = kitchenPage.locator('article').filter({ has: kitchenPage.getByRole('heading', { name: `Pedido #${order.number}`, exact: true }) });
  await expect(card).toContainText('Sem cebola');
  await kitchenPage.evaluate(() => { window.print = () => { document.body.dataset.testPrint = 'requested'; }; });
  await card.getByRole('button', { name: 'Imprimir comanda' }).click();
  await expect(kitchenPage.locator('body')).toHaveAttribute('data-test-print', 'requested');
  await expect(kitchenPage.locator('#passira-print-receipt')).not.toContainText(customer.name);
  await card.getByRole('button', { name: 'Iniciar preparação', exact: true }).click();
  await card.getByRole('button', { name: 'Marcar como pronto', exact: true }).click();
  await expect(card).toContainText('Pronto');
  expect((await page.request.get('/api/admin/employees/?role=KITCHEN').then(response => response.json())).entries.find((entry: { id: string }) => entry.id === employee.id).lastLoginAt).toBeTruthy();
  await page.getByRole('button', { name: 'Editar Cozinha da homologação local', exact: true }).click();
  await page.getByLabel('Conta ativa', { exact: true }).uncheck();
  await page.getByRole('button', { name: 'Salvar funcionário', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await kitchen.request.get('/api/admin/session/')).status()).toBe(401);
  expect((await kitchen.request.post('/api/admin/login/', { headers: { origin }, data: { email: employee.email, password: initialPassword } })).status()).toBe(401);
  await kitchen.close();
});

test('server blocks attendant privilege escalation and protects the last administrator', async ({ page, browser }) => {
  expect((await page.request.post('/api/admin/login/', { headers: { origin }, data: rootCredentials })).ok()).toBe(true);
  const rootIdentity = (await (await page.request.get('/api/admin/session/')).json()).user;
  expect((await page.request.patch(`/api/admin/employees/${rootIdentity.id}/`, { headers: { origin }, data: { name: rootIdentity.name, email: rootIdentity.email, roleSlug: 'MANAGER', enabled: true } })).status()).toBe(409);
  const created = await page.request.post('/api/admin/employees/', { headers: { origin }, data: { name: 'Atendente de teste', email: 'attendant-browser@passira.local', roleSlug: 'ATTENDANT', enabled: true, password: initialPassword } });
  expect(created.ok()).toBe(true); const employee = await created.json();
  const context = await browser.newContext({ baseURL: origin });
  expect((await context.request.post('/api/admin/login/', { headers: { origin }, data: { email: employee.email, password: initialPassword } })).ok()).toBe(true);
  expect((await context.request.put('/api/admin/settings/', { headers: { origin }, data: { deliveryRegions: [], additionCosts: {} } })).status()).toBe(403);
  expect((await context.request.patch(`/api/admin/employees/${employee.id}/`, { headers: { origin }, data: { name: employee.name, email: employee.email, roleSlug: 'ADMIN', enabled: true } })).status()).toBe(403);
  expect((await page.request.post(`/api/admin/employees/${employee.id}/password/`, { headers: { origin }, data: { password: 'senha-redefinida-browser-123' } })).ok()).toBe(true);
  expect((await context.request.get('/api/admin/session/')).status()).toBe(401);
  expect((await context.request.post('/api/admin/login/', { headers: { origin }, data: { email: employee.email, password: 'senha-redefinida-browser-123' } })).ok()).toBe(true);
  const identity = await (await context.request.get('/api/admin/session/')).json();
  expect(identity.user.permissionKeys).not.toContain('settings.manage');
  await context.close();
});
