import test,{before,after,beforeEach,type TestContext} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import type {CartItem} from '../src/data/types';
import {createConnection} from 'mariadb';
import {mysqlConnection} from '../src/server/connection';
import {disposableCwDatabase} from './helpers/disposable-cw-database';
import {manualPrintLines} from '../src/server/manual-print';
import {operationalMetrics} from '../src/server/operational-reports';
import {db} from '../src/server/db';
import {digest,withAdminSession} from '../src/server/auth';
import {json,getCatalog} from '../src/server/catalog';
import {encrypt} from '../src/server/integrations/cardapio-web/crypto';
import {homologationOperation as operation,homologationWorkspace,initialDeliveryRule} from '../src/server/integrations/cardapio-web/homologation/service';
import {markerKey,HOMOLOGATION_SOURCE,hash} from '../src/server/integrations/cardapio-web/homologation/guard';
import {saveMapping} from '../src/server/integrations/cardapio-web/catalog/mapping-service';
import {buildExternalOrder} from '../src/server/integrations/cardapio-web/orders/order-mapper';
import {applyExternalStatus} from '../src/server/integrations/cardapio-web/orders/status-sync';
import {runIntegrationWorker} from '../src/server/integrations/cardapio-web/queue/worker';
import {createExternalOrderSchema} from '../src/server/integrations/cardapio-web/orders/contracts';
import {persistWebhook,readWebhookRequest} from '../src/server/integrations/cardapio-web/webhooks/receiver';
import {processWebhooksBatch} from '../src/server/integrations/cardapio-web/webhooks/processor';

const database=disposableCwDatabase();
Object.assign(process.env,{DATABASE_URL:database.url,VERCEL:'',APP_PUBLIC_URL:'https://example.test',CARDAPIO_WEB_ENABLED:'true',CARDAPIO_WEB_ENVIRONMENT:'sandbox',CARDAPIO_WEB_CLIENT_ID:'isolated-supervised-app',CARDAPIO_WEB_ENCRYPTION_KEY:randomBytes(32).toString('base64'),CARDAPIO_WEB_HTTP_TIMEOUT_MS:'100',CARDAPIO_WEB_CATALOG_SYNC_ENABLED:'true',CARDAPIO_WEB_ORDER_SYNC_ENABLED:'false',CARDAPIO_WEB_QUEUE_ENABLED:'false',CARDAPIO_WEB_WEBHOOK_ENABLED:'false',CARDAPIO_WEB_WEBHOOK_TOKEN:'fixture-private-token',CARDAPIO_WEB_WORKER_SECRET:'fixture-private-worker-secret-not-for-output'});
const session=randomBytes(32).toString('hex'),key=Buffer.from(process.env.CARDAPIO_WEB_ENCRYPTION_KEY!,'base64');
const admin=<T>(fn:()=>T)=>withAdminSession(session,fn);
const execute=(action:string,data?:unknown,extra:Record<string,unknown>={})=>admin(()=>operation({action,...(data===undefined?{}:{data}),...extra}));
const cart:CartItem={id:'hom-cart',productId:'item-2169207',priceId:'price-2778747',quantity:1,flavorIds:[],selections:[],note:''};
const input=()=>({requestKey:randomUUID(),name:'Cliente Teste Passira',phone:'81999999999',cep:'50761000',street:'Rua sintética apenas no teste isolado',number:'1',complement:'',neighborhood:'San Martin',city:'Recife',state:'PE',latitude:-8.06,longitude:-34.94,items:[cart],payment:'CASH',tenderedCents:null as number|null,note:'PEDIDO DE HOMOLOGAÇÃO DIEGOCODES'});
const ext={id:'68223',name:'Coca Zero Lata - 350ml',external_code:'2169207',price:8.5,status:'ACTIVE',kind:'regular_item',available_for:['delivery'],allowed_times:[],option_groups:[],combo_steps:[]};
const catalog={categories:[{id:'synthetic-category',name:'Bebidas',status:'ACTIVE',allowed_times:[],items:[ext]}]};
const methods=[{id:24721,name:'Dinheiro',kind:'money',brands:[]},{id:24742,name:'Crédito',kind:'credit_card',brands:[]},{id:24743,name:'Débito',kind:'debit_card',brands:[]},{id:24744,name:'Pix',kind:'pix',brands:[]}];
const postalFixture=()=>Response.json({cep:'50761000',city:'Recife',state:'PE',neighborhood:'San Martin',street:input().street,location:{coordinates:{latitude:-8.06,longitude:-34.94}}});
function provider(t:TestContext,status=201,lost=false,invalid=false){
  const calls:{path:string;method:string;body:unknown}[]=[];let reference='';
  t.mock.method(globalThis,'fetch',async(url:unknown,init:RequestInit={})=>{
    if(String(url).startsWith('https://brasilapi.com.br/api/cep/v2/'))return postalFixture();
    const path=String(url);assert.ok(path.startsWith('https://integracao.sandbox.cardapioweb.com/'));calls.push({path,method:init.method||'GET',body:init.body&&path.endsWith('/orders')?JSON.parse(String(init.body)):null});
    if(path.endsWith('/oauth/token'))return Response.json({access_token:'renewed-synthetic-access',refresh_token:'renewed-synthetic-refresh',token_type:'Bearer',expires_in:7200,scope:'auth store orders catalog'});
    if(path.endsWith('/catalog'))return Response.json(catalog);
    if(path.endsWith('/payment_methods'))return Response.json(methods);
    if(path.endsWith('/cancel'))return new Response(null,{status:204});
    if(path.endsWith('/orders')&&init.method==='POST'){
      reference=JSON.parse(String(init.body)).order_id;
      if(lost)throw new Error('SIMULATED_LOST_RESPONSE');
      if(invalid)return Response.json({unrecognized:true},{status:201});
      if(status!==201)return Response.json({error:'controlled failure'},{status});
      return Response.json({id:900,status:'waiting_confirmation',order_type:'delivery',order_timing:'immediate',sales_channel:'integration',created_at:new Date().toISOString(),updated_at:new Date().toISOString()},{status:201});
    }
    if(path.includes('/orders?'))return Response.json([{id:900,updated_at:new Date().toISOString()}]);
    if(path.endsWith('/orders/900'))return Response.json({id:900,merchant_id:13042,external_order_id:reference,status:'confirmed',created_at:new Date().toISOString(),updated_at:new Date().toISOString()});
    throw Error('Unexpected request');
  });return calls;
}
async function created(data=input()){return await execute('create',data) as {id:string;orderId:number};}
async function preview(id:string){return await execute('preview',undefined,{id}) as {approvalHash:string;orderId:number;payload:unknown};}
async function send(id:string,p:Awaited<ReturnType<typeof preview>>){return execute('send',undefined,{id,approvalHash:p.approvalHash,confirmation:`CONFIRMAR ${p.orderId}`});}
async function changeRule(patch:Record<string,unknown>){const w=await admin(homologationWorkspace);assert.ok(w.available);return execute('saveConfig',{...w.config,...patch,revision:w.config!.revision});}
before(async()=>{
  await database.setup();
  const role=await db().role.findUniqueOrThrow({where:{slug:'ADMIN'}});
  await db().admin.create({data:{id:'supervised-admin',email:'supervised@example.test',passwordHash:'unused',roleId:role.id}});
  await db().session.create({data:{id:digest(session),adminId:'supervised-admin',expiresAt:new Date(Date.now()+3600000)}});
  await db().category.create({data:{id:'local-category',name:'Bebidas',data:{id:'local-category',name:'Bebidas',kind:'food',enabled:true,image:null,schedule:[],pending:[]}}});
  await db().product.create({data:{id:cart.productId,name:ext.name,categoryId:'local-category',data:{id:cart.productId,name:ext.name,categoryId:'local-category',kind:'food',enabled:true,blocked:false,schedule:[],pending:[],optionGroupIds:[]},variants:{create:{id:cart.priceId,data:{id:cart.priceId,productId:cart.productId,name:'Valor',cents:850,deliveryCents:850,pickupCents:850,enabled:true,deliveryEnabled:true,pickupEnabled:true,optionGroupIds:[]}}}}});
  await db().catalogSetting.create({data:{id:'catalog',data:{sizes:[],optionGroups:[],additions:[],deliveryRegions:[]}}});
  await db().integrationConnection.create({data:{id:'supervised',environment:'sandbox',externalStoreId:'13042',externalStoreName:'TESTE - Passira',clientId:'isolated-supervised-app',enabled:true,status:'CONNECTED',syncPaused:true,scopes:['auth','store','orders','catalog'],token:{create:{encryptedAccessToken:encrypt('synthetic-access',key,'sandbox:supervised:access'),encryptedRefreshToken:encrypt('synthetic-refresh',key,'sandbox:supervised:refresh'),expiresAt:new Date(Date.now()+3600000)}}}});
  await db().integrationCatalogSnapshot.create({data:{connectionId:'supervised',catalog:json(catalog),paymentMethods:json(methods),fetchedAt:new Date(),expiresAt:new Date(Date.now()+3600000)}});
  await admin(()=>saveMapping({kind:'PRODUCT',localKey:cart.priceId,externalId:'68223',revision:0}));
  for(const [localKey,externalId]of [['CASH',24721],['CREDIT',24742],['DEBIT',24743],['PIX',24744]] as const)await admin(()=>saveMapping({kind:'PAYMENT',localKey,externalId,brandId:null,revision:0}));
  await execute('saveConfig',initialDeliveryRule);
});
beforeEach(async t=>{(t as TestContext).mock.method(globalThis,'fetch',async (url:unknown)=>{if(String(url).startsWith('https://brasilapi.com.br/api/cep/v2/'))return postalFixture();throw Error('UNEXPECTED_NETWORK');});Object.assign(process.env,{CARDAPIO_WEB_ENVIRONMENT:'sandbox',CARDAPIO_WEB_ORDER_SYNC_ENABLED:'false',CARDAPIO_WEB_QUEUE_ENABLED:'false',CARDAPIO_WEB_WEBHOOK_ENABLED:'false'});await db().integrationConnection.update({where:{id:'supervised'},data:{externalStoreId:'13042',syncPaused:true,status:'CONNECTED',enabled:true,nextRetryAt:null,leaseOwner:null,leaseUntil:null}});await changeRule(initialDeliveryRule);await db().integrationJobAttempt.deleteMany();await db().integrationJob.deleteMany();await db().integrationOrder.deleteMany();await db().order.deleteMany();await db().automationSettings.update({where:{id:'store'},data:{automaticPrintingEnabled:false}});});
after(async()=>{await db().$disconnect();await database.cleanup();});

test('homologation quote uses server cents, preserves public delivery and rejects manipulated totals',async()=>{
  const before=await getCatalog();const q=await execute('simulate',input()) as {subtotalCents:number;deliveryCents:number;totalCents:number;estimatedMinutes:number};
  assert.deepEqual([q.subtotalCents,q.deliveryCents,q.totalCents,q.estimatedMinutes],[850,500,1350,45]);
  await assert.rejects(execute('simulate',{...input(),expectedTotalCents:850}));await assert.rejects(execute('simulate',{...input(),deliveryFeeCents:0}));
  assert.deepEqual(await getCatalog(),before);assert.equal(await db().deliveryZone.count(),0);
});
test('unknown, wrong city, wrong state and disabled neighborhood are rejected',async()=>{for(const patch of [{neighborhood:'Outro'},{city:'Olinda'},{state:'SP'}])await assert.rejects(execute('simulate',{...input(),...patch}));await changeRule({enabled:false});await assert.rejects(execute('simulate',input()));});
test('minimum order and free delivery use existing quote logic and integer rounding',async()=>{
  await changeRule({minimumOrderCents:851});await assert.rejects(execute('simulate',input()));
  await changeRule({minimumOrderCents:850,freeDeliveryThresholdCents:850});assert.equal((await execute('simulate',input()) as {deliveryCents:number}).deliveryCents,0);
  await assert.rejects(changeRule({deliveryFeeCents:500.1}));
  const q=await execute('simulate',{...input(),items:[{...cart,quantity:3}]}) as {totalCents:number};assert.equal(q.totalCents,2550);
});
test('create is replay safe and invokes no HTTP, print or automatic queue',async t=>{
  // Misconfiguration in an isolated fixture must not turn test creation into a print job.
  await db().automationSettings.update({where:{id:'store'},data:{automaticPrintingEnabled:true}});
  await db().printer.upsert({where:{id:'homologation-simulator'},create:{id:'homologation-simulator',name:'Synthetic simulator without a physical device',connectionType:'SIMULATOR',enabled:true},update:{enabled:true}});
  let calls=0;t.mock.method(globalThis,'fetch',async()=>{calls++;throw Error('NETWORK_FORBIDDEN');});const data=input(),a=await created(data),b=await created(data);assert.equal(a.id,b.id);assert.equal(calls,0);assert.equal(await db().printJob.count({where:{orderId:a.orderId}}),0);assert.equal(await db().integrationJob.count({where:{integrationOrderId:a.id}}),0);assert.equal((await db().order.findUniqueOrThrow({where:{id:a.orderId}})).source,HOMOLOGATION_SOURCE);
});
test('final preview uses real mapper and is redacted; DTO never exposes private flags',async()=>{
  const a=await created(),p=await preview(a.id),payload=await buildExternalOrder(a.id);assert.deepEqual(payload.totals,{order_amount:13.5,delivery_fee:5,discounts:0,additional_fee:0});assert.deepEqual(payload.payments,[{total:13.5,payment_method_id:24721}]);assert.ok(createExternalOrderSchema.safeParse(payload).success);
  assert.ok(!JSON.stringify(p).includes(input().phone));const w=JSON.stringify(await admin(homologationWorkspace));assert.ok(!w.includes('fixture-private'));assert.ok(!w.includes('synthetic-access'));
});
test('selected ID sends once with gates disabled, repeated clicks and concurrent requests cannot transmit twice',async t=>{
  const calls=provider(t),a=await created(),unrelated=await created(),p=await preview(a.id);
  await Promise.allSettled([send(a.id,p),send(a.id,p)]);assert.equal(calls.filter(c=>c.method==='POST'&&c.path.endsWith('/orders')).length,1);assert.equal((await db().integrationOrder.findUniqueOrThrow({where:{id:a.id}})).externalOrderId,'900');assert.equal((await db().integrationOrder.findUniqueOrThrow({where:{id:unrelated.id}})).externalOrderId,null);await assert.rejects(send(a.id,p));
  assert.deepEqual(await runIntegrationWorker(),{processed:0,enabled:false});
});
test('approval requires exact selected ID, session, hash, rule revision and order version',async()=>{
  const a=await created(),b=await created(),p=await preview(a.id);await assert.rejects(send(b.id,p));await assert.rejects(send(a.id,{...p,approvalHash:'0'.repeat(64)}));
  await changeRule({deliveryFeeCents:600});await assert.rejects(send(a.id,p));
});
test('operational order, another merchant and production environment are blocked',async()=>{
  const a=await created(),p=await preview(a.id);await db().order.update({where:{id:a.orderId},data:{source:'WEBSITE'}});await assert.rejects(send(a.id,p));
  await db().integrationConnection.update({where:{id:'supervised'},data:{externalStoreId:'999'}});assert.equal((await admin(homologationWorkspace)).available,false);process.env.CARDAPIO_WEB_ENVIRONMENT='production';await assert.rejects(execute('create',input()));
});
for(const status of [400,401,403,404,409,422,429,500,503])test(`supervised HTTP ${status} never automatically resends`,async t=>{
  const calls=provider(t,status),a=await created(),p=await preview(a.id);await send(a.id,p);await assert.rejects(send(a.id,p));assert.equal(calls.filter(c=>c.method==='POST'&&c.path.endsWith('/orders')).length,1);const row=await db().integrationOrder.findUniqueOrThrow({where:{id:a.id}});assert.ok(['UNKNOWN','REQUIRES_REVIEW','FAILED'].includes(row.result));
});
test('lost response becomes UNKNOWN and exact reconciliation recovers without another POST',async t=>{
  const calls=provider(t,201,true),a=await created(),p=await preview(a.id);await send(a.id,p);assert.equal((await db().integrationOrder.findUniqueOrThrow({where:{id:a.id}})).result,'UNKNOWN');await assert.rejects(send(a.id,p));const r=await execute('reconcile',undefined,{id:a.id}) as {matched:boolean};assert.equal(r.matched,true);assert.equal(calls.filter(c=>c.path.endsWith('/orders')&&c.method==='POST').length,1);
});
test('expired OAuth token renews only through official service, payment remains pending',async t=>{
  const calls=provider(t),a=await created(),p=await preview(a.id);await db().integrationToken.update({where:{connectionId:'supervised'},data:{expiresAt:new Date(0)}});await send(a.id,p);assert.ok(calls.some(c=>c.path.endsWith('/oauth/token')));assert.equal((await db().order.findUniqueOrThrow({where:{id:a.orderId}})).paymentStatus,'PENDING');
});
test('cash change, credit, debit and Pix offline preserve IDs, no brand or paid status inferred',async()=>{
  for(const [payment,id]of [['CASH',24721],['CREDIT',24742],['DEBIT',24743],['PIX',24744]] as const){const a=await created({...input(),payment,tenderedCents:payment==='CASH'?2000:null}),p=await buildExternalOrder(a.id);assert.equal(p.payments[0].payment_method_id,id);assert.equal(p.payments[0].brand_id,undefined);assert.equal(p.payments[0].change_for,payment==='CASH'?20:undefined);}
});
test('Sandbox statuses cannot change an ordinary order; marked reconciliation is monotonic and preserves payment',async()=>{
  const a=await created(),now=new Date();await db().order.update({where:{id:a.orderId},data:{source:'WEBSITE'}});assert.deepEqual(await applyExternalStatus({integrationOrderId:a.id,status:'confirmed',occurredAt:now,origin:'RECONCILIATION'}),{ignored:'SANDBOX_OPERATIONAL_ORDER'});
  await db().order.update({where:{id:a.orderId},data:{source:HOMOLOGATION_SOURCE}});await applyExternalStatus({integrationOrderId:a.id,status:'confirmed',occurredAt:now,origin:'RECONCILIATION'});await applyExternalStatus({integrationOrderId:a.id,status:'closed',occurredAt:new Date(now.getTime()+1000),origin:'RECONCILIATION'});await applyExternalStatus({integrationOrderId:a.id,status:'ready',occurredAt:now,origin:'RECONCILIATION'});const order=await db().order.findUniqueOrThrow({where:{id:a.orderId}});assert.equal(order.status,'completed');assert.equal(order.paymentStatus,'PENDING');
});
test('future timestamp and change amount not exceeding payment fail official contract refinements',async()=>{const a=await created(),p=await buildExternalOrder(a.id);assert.equal(createExternalOrderSchema.safeParse({...p,created_at:new Date(Date.now()+1000).toISOString()}).success,false);assert.equal(createExternalOrderSchema.safeParse({...p,payments:[{...p.payments[0],change_for:13.5}]}).success,false);});

test('canonical approval hashes survive JSON object key reordering across connectors',()=>{assert.equal(hash({a:1,nested:{b:2,a:3}}),hash({nested:{a:3,b:2},a:1}));});
test('homologation cannot be printed and does not enter default commercial metrics',async()=>{
  const a=await created();await assert.rejects(admin(()=>manualPrintLines(a.orderId)),/homologação/);
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Recife',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const report=await admin(()=>operationalMetrics({from:day,to:day}));assert.equal(report.received,0);
});
test('expired approval, changed item availability and changed current price block transmission',async()=>{
  const a=await created(),p=await preview(a.id);const marker=await db().catalogSetting.findUniqueOrThrow({where:{id:markerKey(a.id)}});
  await db().catalogSetting.update({where:{id:marker.id},data:{data:json({...marker.data as object,expiresAt:new Date(0).toISOString()})}});await assert.rejects(send(a.id,p));
  const next=await preview(a.id),variant=await db().variant.findUniqueOrThrow({where:{id:cart.priceId}});
  try{await db().variant.update({where:{id:variant.id},data:{data:json({...variant.data as object,deliveryCents:851})}});await assert.rejects(send(a.id,next));}finally{await db().variant.update({where:{id:variant.id},data:{data:json(variant.data)}});}
});
test('cancellation is selected, audited and sent once through the same worker',async t=>{
  const calls=provider(t),a=await created(),p=await preview(a.id);await send(a.id,p);
  // A later delivery configuration change cannot prevent cancellation of a sent order.
  await changeRule({deliveryFeeCents:600});
  const data={reason:'Cancelamento controlado de homologação'},cancel=await execute('cancelPreview',data,{id:a.id}) as {approvalHash:string;orderId:number};
  await execute('cancel',data,{id:a.id,approvalHash:cancel.approvalHash,confirmation:`CONFIRMAR ${a.orderId}`});
  await assert.rejects(execute('cancel',data,{id:a.id,approvalHash:cancel.approvalHash,confirmation:`CONFIRMAR ${a.orderId}`}));
  assert.equal(calls.filter(c=>c.path.endsWith('/cancel')).length,1);assert.equal((await db().order.findUniqueOrThrow({where:{id:a.orderId}})).paymentStatus,'PENDING');assert.equal((await db().integrationOrder.findUniqueOrThrow({where:{id:a.id}})).externalStatus,'canceled');
});
test('interrupted supervised lease is recovered only for the selected order and never retransmitted',async t=>{
  const calls=provider(t),a=await created(),p=await preview(a.id);await send(a.id,p);
  const job=await db().integrationJob.findFirstOrThrow({where:{integrationOrderId:a.id}});
  await db().integrationJob.update({where:{id:job.id},data:{status:'PROCESSING',claimedBy:'interrupted-worker',leaseExpiresAt:new Date(0)}});
  await execute('reconcile',undefined,{id:a.id});assert.equal((await db().integrationJob.findUniqueOrThrow({where:{id:job.id}})).status,'UNKNOWN');assert.equal(calls.filter(c=>c.path.endsWith('/orders')&&c.method==='POST').length,1);
});
test('unauthenticated and non-administrator actors cannot use the homologation endpoint',async()=>{
  await assert.rejects(withAdminSession('f'.repeat(64),homologationWorkspace));
  const role=await db().role.findUniqueOrThrow({where:{slug:'KITCHEN'}}),token=randomBytes(32).toString('hex');
  await db().admin.create({data:{id:'denied-hom-admin',email:'denied@example.test',passwordHash:'unused',roleId:role.id}});await db().session.create({data:{id:digest(token),adminId:'denied-hom-admin',expiresAt:new Date(Date.now()+3600000)}});
  await assert.rejects(withAdminSession(token,()=>operation({action:'create',data:input()})));
});

test('unmapped payments and products, stale catalog and insufficient cash cannot create dispatchable drafts',async()=>{
  const mapping=await db().integrationPaymentMapping.findUniqueOrThrow({where:{connectionId_localMethod:{connectionId:'supervised',localMethod:'PIX'}}});
  try{await db().integrationPaymentMapping.delete({where:{id:mapping.id}});await assert.rejects(created({...input(),payment:'PIX'}),/Pagamento não vinculado/);}finally{await db().integrationPaymentMapping.create({data:mapping});}
  const product=await db().integrationProductMapping.findFirstOrThrow();
  try{await db().integrationProductMapping.delete({where:{id:product.id}});await assert.rejects(created(),/Produto não vinculado/);}finally{await db().integrationProductMapping.create({data:product});}
  const snapshot=await db().integrationCatalogSnapshot.findUniqueOrThrow({where:{connectionId:'supervised'}});
  try{await db().integrationCatalogSnapshot.update({where:{connectionId:'supervised'},data:{expiresAt:new Date(0)}});await assert.rejects(created(),/Catálogo vencido/);}finally{await db().integrationCatalogSnapshot.update({where:{connectionId:'supervised'},data:{expiresAt:snapshot.expiresAt}});}
  await assert.rejects(created({...input(),tenderedCents:1349}),/insuficiente/);await assert.rejects(created({...input(),payment:'PIX',tenderedCents:5000}),/Troco/);
  assert.equal(await db().order.count(),0);
});

test('inconsistent persisted address blocks preview without rewriting the draft or starting a job',async()=>{
  const a=await created(),order=await db().order.findUniqueOrThrow({where:{id:a.orderId}});
  await db().order.update({where:{id:a.orderId},data:{customer:json({...order.customer as object,street:'Rua incompatível com o CEP'})}});
  const before=await db().order.findUniqueOrThrow({where:{id:a.orderId}});await assert.rejects(preview(a.id),/logradouro/);
  assert.deepEqual(await db().order.findUniqueOrThrow({where:{id:a.orderId}}),before);assert.equal(await db().integrationJob.count(),0);
});

test('address evidence is bound to approved payload and cannot be removed before dispatch',async()=>{
  const a=await created(),p=await preview(a.id),marker=await db().catalogSetting.findUniqueOrThrow({where:{id:markerKey(a.id)}});
  await db().catalogSetting.update({where:{id:marker.id},data:{data:json({...marker.data as object,addressVerification:null})}});
  await assert.rejects(send(a.id,p),/endereço/);assert.equal(await db().integrationJob.count(),0);
});

test('selected draft inspection is read only, redacted and does not imply transmission approval',async()=>{
  const a=await created(),before=await db().integrationOrder.findUniqueOrThrow({where:{id:a.id}}),result=await execute('inspect',undefined,{id:a.id}) as {source:string;requiresFinalPreview:boolean;checks:{passed:boolean}[]};
  assert.equal(result.source,HOMOLOGATION_SOURCE);assert.equal(result.requiresFinalPreview,true);assert.ok(result.checks.every(check=>check.passed));assert.ok(!JSON.stringify(result).includes(input().phone));assert.ok(!JSON.stringify(result).includes(input().street));assert.deepEqual(await db().integrationOrder.findUniqueOrThrow({where:{id:a.id}}),before);assert.equal(await db().integrationJob.count(),0);
});

test('invalid create response remains UNKNOWN and cannot authorize a second POST',async t=>{
  const calls=provider(t,201,false,true),a=await created(),p=await preview(a.id);await send(a.id,p);
  assert.equal((await db().integrationOrder.findUniqueOrThrow({where:{id:a.id}})).result,'UNKNOWN');await assert.rejects(send(a.id,p));await execute('reconcile',undefined,{id:a.id});
  assert.equal(calls.filter(call=>call.path.endsWith('/orders')&&call.method==='POST').length,1);
});

test('failure persisting external success recovers by stable reference without another create',async t=>{
  const calls=provider(t),a=await created(),p=await preview(a.id),pg=database.url.startsWith('postgres'),mysql=database.url.startsWith('mysql');
  const namespace=pg?new URL(database.url).searchParams.get('schema'):null;
  if(namespace)assert.match(namespace,/^passira_test_[a-f0-9]{32}$/);
  const table=pg?`"${namespace}"."IntegrationOrder"`:'IntegrationOrder',fn=`"${namespace}".cw_fail_save`;
  // MySQL does not support CREATE TRIGGER in its prepared-statement protocol.
  // Use the existing driver text protocol only in this proven disposable DB.
  const ddl=async(sql:string)=>{if(!mysql)return db().$executeRawUnsafe(sql);assert.match(new URL(database.url).pathname,/^\/passira_test_[a-f0-9]{32}$/);const client=await createConnection(mysqlConnection(database.url));try{return await client.query(sql);}finally{await client.end();}};
  if(pg){await ddl(`CREATE FUNCTION ${fn}() RETURNS trigger AS $$ BEGIN IF NEW."externalOrderId" IS NOT NULL THEN RAISE EXCEPTION 'SYNTHETIC_PERSISTENCE_FAILURE'; END IF; RETURN NEW; END; $$ LANGUAGE plpgsql`);await ddl(`CREATE TRIGGER cw_fail_save BEFORE UPDATE ON ${table} FOR EACH ROW EXECUTE FUNCTION ${fn}()`);}
  else await ddl(mysql?"CREATE TRIGGER cw_fail_save BEFORE UPDATE ON IntegrationOrder FOR EACH ROW BEGIN IF NEW.externalOrderId IS NOT NULL THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='SYNTHETIC_PERSISTENCE_FAILURE'; END IF; END":"CREATE TRIGGER cw_fail_save BEFORE UPDATE ON IntegrationOrder WHEN NEW.externalOrderId IS NOT NULL BEGIN SELECT RAISE(ABORT,'SYNTHETIC_PERSISTENCE_FAILURE'); END;");
  try{await send(a.id,p);assert.equal((await db().integrationOrder.findUniqueOrThrow({where:{id:a.id}})).result,'UNKNOWN');await assert.rejects(send(a.id,p));}
  finally{await ddl(pg?`DROP TRIGGER cw_fail_save ON ${table}`:'DROP TRIGGER cw_fail_save');if(pg)await ddl(`DROP FUNCTION ${fn}()`);}
  assert.equal((await execute('reconcile',undefined,{id:a.id}) as {matched:boolean}).matched,true);assert.equal(calls.filter(call=>call.path.endsWith('/orders')&&call.method==='POST').length,1);
});

test('webhook window deduplicates events while general queue stays off; paused local status uses reconciliation',async t=>{
  provider(t);const a=await created(),p=await preview(a.id);await send(a.id,p);process.env.CARDAPIO_WEB_WEBHOOK_ENABLED='true';
  const event={event_id:randomUUID(),event_type:'ORDER_STATUS_UPDATED',merchant_id:13042,order_id:900,order_status:'confirmed',created_at:new Date().toISOString()};
  const request=(token:string,body=event)=>new Request('https://example.test/api/webhooks/cardapio-web',{method:'POST',headers:{'content-type':'application/json','x-webhook-token':token},body:JSON.stringify(body)});
  await assert.rejects(readWebhookRequest(request('wrong')));await persistWebhook(await readWebhookRequest(request('fixture-private-token')));await persistWebhook(event);
  assert.equal(await db().integrationWebhookEvent.count(),1);await assert.rejects(persistWebhook({...event,order_status:'ready'}));
  await processWebhooksBatch();assert.equal((await db().integrationOrder.findUniqueOrThrow({where:{id:a.id}})).externalStatus,'confirmed');assert.equal((await db().order.findUniqueOrThrow({where:{id:a.orderId}})).status,'accepted');
  await persistWebhook({...event,event_id:randomUUID(),created_at:new Date(Date.parse(event.created_at)-1000).toISOString(),order_status:'waiting_confirmation'});await processWebhooksBatch();assert.equal((await db().integrationOrder.findUniqueOrThrow({where:{id:a.id}})).externalStatus,'confirmed');
  await assert.rejects(preview(a.id));await execute('reconcile',undefined,{id:a.id});assert.equal((await db().order.findUniqueOrThrow({where:{id:a.orderId}})).status,'preparing');
  assert.equal((await db().order.findUniqueOrThrow({where:{id:a.orderId}})).paymentStatus,'PENDING');assert.deepEqual(await runIntegrationWorker(),{processed:0,enabled:false});assert.equal(await db().printJob.count(),0);
});

test('four requested order compositions use server quote and mapper with synthetic isolated pizza fixtures',async()=>{
  const group={id:'25225',name:'Adicionais da pizza',status:'ACTIVE',choice_type:'MULTIPLE',price_calculation_type:'SUM',minimum_quantity:0,maximum_quantity:2,options:[{id:'55700',name:'Borda de Catupiry',status:'ACTIVE',price:8,max_quantity:1},{id:'55701',name:'Queijo adicional',status:'ACTIVE',price:5,max_quantity:1}]};
  const localGroup={id:'fixture-extras',name:'Extras sintéticos',enabled:true,min:0,max:2,allowRepeated:false,additionIds:['fixture-border','fixture-cheese']};
  const settings=await db().catalogSetting.findUniqueOrThrow({where:{id:'catalog'}}),data=settings.data as Record<string,unknown>;
  await db().catalogSetting.update({where:{id:'catalog'},data:{data:json({...data,sizes:[{id:'fixture-large',categoryId:'local-category',name:'Grande',enabled:true,maxFlavors:1,onlyTakeout:false,optionGroupIds:[],pending:[]}],optionGroups:[localGroup],additions:[{id:'fixture-border',groupId:localGroup.id,name:'Borda sintética',enabled:true,cents:800},{id:'fixture-cheese',groupId:localGroup.id,name:'Queijo sintético',enabled:true,cents:500}]})}});
  const pizzas=[['fixture-calabresa','68266',3990],['fixture-mussarela','68267',3590]] as const;
  const external=pizzas.map(([id,externalId,cents])=>({...ext,id:externalId,name:id,external_code:null,price:cents/100,option_groups:[group]}));
  await db().integrationCatalogSnapshot.update({where:{connectionId:'supervised'},data:{catalog:json({categories:[{...catalog.categories[0],items:[ext,...external]}]})}});
  for(const [id,externalId,cents]of pizzas){
    await db().product.create({data:{id,name:id,categoryId:'local-category',data:{id,name:id,categoryId:'local-category',kind:'pizza',enabled:true,blocked:false,schedule:[],pending:[],optionGroupIds:[localGroup.id]},variants:{create:{id:id+'-price',data:{id:id+'-price',productId:id,sizeId:'fixture-large',name:'Grande',cents,deliveryCents:cents,pickupCents:cents,enabled:true,deliveryEnabled:true,pickupEnabled:true,optionGroupIds:[]}}}}});
    await admin(()=>saveMapping({kind:'PRODUCT',localKey:id+'-price',externalId,revision:0}));
    for(const [localKey,optionId]of [['fixture-border','55700'],['fixture-cheese','55701']])await admin(()=>saveMapping({kind:'ADDITION',localKey,externalItemId:externalId,externalId:optionId,revision:0}));
  }
  const pizza=(id:string,quantities:Record<string,number>={})=>({id,productId:id,priceId:id+'-price',quantity:1,flavorIds:[id],selections:Object.keys(quantities).length?[{scope:'product' as const,ownerId:id,groupId:localGroup.id,quantities}]:[],note:''});
  for(const [items,total]of [[ [cart],1350 ],[[pizza('fixture-calabresa')],4490],[[pizza('fixture-mussarela',{'fixture-border':1})],4890],[[pizza('fixture-calabresa',{'fixture-border':1,'fixture-cheese':1}),cart],6640]] as const){
    const a=await created({...input(),items:[...items]}),payload=await buildExternalOrder(a.id);
    assert.equal(Math.round(payload.totals.order_amount*100),total);assert.equal(payload.totals.delivery_fee,5);assert.equal(payload.items.length,items.length);assert.equal(payload.payments[0].payment_method_id,24721);assert.ok(createExternalOrderSchema.safeParse(payload).success);
    assert.equal((await db().order.findUniqueOrThrow({where:{id:a.orderId}})).paymentStatus,'PENDING');
  }
  const cash=await created({...input(),tenderedCents:5000});assert.equal((await buildExternalOrder(cash.id)).payments[0].change_for,50);
  assert.equal(await db().integrationJob.count(),0);assert.equal(await db().printJob.count(),0);
});
