import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '@/server/db';
import { json,getCatalog } from '@/server/catalog';
import { prepareOrderQuote } from '@/server/quote-order';
import { operationalTransaction } from '@/server/transaction';
import { lockOperation } from '@/server/operation-lock';
import { normalize } from '@/lib/format';
import { itemSchema } from '@/lib/order-contracts';
import { integrationAdmin,assertIntegrationActor,readIntegrationStatus } from '../connection-service';
import { integrationFeatures } from '../features';
import { catalogWorkspace,refreshCatalog } from '../catalog/catalog-service';
import { buildExternalOrder } from '../orders/order-mapper';
import { reconcileOrder } from '../orders/reconciliation';
import { processIntegrationJob } from '../queue/worker';
import { opaque } from '../crypto';
import { CardapioWebError } from '../errors';
import { paymentMethodsSchema } from '../catalog/contracts';
import { verifyControlledAddress,controlledAddressSchema } from './address';
import { integrationOperation } from '../monitoring/admin-service';
import { HOMOLOGATION_SOURCE,configKey,markerKey,hash,blocked,homologationConnection,verifyDispatch,bindingFingerprint } from './guard';

const cents=z.number().int().min(0).max(100000000);
export const deliveryRuleSchema=z.object({revision:z.number().int().positive(),enabled:z.boolean(),neighborhood:z.string().trim().min(2).max(100),city:z.string().trim().min(2).max(100),state:z.string().regex(/^[A-Z]{2}$/),deliveryFeeCents:cents,minimumOrderCents:cents,freeDeliveryThresholdCents:cents.nullable(),estimatedMinutes:z.number().int().min(1).max(240)}).strict();
export const initialDeliveryRule={revision:1,enabled:true,neighborhood:'San Martin',city:'Recife',state:'PE',deliveryFeeCents:500,minimumOrderCents:0,freeDeliveryThresholdCents:null,estimatedMinutes:45};
const inputSchema=z.object({requestKey:z.uuid(),name:z.string().trim().min(2).max(100),phone:z.string().regex(/^\d{11}$/),cep:z.string().regex(/^\d{8}$/),street:z.string().trim().min(2).max(150),number:z.string().trim().min(1).max(20),complement:z.string().max(150),neighborhood:z.string().min(2).max(100),city:z.string().min(2).max(100),state:z.string().regex(/^[A-Z]{2}$/),latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180),items:z.array(itemSchema).min(1).max(10),payment:z.enum(['CASH','PIX','CREDIT','DEBIT']),tenderedCents:cents.nullable(),note:z.string().max(1000),expectedTotalCents:cents.optional()}).strict().refine(v=>v.latitude!==0&&v.longitude!==0,{message:'Informe coordenadas controladas válidas, diferentes de zero.'});
const operationSchema=z.object({action:z.enum(['saveConfig','refreshCatalog','validate','inspect','simulate','create','preview','send','reconcile','cancelPreview','cancel']),data:z.unknown().optional(),id:z.string().min(1).max(100).optional(),approvalHash:z.string().regex(/^[a-f0-9]{64}$/).optional(),confirmation:z.string().max(150).optional()}).strict();

async function configuration(connectionId:string,tx:Parameters<typeof lockOperation>[0]=db()) {
  const row=await tx.catalogSetting.findUnique({where:{id:configKey(connectionId)}});
  return row?deliveryRuleSchema.parse(row.data):null;
}
export function validateDelivery(rule:z.infer<typeof deliveryRuleSchema>,address:{neighborhood:string;city:string;state:string}) {
  if(!rule.enabled)throw blocked('Entrega de homologação desativada.');
  if(normalize(address.neighborhood)!==normalize(rule.neighborhood)||normalize(address.city)!==normalize(rule.city)||address.state!==rule.state)throw blocked('Bairro, cidade ou UF não pertencem à regra de homologação.');
  return [{id:'cw-homologation',...rule}];
}
async function quote(input:z.infer<typeof inputSchema>,connectionId:string,tx:Parameters<typeof lockOperation>[0]=db()) {
  const rule=await configuration(connectionId,tx);if(!rule)throw blocked('Salve a regra exclusiva de homologação primeiro.');
  controlledAddressSchema.parse(input);
  const [payment,snapshot,mappings]=await Promise.all([tx.integrationPaymentMapping.findUnique({where:{connectionId_localMethod:{connectionId,localMethod:input.payment}}}),tx.integrationCatalogSnapshot.findUnique({where:{connectionId}}),tx.integrationProductMapping.findMany({where:{connectionId,variantId:{in:input.items.map(item=>item.priceId)}}})]);
  if(!snapshot||snapshot.expiresAt<=new Date())throw blocked('Catálogo vencido. Atualize antes de simular ou criar.');
  if(!payment)throw blocked('Pagamento não vinculado. Salve o vínculo antes de criar um pedido para despacho.');
  const kind={CASH:'money',PIX:'pix',CREDIT:'credit_card',DEBIT:'debit_card'}[input.payment];
  if(!paymentMethodsSchema.parse(snapshot.paymentMethods).some(method=>method.id===payment.externalMethodId&&method.kind===kind&&(payment.externalBrandId===null||method.brands.some(brand=>brand.id===payment.externalBrandId))))throw blocked('Pagamento vinculado indisponível no catálogo atual.');
  if(input.items.some(item=>!mappings.some(mapping=>mapping.variantId===item.priceId)))throw blocked('Produto não vinculado. Revise todas as variantes selecionadas.');
  const result=await prepareOrderQuote({items:input.items,fulfillment:'delivery',customer:{neighborhood:input.neighborhood}},new Date(),tx,validateDelivery(rule,input));
  if(input.expectedTotalCents!==undefined&&input.expectedTotalCents!==result.totalCents)throw blocked('O total informado diverge do cálculo do servidor.');
  if(input.payment==='CASH'&&input.tenderedCents!==null&&input.tenderedCents<result.totalCents)throw blocked('Valor em dinheiro insuficiente.');
  if(input.payment!=='CASH'&&input.tenderedCents!==null)throw blocked('Troco permitido somente para dinheiro.');
  return {...result,rule};
}

export async function homologationWorkspace() {
  await integrationAdmin();
  const status=await readIntegrationStatus();
  const feature=integrationFeatures();
  const flags={CARDAPIO_WEB_ORDER_SYNC_ENABLED:feature.CARDAPIO_WEB_ORDER_SYNC_ENABLED,CARDAPIO_WEB_QUEUE_ENABLED:feature.CARDAPIO_WEB_QUEUE_ENABLED,CARDAPIO_WEB_WEBHOOK_ENABLED:feature.CARDAPIO_WEB_WEBHOOK_ENABLED,CARDAPIO_WEB_CATALOG_SYNC_ENABLED:feature.CARDAPIO_WEB_CATALOG_SYNC_ENABLED};
  try {
    const {connection}=await homologationConnection(false);
    const [config,catalog,history]=await Promise.all([configuration(connection.id),catalogWorkspace({filter:'mapped'}),db().integrationOrder.findMany({where:{connectionId:connection.id,order:{source:HOMOLOGATION_SOURCE}},orderBy:{createdAt:'desc'},take:30,select:{id:true,orderId:true,integratorOrderId:true,externalOrderId:true,externalStatus:true,result:true,lastErrorCode:true,lastSyncedAt:true,createdAt:true,order:{select:{totalCents:true,deliveryCents:true,paymentStatus:true,status:true,events:{orderBy:[{createdAt:'asc'},{id:'asc'}],select:{id:true,status:true,previousStatus:true,eventType:true,actorType:true,actorAdminId:true,reason:true,createdAt:true,orderVersion:true}}}},jobs:{select:{id:true,eventType:true,status:true,lastErrorCode:true,attemptCount:true,requestStartedAt:true,attempts:{select:{attempt:true,httpStatus:true,durationMs:true,status:true,errorCode:true,startedAt:true,finishedAt:true,requestStartedAt:true}}}}}})]);
    const compositionCatalog=await getCatalog();
    return {available:true as const,status,flags,config,defaults:initialDeliveryRule,catalog,compositionCatalog,history:json(history)};
  }catch(error){return {available:false as const,status,flags,reason:error instanceof CardapioWebError?error.message:'Homologação indisponível. Consulte a configuração e o histórico técnico.'};}
}
export async function homologationOperation(raw:unknown) {
  const op=operationSchema.parse(raw),{actor,sessionReference}=await integrationAdmin();
  const {connection}=await homologationConnection(!['refreshCatalog','validate','reconcile','inspect'].includes(op.action));
  if(op.action==='refreshCatalog')return refreshCatalog();
  if(op.action==='validate')return integrationOperation({action:'validateMappings'});
  if(op.action==='saveConfig') {
    const config=deliveryRuleSchema.parse(op.data);
    return operationalTransaction(async tx=>{
      await lockOperation(tx);await assertIntegrationActor(actor,tx);
      const old=await configuration(connection.id,tx);
      if(config.revision!==(old?.revision??1))throw blocked('A configuração mudou. Atualize os dados.');
      const data={...config,revision:(old?.revision??0)+1};
      await tx.catalogSetting.upsert({where:{id:configKey(connection.id)},create:{id:configKey(connection.id),data:json(data)},update:{data:json(data)}});
      // Audit uses existing immutable technical history, without contact/address data.
      const {recordLog}=await import('@/server/system-logs');
      await recordLog({action:'integration.changed',entityId:connection.id,actor,details:{code:'CW_HOMOLOGATION_CONFIG_SAVED'}},tx);
      return {saved:true,config:data};
    });
  }
  if(op.action==='simulate'||op.action==='create') {
    const input=inputSchema.parse(op.data);
    if(op.action==='simulate')return {transmitted:false,...await quote(input,connection.id)};
    return operationalTransaction(async tx=>{
      await lockOperation(tx);await assertIntegrationActor(actor,tx);
      const existing=await tx.order.findUnique({where:{requestKey:input.requestKey}});
      if(existing){if(existing.source!==HOMOLOGATION_SOURCE||existing.requestHash!==hash(input))throw blocked('Identificador já usado com outros dados.');return tx.integrationOrder.findUniqueOrThrow({where:{connectionId_orderId:{connectionId:connection.id,orderId:existing.id}},select:{id:true,orderId:true}});}
      const calculated=await quote(input,connection.id,tx);
      const order=await tx.order.create({data:{token:opaque(),requestKey:input.requestKey,requestHash:hash(input),source:HOMOLOGATION_SOURCE,createdByAdminId:actor.id,status:'accepted',acceptedAt:new Date(),fulfillment:'delivery',customer:json({name:input.name,phone:input.phone,cep:input.cep,street:input.street,number:input.number,complement:input.complement,neighborhood:input.neighborhood,note:input.note}),subtotalCents:calculated.subtotalCents,deliveryCents:calculated.deliveryCents,totalCents:calculated.totalCents,estimatedMinutes:calculated.estimatedMinutes,paymentMethod:input.payment,paymentTiming:'ON_RECEIPT',paymentStatus:'PENDING',tenderedCents:input.payment==='CASH'?input.tenderedCents??calculated.totalCents:null,changeCents:input.payment==='CASH'?Math.max(0,(input.tenderedCents??calculated.totalCents)-calculated.totalCents):null,items:{create:calculated.items}}});
      const link=await tx.integrationOrder.create({data:{connectionId:connection.id,orderId:order.id,merchantReference:connection.externalStoreId!,integratorOrderId:`passira_hom_${randomUUID().replaceAll('-','')}`,deliveryContext:json({city:input.city,state:input.state,latitude:input.latitude,longitude:input.longitude})}});
      await tx.catalogSetting.create({data:{id:markerKey(link.id),data:json({connectionId:connection.id,orderId:order.id,configHash:hash(calculated.rule),ruleSnapshot:calculated.rule})}});
      await tx.orderEvent.create({data:{orderId:order.id,status:'accepted',eventType:'HOMOLOGATION_CREATED',actorType:'ADMIN',actorAdminId:actor.id,source:HOMOLOGATION_SOURCE,orderVersion:1}});
      return {id:link.id,orderId:order.id,transmitted:false};
    });
  }
  if(!op.id)throw blocked('Selecione o identificador exato do pedido.');
  const link=await db().integrationOrder.findFirst({where:{id:op.id,connectionId:connection.id,order:{source:HOMOLOGATION_SOURCE}},include:{order:true}});
  if(!link)throw blocked('Pedido de homologação não encontrado nesta conexão.');
  if(op.action==='inspect'){
    const jobs=await db().integrationJob.findMany({where:{integrationOrderId:link.id},select:{eventType:true,status:true,attemptCount:true,requestStartedAt:true}});
    const checks:{label:string;passed:boolean;message:string}[]=[];
    checks.push({label:'Envio anterior',passed:!link.externalOrderId&&!jobs.some(job=>job.eventType==='CREATE'),message:link.externalOrderId?'Já existe identificador externo.':jobs.some(job=>job.eventType==='CREATE')?'Existe tentativa registrada. Consulte e reconcilie.':'Nenhum CREATE registrado neste pedido.'});
    checks.push({label:'Pagamento',passed:link.order.paymentStatus==='PENDING',message:`Método ${link.order.paymentMethod||'não definido'}, estado ${link.order.paymentStatus}.`});
    try{await buildExternalOrder(link.id);checks.push({label:'Payload e vínculos',passed:true,message:'Estrutura, snapshot, preços, pagamentos e totais compatíveis.'});}catch(error){checks.push({label:'Payload e vínculos',passed:false,message:error instanceof CardapioWebError?error.message:'Não foi possível validar o payload.'});}
    const rule=await configuration(connection.id);
    try{if(!rule)throw blocked('Regra de entrega não configurada.');const context=link.deliveryContext as {city?:string;state?:string}|null;const customer=link.order.customer as {neighborhood?:string};validateDelivery(rule,{neighborhood:customer.neighborhood||'',city:context?.city||'',state:context?.state||''});checks.push({label:'Região de entrega',passed:true,message:'Bairro, município e UF correspondem à regra privada. CEP e ponto exato ainda exigem simulação final.'});}catch(error){checks.push({label:'Região de entrega',passed:false,message:error instanceof CardapioWebError?error.message:'Endereço exige revisão.'});}
    return {id:link.id,orderId:link.orderId,integratorOrderId:link.integratorOrderId,environment:'sandbox',merchantId:connection.externalStoreId,totalCents:link.order.totalCents,deliveryCents:link.order.deliveryCents,source:link.order.source,paymentMethod:link.order.paymentMethod,paymentStatus:link.order.paymentStatus,result:link.result,externalOrderId:link.externalOrderId,jobs,checks,requiresFinalPreview:true,transmitted:false};
  }
  if(op.action==='reconcile') {
    // Recover this exact interrupted transmission while the general worker stays off.
    await operationalTransaction(async tx=>{
      await lockOperation(tx);
      const expired=await tx.integrationJob.findMany({where:{integrationOrderId:link.id,status:'PROCESSING',leaseExpiresAt:{lte:new Date()}}});
      for(const job of expired){
        await tx.integrationJob.update({where:{id:job.id},data:{status:'UNKNOWN',lastErrorCode:'CW_SEND_UNCERTAIN',claimedBy:null,leaseExpiresAt:null}});
        await tx.integrationJobAttempt.updateMany({where:{jobId:job.id,finishedAt:null},data:{status:'UNKNOWN',errorCode:'CW_WORKER_INTERRUPTED',finishedAt:new Date()}});
        await tx.integrationOrder.update({where:{id:link.id},data:{result:'UNKNOWN',lastErrorCode:'CW_SEND_UNCERTAIN'}});
      }
    });
    const result=await reconcileOrder(link.id);
    if(result.matched&&result.status==='canceled')await db().integrationJob.updateMany({where:{integrationOrderId:link.id,eventType:'CANCEL',status:'UNKNOWN'},data:{status:'CONFIRMED',completedAt:new Date(),lastErrorCode:null}});
    return result;
  }
  const eventType=op.action==='cancel'||op.action==='cancelPreview'?'CANCEL' as const:'CREATE' as const;
  const reason=eventType==='CANCEL'?z.object({reason:z.string().trim().min(5).max(300)}).strict().parse(op.data).reason:null;
  if(eventType==='CANCEL'&&(!link.externalOrderId||link.order.status==='cancelled'||['completed'].includes(link.order.status)))throw blocked('Pedido inelegível para cancelamento supervisionado.');
  const payload=eventType==='CREATE'?await buildExternalOrder(link.id):{cancellation_reason:reason};
  const payloadHash=hash(payload);
  if(op.action==='preview'||op.action==='cancelPreview') {
    if(eventType==='CREATE'&&(link.externalOrderId||await db().integrationJob.count({where:{integrationOrderId:link.id,eventType:'CREATE'}})))throw blocked('Pedido já transmitido ou com tentativa registrada. Reconcilie antes de qualquer nova operação.');
    // External address lookup happens before taking the database transaction lock.
    const address='delivery_address'in payload?payload.delivery_address:undefined;
    const addressVerification=eventType==='CREATE'&&address?{...await verifyControlledAddress({...address,cep:address.postal_code,...address.coordinates}),payloadAddressHash:hash(address)}:null;
    await operationalTransaction(async tx=>{
      await lockOperation(tx);await assertIntegrationActor(actor,tx);
      const marker=await tx.catalogSetting.findUniqueOrThrow({where:{id:markerKey(link.id)}});
      const bindings=eventType==='CREATE'?await bindingFingerprint(tx,connection.id):null;
      await tx.catalogSetting.update({where:{id:marker.id},data:{data:json({...marker.data as object,bindings,addressVerification,actorId:actor.id,session:hash(sessionReference),eventType,orderVersion:link.order.version,payloadHash,expiresAt:new Date(Date.now()+300000).toISOString()})}});
    });
    // Contact information stays on the authorized form; previews and logs are redacted.
    const sanitized=eventType==='CREATE'?{...payload,customer:{name:'Cliente Teste Passira',phone:'[telefone controlado]'},delivery_address:{...('delivery_address'in payload?payload.delivery_address:{}),street:'[endereço controlado]',number:'[número controlado]',postal_code:'[CEP controlado]',complement:'[complemento controlado]',coordinates:'[coordenadas controladas]'}}:payload;
    return {id:link.id,orderId:link.orderId,payload:sanitized,approvalHash:payloadHash,expiresInSeconds:300,transmitted:false};
  }
  if(!op.approvalHash||op.confirmation!==`CONFIRMAR ${link.orderId}`)throw blocked('Confirme explicitamente o payload e o ID do pedido selecionado.');
  const approval={actor,sessionReference,hash:op.approvalHash,eventType};
  const job=await operationalTransaction(async tx=>{
    await lockOperation(tx);await verifyDispatch(tx,link.id,approval,payload);
    if(await tx.integrationJob.findUnique({where:{idempotencyKey:`${link.id}:${eventType}`}}))throw blocked('Uma tentativa já existe. Consulte o histórico e reconcilie; não repita o envio.');
    if(eventType==='CREATE'&&link.externalOrderId)throw blocked('Pedido já possui identificador externo.');
    const owner=opaque(),now=new Date();
    const job=await tx.integrationJob.create({data:{connectionId:connection.id,integrationOrderId:link.id,eventType,idempotencyKey:`${link.id}:${eventType}`,status:'PROCESSING',claimedBy:owner,claimedAt:now,leaseExpiresAt:new Date(now.getTime()+120000),attemptCount:1,maxAttempts:1}});
    await tx.integrationJobAttempt.create({data:{jobId:job.id,attempt:1,status:'PROCESSING'}});
    await tx.integrationOrder.update({where:{id:link.id},data:{result:'PROCESSING'}});
    await tx.orderEvent.create({data:{orderId:link.orderId,status:link.order.status,eventType:`HOMOLOGATION_${eventType}_APPROVED`,actorType:'ADMIN',actorAdminId:actor.id,source:HOMOLOGATION_SOURCE,metadata:{jobId:job.id,payloadHash,eventType}}});
    return {...job,claimedBy:owner};
  });
  await processIntegrationJob(job,{approval,payload});
  return db().integrationOrder.findUniqueOrThrow({where:{id:link.id},select:{id:true,orderId:true,result:true,externalOrderId:true,externalStatus:true,lastErrorCode:true}});
}
