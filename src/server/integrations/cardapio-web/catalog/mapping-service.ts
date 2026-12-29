import { z } from 'zod';
import { db } from '@/server/db';
import { getCatalog } from '@/server/catalog';
import { operationalTransaction } from '@/server/transaction';
import { assertIntegrationActor,integrationAdmin } from '../connection-service';
import { activeBusinessConnection } from '../business';
import { readCachedCatalog } from './catalog-service';
import { CardapioWebError } from '../errors';
import {recordLog} from '@/server/system-logs';

const failure=(message:string)=>new CardapioWebError('CARDAPIO_WEB_MAPPING_INVALID',409,message);
export async function saveMapping(input:unknown) {
  const {actor}=await integrationAdmin();
  const data=z.discriminatedUnion('kind',[
    z.object({kind:z.literal('PRODUCT'),localKey:z.string().min(1).max(100),externalId:z.string().min(1).max(100).nullable(),revision:z.number().int().min(0)}),
    z.object({kind:z.enum(['ADDITION','SIZE','FLAVOR']),localKey:z.string().min(1).max(100),externalItemId:z.string().min(1).max(100),externalId:z.string().min(1).max(100).nullable(),revision:z.number().int().min(0)}),
    z.object({kind:z.literal('PAYMENT'),localKey:z.enum(['CASH','PIX','CREDIT','DEBIT']),externalId:z.number().int().positive().nullable(),brandId:z.number().int().positive().nullable().default(null),revision:z.number().int().min(0)}),
  ]).parse(input);
  const {connection}=await activeBusinessConnection(data.kind==='PAYMENT'?'store':'catalog');
  const {catalog,payments}=await readCachedCatalog(connection.id);
  const local=await getCatalog();
  if(data.externalId!==null){
    if(data.kind==='PRODUCT'&&(!await db().variant.count({where:{id:data.localKey}})||!catalog.categories.some(c=>c.items.some(i=>i.id===data.externalId))))throw failure('Produto local ou externo não encontrado.');
    if(data.kind==='PAYMENT'){
      const expected={CASH:'money',PIX:'pix',CREDIT:'credit_card',DEBIT:'debit_card'}[data.localKey],method=payments.find(m=>m.id===data.externalId&&m.kind===expected);
      if(!method||data.brandId!==null&&!method.brands.some(b=>b.id===data.brandId))throw failure('Pagamento ou bandeira incompatível.');
    }
    if(data.kind!=='PRODUCT'&&data.kind!=='PAYMENT'){
      const item=catalog.categories.flatMap(c=>c.items).find(i=>i.id===data.externalItemId);
      const exists=data.kind==='ADDITION'?local.additions.some(a=>a.id===data.localKey):data.kind==='SIZE'?local.sizes.some(s=>s.id===data.localKey):local.prices.some(p=>p.id===data.localKey);
      if(!exists||!item?.option_groups.some(g=>g.options.some(o=>o.id===data.externalId)))throw failure('Opção local ou externa incompatível com o produto.');
    }
  }
  return operationalTransaction(async tx=>{
    await assertIntegrationActor(actor,tx);
    // Serializes create/update/delete across instances and protects revisions.
    await tx.integrationConnection.update({where:{id:connection.id},data:{version:{increment:0}}});
    if(data.kind==='PRODUCT'){
      const where={connectionId_variantId:{connectionId:connection.id,variantId:data.localKey}},old=await tx.integrationProductMapping.findUnique({where});
      if((old?.revision||0)!==data.revision)throw failure('O vínculo mudou. Atualize a página.');
      if(data.externalId===null){if(old)await tx.integrationProductMapping.delete({where});}
      else await tx.integrationProductMapping.upsert({where,create:{connectionId:connection.id,variantId:data.localKey,externalItemId:data.externalId,reviewedAt:new Date(),reviewedByAdminId:actor.id},update:{externalItemId:data.externalId,reviewedAt:new Date(),reviewedByAdminId:actor.id,revision:{increment:1}}});
    }else if(data.kind==='PAYMENT'){
      const where={connectionId_localMethod:{connectionId:connection.id,localMethod:data.localKey}},old=await tx.integrationPaymentMapping.findUnique({where});
      if((old?.revision||0)!==data.revision)throw failure('O vínculo mudou. Atualize a página.');
      if(data.externalId===null){if(old)await tx.integrationPaymentMapping.delete({where});}
      else await tx.integrationPaymentMapping.upsert({where,create:{connectionId:connection.id,localMethod:data.localKey,externalMethodId:data.externalId,externalBrandId:data.brandId},update:{externalMethodId:data.externalId,externalBrandId:data.brandId,revision:{increment:1}}});
    }else{
      const where={connectionId_kind_localKey_externalItemId:{connectionId:connection.id,kind:data.kind,localKey:data.localKey,externalItemId:data.externalItemId}},old=await tx.integrationOptionMapping.findUnique({where});
      if((old?.revision||0)!==data.revision)throw failure('O vínculo mudou. Atualize a página.');
      if(data.externalId===null){if(old)await tx.integrationOptionMapping.delete({where});}
      else await tx.integrationOptionMapping.upsert({where,create:{connectionId:connection.id,kind:data.kind,localKey:data.localKey,externalItemId:data.externalItemId,externalOptionId:data.externalId,reviewedByAdminId:actor.id},update:{externalOptionId:data.externalId,reviewedByAdminId:actor.id,revision:{increment:1}}});
    }
    await recordLog({action:'integration.changed',actor,entityId:connection.id,details:{code:'CW_MAPPING_SAVED'}},tx);
    return {saved:true};
  });
}
