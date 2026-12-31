import {test,expect} from './helpers/fixtures';
import {randomUUID} from 'node:crypto';

test.skip(process.env.PASSIRA_TEST_CW_PROVIDER!=='1','Requires isolated HTTP fixture.');
const origin='http://127.0.0.1:3100',headers={origin};
test('human mapping, persistent dispatch, webhook, reports and private tracking work together',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  expect((await page.request.post('/api/admin/login/',{headers,data:{email:'teste@passira.local',password:'senha-apenas-para-testes-123456'}})).ok()).toBe(true);
  await page.route('https://portal.sandbox.cardapioweb.com/cw-apps?**',async route=>{
    const url=new URL(route.request().url()),callback=new URL(url.searchParams.get('redirect_uri')!);
    callback.searchParams.set('state',url.searchParams.get('state')!);callback.searchParams.set('code','pipeline-fixture');
    await route.fulfill({contentType:'text/html',body:`<a href="${callback.toString().replaceAll('&','&amp;')}">Autorizar fixture</a>`});
  });
  await page.goto('/admin/integracoes/cardapio-web');
  await page.getByRole('button',{name:/^(Conectar Cardápio Web|Reconectar)$/}).click();
  await page.getByRole('link',{name:'Autorizar fixture'}).click();await page.getByRole('button',{name:'Concluir conexão',exact:true}).click();
  await expect(page.getByText('Conectado',{exact:true})).toBeVisible();
  const created=await page.request.post('/api/admin/products/',{headers,data:{name:'Prato do teste de integração',description:'Fixture',categoryId:'274522',kind:'food',photoUrl:'',enabled:true,blocked:false,optionGroupIds:[],variants:[{sizeId:null,name:'Individual',cents:5000,pickupCents:5000,deliveryCents:5000,unitCostCents:1000,enabled:true,pickupEnabled:true,deliveryEnabled:true}]}});
  expect(created.ok()).toBe(true);const productId=(await created.json()).id;
  await page.getByRole('button',{name:'Produtos',exact:true}).click();await page.getByRole('button',{name:'Atualizar catálogo',exact:true}).click();
  await page.getByLabel('Pesquisar produto local',{exact:true}).fill('Prato do teste de integração');
  const mapping=page.locator('.cw-mapping-row').filter({hasText:'Prato do teste de integração'});
  await expect(mapping).toHaveCount(1);await mapping.locator('select').selectOption('100');
  page.once('dialog',d=>d.accept());await mapping.getByRole('button',{name:'Salvar vínculo de Individual',exact:true}).click();await expect(mapping.getByText('Vinculado',{exact:true})).toBeVisible();
  for(const [width,height]of [[375,812],[390,844],[768,1024],[1366,768],[1920,1080]]){await page.setViewportSize({width,height});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`test-results/cw-products-${width}.png`,fullPage:true});}
  await page.getByRole('button',{name:'Pagamentos',exact:true}).click();await page.getByRole('combobox',{name:'Método externo para Pix no recebimento',exact:true}).selectOption('1');page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Salvar pagamento Pix no recebimento',exact:true}).click();
  await expect(page.locator('.cw-mapping-row').filter({hasText:'Pix no recebimento'}).getByText('Vinculado',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Configurações',exact:true}).click();await page.getByLabel('Retomar sincronização',{exact:true}).check();await page.getByLabel('WhatsApp manual',{exact:true}).check();await page.getByLabel('Aplicar avanços e cancelamentos externos compatíveis aos pedidos locais',{exact:true}).check();
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Salvar política de sincronização',exact:true}).click();await expect(page.getByRole('button',{name:'Salvar política de sincronização',exact:true})).toBeEnabled();
  const menu=await(await page.request.get('/api/menu/')).json();const price=menu.prices.find((p:{productId:string})=>p.productId===productId);expect(price).toBeTruthy();
  const response=await page.request.post('/api/admin/orders/',{headers,data:{requestKey:randomUUID(),source:'WHATSAPP',fulfillment:'pickup',customer:{name:'Cliente sintético CW',phone:'81999999999',cpf:'',cep:'',street:'',number:'',neighborhood:'',complement:'',note:'',payment:'pix',paymentTiming:'delivery'},items:[{id:'fixture',productId,priceId:price.id,flavorIds:[],selections:[],note:'Sem cebola',quantity:1}],expectedTotalCents:5000}});
  expect(response.ok(),await response.text()).toBe(true);const order=await response.json();
  if(order.status==='received')expect((await page.request.patch(`/api/admin/orders/${order.number}/`,{headers,data:{expected:'received',status:'accepted'}})).ok()).toBe(true);
  const workspace=async()=> (await page.request.get('/api/admin/integrations/cardapio-web/workspace/?section=orders')).json();
  await expect.poll(async()=>(await workspace()).entries[0].result).toBe('PENDING');
  const run=()=>page.request.post('/api/internal/integrations/cardapio-web/run/',{headers:{authorization:'Bearer browser-only-worker-secret-with-32-characters'}});
  expect((await run()).ok()).toBe(true);const external=(await workspace()).entries[0];expect(external.result).toBe('SENT');
  expect((await page.request.post('/api/webhooks/cardapio-web',{headers:{'x-webhook-token':'browser-only-webhook-token'},data:{event_id:randomUUID(),event_type:'ORDER_STATUS_UPDATED',merchant_id:123,order_id:Number(external.externalOrderId),order_status:'closed',created_at:new Date(new Date(external.lastSyncedAt).getTime()+1).toISOString()}})).ok()).toBe(true);
  expect((await run()).ok()).toBe(true);
  await page.getByRole('button',{name:'Pedidos integrados',exact:true}).click();await expect(page.getByRole('heading',{name:`Pedido #${order.number}`,exact:true})).toBeVisible();
  const evidence=async(name:string)=>{for(const [width,height]of [[375,812],[390,844],[768,1024],[1366,768],[1920,1080]]){await page.setViewportSize({width,height});await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`test-results/cw-${name}-${width}.png`,fullPage:true});}};
  await evidence('integration');
  await page.goto('/admin/');await expect(page.getByRole('heading',{name:'Análise operacional por período',exact:true})).toBeVisible();await expect(page.locator('.report-chart')).toHaveCount(8);await evidence('dashboard');
  await page.goto('/admin/historico/');await page.getByLabel('Número no histórico',{exact:true}).fill(String(order.number));await expect(page.getByRole('button',{name:`Ver detalhes do pedido #${order.number}`,exact:true})).toBeVisible();await evidence('history');
  await page.clock.install();await page.goto(`/rastrear-pedido/?numero=${order.number}`);await expect(page.getByText('A equipe aceitou seu pedido. Logo começa o preparo.',{exact:true})).toBeVisible();expect(await page.locator('main').innerText()).not.toContain('Cliente sintético CW');await evidence('tracking');
  let polls=0;page.on('request',r=>{if(r.url().includes('/api/orders/number/'))polls++;});await page.clock.fastForward(31000);await expect.poll(()=>polls).toBeGreaterThan(0);expect(errors).toEqual([]);
});

test('public tracking recovers after a network failure and stops after cancellation',async({page})=>{
  let calls=0;
  await page.clock.install();
  await page.route('**/api/orders/number/987654/',async route=>{
    calls++;if(calls===1){await route.abort('failed');return;}
    await route.fulfill({json:{id:'#987654',number:987654,status:calls===2?'preparing':'cancelled',fulfillment:'pickup',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),estimatedAt:null,events:[]}});
  });
  await page.goto('/rastrear-pedido/?numero=987654');await expect(page.locator('main').getByRole('alert')).toContainText('Não foi possível atualizar agora.');
  await page.clock.fastForward(31000);await expect(page.getByText('Seu pedido está sendo preparado com cuidado.',{exact:true})).toBeVisible();
  await page.clock.fastForward(16000);await expect(page.getByText('Acompanhamento finalizado.',{exact:true})).toBeVisible();
  const completedCalls=calls;await page.clock.fastForward(65000);expect(calls).toBe(completedCalls);expect(calls).toBe(3);
});
