import { db } from '@/server/db';
import { operationalTransaction } from '@/server/transaction';
import { integrationFeatures } from '../features';
import { getCardapioWebConfig } from '../config';
import { opaque } from '../crypto';
import { businessGet } from '../business';
import { orderDetailSchema } from '../orders/contracts';
import { applyExternalStatus } from '../orders/status-sync';
import { retryAt } from '../queue/retry-policy';
import { safeIntegrationError } from '../errors';

export async function processWebhooksBatch(limit=10) {
  if(process.env.CARDAPIO_WEB_ENABLED!=='true'||!integrationFeatures().CARDAPIO_WEB_WEBHOOK_ENABLED)return {processed:0};
  const config=getCardapioWebConfig(),owner=opaque();let processed=0;
  const rows=await db().integrationWebhookEvent.findMany({where:{connection:{environment:config.environment,clientId:config.clientId,enabled:true},availableAt:{lte:new Date()},OR:[{status:'PENDING'},{status:'PROCESSING',leaseExpiresAt:{lte:new Date()}}]},orderBy:[{receivedAt:'asc'},{id:'asc'}],take:Math.min(20,limit)});
  for(const event of rows){
    const claimed=await db().integrationWebhookEvent.updateMany({where:{id:event.id,status:event.status,claimedBy:event.claimedBy},data:{status:'PROCESSING',claimedBy:owner,leaseExpiresAt:new Date(Date.now()+120000),attemptCount:{increment:1}}});
    if(!claimed.count)continue;
    try{
      let link=await db().integrationOrder.findUnique({where:{connectionId_externalOrderId:{connectionId:event.connectionId,externalOrderId:event.externalOrderId}}});
      let reason:string|undefined;
      if(!link){
        const detail=orderDetailSchema.safeParse(await businessGet(`/api/partner/v1/orders/${encodeURIComponent(event.externalOrderId)}`,'orders'));
        if(detail.success&&detail.data.merchant_id===event.merchantId&&detail.data.id===event.externalOrderId&&detail.data.external_order_id){
          const candidate=await db().integrationOrder.findUnique({where:{integratorOrderId:detail.data.external_order_id}});
          if(candidate?.connectionId===event.connectionId&&(!candidate.externalOrderId||candidate.externalOrderId===event.externalOrderId)){
            link=await db().integrationOrder.update({where:{id:candidate.id},data:{externalOrderId:event.externalOrderId}});
            reason=detail.data.cancellation_reason||undefined;
          }
        }
      }
      if(!link){await db().integrationWebhookEvent.updateMany({where:{id:event.id,claimedBy:owner},data:{status:'UNRELATED',processedAt:new Date(),claimedBy:null,leaseExpiresAt:null}});processed++;continue;}
      await operationalTransaction(async tx=>{
        const active=await tx.integrationWebhookEvent.findFirst({where:{id:event.id,status:'PROCESSING',claimedBy:owner}});
        if(!active)return;
        await applyExternalStatus({integrationOrderId:link!.id,status:event.externalStatus,occurredAt:event.occurredAt,eventId:event.eventId,reason,origin:'CARDAPIO_WEB'},tx);
        await tx.integrationWebhookEvent.update({where:{id:event.id},data:{status:'PROCESSED',processedAt:new Date(),claimedBy:null,leaseExpiresAt:null,lastErrorCode:null}});
        await tx.integrationJob.updateMany({where:{integrationOrderId:link!.id,eventType:'CREATE',status:'UNKNOWN'},data:{status:'CONFIRMED',completedAt:new Date(),lastErrorCode:null}});
      });processed++;
    }catch(error){const safe=safeIntegrationError(error);await db().integrationWebhookEvent.updateMany({where:{id:event.id,claimedBy:owner},data:{status:event.attemptCount+1>=5?'FAILED':'PENDING',lastErrorCode:safe.code,claimedBy:null,leaseExpiresAt:null,availableAt:retryAt(event.attemptCount+1,safe.retryAfterSeconds||0)}});}
  }
  return {processed};
}
