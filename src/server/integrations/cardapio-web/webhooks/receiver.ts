import { createHash,timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { db } from '@/server/db';
import { HttpError } from '@/server/auth';
import { getCardapioWebConfig } from '../config';
import { integrationFeatures } from '../features';
import { externalStatuses } from '@/lib/cardapio-web-contracts';

export const sameSecret=(actual:string,expected:string)=>Boolean(expected)&&actual.length<=1024&&timingSafeEqual(createHash('sha256').update(actual).digest(),createHash('sha256').update(expected).digest());
export const webhookSchema=z.object({event_id:z.string().min(1).max(191),event_type:z.string().min(1).max(100),merchant_id:z.number().int().positive().safe(),order_id:z.number().int().positive().safe(),order_status:z.string().min(1).max(100),created_at:z.iso.datetime({offset:true}).refine(s=>new Date(s).getTime()<=Date.now()+300000)});
export async function readWebhookRequest(request:Request) {
  const features=integrationFeatures();
  if(process.env.CARDAPIO_WEB_ENABLED!=='true'||!features.CARDAPIO_WEB_WEBHOOK_ENABLED||!features.CARDAPIO_WEB_WEBHOOK_TOKEN)throw new HttpError(503,'Recebimento de webhooks indisponível.');
  if(!sameSecret(request.headers.get('x-webhook-token')||'',features.CARDAPIO_WEB_WEBHOOK_TOKEN))throw new HttpError(401,'Credencial do webhook inválida.');
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')throw new HttpError(415,'Envie application/json.');
  if(Number(request.headers.get('content-length')||0)>65536)throw new HttpError(413,'Evento muito grande.');
  if(!request.body)throw new HttpError(400,'Evento ausente.');
  const reader=request.body.getReader(),chunks:Uint8Array[]=[];let length=0;
  const timer=setTimeout(()=>void reader.cancel(),1000);
  let text='';
  try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>65536){await reader.cancel();throw new HttpError(413,'Evento muito grande.');}chunks.push(value);}text=Buffer.concat(chunks).toString('utf8');}
  finally{clearTimeout(timer);reader.releaseLock();}
  try{return webhookSchema.parse(JSON.parse(text));}catch{throw new HttpError(400,'Estrutura do evento inválida.');}
}
export async function persistWebhook(event:z.infer<typeof webhookSchema>) {
  const config=getCardapioWebConfig();
  const connection=await db().integrationConnection.findFirst({where:{provider:'CARDAPIO_WEB',environment:config.environment,clientId:config.clientId,externalStoreId:String(event.merchant_id),enabled:true}});
  if(!connection)throw new HttpError(403,'Estabelecimento não autorizado neste ambiente.');
  const fields={connectionId:connection.id,eventId:event.event_id,eventType:event.event_type,merchantId:String(event.merchant_id),externalOrderId:String(event.order_id),externalStatus:event.order_status,occurredAt:new Date(event.created_at)};
  const supported=['ORDER_CREATED','ORDER_STATUS_UPDATED'].includes(event.event_type)&&externalStatuses.includes(event.order_status as typeof externalStatuses[number]);
  let stored;
  try{stored=await db().integrationWebhookEvent.create({data:{...fields,status:supported?'PENDING':'UNSUPPORTED',...(!supported?{processedAt:new Date()}:{})}});}
  catch(error){
    if((error as {code?:string}).code!=='P2002')throw error;
    stored=await db().integrationWebhookEvent.findUniqueOrThrow({where:{connectionId_eventId:{connectionId:connection.id,eventId:event.event_id}}});
    if(stored.eventType!==fields.eventType||stored.externalOrderId!==fields.externalOrderId||stored.externalStatus!==fields.externalStatus||stored.occurredAt.getTime()!==fields.occurredAt.getTime())throw new HttpError(409,'O identificador do evento foi reutilizado com dados diferentes.');
  }
  return {received:true,eventId:stored.eventId};
}
export async function withinReceiptDeadline<T>(operation:Promise<T>):Promise<T>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{return await Promise.race([operation,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new HttpError(503,'Não foi possível confirmar o armazenamento do evento. Tente novamente.')),3000);})]);}
  finally{if(timer)clearTimeout(timer);}
}
