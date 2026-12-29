import { db } from '@/server/db';
import { businessGet,activeBusinessConnection } from '../business';
import { CardapioWebError } from '../errors';
import { orderDetailSchema,pollingSchema } from './contracts';
import { applyExternalStatus } from './status-sync';

export async function reconcileOrder(integrationOrderId:string) {
  const {connection}=await activeBusinessConnection('orders');
  const link=await db().integrationOrder.findFirst({where:{id:integrationOrderId,connectionId:connection.id}});
  if(!link)throw new CardapioWebError('CW_ORDER_NOT_FOUND',404,'Vínculo de pedido não encontrado neste ambiente.');
  if(link.externalOrderId){
    const detail=orderDetailSchema.safeParse(await businessGet(`/api/partner/v1/orders/${encodeURIComponent(link.externalOrderId)}`,'orders'));
    if(!detail.success||detail.data.id!==link.externalOrderId||detail.data.merchant_id!==link.merchantReference||detail.data.external_order_id!==link.integratorOrderId)throw new CardapioWebError('CW_RECONCILIATION_MISMATCH',409,'O pedido externo não corresponde ao vínculo local.');
    await applyExternalStatus({integrationOrderId:link.id,status:detail.data.status,occurredAt:new Date(detail.data.updated_at),reason:detail.data.cancellation_reason||undefined,origin:'RECONCILIATION'});
    return {matched:true,status:detail.data.status};
  }
  // Polling has no external-id filter and returns only IDs. Inspect a bounded
  // set of details and require exact integrator reference AND merchant identity.
  if(Date.now()-link.createdAt.getTime()>23*3600000)return {matched:false,requiresReview:true};
  const since=new Date(Math.max(Date.now()-23*3600000,link.createdAt.getTime()-60000)).toISOString();
  const polled=pollingSchema.safeParse(await businessGet(`/api/partner/v1/orders?${new URLSearchParams({updated_since:since})}`,'orders'));
  if(!polled.success)throw new CardapioWebError('CW_INVALID_POLLING_RESPONSE',502,'Resposta de reconciliação inválida.');
  for(const candidate of polled.data.slice(0,20)){
    const parsed=orderDetailSchema.safeParse(await businessGet(`/api/partner/v1/orders/${encodeURIComponent(candidate.id)}`,'orders'));
    if(!parsed.success)continue;
    if(parsed.data.id===candidate.id&&parsed.data.external_order_id===link.integratorOrderId&&parsed.data.merchant_id===link.merchantReference){
      await db().integrationOrder.update({where:{id:link.id},data:{externalOrderId:parsed.data.id}});
      await applyExternalStatus({integrationOrderId:link.id,status:parsed.data.status,occurredAt:new Date(parsed.data.updated_at),reason:parsed.data.cancellation_reason||undefined,origin:'RECONCILIATION'});
      await db().integrationJob.updateMany({where:{integrationOrderId:link.id,eventType:'CREATE',status:{in:['UNKNOWN','REQUIRES_REVIEW']}},data:{status:'CONFIRMED',completedAt:new Date(),lastErrorCode:null}});
      return {matched:true,status:parsed.data.status};
    }
  }
  // Absence in a bounded poll is not proof that the POST failed.
  return {matched:false,requiresReview:true,scanned:Math.min(20,polled.data.length),limited:polled.data.length>20};
}
