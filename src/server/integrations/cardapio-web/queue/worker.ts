import { createHash } from 'node:crypto';
import { db } from '@/server/db';
import { operationalTransaction } from '@/server/transaction';
import { integrationFeatures,orderSyncConfigured } from '../features';
import { activeBusinessConnection } from '../business';
import { getValidAccessToken } from '../token-service';
import { cardapioWebRequest } from '../client';
import { opaque } from '../crypto';
import { safeIntegrationError,CardapioWebError } from '../errors';
import { buildExternalOrder } from '../orders/order-mapper';
import { createdOrderSchema } from '../orders/contracts';
import { retryAt } from './retry-policy';
import { HOMOLOGATION_SOURCE,verifyDispatch,type DispatchApproval } from '../homologation/guard';

export async function recoverExpiredJobs(now=new Date()) {
  if(!orderSyncConfigured())return 0;
  const rows=await db().integrationJob.findMany({where:{integrationOrder:{order:{source:{not:HOMOLOGATION_SOURCE}}},status:'PROCESSING',leaseExpiresAt:{lte:now},connection:{environment:process.env.CARDAPIO_WEB_ENVIRONMENT||'sandbox'}},take:100});
  let count=0;
  for(const row of rows)await operationalTransaction(async tx=>{
    const status=row.requestStartedAt?'UNKNOWN':row.attemptCount>=row.maxAttempts?'FAILED':'RETRY_SCHEDULED';
    const changed=await tx.integrationJob.updateMany({where:{id:row.id,status:'PROCESSING',claimedBy:row.claimedBy,leaseExpiresAt:{lte:now}},data:{status,lastErrorCode:row.requestStartedAt?'CW_SEND_UNCERTAIN':'CW_WORKER_INTERRUPTED',claimedBy:null,leaseExpiresAt:null,availableAt:retryAt(row.attemptCount,0,now)}});
    if(changed.count){count++;await tx.integrationOrder.update({where:{id:row.integrationOrderId},data:{result:status,lastErrorCode:row.requestStartedAt?'CW_SEND_UNCERTAIN':'CW_WORKER_INTERRUPTED'}});await tx.integrationJobAttempt.updateMany({where:{jobId:row.id,attempt:row.attemptCount,finishedAt:null},data:{status,errorCode:'CW_WORKER_INTERRUPTED',finishedAt:now}});}
  });
  return count;
}
export async function claimIntegrationJob(workerId:string,now=new Date()) {
  if(!orderSyncConfigured())return null;
  if(!/^[A-Za-z0-9_-]{16,100}$/.test(workerId))throw new Error('INVALID_WORKER_ID');
  const {connection}=await activeBusinessConnection('orders');
  if(connection.syncPaused)return null;
  return operationalTransaction(async tx=>{
    const row=await tx.integrationJob.findFirst({where:{connectionId:connection.id,integrationOrder:{order:{source:{not:HOMOLOGATION_SOURCE}}},status:{in:['PENDING','RETRY_SCHEDULED']},availableAt:{lte:now}},orderBy:[{availableAt:'asc'},{id:'asc'}]});
    if(!row)return null;
    if(row.attemptCount>=row.maxAttempts){await tx.integrationJob.update({where:{id:row.id},data:{status:'FAILED',lastErrorCode:'CW_ATTEMPTS_EXHAUSTED'}});return null;}
    const changed=await tx.integrationJob.updateMany({where:{id:row.id,status:row.status,attemptCount:row.attemptCount},data:{status:'PROCESSING',claimedAt:now,claimedBy:workerId,leaseExpiresAt:new Date(now.getTime()+120000),requestStartedAt:null,attemptCount:{increment:1}}});
    if(!changed.count)return null;
    await tx.integrationOrder.update({where:{id:row.integrationOrderId},data:{result:'PROCESSING'}});
    await tx.integrationJobAttempt.create({data:{jobId:row.id,attempt:row.attemptCount+1,status:'PROCESSING',startedAt:now}});
    return {...row,attemptCount:row.attemptCount+1,claimedBy:workerId};
  });
}
export async function processIntegrationJob(job:NonNullable<Awaited<ReturnType<typeof claimIntegrationJob>>>,supervised?:{approval:DispatchApproval;payload:unknown}) {
  let transmitted=false,httpStatus:number|undefined,transmissionStarted:number|undefined;
  const start=Date.now();
  const finish=async(status:string,errorCode:string|null=null,retryAfter=0,external?:{id:string;status:string;updatedAt:Date})=>operationalTransaction(async tx=>{
    const changed=await tx.integrationJob.updateMany({where:{id:job.id,status:'PROCESSING',claimedBy:job.claimedBy},data:{status,lastErrorCode:errorCode,claimedBy:null,leaseExpiresAt:null,completedAt:['SENT','CONFIRMED','CANCELLED','FAILED'].includes(status)?new Date():null,availableAt:retryAt(job.attemptCount,retryAfter)}});
    if(!changed.count)return;
    const current=await tx.integrationOrder.findUniqueOrThrow({where:{id:job.integrationOrderId},include:{order:{select:{status:true}}}});
    const cancelledDuringSend=job.eventType==='CREATE'&&external&&current.order.status==='cancelled';
    const newerExternal=current.externalUpdatedAt&&external&&current.externalUpdatedAt>external.updatedAt;
    await tx.integrationOrder.update({where:{id:job.integrationOrderId},data:{result:cancelledDuringSend?'REQUIRES_REVIEW':newerExternal?current.result:status,lastErrorCode:cancelledDuringSend?'CW_LOCAL_CANCEL_RECONCILE':errorCode,...(external&&!newerExternal?{externalOrderId:external.id,externalStatus:external.status,externalUpdatedAt:external.updatedAt,lastSyncedAt:new Date()}: {})}});
    await tx.integrationJobAttempt.update({where:{jobId_attempt:{jobId:job.id,attempt:job.attemptCount}},data:{status,errorCode,httpStatus,durationMs:transmissionStarted?Date.now()-transmissionStarted:null,finishedAt:new Date()}});
  });
  try{
    const {config,connection}=await activeBusinessConnection('orders');
    const link=await db().integrationOrder.findUniqueOrThrow({where:{id:job.integrationOrderId},include:{order:true}});
    if(!supervised&&link.order.source===HOMOLOGATION_SOURCE){await finish('REQUIRES_REVIEW','CW_SUPERVISED_ONLY');return;}
    if(connection.id!==job.connectionId||link.merchantReference!==connection.externalStoreId||!supervised&&(connection.syncPaused||!orderSyncConfigured())){await finish('RETRY_SCHEDULED','CW_SYNC_PAUSED');return;}
    if(job.eventType==='CREATE'&&link.externalOrderId){await finish('SENT');return;}
    if(job.eventType==='CREATE'&&link.order.status==='cancelled'){await finish('CANCELLED');return;}
    const payload=job.eventType==='CREATE'?await buildExternalOrder(link.id):supervised?.payload||null;
    if(job.eventType!=='CREATE'&&(job.eventType!=='CANCEL'||!link.externalOrderId||!supervised&&link.order.status!=='cancelled'))throw new CardapioWebError('CW_OPERATION_INELIGIBLE',409,'Operação precisa de revisão administrativa.');
    const token=await getValidAccessToken();
    const marked=await operationalTransaction(async tx=>{
      const current=await tx.integrationConnection.findUniqueOrThrow({where:{id:connection.id}});
      const currentOrder=await tx.order.findUniqueOrThrow({where:{id:link.orderId}});
      if(supervised)await verifyDispatch(tx,link.id,supervised.approval,payload);
      if(!current.enabled||!supervised&&current.syncPaused||current.externalStoreId!==link.merchantReference||job.eventType==='CREATE'&&currentOrder.status==='cancelled')return false;
      const result=await tx.integrationJob.updateMany({where:{id:job.id,status:'PROCESSING',claimedBy:job.claimedBy,leaseExpiresAt:{gt:new Date()}},data:{requestStartedAt:new Date(),leaseExpiresAt:new Date(Date.now()+120000)}});
      if(result.count&&payload)await tx.integrationOrder.update({where:{id:link.id},data:{requestHash:createHash('sha256').update(JSON.stringify(payload)).digest('hex')}});
      if(result.count)await tx.integrationJobAttempt.update({where:{jobId_attempt:{jobId:job.id,attempt:job.attemptCount}},data:{requestStartedAt:new Date()}});
      return Boolean(result.count);
    });
    if(!marked){await finish('CANCELLED','CW_SEND_INTERRUPTED');return;}
    transmitted=true;
    transmissionStarted=Date.now();
    const response=await cardapioWebRequest({...config,timeoutMs:Math.min(config.timeoutMs,10000)},job.eventType==='CREATE'?'/api/partner/v1/orders':`/api/partner/v1/orders/${encodeURIComponent(link.externalOrderId!)}/cancel`,{token,method:'POST',expectedStatus:job.eventType==='CREATE'?201:204,json:payload||{...(link.order.cancellationReason?{cancellation_reason:link.order.cancellationReason}:{})}});
    if(job.eventType==='CANCEL'){httpStatus=204;await finish('CANCELLED',null,0,{id:link.externalOrderId!,status:'canceled',updatedAt:new Date()});return;}
    const created=createdOrderSchema.safeParse(response);
    if(!created.success)throw new CardapioWebError('CW_INVALID_CREATE_RESPONSE',502,'A resposta de criação não pôde ser confirmada.');
    httpStatus=201;await finish('SENT',null,0,{id:created.data.id,status:created.data.status,updatedAt:new Date(created.data.updated_at)});
  }catch(error){
    const safe=safeIntegrationError(error),match=/HTTP_(\d+)$/.exec(safe.code);httpStatus=match?Number(match[1]):undefined;
    if(httpStatus===401){try{await getValidAccessToken(true);}catch{await finish('REQUIRES_REVIEW','CW_REAUTH_REQUIRED');return;}}
    const knownRejected=httpStatus!==undefined&&[400,401,403,404,409,415,422,429].includes(httpStatus);
    const status=transmitted&&!knownRejected?'UNKNOWN':httpStatus===429||httpStatus===401?job.attemptCount<job.maxAttempts?'RETRY_SCHEDULED':'FAILED':!transmitted&&safe.status>=500?job.attemptCount<job.maxAttempts?'RETRY_SCHEDULED':'FAILED':'REQUIRES_REVIEW';
    await finish(status,status==='UNKNOWN'?'CW_SEND_UNCERTAIN':safe.code,safe.retryAfterSeconds||0);
  }
}
export async function runIntegrationWorker(limit?:number) {
  if(!orderSyncConfigured())return {processed:0,enabled:false};
  const features=integrationFeatures(),count=Math.min(limit||features.CARDAPIO_WEB_QUEUE_BATCH_SIZE,features.CARDAPIO_WEB_QUEUE_BATCH_SIZE),owner=opaque(),deadline=Date.now()+40000;
  await recoverExpiredJobs();let processed=0;
  while(processed<count&&Date.now()<deadline){const job=await claimIntegrationJob(owner);if(!job)break;await processIntegrationJob(job);processed++;}
  return {processed,enabled:true};
}
