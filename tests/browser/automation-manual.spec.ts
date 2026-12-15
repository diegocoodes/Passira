import { test, expect } from './helpers/fixtures';
const origin = 'http://127.0.0.1:3100';
const headers = { origin };

test('automatic acceptance, cash manual orders, emergency pause and immediate sales work together', async ({ page, browser }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  expect((await page.request.post('/api/admin/login/', { headers, data: { email: 'teste@passira.local', password: 'senha-apenas-para-testes-123456' } })).ok()).toBe(true);
  const initial = await (await page.request.get('/api/admin/automation/')).json();
  const created = await page.request.post('/api/admin/products/', { headers, data: { name: 'Prato do pedido manual', description: 'Fixture operacional', categoryId: '274522', kind: 'food', photoUrl: '', enabled: true, blocked: false, optionGroupIds: [], variants: [{ sizeId: null, name: 'Individual', cents: 5000, pickupCents: 5000, deliveryCents: 5000, unitCostCents: 2000, enabled: true, pickupEnabled: true, deliveryEnabled: true }] } });
  expect(created.ok()).toBe(true);
  const productId = (await created.json()).id;
  try {
    await page.goto('/admin/automacao/');
    await page.getByLabel('Aceitar automaticamente novos pedidos', { exact: true }).check();
    await page.getByLabel('Limitar pedidos simultâneos', { exact: true }).check();
    await page.getByLabel('Máximo de pedidos simultâneos', { exact: true }).fill('1');
    await page.getByRole('combobox', { name: 'Ao atingir o limite' }).selectOption('ACCEPT');
    await page.getByRole('button', { name: 'Salvar regras', exact: true }).click();
    await expect(page.getByText('Regras salvas.', { exact: true })).toBeVisible();
    expect((await page.request.put('/api/admin/automation/', { headers: { origin: 'https://invalid.example' }, data: initial })).status()).toBe(403);
    for (const route of ['automacao', 'novo-pedido', 'pausas']) {
      await page.goto('/admin/' + route + '/');
      await expect(page.getByRole('heading', { name: route === 'automacao' ? 'Regras de atendimento' : route === 'novo-pedido' ? 'Novo pedido manual' : 'Histórico de pausas', exact: true })).toBeVisible();
      if(route==='novo-pedido')await expect(page.getByLabel('Nome do cliente',{exact:true})).toBeVisible();
      if(route==='automacao')await expect(page.getByLabel('Aceitar automaticamente novos pedidos',{exact:true})).toBeVisible();
      if(route==='pausas')await expect(page.getByText('Nenhuma pausa registrada.',{exact:true})).toBeVisible();
      await expect(page.getByRole('button',{name:'Pausar atendimento',exact:true})).toBeEnabled();
      for (const width of [375, 390, 768, 1366, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.screenshot({ path: `test-results/stages-08-10-${route}-${width}.png`, fullPage: true });
      }
    }
    await page.goto('/admin/novo-pedido/');
    const priorCart = await page.evaluate(() => localStorage.getItem('passira-cart-v1'));
    await page.getByRole('combobox', { name: 'Origem do pedido', exact: true }).selectOption('COUNTER');
    await page.getByLabel('Nome do cliente', { exact: true }).fill('Cliente Balcão Manual');
    await page.getByLabel('Telefone do cliente', { exact: true }).fill('81988887777');
    await page.getByLabel('Buscar produto para o pedido', { exact: true }).fill('Prato do pedido manual');
    await page.getByRole('button', { name: 'Prato do pedido manual', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Adicionar ao pedido', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('passira-cart-v1'))).toBe(priorCart);
    await page.getByRole('combobox', { name: 'Forma de pagamento', exact: true }).selectOption('cash');
    await page.getByLabel('Valor em dinheiro a receber (R$)', { exact: true }).fill('60,00');
    await page.getByLabel('Observações do pedido', { exact: true }).fill('Retirada no balcão');
    await page.getByRole('button', { name: 'Conferir pedido', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Conferência do pedido', exact: true })).toBeVisible();
    await expect(page.getByText('Troco previsto: R$ 10,00', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Pausar atendimento', exact: true }).click();
    await page.getByLabel('Motivo interno da pausa', { exact: true }).fill('Equipe reorganizando a produção');
    await page.getByRole('textbox', { name: 'Mensagem aos clientes' }).fill('Voltamos em alguns minutos.');
    await page.getByRole('button', { name: 'Confirmar pausa', exact: true }).click();
    await expect(page.getByText('Loja pausada', { exact: true })).toBeVisible();
    const shop=await browser.newContext({baseURL:origin,reducedMotion:'reduce'});const shopPage=await shop.newPage();await shopPage.goto('/');await expect(shopPage.getByText('Pedidos pausados',{exact:true})).toBeVisible();await expect(shopPage.locator('body')).not.toContainText('reorganizando');await shop.close();
    const publicStatus = await (await page.request.get('/api/store/status/')).json(); expect(publicStatus.paused).toBe(true); expect(JSON.stringify(publicStatus)).not.toContain('reorganizando');
    await page.getByRole('button', { name: 'Registrar pedido manual', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Voltamos em alguns minutos.' }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Retomar atendimento', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pausar atendimento', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Conferir pedido', exact: true }).click();
    let lostResponseOrder:number|undefined;let lostOnce=false;
    await page.route('**/api/admin/orders/',async route=>{if(route.request().method()==='POST'&&!lostOnce){lostOnce=true;const result=await route.fetch();expect(result.ok()).toBe(true);lostResponseOrder=(await result.json()).number;await route.abort('failed');}else await route.continue();});
    await page.getByRole('button', { name: 'Registrar pedido manual', exact: true }).click();
    await expect(page.getByRole('button',{name:'Consultar tentativa',exact:true})).toBeEnabled();await expect(page.getByLabel('Nome do cliente',{exact:true})).toBeDisabled();
    const response = page.waitForResponse(r => r.url().endsWith('/api/admin/orders/') && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Consultar tentativa', exact: true }).click();
    const order = await (await response).json();
    await expect(page.getByRole('heading', { name: `Pedido #${order.number} registrado`, exact: true })).toBeVisible();
    expect(order.number).toBe(lostResponseOrder);
    expect(order.status).toBe('accepted'); expect(order.paymentStatus).toBe('PENDING'); expect(order.changeCents).toBe(1000); expect(order.customer.cpf).toBe(''); expect(order.source).toBe('COUNTER');
    const report = await (await page.request.get('/api/admin/overview/')).json(); expect(report.finance.registeredSalesCents).toBeGreaterThanOrEqual(5000); expect(report.finance.receivableCents).toBeGreaterThanOrEqual(5000);
    expect((await page.request.post(`/api/admin/orders/${order.number}/payment/`, { headers, data: { version: order.version } })).ok()).toBe(true);
    const confirmed = await (await page.request.get(`/api/admin/orders/?id=${order.number}&mode=history`)).json(); expect(confirmed.orders[0].paymentStatus).toBe('PAID'); expect(confirmed.orders[0].version).toBe(order.version + 1);
    await page.getByRole('button', { name: 'Criar outro pedido', exact: true }).click();
    await page.getByLabel('Nome ou telefone do cliente', { exact: true }).fill('Cliente Balcão'); await page.getByRole('button', { name: 'Buscar cliente', exact: true }).click();
    await page.getByRole('button', { name: /Cliente Balcão Manual.*8888/ }).click(); await expect(page.getByLabel('Nome do cliente', { exact: true })).toHaveValue('Cliente Balcão Manual');
    const visitor = await browser.newContext({ baseURL: origin });
    const denied = await visitor.request.post('/api/admin/orders/', { headers, data: {} }); expect(denied.status()).toBe(401); await visitor.close();
    expect(errors).toEqual([]);
  } finally {
    const pauses = await (await page.request.get('/api/admin/store-pauses/')).json();
    for (const pause of pauses.active ?? []) await page.request.post(`/api/admin/store-pauses/${pause.id}/end/`, { headers });
    const current = await (await page.request.get('/api/admin/automation/')).json();
    await page.request.put('/api/admin/automation/', { headers, data: { ...initial, revision: current.revision } });
    await page.request.delete(`/api/admin/products/${productId}/`, { headers });
  }
});
