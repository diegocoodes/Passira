import { z } from 'zod';
import {recordLog} from '@/server/system-logs';
import { db } from '@/server/db';
import { operationalTransaction } from '@/server/transaction';
import { json } from '@/server/catalog';
import { integrationAdmin,assertIntegrationActor,connectionWhere } from '../connection-service';
import { getCardapioWebConfig } from '../config';
import { activeBusinessConnection } from '../business';
import { integrationFeatures } from '../features';
import { CardapioWebError } from '../errors';
import { syncSettingsSchema,deliveryContextSchema } from '@/lib/cardapio-web-contracts';
import { buildExternalOrder } from '../orders/order-mapper';
import { reconcileOrder } from '../orders/reconciliation';
import { refreshCatalog,catalogWorkspace } from '../catalog/catalog-service';
import { saveMapping } from '../catalog/mapping-service';

const query=z.object({section:z.enum(['overview','products','payments','orders','queue','webhooks','settings']).default('overview'),page:z.coerce.number().int().min(1).max(10000).default(1),q:z.string().max(100).default(''),filter:z.string().max(40).default(''),category:z.string().max(100).default('')});
export async function integrationWorkspace(input:unknown={}) {
  await integrationAdmin();const f=query.parse(input),features=integrationFeatures();
  let config;
  try{config=getCardapioWebConfig();}catch{return {available:false,reason:'Integração desativada ou não configurada. Consulte a conexão e configure o servidor.',section:f.section};}
  const connection=await db().integrationConnection.findUnique({where:connectionWhere(config)});
  if(!connection)return {available:false,reason:'Conecte o estabelecimento antes de configurar a sincronização.',section:f.section};
  if(f.section==='products'||f.section==='payments')return {available:true,section:f.section,catalog:await catalogWorkspace(f)};
  const where={connectionId:connection.id};
  const [orders,jobs,lastWebhook,attempts,snapshot,products]=await Promise.all([
    db().integrationOrder.groupBy({by:['result'],where,_count:{_all:true}}),db().integrationJob.groupBy({by:['status'],where,_count:{_all:true}}),
    db().integrationWebhookEvent.findFirst({where,orderBy:{receivedAt:'desc'},select:{receivedAt:true}}),
    db().integrationJobAttempt.aggregate({where:{job:{connectionId:connection.id},requestStartedAt:{not:null}},_avg:{durationMs:true},_count:{_all:true}}),
    db().integrationCatalogSnapshot.findUnique({where:{connectionId:connection.id},select:{fetchedAt:true}}),db().integrationProductMapping.count({where}),
  ]);
  const successes=await db().integrationJobAttempt.count({where:{job:{connectionId:connection.id},requestStartedAt:{not:null},status:{in:['SENT','CONFIRMED','CANCELLED']}}});
  const data={available:true,section:f.section,environment:config.environment,storeName:connection.externalStoreName,settings:{revision:connection.version,paused:connection.syncPaused,statusSyncEnabled:connection.statusSyncEnabled,channels:connection.syncChannels},gates:{orders:features.CARDAPIO_WEB_ORDER_SYNC_ENABLED,queue:features.CARDAPIO_WEB_QUEUE_ENABLED,catalog:features.CARDAPIO_WEB_CATALOG_SYNC_ENABLED,webhooks:features.CARDAPIO_WEB_WEBHOOK_ENABLED},metrics:{orders:Object.fromEntries(orders.map(r=>[r.result,r._count._all])),jobs:Object.fromEntries(jobs.map(r=>[r.status,r._count._all])),lastWebhook:lastWebhook?.receivedAt.toISOString()||null,lastCatalogSync:snapshot?.fetchedAt.toISOString()||null,mappedProducts:products,totalLocalVariants:await db().variant.count({where:{product:{deletedAt:null}}}),successRate:attempts._count._all?successes/attempts._count._all:null,averageCommunicationMs:attempts._avg.durationMs}};
  if(f.section==='orders'||f.section==='queue'){
    const filter=f.filter?z.enum(['PENDING','PROCESSING','SENT','CONFIRMED','FAILED','RETRY_SCHEDULED','UNKNOWN','CANCELLED','REQUIRES_REVIEW']).parse(f.filter):undefined;
    const rowsWhere={...where,...(filter?{result:filter}:{}),...(f.q&&/^\d+$/.test(f.q)?{orderId:Number(f.q)}:{})};
    const [total,rows]=await Promise.all([db().integrationOrder.count({where:rowsWhere}),db().integrationOrder.findMany({where:rowsWhere,orderBy:{createdAt:'desc'},skip:(f.page-1)*20,take:20,select:{id:true,orderId:true,integratorOrderId:true,externalOrderId:true,externalStatus:true,result:true,lastErrorCode:true,lastSyncedAt:true,createdAt:true,jobs:{orderBy:{createdAt:'desc'},take:5,select:{id:true,eventType:true,status:true,attemptCount:true,maxAttempts:true,availableAt:true,lastErrorCode:true,attempts:{orderBy:{attempt:'desc'},take:5,select:{attempt:true,status:true,errorCode:true,httpStatus:true,durationMs:true,finishedAt:true}}}}}})]);
    return {...data,total,entries:rows.map(r=>({...r,createdAt:r.createdAt.toISOString(),lastSyncedAt:r.lastSyncedAt?.toISOString()||null,jobs:r.jobs.map(j=>({...j,availableAt:j.availableAt.toISOString(),attempts:j.attempts.map(a=>({...a,finishedAt:a.finishedAt?.toISOString()||null}))}))}))};
  }
  if(f.section==='webhooks'){
    const [total,entries]=await Promise.all([db().integrationWebhookEvent.count({where}),db().integrationWebhookEvent.findMany({where,orderBy:{receivedAt:'desc'},skip:(f.page-1)*20,take:20,select:{id:true,eventId:true,eventType:true,externalOrderId:true,externalStatus:true,status:true,occurredAt:true,receivedAt:true,lastErrorCode:true}})]);
    return {...data,total,events:entries.map(e=>({...e,occurredAt:e.occurredAt.toISOString(),receivedAt:e.receivedAt.toISOString()}))};
  }
  return data;
}
export async function integrationOperation(input:unknown) {
  const {actor}=await integrationAdmin();
  const audit=async(client:Parameters<typeof recordLog>[1],code:string,entityId=connectionId)=>recordLog({action:'integration.changed',actor,entityId,details:{code}},client);
  let connectionId='';
  const command=z.object({action:z.enum(['refreshCatalog','saveMapping','validateMappings','settings','deliveryContext','reconcile','retry','cancelExternal','retryWebhook']),id:z.string().max(100).optional(),data:z.unknown().optional()}).parse(input);
  if(command.action==='refreshCatalog')return refreshCatalog();
  if(command.action==='saveMapping')return saveMapping(command.data);
  const {connection}=await activeBusinessConnection('orders');connectionId=connection.id;
  if(command.action==='settings'){
    const settings=syncSettingsSchema.parse(command.data);
    return operationalTransaction(async tx=>{await assertIntegrationActor(actor,tx);const changed=await tx.integrationConnection.updateMany({where:{id:connection.id,version:settings.revision,OR:[{leaseUntil:null},{leaseUntil:{lte:new Date()}}]},data:{syncPaused:settings.paused,...(!settings.paused&&connection.syncPaused?{syncActivatedAt:new Date()}:{}),syncChannels:settings.channels,statusSyncEnabled:settings.statusSyncEnabled,version:{increment:1}}});if(!changed.count)throw new CardapioWebError('CW_SETTINGS_CHANGED',409,'As configurações mudaram ou há operação em andamento. Atualize a página.');await audit(tx,'CW_POLICY_SAVED');return {saved:true};});
  }
  if(command.action==='validateMappings'){
    const workspace=await catalogWorkspace({});
    const samples=await db().integrationOrder.findMany({where:{connectionId:connection.id,result:'REQUIRES_REVIEW',order:{status:{not:'cancelled'}}},take:50,select:{id:true,orderId:true}});
    const results=[];
    for(const sample of samples){try{await buildExternalOrder(sample.id);results.push({orderId:sample.orderId,valid:true});}catch(error){results.push({orderId:sample.orderId,valid:false,code:error instanceof CardapioWebError?error.code:'CW_VALIDATION_FAILED'});}}
    return {validated:true,totalVariants:workspace.total,reviewedOrders:results};
  }
  if(command.action==='retryWebhook'){
    if(!command.id)throw new CardapioWebError('CW_ID_REQUIRED',400,'Informe o evento.');
    return operationalTransaction(async tx=>{await assertIntegrationActor(actor,tx);const changed=await tx.integrationWebhookEvent.updateMany({where:{id:command.id,connectionId:connection.id,status:{in:['FAILED','UNRELATED']}},data:{status:'PENDING',availableAt:new Date(),attemptCount:0,lastErrorCode:null}});
    if(!changed.count)throw new CardapioWebError('CW_EVENT_INELIGIBLE',409,'Evento não elegível para reprocessamento.');await audit(tx,'CW_WEBHOOK_RETRY_REQUESTED',command.id);return {scheduled:true};});
  }
  const link=await db().integrationOrder.findFirst({where:{id:command.id,connectionId:connection.id},include:{jobs:true,order:{select:{status:true,source:true}}}});
  if(!link)throw new CardapioWebError('CW_ORDER_NOT_FOUND',404,'Pedido integrado não encontrado neste ambiente.');
  if(command.action==='reconcile')return reconcileOrder(link.id);
  if(link.order.source==='CW_HOMOLOGATION')throw new CardapioWebError('CW_SUPERVISED_ONLY',409,'Use exclusivamente a seção Homologação para este pedido.');
  if(command.action==='deliveryContext'){
    if(link.externalOrderId||link.jobs.some(j=>['UNKNOWN','PROCESSING','SENT','CONFIRMED'].includes(j.status)))throw new CardapioWebError('CW_ORDER_LOCKED',409,'Os dados não podem mudar durante ou após um envio.');
    return operationalTransaction(async tx=>{
      await assertIntegrationActor(actor,tx);
      await tx.integrationOrder.update({where:{id:link.id},data:{updatedAt:new Date()}});
      const current=await tx.integrationOrder.findUniqueOrThrow({where:{id:link.id},include:{jobs:true}});
      if(current.externalOrderId||current.jobs.some(j=>['UNKNOWN','PROCESSING','SENT','CONFIRMED'].includes(j.status)))throw new CardapioWebError('CW_ORDER_LOCKED',409,'Os dados não podem mudar durante ou após um envio.');
      await tx.integrationOrder.update({where:{id:link.id},data:{deliveryContext:json(deliveryContextSchema.parse(command.data))}});
      await audit(tx,'CW_DELIVERY_REVIEWED',link.id);return {saved:true};
    });
  }
  return operationalTransaction(async tx=>{
    await assertIntegrationActor(actor,tx);
    await tx.integrationOrder.update({where:{id:link.id},data:{updatedAt:new Date()}});
    const current=await tx.integrationOrder.findUniqueOrThrow({where:{id:link.id},include:{jobs:true,order:{select:{status:true}}}});
    if(command.action==='cancelExternal'){
      if(current.order.status!=='cancelled'||!current.externalOrderId)throw new CardapioWebError('CW_CANCEL_INELIGIBLE',409,'Cancele o pedido local e reconcilie o identificador externo antes de solicitar o cancelamento.');
      const key=`${link.id}:CANCEL`;
      await tx.integrationJob.upsert({where:{idempotencyKey:key},create:{connectionId:connection.id,integrationOrderId:link.id,eventType:'CANCEL',idempotencyKey:key},update:{}});await audit(tx,'CW_EXTERNAL_CANCEL_REQUESTED',link.id);return {scheduled:true};
    }
    const job=current.jobs.find(j=>j.eventType==='CREATE');
    if(!job||current.externalOrderId||current.order.status==='cancelled'||!['FAILED','REQUIRES_REVIEW'].includes(job.status)||job.lastErrorCode==='CW_SEND_UNCERTAIN')throw new CardapioWebError('CW_RETRY_UNSAFE',409,'Este pedido não pode ser reenviado. Reconcilie resultados desconhecidos.');
    if(job.attemptCount>=job.maxAttempts)throw new CardapioWebError('CW_ATTEMPTS_EXHAUSTED',409,'O limite de tentativas foi atingido. Use o procedimento de contingência.');
    await tx.integrationJob.update({where:{id:job.id},data:{status:'PENDING',availableAt:new Date(),lastErrorCode:null}});
    await tx.integrationOrder.update({where:{id:link.id},data:{result:'PENDING',lastErrorCode:null}});await audit(tx,'CW_RETRY_REQUESTED',link.id);return {scheduled:true};
  });
}
