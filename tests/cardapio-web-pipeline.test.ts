import test,{before,beforeEach,after,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import {createClient} from '@libsql/client';
import {db} from '../src/server/db';
import {digest,withAdminSession} from '../src/server/auth';
import {json} from '../src/server/catalog';
import {changeStatus,createOrder} from '../src/server/order-service';
import {encrypt,opaque} from '../src/server/integrations/cardapio-web/crypto';
import {refreshCatalog,fetchItemPage,catalogWorkspace} from '../src/server/integrations/cardapio-web/catalog/catalog-service';
import {saveMapping} from '../src/server/integrations/cardapio-web/catalog/mapping-service';
import {buildExternalOrder} from '../src/server/integrations/cardapio-web/orders/order-mapper';
import {claimIntegrationJob,processIntegrationJob,recoverExpiredJobs,runIntegrationWorker} from '../src/server/integrations/cardapio-web/queue/worker';
import {reconcileOrder} from '../src/server/integrations/cardapio-web/orders/reconciliation';
import {applyExternalStatus} from '../src/server/integrations/cardapio-web/orders/status-sync';
import {processWebhooksBatch} from '../src/server/integrations/cardapio-web/webhooks/processor';
import {integrationWorkspace,integrationOperation} from '../src/server/integrations/cardapio-web/monitoring/admin-service';
import {POST as webhookRoute} from '../src/app/api/webhooks/cardapio-web/route';
import {POST as workerRoute} from '../src/app/api/internal/integrations/cardapio-web/run/route';
import {CardapioWebError} from '../src/server/integrations/cardapio-web/errors';
import {operationalMetrics,listOrderHistory,exportOrderHistory,historyDetail} from '../src/server/operational-reports';
import {reportPreset} from '../src/lib/report-presets';

const directory=mkdtempSync(path.join(tmpdir(),'passira-cw-pipeline-'));
Object.assign(process.env,{DATABASE_URL:`file:${path.join(directory,'test.db').replaceAll('\\','/')}`,VERCEL:'',APP_PUBLIC_URL:'https://registration.example',CARDAPIO_WEB_ENABLED:'true',CARDAPIO_WEB_ENVIRONMENT:'sandbox',CARDAPIO_WEB_CLIENT_ID:'pipeline-app',CARDAPIO_WEB_ENCRYPTION_KEY:randomBytes(32).toString('base64'),CARDAPIO_WEB_HTTP_TIMEOUT_MS:'100',CARDAPIO_WEB_ORDER_SYNC_ENABLED:'true',CARDAPIO_WEB_CATALOG_SYNC_ENABLED:'true',CARDAPIO_WEB_WEBHOOK_ENABLED:'true',CARDAPIO_WEB_QUEUE_ENABLED:'true',CARDAPIO_WEB_WEBHOOK_TOKEN:'test-only-webhook-token',CARDAPIO_WEB_WORKER_SECRET:'test-only-worker-secret-with-32-characters'});
const key=Buffer.from(process.env.CARDAPIO_WEB_ENCRYPTION_KEY!,'base64'),session=randomBytes(32).toString('hex'),kitchenSession=randomBytes(32).toString('hex');
const root=<T>(fn:()=>T)=>withAdminSession(session,fn);
const denied=(code:string)=>(e:unknown)=>e instanceof CardapioWebError&&e.code===code;
const customer={name:'Cliente sintético',phone:'81999999999',cpf:'52998224725',cep:'50761000',street:'Rua sintética',number:'10',neighborhood:'Bairro sintético',complement:'',note:'',payment:'pix' as const,paymentTiming:'delivery' as const};
const config={id:'cart-item',productId:'test-product',priceId:'test-price',flavorIds:[],selections:[],note:'Sem cebola',quantity:1};
const externalItem={id:100,name:'Produto de teste',external_code:'test-price',price:50,status:'ACTIVE',kind:'regular_item',available_for:['delivery','service_desk'],allowed_times:[],option_groups:[],combo_steps:[]};
const catalog=()=>({categories:[{id:10,name:'Categoria de teste',status:'ACTIVE',allowed_times:[],items:[externalItem]}]});
const payments=[{id:1,name:'Pix',kind:'pix',brands:[]},{id:2,name:'Dinheiro',kind:'money',brands:[]},{id:3,name:'Crédito',kind:'credit_card',brands:[{id:7,name:'Bandeira de teste'}]},{id:4,name:'Débito',kind:'debit_card',brands:[]}];
const created={id:900,status:'waiting_confirmation',order_type:'takeout',order_timing:'immediate',sales_channel:'integration',created_at:new Date().toISOString(),updated_at:new Date().toISOString()};
let reference='';
function provider(t:TestContext,override?:(url:string,init:RequestInit)=>Response|undefined|Promise<Response|undefined>){
  const calls:{url:string;init:RequestInit}[]=[];
  t.mock.method(globalThis,'fetch',async(input:RequestInfo|URL,init:RequestInit={})=>{
    const url=String(input);calls.push({url,init});assert.ok(url.startsWith('https://integracao.sandbox.cardapioweb.com/'));
    assert.ok(!(init.headers as Record<string,string>)['X-API-KEY']);
    const custom=await override?.(url,init);if(custom)return custom;
    if(url.endsWith('/catalog'))return Response.json(catalog());
    if(url.includes('/catalog/items?'))return Response.json({items:[externalItem],meta:{page:Number(new URL(url).searchParams.get('page')),per_page:100,total:1,total_pages:1}});
    if(url.endsWith('/payment_methods'))return Response.json(payments);
    if(url.endsWith('/oauth/token'))return Response.json({access_token:'new-test-access',refresh_token:'new-test-refresh',token_type:'Bearer',expires_in:7200,scope:'auth orders store catalog'});
    if(url.endsWith('/orders')&&init.method==='POST'){reference=(JSON.parse(String(init.body))as{order_id:string}).order_id;return Response.json(created,{status:201});}
    if(url.endsWith('/cancel'))return new Response(null,{status:204});
    if(url.includes('/orders?'))return Response.json([{id:900,updated_at:created.updated_at}]);
    if(url.endsWith('/orders/900'))return Response.json({...created,merchant_id:123,external_order_id:reference,cancellation_reason:null});
    throw new Error('Unexpected provider path');
  });return calls;
}
async function order(overrides:Record<string,unknown>={}){
  return db().order.create({data:{token:randomBytes(24).toString('hex'),requestKey:randomUUID(),requestHash:'fixture',status:'received',fulfillment:'pickup',source:'WEBSITE',customer:json(customer),subtotalCents:5000,deliveryCents:0,totalCents:5000,paymentMethod:'PIX',paymentTiming:'ON_RECEIPT',paymentStatus:'PENDING',...overrides,items:{create:{productId:'test-product',title:'Produto de teste',quantity:1,configuration:json(config),details:[],unitCents:5000,categoryId:'test-category',categoryName:'Categoria de teste'}}}});
}
async function accepted(overrides:Record<string,unknown>={}){const row=await order(overrides);await root(()=>changeStatus(row.id,'received','accepted'));return db().integrationOrder.findFirstOrThrow({where:{orderId:row.id}});}
async function setupCatalog(){await root(refreshCatalog);await root(()=>saveMapping({kind:'PRODUCT',localKey:'test-price',externalId:'100',revision:0}));for(const [localKey,externalId]of [['PIX',1],['CASH',2],['CREDIT',3],['DEBIT',4]] as const)await root(()=>saveMapping({kind:'PAYMENT',localKey,externalId,brandId:null,revision:0}));}
async function markHomologation(id:string){const row=await db().integrationOrder.findUniqueOrThrow({where:{id}});await db().order.update({where:{id:row.orderId},data:{source:'CW_HOMOLOGATION'}});await db().catalogSetting.upsert({where:{id:'cw-hom-order:'+id},create:{id:'cw-hom-order:'+id,data:{connectionId:row.connectionId,orderId:row.orderId}},update:{}});}
const event=(status='confirmed',id=randomUUID(),at=new Date())=>({event_id:id,event_type:'ORDER_STATUS_UPDATED',merchant_id:123,order_id:900,order_status:status,created_at:at.toISOString()});
const request=(body:unknown,token='test-only-webhook-token',headers:Record<string,string>={})=>new Request('https://registration.example/api/webhooks/cardapio-web',{method:'POST',headers:{'content-type':'application/json','x-webhook-token':token,...headers},body:JSON.stringify(body)});
before(async()=>{
  const raw=createClient({url:process.env.DATABASE_URL!});for(const name of readdirSync('prisma/sqlite/migrations').filter(n=>/^\d/.test(n)).sort())await raw.executeMultiple(readFileSync(`prisma/sqlite/migrations/${name}/migration.sql`,'utf8'));raw.close();
  for(const [id,slug,token]of [['root','ADMIN',session],['kitchen','KITCHEN',kitchenSession]]){const role=await db().role.findUniqueOrThrow({where:{slug}});await db().admin.create({data:{id,name:id,email:`${id}@example.test`,passwordHash:'unused-test-value',roleId:role.id}});await db().session.create({data:{id:digest(token),adminId:id,expiresAt:new Date(Date.now()+86400000)}});}
  await db().category.create({data:{id:'test-category',name:'Categoria de teste',data:{id:'test-category',name:'Categoria de teste',enabled:true,kind:'food',image:null,schedule:[],pending:[]}}});
  await db().product.create({data:{id:'test-product',categoryId:'test-category',name:'Produto de teste',data:{id:'test-product',categoryId:'test-category',sourceId:1,kind:'food',name:'Produto de teste',description:'',image:null,enabled:true,blocked:false,order:1,schedule:[],pending:[],optionGroupIds:[]},variants:{create:{id:'test-price',data:{id:'test-price',productId:'test-product',sizeId:null,name:'Individual',cents:5000,deliveryCents:5000,pickupCents:5000,enabled:true,deliveryEnabled:true,pickupEnabled:true,optionGroupIds:[]}}}}});
  await db().catalogSetting.create({data:{id:'catalog',data:{sizes:[],optionGroups:[],additions:[],deliveryRegions:[]}}});
  await db().customerAccount.create({data:{id:'test-account',name:customer.name,email:'customer@example.test',phone:customer.phone,passwordHash:'unused-test-value'}});
});
beforeEach(async()=>{
  Object.assign(process.env,{CARDAPIO_WEB_ENABLED:'true',CARDAPIO_WEB_ENVIRONMENT:'sandbox',CARDAPIO_WEB_QUEUE_ENABLED:'true',CARDAPIO_WEB_ORDER_SYNC_ENABLED:'true',CARDAPIO_WEB_CATALOG_SYNC_ENABLED:'true',CARDAPIO_WEB_WEBHOOK_ENABLED:'true'});
  await db().integrationJobAttempt.deleteMany();await db().integrationJob.deleteMany();await db().integrationWebhookEvent.deleteMany();await db().integrationOrder.deleteMany();await db().integrationProductMapping.deleteMany();await db().integrationOptionMapping.deleteMany();await db().integrationPaymentMapping.deleteMany();await db().integrationCatalogSnapshot.deleteMany();await db().integrationToken.deleteMany();await db().integrationConnection.deleteMany();await db().order.deleteMany();
  await db().automationSettings.update({where:{id:'store'},data:{automaticAcceptanceEnabled:false}});
  await db().integrationConnection.create({data:{id:'pipeline',environment:'sandbox',clientId:'pipeline-app',externalStoreId:'123',externalStoreName:'Loja sintética',status:'CONNECTED',enabled:true,syncPaused:false,syncActivatedAt:new Date('2020-01-01T00:00:00Z'),syncChannels:['WEBSITE','WHATSAPP','PHONE','COUNTER'],statusSyncEnabled:true,scopes:['auth','orders','catalog','store'],token:{create:{encryptedAccessToken:encrypt('test-access',key,'sandbox:pipeline:access'),encryptedRefreshToken:encrypt('test-refresh',key,'sandbox:pipeline:refresh'),expiresAt:new Date(Date.now()+7200000)}}}});
});
after(async()=>{await db().$disconnect();});

test('catalog refresh and documented paginated items use Bearer and keep environment scoped human mappings',async t=>{
  const calls=provider(t);await setupCatalog();const page=await fetchItemPage();assert.equal(page.items.length,1);assert.equal(page.meta.page,1);
  const workspace=await root(()=>catalogWorkspace({q:'Produto'}));assert.equal(workspace.entries[0].state,'MAPPED');assert.equal(workspace.entries[0].suggested[0],'100');
  await assert.rejects(root(()=>saveMapping({kind:'PAYMENT',localKey:'PIX',externalId:2,revision:1})),denied('CARDAPIO_WEB_MAPPING_INVALID'));
  await assert.rejects(root(()=>saveMapping({kind:'PRODUCT',localKey:'test-price',externalId:'100',revision:0})),denied('CARDAPIO_WEB_MAPPING_INVALID'));
  assert.ok(calls.every(c=>(c.init.headers as Record<string,string>).Authorization==='Bearer test-access'));
  process.env.CARDAPIO_WEB_ENVIRONMENT='production';await assert.rejects(root(()=>catalogWorkspace({})),denied('CARDAPIO_WEB_NOT_CONNECTED'));
});
test('acceptance creates the outbox transactionally once and no jobs are retroactively generated',async()=>{
  const before=await order();await root(()=>changeStatus(before.id,'received','accepted'));assert.equal(await db().integrationJob.count(),1);
  await assert.rejects(root(()=>changeStatus(before.id,'received','accepted')));assert.equal(await db().integrationJob.count(),1);
  process.env.CARDAPIO_WEB_ORDER_SYNC_ENABLED='false';const disabledOrder=await order();await root(()=>changeStatus(disabledOrder.id,'received','accepted'));assert.equal(await db().integrationJob.count(),1);
  process.env.CARDAPIO_WEB_ORDER_SYNC_ENABLED='true';assert.equal(await db().integrationJob.count(),1);
});
test('simple mapped pickup is created once with stable reference and exact financial totals',async t=>{
  const calls=provider(t);await setupCatalog();const link=await accepted();const payload=await buildExternalOrder(link.id);assert.equal(payload.totals.order_amount,50);assert.equal(payload.payments[0].total,50);
  await runIntegrationWorker();assert.equal((await db().integrationOrder.findUniqueOrThrow({where:{id:link.id}})).externalOrderId,'900');
  await runIntegrationWorker();assert.equal(calls.filter(c=>c.url.endsWith('/orders')&&c.init.method==='POST').length,1);assert.equal(reference,link.integratorOrderId);
  assert.equal((await db().order.findUniqueOrThrow({where:{id:link.orderId}})).status,'accepted');
});
test('unmapped products, stale catalog, total mismatch and incomplete delivery stay local for review',async t=>{
  const calls=provider(t);await root(refreshCatalog);const link=await accepted();await runIntegrationWorker();assert.equal((await db().integrationOrder.findUniqueOrThrow({where:{id:link.id}})).result,'REQUIRES_REVIEW');assert.equal(calls.filter(c=>c.url.endsWith('/orders')).length,0);
  await root(()=>saveMapping({kind:'PRODUCT',localKey:'test-price',externalId:'100',revision:0}));await root(()=>saveMapping({kind:'PAYMENT',localKey:'PIX',externalId:1,revision:0}));
  await db().order.update({where:{id:link.orderId},data:{fulfillment:'delivery',deliveryCents:500,totalCents:5500}});await assert.rejects(buildExternalOrder(link.id),denied('CW_ADDRESS_REVIEW'));
  await root(()=>integrationOperation({action:'deliveryContext',id:link.id,data:{city:'Recife',state:'PE',latitude:-8.05,longitude:-34.9}}));assert.equal((await buildExternalOrder(link.id)).totals.order_amount,55);
  await db().order.update({where:{id:link.orderId},data:{totalCents:5501}});await assert.rejects(buildExternalOrder(link.id),denied('CW_TOTAL_MISMATCH'));
  await db().integrationCatalogSnapshot.updateMany({data:{expiresAt:new Date(0)}});await assert.rejects(buildExternalOrder(link.id),denied('CARDAPIO_WEB_CATALOG_STALE'));
});
test('timeout after POST is UNKNOWN and cannot be blindly retried; exact reconciliation recovers it',async t=>{
  const calls=provider(t,(url,init)=>{if(url.endsWith('/orders')&&init.method==='POST'){reference=JSON.parse(String(init.body)).order_id;throw new Error('fixture response lost');}return undefined;});
  await setupCatalog();const link=await accepted();await runIntegrationWorker();assert.equal((await db().integrationJob.findFirstOrThrow()).status,'UNKNOWN');
  await assert.rejects(root(()=>integrationOperation({action:'retry',id:link.id})),denied('CW_RETRY_UNSAFE'));await runIntegrationWorker();assert.equal(calls.filter(c=>c.url.endsWith('/orders')&&c.init.method==='POST').length,1);
  assert.equal((await reconcileOrder(link.id)).matched,true);assert.equal((await db().integrationOrder.findUniqueOrThrow({where:{id:link.id}})).externalOrderId,'900');
});
test('webhooks authenticate, persist once, reject wrong merchant, and do not import unrelated orders',async t=>{
  provider(t);await setupCatalog();const ev=event();assert.equal((await webhookRoute(request(ev,''))).status,401);assert.equal((await webhookRoute(request(ev,'wrong'))).status,401);
  assert.equal((await webhookRoute(request({...ev,merchant_id:124}))).status,403);assert.equal((await webhookRoute(request(ev))).status,200);assert.equal((await webhookRoute(request(ev))).status,200);assert.equal(await db().integrationWebhookEvent.count(),1);
  assert.equal((await webhookRoute(request({...ev,order_status:'canceled'}))).status,409);await processWebhooksBatch();assert.equal(await db().order.count(),0);assert.equal((await db().integrationWebhookEvent.findFirstOrThrow()).status,'UNRELATED');
});
test('valid events update only linked orders, ignore late status and preserve terminal/payment states',async t=>{
  provider(t);await setupCatalog();const link=await accepted();await runIntegrationWorker();await markHomologation(link.id);const now=new Date(Date.now()+1000);
  assert.equal((await webhookRoute(request(event('confirmed',randomUUID(),now)))).status,200);await processWebhooksBatch();assert.equal((await db().order.findUniqueOrThrow({where:{id:link.orderId}})).status,'preparing');
  await webhookRoute(request(event('closed',randomUUID(),new Date(now.getTime()+2000))));await processWebhooksBatch();await webhookRoute(request(event('ready',randomUUID(),new Date(now.getTime()+1000))));await processWebhooksBatch();
  const stored=await db().order.findUniqueOrThrow({where:{id:link.orderId}});assert.equal(stored.status,'completed');assert.equal(stored.paymentStatus,'PENDING');
  await applyExternalStatus({integrationOrderId:link.id,status:'canceled',occurredAt:new Date(now.getTime()+3000),origin:'RECONCILIATION'});assert.equal((await db().order.findUniqueOrThrow({where:{id:link.orderId}})).status,'completed');assert.equal((await db().integrationOrder.findUniqueOrThrow({where:{id:link.id}})).result,'REQUIRES_REVIEW');
});
test('queue leases have one owner and recovery distinguishes before/after transmission',async t=>{
  provider(t);await setupCatalog();await accepted();const owner=opaque();const claimed=await claimIntegrationJob(owner);assert.ok(claimed);assert.equal(await claimIntegrationJob(opaque()),null);
  await db().integrationJob.update({where:{id:claimed.id},data:{leaseExpiresAt:new Date(0)}});await recoverExpiredJobs();assert.equal((await db().integrationJob.findUniqueOrThrow({where:{id:claimed.id}})).status,'RETRY_SCHEDULED');
  await db().integrationJob.update({where:{id:claimed.id},data:{availableAt:new Date(0)}});const next=await claimIntegrationJob(opaque());assert.ok(next);await db().integrationJob.update({where:{id:next.id},data:{leaseExpiresAt:new Date(0),requestStartedAt:new Date()}});await recoverExpiredJobs();assert.equal((await db().integrationJob.findUniqueOrThrow({where:{id:next.id}})).status,'UNKNOWN');
});
test('worker endpoint requires a secret and kitchen cannot manage mappings or monitoring',async()=>{
  assert.equal((await workerRoute(new Request('https://registration.example/api/internal/integrations/cardapio-web/run/',{method:'POST'}))).status,401);
  await assert.rejects(withAdminSession(kitchenSession,()=>integrationWorkspace({})),denied('CARDAPIO_WEB_FORBIDDEN'));
  await assert.rejects(withAdminSession(kitchenSession,()=>saveMapping({})),denied('CARDAPIO_WEB_FORBIDDEN'));
});
test('twenty and fifty simultaneous accepted orders retain one outbox entry per order',async()=>{
  for(const size of [20,50]){
    const rows=await Promise.all(Array.from({length:size},()=>order()));
    await Promise.all(rows.map(row=>root(()=>changeStatus(row.id,'received','accepted'))));
    const ids=rows.map(r=>r.id);assert.equal(await db().integrationOrder.count({where:{orderId:{in:ids}}}),size);assert.equal(new Set((await db().integrationOrder.findMany({where:{orderId:{in:ids}}})).map(r=>r.integratorOrderId)).size,size);
  }
});

test('orders created before policy activation are never exported by a later acceptance',async()=>{
  await db().integrationConnection.update({where:{id:'pipeline'},data:{syncActivatedAt:new Date()}});
  const row=await order({createdAt:new Date('2020-01-01T00:00:00Z')});await root(()=>changeStatus(row.id,'received','accepted'));assert.equal(await db().integrationOrder.count(),0);
});
test('an outbox persistence failure rolls the operational acceptance back',async()=>{
  await db().$executeRawUnsafe("CREATE TRIGGER cw_reject_job BEFORE INSERT ON IntegrationJob BEGIN SELECT RAISE(ABORT,'fixture outbox failure'); END;");
  const row=await order();try{await assert.rejects(root(()=>changeStatus(row.id,'received','accepted')));assert.equal((await db().order.findUniqueOrThrow({where:{id:row.id}})).status,'received');assert.equal(await db().integrationOrder.count(),0);}finally{await db().$executeRawUnsafe('DROP TRIGGER cw_reject_job');}
});
for(const status of [401,403,422,429,500,503])test(`HTTP ${status} has a safe retry or uncertainty classification`,async t=>{
  let requests=0;const calls=provider(t,(url,init)=>url.endsWith('/orders')&&init.method==='POST'&&++requests===1?Response.json({private:'never log provider body'},{status,headers:{'retry-after':'30'}}):undefined);
  await setupCatalog();const link=await accepted();await runIntegrationWorker();const job=await db().integrationJob.findFirstOrThrow();
  assert.equal(job.status,[500,503].includes(status)?'UNKNOWN':[401,429].includes(status)?'RETRY_SCHEDULED':'REQUIRES_REVIEW');
  if(status===429){assert.ok(job.availableAt.getTime()>Date.now()+25000);await runIntegrationWorker();assert.equal(requests,1);}
  if(status===401){assert.equal(calls.filter(c=>c.url.endsWith('/oauth/token')).length,1);await db().integrationJob.update({where:{id:job.id},data:{availableAt:new Date(0)}});await runIntegrationWorker();assert.equal((await db().integrationOrder.findUniqueOrThrow({where:{id:link.id}})).externalOrderId,'900');}
  assert.ok(!JSON.stringify(await root(()=>integrationWorkspace({section:'queue'}))).includes('never log provider body'));
});
test('two workers cannot transmit the same operation twice',async t=>{
  const calls=provider(t);await setupCatalog();await accepted();await Promise.all([runIntegrationWorker(),runIntegrationWorker()]);assert.equal(calls.filter(c=>c.url.endsWith('/orders')&&c.init.method==='POST').length,1);assert.equal(await db().integrationJobAttempt.count(),1);
});
test('a webhook arriving before the POST response can confirm the existing local reference',async t=>{
  provider(t,async(url,init)=>{
    if(url.endsWith('/orders')&&init.method==='POST'){
      reference=JSON.parse(String(init.body)).order_id;
      const pending=await db().integrationOrder.findUniqueOrThrow({where:{integratorOrderId:reference}});await markHomologation(pending.id);
      const response=await webhookRoute(request(event('confirmed',randomUUID(),new Date(Date.now()+1000))));assert.equal(response.status,200);await processWebhooksBatch();return Response.json(created,{status:201});
    }return undefined;
  });
  await setupCatalog();const link=await accepted();await runIntegrationWorker();assert.equal((await db().order.findUniqueOrThrow({where:{id:link.orderId}})).status,'preparing');assert.equal(await db().integrationOrder.count(),1);assert.equal((await db().integrationWebhookEvent.findFirstOrThrow()).status,'PROCESSED');
});
test('webhooks reject oversized or malformed input and acknowledge unknown event types only after storage',async()=>{
  assert.equal((await webhookRoute(request(event(),'test-only-webhook-token',{'content-type':'text/plain'}))).status,415);
  assert.equal((await webhookRoute(request({...event(),padding:'x'.repeat(66000)}))).status,413);
  assert.equal((await webhookRoute(request({event_id:'incomplete'}))).status,400);
  const start=performance.now();assert.equal((await webhookRoute(request({...event(),event_type:'UNKNOWN_EVENT'}))).status,200);assert.ok(performance.now()-start<5000);assert.equal((await db().integrationWebhookEvent.findFirstOrThrow()).status,'UNSUPPORTED');
});
test('failed durable webhook persistence never returns success',async()=>{
  await db().$executeRawUnsafe("CREATE TRIGGER cw_reject_event BEFORE INSERT ON IntegrationWebhookEvent BEGIN SELECT RAISE(ABORT,'fixture persistence failure'); END;");
  try{assert.equal((await webhookRoute(request(event()))).status,500);assert.equal(await db().integrationWebhookEvent.count(),0);}finally{await db().$executeRawUnsafe('DROP TRIGGER cw_reject_event');}
});
test('cash, Pix, debit, credit and eligible manual channels preserve their payment meaning',async t=>{
  provider(t);await setupCatalog();
  for(const [source,paymentMethod]of [['WHATSAPP','CASH'],['PHONE','PIX'],['COUNTER','DEBIT'],['WEBSITE','CREDIT']]){
    const link=await accepted({source,paymentMethod,tenderedCents:paymentMethod==='CASH'?10000:null});const payload=await buildExternalOrder(link.id);assert.equal(payload.payments[0].total,50);if(paymentMethod==='CASH')assert.equal(payload.payments[0].change_for,100);assert.equal(payload.order_type,source==='COUNTER'?'onsite':'takeout');
  }
  const prepaid=await accepted();await db().order.update({where:{id:prepaid.orderId},data:{paymentTiming:'PREPAID'}});await assert.rejects(buildExternalOrder(prepaid.id),denied('CW_PREPAID_UNSUPPORTED'));
  await db().order.update({where:{id:prepaid.orderId},data:{paymentTiming:'ON_RECEIPT',paymentStatus:'PAID'}});await assert.rejects(buildExternalOrder(prepaid.id),denied('CW_PAYMENT_REVIEW'));
});
test('unavailable products and incompatible option selections are blocked without losing the local order',async t=>{
  provider(t);await setupCatalog();const link=await accepted();
  const changed=catalog();changed.categories[0].items=[{...externalItem,status:'INACTIVE'}];await db().integrationCatalogSnapshot.updateMany({data:{catalog:json(changed)}});await assert.rejects(buildExternalOrder(link.id),denied('CW_PRODUCT_UNAVAILABLE'));
  changed.categories[0].items=[{...externalItem,price:51}];await db().integrationCatalogSnapshot.updateMany({data:{catalog:json(changed)}});await assert.rejects(buildExternalOrder(link.id),denied('CW_PRICE_MISMATCH'));
  changed.categories[0].items=[externalItem];await db().integrationCatalogSnapshot.updateMany({data:{catalog:json(changed)}});
  await db().orderItem.updateMany({where:{orderId:link.orderId},data:{configuration:json({...config,selections:[{scope:'product',ownerId:'test-product',groupId:'fixture',quantities:{missing:1}}]})}});await assert.rejects(buildExternalOrder(link.id),denied('CW_OPTION_UNMAPPED'));assert.equal(await db().order.count(),1);
});
test('reporting separates creation, completion and real receipt timestamps without inventing historical categories',async()=>{
  const day='2026-12-15',date=new Date(day+'T20:00:00Z');
  await order({createdAt:new Date('2026-12-14T20:00:00Z'),status:'completed',completedAt:date,paidAt:date,paymentStatus:'PAID',preparationStartedAt:new Date(day+'T19:00:00Z'),readyAt:new Date(day+'T19:20:00Z')});
  await order({createdAt:date,status:'cancelled',cancelledAt:date,paidAt:date,paymentStatus:'PAID'});
  await order({createdAt:date,status:'accepted'});
  const report=await root(()=>operationalMetrics({from:day,to:day}));assert.equal(report.received,2);assert.equal(report.completed,1);assert.equal(report.cancelled,1);assert.equal(report.finance?.paidCents,10000);assert.equal(report.finance?.completedCents,5000);assert.equal(report.preparation.averageMinutes,20);assert.equal(report.charts.categories[0].name,'Categoria de teste');assert.equal(report.charts.hourly[0].key,'17');
  assert.deepEqual(reportPreset('previousMonth','2026-01-03'),{from:'2025-12-01',to:'2025-12-31'});assert.deepEqual(reportPreset('week','2026-01-03'),{from:'2025-12-28',to:'2026-01-03'});
});
test('historical filters and CSV remain permission checked, paginated and resistant to formulas',async()=>{
  const row=await order({createdByAdminId:'root',source:'PHONE'}),day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Recife',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const result=await root(()=>listOrderHistory({from:day,to:day,name:'sintético',phone:'8199999',neighborhood:'sintético',source:'PHONE',employeeId:'root',paymentMethod:'PIX',integration:'NOT_APPLICABLE'}));assert.equal(result.total,1);assert.equal(result.entries[0].number,row.id);
  assert.equal((await root(()=>listOrderHistory({from:day,to:day,name:"%'; DROP TABLE Order; --"}))).total,0);assert.equal(await db().order.count(),1);
  await db().admin.update({where:{id:'root'},data:{name:'=HYPERLINK("fixture")'}});const csv=await root(()=>exportOrderHistory({from:day,to:day}));assert.match(csv,/'=HYPERLINK/);assert.ok(!csv.includes(customer.cpf));assert.ok(!csv.includes(customer.phone));assert.ok((await root(()=>historyDetail(row.id))).integrationEvents.length===0);
});

test('mapped SUM additions, multiple quantities and notes keep exact item and order totals',async t=>{
  provider(t);await setupCatalog();const link=await accepted();
  const option={id:200,name:'Adicional',status:'ACTIVE',price:5,max_quantity:3};
  const data={categories:[{id:10,name:'Categoria',status:'ACTIVE',items:[{...externalItem,option_groups:[{id:20,name:'Extras',status:'ACTIVE',choice_type:'SUMMABLE',price_calculation_type:'SUM',minimum_quantity:0,maximum_quantity:3,options:[option]}]}]}]};
  await db().integrationCatalogSnapshot.updateMany({data:{catalog:json(data)}});
  await db().integrationOptionMapping.create({data:{connectionId:'pipeline',kind:'ADDITION',localKey:'extra',externalItemId:'100',externalOptionId:'200',reviewedByAdminId:'root'}});
  await db().orderItem.updateMany({where:{orderId:link.orderId},data:{quantity:2,unitCents:5500,configuration:json({...config,quantity:2,selections:[{scope:'product',ownerId:'test-product',groupId:'extras',quantities:{extra:1}}]})}});
  await db().order.update({where:{id:link.orderId},data:{subtotalCents:11000,totalCents:11000}});
  const body=await buildExternalOrder(link.id);assert.equal(body.items[0].total_price,110);assert.equal(body.items[0].options?.[0].unit_price,5);assert.equal(body.items[0].observation,'Sem cebola');assert.equal(body.payments[0].total,110);
});
test('local cancellation blocks unsent work; explicit external cancellation never confirms payment or refund',async t=>{
  const calls=provider(t);await setupCatalog();let link=await accepted();
  await root(()=>changeStatus(link.orderId,'accepted','cancelled',undefined,undefined,'Cancelamento do teste'));
  await runIntegrationWorker();assert.equal(calls.filter(c=>c.url.endsWith('/orders')).length,0);assert.equal((await db().integrationJob.findFirstOrThrow()).status,'CANCELLED');
  link=await accepted();await runIntegrationWorker();await root(()=>changeStatus(link.orderId,'accepted','cancelled',undefined,undefined,'Cancelamento do teste'));
  await root(()=>integrationOperation({action:'cancelExternal',id:link.id}));await runIntegrationWorker();
  assert.equal(calls.filter(c=>c.url.endsWith('/cancel')).length,1);assert.equal((await db().integrationOrder.findUniqueOrThrow({where:{id:link.id}})).externalStatus,'canceled');assert.equal((await db().order.findUniqueOrThrow({where:{id:link.orderId}})).paymentStatus,'PENDING');
});
test('absence in bounded reconciliation never authorizes a second POST',async t=>{
  const calls=provider(t,(url,init)=>{if(url.endsWith('/orders')&&init.method==='POST')throw Error('response lost');if(url.includes('/orders?'))return Response.json([]);});
  await setupCatalog();const link=await accepted();await runIntegrationWorker();assert.equal((await reconcileOrder(link.id)).matched,false);await runIntegrationWorker();assert.equal((await db().integrationJob.findFirstOrThrow()).status,'UNKNOWN');assert.equal(calls.filter(c=>c.url.endsWith('/orders')&&c.init.method==='POST').length,1);
});
test('fresh external catalog removal flags human mappings without overwriting local products',async t=>{
  let removed=false;provider(t,url=>removed&&url.endsWith('/catalog')?Response.json({categories:[]}):undefined);await setupCatalog();removed=true;await root(refreshCatalog);
  const result=await root(()=>catalogWorkspace({}));assert.equal(result.entries[0].state,'EXTERNAL_REMOVED');assert.equal((await db().product.findUniqueOrThrow({where:{id:'test-product'}})).name,'Produto de teste');
});
test('website checkout creates an eligible outbox on automatic acceptance and idempotent replay',async t=>{
  provider(t);await setupCatalog();await db().automationSettings.update({where:{id:'store'},data:{automaticAcceptanceEnabled:true}});
  const input={requestKey:randomUUID(),fulfillment:'pickup',customer,items:[config],expectedTotalCents:5000};
  const row=await createOrder(input,'test-account',new Date('2026-12-15T21:00:00Z'));
  assert.equal(row.source,'WEBSITE');assert.equal(row.status,'accepted');assert.equal(await db().integrationJob.count(),1);
  assert.equal((await createOrder(input,'test-account',new Date('2026-12-15T21:00:00Z'))).number,row.number);assert.equal(await db().integrationJob.count(),1);
});
