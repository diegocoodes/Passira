import { test, expect, type APIRequestContext } from './helpers/fixtures';
import { randomUUID } from 'node:crypto';
import { mockMetaPixel } from './helpers/meta-pixel';
import { signInCustomer } from './helpers/customer';

const origin = 'http://127.0.0.1:3100';
const data = (hit: URL) => JSON.parse(hit.searchParams.get('cd') || '{}');
// Keep registration quotas independent from the other customers in the suite.
test.use({ reducedMotion: 'reduce', extraHTTPHeaders: { 'x-forwarded-for': '203.0.113.71' } });

async function createProduct(request: APIRequestContext) {
  expect((await request.post('/api/admin/login/', { headers: { origin }, data: { email: 'teste@passira.local', password: 'senha-apenas-para-testes-123456' } })).ok()).toBe(true);
  const created = await request.post('/api/admin/products/', { headers: { origin }, data: {
    name: 'Produto de métricas', description: 'Produto exclusivo do banco de testes.', categoryId: '274522', kind: 'food', photoUrl: '',
    enabled: true, blocked: false, optionGroupIds: [],
    variants: [{ sizeId: null, name: 'Individual', cents: 4990, pickupCents: 4990, deliveryCents: 4990, unitCostCents: 2000, enabled: true, pickupEnabled: true, deliveryEnabled: true }],
  } });
  expect(created.ok()).toBe(true);
  const product = await created.json();
  await request.post('/api/admin/logout/', { headers: { origin } });
  return product as { id: string };
}

test('shopping events follow real actions and Purchase uses the saved order once', async ({ page, request, context }) => {
  const pixel = await mockMetaPixel(page);
  await signInCustomer(page, 'meta-funnel');
  const product = await createProduct(request);
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  await page.clock.setFixedTime(new Date(`${day}T18:00:00-03:00`));
  await context.route('https://wa.me/**', route => route.fulfill({ contentType: 'text/html', body: '<title>WhatsApp intercepted</title>' }));
  await page.goto(`/produto/${product.id}/`);
  await expect.poll(() => pixel.events('ViewContent').length).toBe(1);
  expect(data(pixel.events('ViewContent')[0])).toMatchObject({ content_ids: [product.id], currency: 'BRL', value: 49.9 });
  expect(pixel.events('AddToCart')).toHaveLength(0);
  await page.getByRole('button', { name: 'Aumentar Quantidade', exact: true }).click();
  await page.getByRole('textbox', { name: /Alguma observação/ }).fill('Observação privada do item');
  await page.getByRole('button', { name: 'Adicionar ao carrinho', exact: true }).click();
  await expect.poll(() => pixel.events('AddToCart').length).toBe(1);
  expect(data(pixel.events('AddToCart')[0])).toMatchObject({ value: 99.8, num_items: 2, currency: 'BRL', contents: [{ id: product.id, quantity: 2, item_price: 49.9 }] });
  expect(pixel.events('InitiateCheckout')).toHaveLength(0);
  await page.getByRole('link', { name: 'Finalizar meu pedido', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dados do cliente', exact: true })).toBeVisible();
  await expect.poll(() => pixel.events('InitiateCheckout').length).toBe(1);
  expect(data(pixel.events('InitiateCheckout')[0])).toMatchObject({ value: 99.8, num_items: 2, currency: 'BRL' });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Dados do cliente', exact: true })).toBeVisible();
  expect(pixel.events('InitiateCheckout')).toHaveLength(1);
  expect(pixel.events('AddPaymentInfo')).toHaveLength(0);
  await page.getByLabel('CPF', { exact: true }).fill('11111111111');
  await page.getByRole('button', { name: 'Conferir pedido', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dados do cliente', exact: true })).toBeVisible();
  expect(pixel.events('AddPaymentInfo')).toHaveLength(0);
  await page.getByLabel('CPF', { exact: true }).fill('52998224725');
  await page.getByRole('radio', { name: 'Cartão de crédito', exact: true }).check();
  await page.getByLabel('Observação do pedido', { exact: false }).fill('Observação privada do cliente');
  await page.getByRole('button', { name: 'Conferir pedido', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Revise seu pedido', exact: true })).toBeVisible();
  await expect.poll(() => pixel.events('AddPaymentInfo').length).toBe(1);
  expect(data(pixel.events('AddPaymentInfo')[0])).toMatchObject({ value: 99.8, payment_method: 'credit', currency: 'BRL' });
  let fail = true;
  let submitted: Record<string, unknown> | undefined;
  await page.route('**/api/orders/', async route => {
    if (route.request().method() !== 'POST') return route.continue();
    submitted = route.request().postDataJSON();
    if (fail) { fail = false; return route.fulfill({ status: 503, json: { error: 'Falha simulada no envio.' } }); }
    await route.continue();
  });
  await page.getByRole('button', { name: /Concluir pedido/ }).click();
  await expect(page.getByText('Falha simulada no envio.', { exact: true })).toBeVisible();
  expect(pixel.events('Purchase')).toHaveLength(0);
  const response = page.waitForResponse(r => r.url().endsWith('/api/orders/') && r.request().method() === 'POST' && r.status() === 200);
  await page.getByRole('button', { name: /Concluir pedido/ }).click();
  const order = await (await response).json();
  await expect(page.getByRole('heading', { name: 'Seu pedido chegou!', exact: true })).toBeVisible();
  await expect.poll(() => pixel.events('Purchase').length).toBe(1);
  expect(data(pixel.events('Purchase')[0])).toMatchObject({ value: order.totalCents / 100, currency: 'BRL', num_items: 2, contents: [{ id: product.id, quantity: 2, item_price: 49.9 }] });
  expect(pixel.events('Purchase')[0].searchParams.get('eid')).toBe(`purchase.${order.number}`);
  const replay = await page.request.post('/api/orders/', { headers: { origin }, data: submitted });
  expect((await replay.json()).number).toBe(order.number);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Seu pedido está vazio', exact: true })).toBeVisible();
  expect(pixel.events('Purchase')).toHaveLength(1);
  expect(pixel.events('AddPaymentInfo')).toHaveLength(1);
  for (const hit of pixel.hits) {
    const payload = JSON.stringify(data(hit));
    for (const secret of ['529.982.247-25', 'Cliente da Passira', '81999999999', 'Observação privada', order.token]) expect(payload).not.toContain(secret);
  }
  for (const popup of context.pages().filter(p => p !== page)) await popup.close();
});

test('Lead follows successful registration across its redirect and rejects failed registrations', async ({ page }) => {
  const pixel = await mockMetaPixel(page);
  const email = `meta-lead-${randomUUID()}@passira.local`;
  const fill = async () => {
    await page.getByLabel('Nome completo', { exact: true }).fill('Lead privado do teste');
    await page.getByLabel('CPF', { exact: true }).fill('52998224725');
    await page.getByLabel('Telefone com DDD', { exact: true }).fill('81999999999');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Senha', { exact: true }).fill('senha-fixture-meta-lead-123');
    await page.getByLabel('Confirmar senha', { exact: true }).fill('senha-fixture-meta-lead-123');
  };
  await page.goto('/criar-conta/');
  await fill();
  await page.getByLabel('Confirmar senha', { exact: true }).fill('senha-diferente-123');
  await page.getByRole('button', { name: 'Criar minha conta', exact: true }).click();
  await expect(page.locator('#account-form').getByRole('alert')).toContainText('As senhas precisam ser iguais.');
  expect(pixel.events('Lead')).toHaveLength(0);
  expect(pixel.loads()).toBe(0);
  await page.getByLabel('Confirmar senha', { exact: true }).fill('senha-fixture-meta-lead-123');
  await page.getByRole('button', { name: 'Criar minha conta', exact: true }).click();
  await expect(page).toHaveURL(/\/minha-conta\/$/);
  await expect.poll(() => pixel.events('Lead').length).toBe(1);
  expect(data(pixel.events('Lead')[0])).toEqual({ content_name: 'Cadastro concluído' });
  expect(pixel.pageViews()).toHaveLength(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Olá, Lead.' })).toBeVisible();
  expect(pixel.events('Lead')).toHaveLength(1);
  await page.request.post('/api/account/logout/', { headers: { origin } });
  await page.goto('/criar-conta/');
  await fill();
  await page.getByRole('button', { name: 'Criar minha conta', exact: true }).click();
  await expect(page.locator('#account-form').getByRole('alert')).toContainText('Este email já possui uma conta.');
  expect(pixel.events('Lead')).toHaveLength(1);
  expect(JSON.stringify(data(pixel.events('Lead')[0]))).not.toContain(email);
});

test('guest checkout intent survives sign in navigation and delayed SDK readiness', async ({ page, request }) => {
  let release: () => void = () => {};
  const waiting = new Promise<void>(resolve => { release = resolve; });
  const pixel = await mockMetaPixel(page, waiting);
  const product = await createProduct(request);
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  await page.clock.setFixedTime(new Date(`${day}T18:00:00-03:00`));
  await page.goto(`/produto/${product.id}/`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Adicionar ao carrinho', exact: true }).click();
  await page.getByRole('link', { name: 'Finalizar meu pedido', exact: true }).click();
  await expect(page).toHaveURL(/\/entrar\/\?next=/);
  const queued = await page.evaluate(() => JSON.parse(sessionStorage.getItem('passira-meta-events-v1') || '[]').map((event: { name: string }) => event.name));
  expect(queued).toEqual(expect.arrayContaining(['ViewContent', 'AddToCart', 'InitiateCheckout']));
  expect(pixel.events('ViewContent')).toHaveLength(0);
  release();
  await page.goto('/');
  await expect(page).toHaveURL(origin + '/');
  await expect.poll(() => pixel.events('ViewContent').length).toBe(1);
  await expect.poll(() => pixel.events('InitiateCheckout').length).toBe(1);
  expect(pixel.events('AddToCart')).toHaveLength(1);
});
