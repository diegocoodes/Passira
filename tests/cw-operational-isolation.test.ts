import test,{before,beforeEach,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {disposableCwDatabase} from './helpers/disposable-cw-database';
import {db} from '../src/server/db';
import {digest,withAdminSession,HttpError} from '../src/server/auth';
import {json} from '../src/server/catalog';
import {readOverview,listLegacyOrders} from '../src/server/admin-queries';
import {dashboard} from '../src/server/admin-service';
import {listStaffOrders} from '../src/server/staff-orders';
import {operationalMetrics,listOrderHistory,exportOrderHistory,historyDetail} from '../src/server/operational-reports';
import {operationalAnalytics} from '../src/server/reporting-sql';
import {salesHighlights} from '../src/server/storefront-insights';
import {manualPrintLines} from '../src/server/manual-print';
import {changeStatus,customerOrders,customerOrder} from '../src/server/order-service';
import {confirmOrderPayment} from '../src/server/payments';
import {readStoreStatus,assertAcceptanceCapacity} from '../src/server/admission';
import {parseCsv} from '../src/lib/csv';
import {HOMOLOGATION_SOURCE,operationalOrderSources} from '../src/lib/order-scope';
import {homologationWorkspace} from '../src/server/integrations/cardapio-web/homologation/service';

// IDs 16/17 below exist ONLY in a freshly allocated disposable database/schema.
// No production credentials, SQL execution or external order calls are used.
const database=disposableCwDatabase(),adminToken=randomBytes(32).toString('hex'),kitchenToken=randomBytes(32).toString('hex');
Object.assign(process.env,{DATABASE_URL:database.url,VERCEL:'',APP_PUBLIC_URL:'https://example.test',CARDAPIO_WEB_ENABLED:'true',CARDAPIO_WEB_ENVIRONMENT:'sandbox',CARDAPIO_WEB_CLIENT_ID:'isolation-fixture',CARDAPIO_WEB_ENCRYPTION_KEY:randomBytes(32).toString('base64'),CARDAPIO_WEB_CATALOG_SYNC_ENABLED:'true',CARDAPIO_WEB_ORDER_SYNC_ENABLED:'false',CARDAPIO_WEB_QUEUE_ENABLED:'false',CARDAPIO_WEB_WEBHOOK_ENABLED:'false'});
const admin=<T>(fn:()=>T)=>withAdminSession(adminToken,fn),kitchen=<T>(fn:()=>T)=>withAdminSession(kitchenToken,fn);
const day='2026-12-30',at=new Date(day+'T18:00:00Z'),previous=new Date('2026-12-29T18:00:00Z');
const customer={name:'Cliente sintético',phone:'81999999999',cep:'00000000',street:'Endereço sintético',number:'1',neighborhood:'Bairro de teste',complement:'',cpf:'',payment:'cash',note:'PEDIDO DE HOMOLOGAÇÃO DIEGOCODES'};
const denied=(error:unknown)=>error instanceof HttpError&&error.status===404;
// Explicit IDs do not advance PostgreSQL sequences. Keep every fixture ID
// independent of connector auto-increment behavior, reserving 16/17 below.
let nextOrderId=1000;
async function order(source:string,extra:Record<string,unknown>={}){
  const hom=source===HOMOLOGATION_SOURCE,productId=hom?'fixture-test':'fixture-real',quantity=1,unitCents=hom?850:1000;
  return db().order.create({data:{id:nextOrderId++,token:randomBytes(24).toString('hex'),requestKey:randomUUID(),requestHash:'synthetic-fixture',source,status:'accepted',fulfillment:'delivery',customer:json(customer),subtotalCents:unitCents,deliveryCents:hom?500:200,totalCents:hom?1350:1200,paymentMethod:'CASH',paymentTiming:'ON_RECEIPT',paymentStatus:'PENDING',tenderedCents:hom?1350:1200,changeCents:0,createdAt:at,...extra,items:{create:{productId,title:hom?'Produto de homologação':'Produto real',quantity,unitCents,unitCostCents:hom?null:200,configuration:json({id:randomUUID(),productId,priceId:productId+'-price',quantity,flavorIds:[],selections:[],note:''}),details:[],categoryId:'fixture-category',categoryName:'Categoria sintética'}}}});
}
async function tests16and17(){for(const id of [16,17])await order(HOMOLOGATION_SOURCE,{id});}
async function snapshot(){return db().order.findMany({where:{id:{in:[16,17]}},orderBy:{id:'asc'},include:{items:true,events:true,integrationOrders:{include:{jobs:{include:{attempts:true}}}}}});}
before(async()=>{
  await database.setup();
  for(const [id,slug,token]of [['root','ADMIN',adminToken],['kitchen','KITCHEN',kitchenToken]]){const role=await db().role.findUniqueOrThrow({where:{slug}});await db().admin.create({data:{id,email:`${id}@example.test`,passwordHash:'unused-test-only',roleId:role.id}});await db().session.create({data:{id:digest(token),adminId:id,expiresAt:new Date(Date.now()+3600000)}});}
  await db().category.create({data:{id:'fixture-category',name:'Categoria sintética',data:{id:'fixture-category',name:'Categoria sintética',enabled:true,kind:'food',image:null,schedule:[],pending:[]}}});
  for(const id of ['fixture-real','fixture-test'])await db().product.create({data:{id,categoryId:'fixture-category',name:id,data:{id,name:id,categoryId:'fixture-category',kind:'food',enabled:true,blocked:false,schedule:[],optionGroupIds:[],pending:[]},variants:{create:{id:id+'-price',data:{id:id+'-price',productId:id,name:'Individual',cents:1000,deliveryCents:1000,pickupCents:1000,enabled:true,deliveryEnabled:true,pickupEnabled:true,optionGroupIds:[]}}}}});
  await db().catalogSetting.create({data:{id:'catalog',data:{sizes:[],optionGroups:[],additions:[],deliveryRegions:[]}}});
  await db().customerAccount.create({data:{id:'fixture-account',name:'Conta sintética',email:'account@example.test',phone:'81999999999',passwordHash:'unused-test-only'}});
  await db().integrationConnection.create({data:{id:'isolation',clientId:'isolation-fixture',environment:'sandbox',externalStoreId:'13042',externalStoreName:'Loja sintética',enabled:true,status:'CONNECTED',syncPaused:true,scopes:['auth','store','catalog','orders']}});
});
beforeEach(async()=>{
  await db().integrationJobAttempt.deleteMany();await db().integrationJob.deleteMany();await db().integrationOrder.deleteMany();await db().order.deleteMany();await db().expense.deleteMany();
  await db().automationSettings.update({where:{id:'store'},data:{orderLimitEnabled:false}});
});
after(async()=>{await db().$disconnect();await database.cleanup();});

test('regression 16/17: two pending test orders reproduce unscoped 2700 cents but dashboard shows zero',async()=>{
  await tests16and17();const before=await snapshot();
  assert.equal(await db().order.count(),2);assert.equal((await db().order.aggregate({_sum:{totalCents:true}}))._sum.totalCents,2700);
  const overview=await admin(()=>readOverview(day));assert.equal(overview.received,0);assert.equal(overview.active,0);assert.equal(overview.finance?.registeredSalesCents,0);assert.equal(overview.finance?.receivableCents,0);assert.deepEqual(overview.topProducts,[]);
  const legacy=await admin(()=>dashboard(day));assert.equal(legacy.registeredSalesCents,0);assert.equal(legacy.receivableCents,0);assert.deepEqual(legacy.orders,[]);assert.deepEqual(legacy.activeOrders,[]);
  assert.deepEqual(await snapshot(),before);
});
test('real sales, profit, confirmed payments, receivables and rankings retain their exact values',async()=>{
  await tests16and17();await order(HOMOLOGATION_SOURCE,{status:'completed',completedAt:at,paymentStatus:'PAID',paidAt:at});await order(HOMOLOGATION_SOURCE,{status:'cancelled',cancelledAt:at});
  await order('WEBSITE');await order('COUNTER',{status:'completed',completedAt:at,paymentStatus:'PAID',paidAt:at});await db().expense.create({data:{day,title:'Despesa real sintética',cents:100}});
  const result=await admin(()=>readOverview(day));assert.deepEqual([result.received,result.completed,result.cancelled,result.active],[2,1,0,1]);
  assert.deepEqual(result.finance,{registeredSalesCents:2400,confirmedPaymentsCents:1200,receivableCents:1200,revenue:1000,deliveryRevenue:200,costs:200,expenses:100,missingCosts:0,profit:700});
  assert.deepEqual(result.topProducts,[{id:'fixture-real',name:'Produto real',quantity:1,revenue:1000}]);
  const metrics=await admin(()=>operationalMetrics({from:day,to:day}));assert.equal(metrics.received,2);assert.equal(metrics.active,1);assert.equal(metrics.finance?.registeredCents,2400);assert.equal(metrics.finance?.pendingCents,1200);assert.equal(metrics.finance?.completedCents,1200);assert.equal(metrics.finance?.paidCents,1200);assert.equal(metrics.charts.products[0].key,'fixture-real');assert.equal(metrics.charts.products[0].count,1);
  assert.deepEqual((await salesHighlights(at)).productIds,['fixture-real']);
});
test('all ordinary sources and historical completion dates remain counted independently of test-like notes',async()=>{
  await tests16and17();for(const source of operationalOrderSources)await order(source);
  await order('PHONE',{status:'completed',createdAt:previous,completedAt:at});await order(HOMOLOGATION_SOURCE,{createdAt:previous});
  const result=await admin(()=>readOverview(day));assert.equal(result.received,operationalOrderSources.length);assert.equal(result.completed,1);assert.equal(result.active,operationalOrderSources.length);
  const history=await admin(()=>listLegacyOrders({day,mode:'history'}));assert.equal(history.total,operationalOrderSources.length+1);assert.ok(history.orders.every(o=>o.source!==HOMOLOGATION_SOURCE));
});
test('central, kitchen and direct operational ID queries cannot reveal test orders or accept a source override',async()=>{
  await tests16and17();const real=await order('PHONE');
  for(const invoke of [admin,kitchen]){const rows=await invoke(()=>listStaffOrders({}));assert.deepEqual(rows.orders.map(o=>o.number),[real.id]);assert.equal((await invoke(()=>listStaffOrders({id:16,mode:'history'}))).orders.length,0);}
  await assert.rejects(admin(()=>listStaffOrders({source:HOMOLOGATION_SOURCE})));
  assert.equal((await admin(()=>listLegacyOrders({day}))).total,1);
});
test('operational history, CSV and detail stay isolated even under explicit IDs or source filters',async()=>{
  await tests16and17();const real=await order('WHATSAPP');
  const list=await admin(()=>listOrderHistory({from:day,to:day}));assert.equal(list.total,1);assert.deepEqual(list.entries.map(e=>e.number),[real.id]);
  assert.equal((await admin(()=>listOrderHistory({from:day,to:day,number:16}))).total,0);
  await assert.rejects(admin(()=>listOrderHistory({from:day,to:day,source:HOMOLOGATION_SOURCE})));await assert.rejects(admin(()=>historyDetail(16)),denied);
  const csv=parseCsv(await admin(()=>exportOrderHistory({from:day,to:day})));assert.deepEqual(csv.slice(1).map(row=>Number(row[0])),[real.id]);
  assert.equal((await operationalAnalytics({from:day,to:day,source:HOMOLOGATION_SOURCE},true)).received,0);
  await assert.rejects(admin(()=>operationalMetrics({from:day,to:day,source:HOMOLOGATION_SOURCE})));
});
test('pagination and financial exports preserve real rows while many test orders are hidden',async()=>{
  await tests16and17();for(let index=0;index<23;index++){await order(HOMOLOGATION_SOURCE);await order('OTHER');}
  const a=await admin(()=>listOrderHistory({from:day,to:day}));assert.equal(a.total,23);assert.equal(a.entries.length,20);assert.ok(a.nextCursor);
  const b=await admin(()=>listOrderHistory({from:day,to:day,before:a.nextCursor}));assert.equal(b.entries.length,3);assert.equal(new Set([...a.entries,...b.entries].map(o=>o.number)).size,23);
  assert.equal(parseCsv(await admin(()=>exportOrderHistory({from:day,to:day}))).length,24);
  const first=await admin(()=>listLegacyOrders({day,page:1})),second=await admin(()=>listLegacyOrders({day,page:2}));assert.equal(first.total,23);assert.equal(first.orders.length,20);assert.equal(second.orders.length,3);
});
test('operational status, payment and print actions cannot mutate test orders; real operations still work',async()=>{
  await tests16and17();const before=await snapshot(),real=await order('PHONE');
  await assert.rejects(admin(()=>changeStatus(16,'accepted','preparing')),denied);await assert.rejects(admin(()=>confirmOrderPayment(17,{version:1})),denied);await assert.rejects(admin(()=>manualPrintLines(16)),/homologação/);
  assert.deepEqual(await snapshot(),before);assert.equal(await db().printJob.count(),0);
  assert.ok((await admin(()=>manualPrintLines(real.id))).lines.length>0);await admin(()=>changeStatus(real.id,'accepted','preparing'));await admin(()=>confirmOrderPayment(real.id,{version:2}));
  assert.equal((await db().order.findUniqueOrThrow({where:{id:real.id}})).paymentStatus,'PAID');
});
test('customer history and account ID lookups also exclude test fixtures without hiding real purchases',async()=>{
  await order(HOMOLOGATION_SOURCE,{id:16,accountId:'fixture-account'});const real=await order('WEBSITE',{accountId:'fixture-account'});
  assert.deepEqual((await customerOrders('fixture-account')).orders.map(o=>o.number),[real.id]);await assert.rejects(customerOrder('fixture-account',16),denied);
});
test('homologation section retains both test IDs, complete events and communication attempts without rewriting them',async()=>{
  await tests16and17();for(const id of [16,17]){
    const link=await db().integrationOrder.create({data:{connectionId:'isolation',orderId:id,merchantReference:'13042',integratorOrderId:'fixture-'+id}});
    await db().orderEvent.create({data:{orderId:id,status:'accepted',actorType:'ADMIN',actorAdminId:'root',eventType:'HOMOLOGATION_CREATED',source:HOMOLOGATION_SOURCE,orderVersion:1}});
    const job=await db().integrationJob.create({data:{connectionId:'isolation',integrationOrderId:link.id,eventType:'CREATE',idempotencyKey:link.id+':CREATE',status:'UNKNOWN'}});
    await db().integrationJobAttempt.create({data:{jobId:job.id,attempt:1,status:'UNKNOWN',errorCode:'CW_SEND_UNCERTAIN',finishedAt:at}});
  }
  const before=await snapshot(),workspace=await admin(homologationWorkspace);assert.ok(workspace.available);const history=workspace.history as unknown as {orderId:number;order:{events:{eventType:string}[]};jobs:{attempts:{errorCode:string}[]}[]}[];
  assert.deepEqual(history.map(o=>o.orderId).sort(),[16,17]);assert.ok(history.every(o=>o.order.events[0].eventType==='HOMOLOGATION_CREATED'&&o.jobs[0].attempts[0].errorCode==='CW_SEND_UNCERTAIN'));assert.deepEqual(await snapshot(),before);
});
test('test orders cannot consume acceptance capacity even when their dates and states match real work',async()=>{
  await tests16and17();await db().automationSettings.update({where:{id:'store'},data:{orderLimitEnabled:true,maxConcurrentOrders:1,overflowPolicy:'HOLD'}});
  assert.equal((await readStoreStatus(db(),at)).capacityReached,false);await assertAcceptanceCapacity(db());
  await order('COUNTER');assert.equal((await readStoreStatus(db(),at)).capacityReached,true);await assert.rejects(assertAcceptanceCapacity(db()));
});
