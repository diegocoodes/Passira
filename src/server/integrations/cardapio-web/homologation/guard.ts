import { createHash } from 'node:crypto';
import type { Prisma } from '@/generated/prisma/client';
import type { AuthAdmin } from '@/server/auth';
import { assertIntegrationActor,connectionWhere } from '../connection-service';
import { getCardapioWebConfig } from '../config';
import { activeBusinessConnection } from '../business';
import { integrationFeatures } from '../features';
import { CardapioWebError } from '../errors';
import { prepareOrderQuote } from '@/server/quote-order';
import { itemSchema } from '@/lib/order-contracts';

import { HOMOLOGATION_SOURCE } from '@/lib/order-scope';
export { HOMOLOGATION_SOURCE };
export const HOMOLOGATION_MERCHANT = '13042';
export const configKey = (connectionId:string) => `cw-hom-config:${connectionId}`;
export const markerKey = (linkId:string) => `cw-hom-order:${linkId}`;
// JSON storage can reorder keys on PostgreSQL/MySQL. Approval hashes must not.
const canonical=(value:unknown):unknown=>Array.isArray(value)?value.map(canonical):value!==null&&typeof value==='object'?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,item])=>[key,canonical(item)])):value;
export const hash = (data:unknown) => createHash('sha256').update(JSON.stringify(canonical(data??null))).digest('hex');
export const blocked = (message:string) => new CardapioWebError('CW_HOMOLOGATION_BLOCKED',409,message);
export type DispatchApproval = {actor:AuthAdmin; sessionReference:string; hash:string; eventType:'CREATE'|'CANCEL'};
export async function bindingFingerprint(tx:Prisma.TransactionClient,connectionId:string){
  const [catalog,products,options,payments]=await Promise.all([
    tx.integrationCatalogSnapshot.findUnique({where:{connectionId},select:{revision:true,expiresAt:true}}),
    tx.integrationProductMapping.findMany({where:{connectionId},orderBy:{id:'asc'},select:{id:true,revision:true}}),
    tx.integrationOptionMapping.findMany({where:{connectionId},orderBy:{id:'asc'},select:{id:true,revision:true}}),
    tx.integrationPaymentMapping.findMany({where:{connectionId},orderBy:{id:'asc'},select:{id:true,revision:true}}),
  ]);
  if(!catalog||catalog.expiresAt<=new Date())throw blocked('Atualize o catálogo antes da simulação e do envio.');
  return hash({revision:catalog.revision,products,options,payments});
}

export async function homologationConnection(requireIsolation=true) {
  const current=await activeBusinessConnection('orders');
  if(current.config.environment!=='sandbox'||current.connection.externalStoreId!==HOMOLOGATION_MERCHANT)throw blocked('Homologação disponível somente na loja Sandbox 13042.');
  const flags=integrationFeatures();
  if(requireIsolation&&(flags.CARDAPIO_WEB_ORDER_SYNC_ENABLED||flags.CARDAPIO_WEB_QUEUE_ENABLED||flags.CARDAPIO_WEB_WEBHOOK_ENABLED||!current.connection.syncPaused))throw blocked('Mantenha pedidos, fila, webhooks e sincronização automática pausados.');
  return current;
}

// Called again inside the last transaction before the shared worker starts HTTP.
export async function verifyDispatch(tx:Prisma.TransactionClient,linkId:string,approval:DispatchApproval,payload:unknown) {
  await assertIntegrationActor(approval.actor,tx);
  const session=await tx.session.findUnique({where:{id:approval.sessionReference}});
  if(!session||session.adminId!==approval.actor.id||session.expiresAt<=new Date()||session.authorizationVersion!==approval.actor.authorizationVersion)throw blocked('Sessão expirada ou revogada. Entre novamente antes de aprovar o pedido.');
  // Never read through the outer client while holding a transaction lock.
  const runtime=getCardapioWebConfig(),flags=integrationFeatures();
  const connection=await tx.integrationConnection.findUniqueOrThrow({where:connectionWhere(runtime)});
  if(!Array.isArray(connection.scopes)||!connection.scopes.includes('orders'))throw blocked('A conexão não possui permissão para pedidos.');
  if(runtime.environment!=='sandbox'||connection.externalStoreId!==HOMOLOGATION_MERCHANT||connection.clientId!==runtime.clientId||connection.status!=='CONNECTED'||!connection.enabled||!connection.syncPaused||flags.CARDAPIO_WEB_ORDER_SYNC_ENABLED||flags.CARDAPIO_WEB_QUEUE_ENABLED||flags.CARDAPIO_WEB_WEBHOOK_ENABLED)throw blocked('Isolamento de homologação indisponível.');
  const link=await tx.integrationOrder.findUniqueOrThrow({where:{id:linkId},include:{order:true}});
  const marker=await tx.catalogSetting.findUnique({where:{id:markerKey(linkId)}});
  const data=marker?.data as Record<string,unknown>|undefined;
  const config=await tx.catalogSetting.findUnique({where:{id:configKey(connection.id)}});
  if(!data||link.connectionId!==connection.id||link.merchantReference!==HOMOLOGATION_MERCHANT||link.order.source!==HOMOLOGATION_SOURCE||!link.order.createdByAdminId||data.orderId!==link.orderId||data.connectionId!==connection.id)throw blocked('Pedido sem origem de homologação comprovada.');
  if(approval.eventType==='CREATE'&&(!config||data.configHash!==hash(config.data))||data.orderVersion!==link.order.version||data.actorId!==approval.actor.id||data.session!==hash(approval.sessionReference)||data.eventType!==approval.eventType||data.payloadHash!==approval.hash||hash(payload)!==approval.hash||typeof data.expiresAt!=='string'||!Number.isFinite(Date.parse(data.expiresAt))||Date.parse(data.expiresAt)<=Date.now())throw blocked('A simulação expirou ou mudou. Confira novamente o pedido e confirme o novo payload.');
  if(approval.eventType==='CREATE'){
    const verification=data.addressVerification as {payloadAddressHash?:string;checkedAt?:string}|undefined;
    const address=(payload as {delivery_address?:unknown})?.delivery_address;
    if(!verification||verification.payloadAddressHash!==hash(address)||!verification.checkedAt||!Number.isFinite(Date.parse(verification.checkedAt))||Date.parse(verification.checkedAt)>Date.now()+5000||Date.now()-Date.parse(verification.checkedAt)>300000)throw blocked('Verificação de endereço ausente ou vencida. Simule novamente antes do envio.');
    if(data.bindings!==await bindingFingerprint(tx,connection.id))throw blocked('O catálogo ou os vínculos mudaram após a simulação.');
    const rule=config!.data as {enabled:boolean;neighborhood:string;city:string;state:string;deliveryFeeCents:number;minimumOrderCents:number;freeDeliveryThresholdCents:number|null;estimatedMinutes:number};
    if(!rule.enabled)throw blocked('Entrega de teste indisponível.');
    const items=await tx.orderItem.findMany({where:{orderId:link.orderId}});
    const customer=link.order.customer as {neighborhood:string};
    const quoted=await prepareOrderQuote({fulfillment:'delivery',customer,items:items.map(i=>itemSchema.parse(i.configuration))},new Date(),tx,[{id:'cw-homologation',...rule}]);
    if(quoted.totalCents!==link.order.totalCents||quoted.deliveryCents!==link.order.deliveryCents||quoted.subtotalCents!==link.order.subtotalCents||quoted.items.some((item,index)=>item.unitCents!==items[index].unitCents))throw blocked('Preço ou entrega mudou. Revise o snapshot antes de transmitir.');
  }
  return link;
}
