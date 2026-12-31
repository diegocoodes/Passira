import type { Prisma } from '@/generated/prisma/client';
import type { OrderStatus } from '@/data/types';
import { db } from '@/server/db';
import { operationalTransaction } from '@/server/transaction';
import { lockOperation } from '@/server/operation-lock';
import { HOMOLOGATION_SOURCE,markerKey } from '../homologation/guard';

export const statusCorrespondence:Record<string,OrderStatus|null>={waiting_confirmation:null,pending_payment:null,pending_online_payment:null,scheduled_confirmed:null,confirmed:'preparing',ready:'ready',waiting_to_catch:'ready',released:'out_for_delivery',delivered:'completed',closed:'completed',canceling:null,canceled:'cancelled'};
const rank:Record<string,number>={received:0,accepted:1,preparing:2,ready:3,out_for_delivery:4,completed:5,cancelled:6};
export async function applyExternalStatus(input:{integrationOrderId:string;status:string;occurredAt:Date;eventId?:string;reason?:string;origin:'CARDAPIO_WEB'|'RECONCILIATION'},transaction?:Prisma.TransactionClient) {
  const operation=async(tx:Prisma.TransactionClient)=>{
    await lockOperation(tx);
    const link=await tx.integrationOrder.findUniqueOrThrow({where:{id:input.integrationOrderId},include:{order:true,connection:true}});
    // A Sandbox event can never mutate an operational order, even with a valid token.
    const marker=link.order.source===HOMOLOGATION_SOURCE?await tx.catalogSetting.findUnique({where:{id:markerKey(link.id)}}):null;
    const markerData=marker?.data as Record<string,unknown>|undefined;
    const homologation=markerData?.connectionId===link.connectionId&&markerData?.orderId===link.orderId;
    if(link.connection.environment==='sandbox'&&!homologation)return {ignored:'SANDBOX_OPERATIONAL_ORDER'};
    if(link.externalUpdatedAt&&input.occurredAt<link.externalUpdatedAt)return {ignored:'OUT_OF_ORDER'};
    if(link.externalUpdatedAt&&input.occurredAt.getTime()===link.externalUpdatedAt.getTime()&&link.externalStatus!==input.status)return {ignored:'AMBIGUOUS_TIMESTAMP'};
    const target=statusCorrespondence[input.status],current=link.order;
    let divergence:string|null=null;
    if(target&&['completed','cancelled'].includes(current.status)&&target!==current.status)divergence='CW_TERMINAL_DIVERGENCE';
    if(target==='out_for_delivery'&&current.fulfillment!=='delivery')divergence='CW_MODALITY_DIVERGENCE';
    if(target&&rank[target]<rank[current.status])divergence='CW_STATUS_REGRESSION';
    const result=input.status==='canceled'?'CANCELLED':['confirmed','ready','waiting_to_catch','released','delivered','closed'].includes(input.status)?'CONFIRMED':'SENT';
    await tx.integrationOrder.update({where:{id:link.id},data:{externalStatus:input.status,externalUpdatedAt:input.occurredAt,lastSyncedAt:new Date(),result:divergence?'REQUIRES_REVIEW':result,lastErrorCode:divergence}});
    const supervisedReconciliation=Boolean(homologation)&&input.origin==='RECONCILIATION';
    if(!link.connection.enabled||!supervisedReconciliation&&(!link.connection.statusSyncEnabled||link.connection.syncPaused)||!target||divergence||target===current.status)return {updated:false,divergence};
    const eventTime=input.occurredAt>new Date()?new Date():input.occurredAt;
    const timestamps={...(target==='preparing'?{preparationStartedAt:eventTime}:{}),...(target==='ready'?{readyAt:eventTime}:{}),...(target==='out_for_delivery'?{dispatchedAt:eventTime}:{}),...(target==='completed'?{completedAt:eventTime}:{}),...(target==='cancelled'?{cancelledAt:eventTime,cancellationReason:input.reason?.slice(0,300)||null}:{})};
    const updated=await tx.order.updateMany({where:{id:current.id,version:current.version,status:current.status},data:{status:target,version:{increment:1},...timestamps}});
    if(!updated.count)throw new Error('ORDER_VERSION_CHANGED');
    await tx.orderEvent.create({data:{orderId:current.id,status:target,previousStatus:current.status,eventType:'INTEGRATION_STATUS',actorType:'INTEGRATION',source:input.origin,reason:input.reason?.slice(0,300)||null,orderVersion:current.version+1,metadata:{integrationOrderId:link.id,externalStatus:input.status,occurredAt:input.occurredAt.toISOString(),...(input.eventId?{eventId:input.eventId}:{})}}});
    if(target==='cancelled')await tx.printJob.updateMany({where:{orderId:current.id,status:'PENDING'},data:{status:'CANCELLED'}});
    return {updated:true};
  };
  return transaction?operation(transaction):operationalTransaction(operation);
}
