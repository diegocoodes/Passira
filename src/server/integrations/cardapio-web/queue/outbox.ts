import { createHash } from 'node:crypto';
import type { Prisma } from '@/generated/prisma/client';
import { orderSyncConfigured,integrationFeatures } from '../features';

// Invoked only inside the operational acceptance transaction. No HTTP here.
export async function enqueueIntegrationOrder(tx:Prisma.TransactionClient,orderId:number) {
  if(!orderSyncConfigured())return;
  const features=integrationFeatures(),environment=process.env.CARDAPIO_WEB_ENVIRONMENT||'sandbox';
  const order=await tx.order.findUniqueOrThrow({where:{id:orderId},select:{source:true,status:true,paymentTiming:true,createdAt:true}});
  if(order.source==='CW_HOMOLOGATION'||order.status!=='accepted'||order.paymentTiming!=='ON_RECEIPT')return;
  const connections=await tx.integrationConnection.findMany({where:{provider:'CARDAPIO_WEB',environment,clientId:process.env.CARDAPIO_WEB_CLIENT_ID?.trim()||'',enabled:true,status:'CONNECTED',syncPaused:false}});
  for(const connection of connections){
    if(!connection.syncActivatedAt||order.createdAt<connection.syncActivatedAt)continue;
    if(!Array.isArray(connection.syncChannels)||!connection.syncChannels.includes(order.source)||!connection.externalStoreId||!Array.isArray(connection.scopes)||!connection.scopes.includes('orders'))continue;
    const reference='passira_'+createHash('sha256').update(`${connection.id}:${orderId}`).digest('hex').slice(0,32);
    const link=await tx.integrationOrder.upsert({where:{connectionId_orderId:{connectionId:connection.id,orderId}},create:{connectionId:connection.id,orderId,merchantReference:connection.externalStoreId,integratorOrderId:reference},update:{}});
    await tx.integrationJob.upsert({where:{idempotencyKey:`${link.id}:CREATE`},create:{connectionId:connection.id,integrationOrderId:link.id,eventType:'CREATE',idempotencyKey:`${link.id}:CREATE`,maxAttempts:features.CARDAPIO_WEB_QUEUE_MAX_ATTEMPTS},update:{}});
  }
}
export async function cancelIntegrationOrder(tx:Prisma.TransactionClient,orderId:number) {
  if(process.env.CARDAPIO_WEB_ENABLED!=='true')return;
  const links=await tx.integrationOrder.findMany({where:{orderId}});
  for(const link of links){
    await tx.integrationJob.updateMany({where:{integrationOrderId:link.id,status:{in:['PENDING','RETRY_SCHEDULED','REQUIRES_REVIEW','FAILED']},eventType:'CREATE'},data:{status:'CANCELLED',completedAt:new Date()}});
    const inFlight=await tx.integrationJob.count({where:{integrationOrderId:link.id,eventType:'CREATE',status:{in:['PROCESSING','UNKNOWN']}}});
    await tx.integrationOrder.update({where:{id:link.id},data:{result:link.externalOrderId||inFlight?'REQUIRES_REVIEW':'CANCELLED',lastErrorCode:link.externalOrderId||inFlight?'CW_LOCAL_CANCEL_RECONCILE':null}});
    // Cancellation of an already exported order requires a deliberate admin action.
  }
}
