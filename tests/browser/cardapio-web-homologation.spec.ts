import {test,expect} from './helpers/fixtures';
test.skip(process.env.PASSIRA_TEST_CW_PROVIDER!=='1','Requires the isolated local CW provider.');
test('administrator prepares and dispatches only a selected synthetic homologation order',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  const headers={origin:'http://127.0.0.1:3100'};
  expect((await page.request.post('/api/admin/login/',{headers,data:{email:'teste@passira.local',password:'senha-apenas-para-testes-123456'}})).ok()).toBe(true);
  await page.route('https://portal.sandbox.cardapioweb.com/cw-apps?**',async route=>{const url=new URL(route.request().url()),callback=new URL(url.searchParams.get('redirect_uri')!);callback.searchParams.set('state',url.searchParams.get('state')!);callback.searchParams.set('code','homologation-fixture');await route.fulfill({contentType:'text/html',body:`<a href="${callback.toString().replaceAll('&','&amp;')}">Autorizar fixture local</a>`});});
  await page.goto('/admin/integracoes/cardapio-web');await page.getByRole('button',{name:'Conectar Cardápio Web',exact:true}).click();await page.getByRole('link',{name:'Autorizar fixture local'}).click();await page.getByRole('button',{name:'Concluir conexão',exact:true}).click();await expect(page.getByText('Conectado',{exact:true})).toBeVisible();
  expect((await page.request.post('/api/admin/integrations/cardapio-web/workspace/',{headers,data:{action:'refreshCatalog'}})).ok()).toBe(true);
  for(const data of [{kind:'PRODUCT',localKey:'price-2778747',externalId:'68223',revision:0},{kind:'PAYMENT',localKey:'CASH',externalId:24721,brandId:null,revision:0}])expect((await page.request.post('/api/admin/integrations/cardapio-web/workspace/',{headers,data:{action:'saveMapping',data}})).ok()).toBe(true);
  await page.reload();const section=page.locator('#cw-homologation');await section.locator(':scope > summary').click();await section.getByRole('button',{name:'Salvar regra de homologação'}).click();
  await expect(section.getByText('salva',{exact:false})).toBeVisible();
  for(const [label,value]of [['Nome do cliente de teste','Cliente Teste Passira'],['Telefone controlado com DDD','81999999999'],['CEP','50761000'],['Endereço','Rua sintética da simulação local'],['Número','1'],['Latitude','-8.06'],['Longitude','-34.94']])await section.getByLabel(label,{exact:true}).fill(value);
  await section.getByLabel('Produto vinculado',{exact:true}).selectOption('price-2778747');await section.getByRole('button',{name:'Simular orçamento'}).click();
  await section.getByText('Resultado da última operação',{exact:true}).click();await expect(section.getByRole('status').filter({hasText:'1350'})).toBeVisible();
  page.once('dialog',dialog=>dialog.accept());await section.getByRole('button',{name:'Criar pedido de homologação'}).click();await expect(section.getByLabel('Identificador exclusivo')).not.toHaveValue('');
  await section.getByRole('button',{name:'Simular payload final'}).click();await expect(section.getByRole('region',{name:'Confirmação de transmissão'})).toContainText('13.5');
  for(const width of [360,390,768,1366,1920]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`test-results/homologation-${width}.png`,fullPage:true});}
  page.once('dialog',dialog=>dialog.accept());await section.getByRole('button',{name:'Confirmar envio do pedido selecionado',exact:true}).click();await expect(section.getByRole('status').filter({hasText:'SENT'})).toBeVisible();
  const response=await(await page.request.get('/api/admin/integrations/cardapio-web/homologation/')).json();expect(response.history).toHaveLength(1);expect(response.history[0].jobs).toHaveLength(1);expect(response.flags.CARDAPIO_WEB_QUEUE_ENABLED).toBe(false);expect(response.flags.CARDAPIO_WEB_ORDER_SYNC_ENABLED).toBe(false);expect(response.flags.CARDAPIO_WEB_WEBHOOK_ENABLED).toBe(false);expect(response.history[0].order.paymentStatus).toBe('PENDING');expect(errors).toEqual([]);
});
