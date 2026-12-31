import { z } from 'zod';
import { db } from '@/server/db';
import { json,getCatalog } from '@/server/catalog';
import { operationalTransaction } from '@/server/transaction';
import { integrationAdmin,assertIntegrationActor } from '../connection-service';
import { activeBusinessConnection,businessGet } from '../business';
import { integrationFeatures } from '../features';
import { CardapioWebError } from '../errors';
import { catalogSchema,itemPageSchema,paymentMethodsSchema,cents } from './contracts';
import { normalize } from '@/lib/format';

export async function refreshCatalog() {
  const {actor}=await integrationAdmin();
  if(!integrationFeatures().CARDAPIO_WEB_CATALOG_SYNC_ENABLED)throw new CardapioWebError('CARDAPIO_WEB_CATALOG_DISABLED',503,'Habilite a consulta de catálogo no servidor antes de atualizar.');
  const {connection}=await activeBusinessConnection('catalog');
  const catalog=await businessGet('/api/partner/v1/catalog','catalog');
  const payments=await businessGet('/api/partner/v1/merchant/payment_methods','store');
  const parsed=catalogSchema.safeParse(catalog), methods=paymentMethodsSchema.safeParse(payments);
  if(!parsed.success||!methods.success)throw new CardapioWebError('CARDAPIO_WEB_INVALID_CATALOG',502,'O catálogo ou os pagamentos externos estão incompletos.');
  return operationalTransaction(async tx=>{
    await assertIntegrationActor(actor,tx);
    const current=await tx.integrationConnection.findUniqueOrThrow({where:{id:connection.id}});
    if(!current.enabled||current.externalStoreId!==connection.externalStoreId||current.clientId!==connection.clientId)throw new CardapioWebError('CARDAPIO_WEB_CONNECTION_CHANGED',409,'A conexão mudou durante a consulta. Atualize novamente.');
    const fields={catalog:json(parsed.data),paymentMethods:json(methods.data),fetchedAt:new Date(),expiresAt:new Date(Date.now()+300000)};
    const row=await tx.integrationCatalogSnapshot.upsert({where:{connectionId:connection.id},create:{connectionId:connection.id,...fields},update:{...fields,revision:{increment:1}}});
    return {syncedAt:row.fetchedAt.toISOString(),revision:row.revision};
  });
}
export async function fetchItemPage(page=1,perPage=100) {
  z.number().int().min(1).max(10000).parse(page);z.number().int().min(1).max(100).parse(perPage);
  const parsed=itemPageSchema.safeParse(await businessGet(`/api/partner/v1/catalog/items?${new URLSearchParams({page:String(page),per_page:String(perPage)})}`,'catalog'));
  if(!parsed.success||parsed.data.meta.page!==page)throw new CardapioWebError('CARDAPIO_WEB_INVALID_CATALOG',502,'Página externa inválida.');
  return parsed.data;
}
export async function readCachedCatalog(connectionId:string,allowStale=false) {
  const snapshot=await db().integrationCatalogSnapshot.findUnique({where:{connectionId}});
  if(!snapshot||!allowStale&&snapshot.expiresAt<=new Date())throw new CardapioWebError('CARDAPIO_WEB_CATALOG_STALE',409,'Atualize o catálogo externo antes de validar ou enviar.');
  return {snapshot,catalog:catalogSchema.parse(snapshot.catalog),payments:paymentMethodsSchema.parse(snapshot.paymentMethods)};
}
export async function catalogWorkspace(input:unknown={}) {
  await integrationAdmin();
  const f=z.object({q:z.string().max(100).default(''),category:z.string().max(100).default(''),filter:z.enum(['','mapped','unmapped','price','unavailable']).default(''),page:z.coerce.number().int().min(1).max(10000).default(1)}).parse(input);
  const {connection}=await activeBusinessConnection('catalog');
  const [local,cached,mappings,options,payments]=await Promise.all([getCatalog(),db().integrationCatalogSnapshot.findUnique({where:{connectionId:connection.id}}),db().integrationProductMapping.findMany({where:{connectionId:connection.id}}),db().integrationOptionMapping.findMany({where:{connectionId:connection.id}}),db().integrationPaymentMapping.findMany({where:{connectionId:connection.id}})]);
  const external=cached?catalogSchema.parse(cached.catalog):null;
  const externalItems=external?.categories.flatMap(c=>c.items.map(i=>({...i,category:c.name,categoryId:c.id,categoryStatus:c.status})))||[];
  const entries=local.prices.map(price=>{
    const product=local.products.find(p=>p.id===price.productId)!;
    const mapping=mappings.find(m=>m.variantId===price.id);
    const target=externalItems.find(i=>i.id===mapping?.externalItemId);
    const localCents=price.deliveryCents??price.pickupCents;
    const state=!mapping?'UNMAPPED':!target?'EXTERNAL_REMOVED':!price.enabled||!product.enabled||product.blocked||target.status!=='ACTIVE'||target.categoryStatus!=='ACTIVE'?'UNAVAILABLE':cents(target.price)!==localCents?'PRICE_MISMATCH':target.kind==='combo'||target.option_groups.some(g=>g.price_calculation_type!=='SUM')?'REQUIRES_REVIEW':'MAPPED';
    const suggested=externalItems.filter(i=>normalize(i.name)===normalize(product.name)||i.external_code===price.id).slice(0,5).map(i=>i.id);
    return {id:price.id,productId:product.id,name:product.name,variant:price.name,categoryId:product.categoryId,category:local.categories.find(c=>c.id===product.categoryId)?.name||'',image:product.photoUrl||product.image,localCents,state,mapping:mapping?{externalItemId:mapping.externalItemId,revision:mapping.revision}:null,suggested};
  }).filter(e=>(!f.q||normalize(e.name+' '+e.variant).includes(normalize(f.q)))&&(!f.category||e.categoryId===f.category)&&(!f.filter||f.filter==='mapped'&&e.state==='MAPPED'||f.filter==='unmapped'&&e.state==='UNMAPPED'||f.filter==='price'&&e.state==='PRICE_MISMATCH'||f.filter==='unavailable'&&['UNAVAILABLE','EXTERNAL_REMOVED','REQUIRES_REVIEW'].includes(e.state)));
  return {entries:entries.slice((f.page-1)*20,f.page*20),total:entries.length,page:f.page,categories:local.categories.map(c=>({id:c.id,name:c.name})),externalItems:externalItems.map(i=>({id:i.id,name:i.name,externalCode:i.external_code||'',priceCents:cents(i.price),status:i.status,kind:i.kind,groups:i.option_groups})),options,localOptions:local.additions.map(a=>({id:a.id,name:a.name})),localSizes:local.sizes.map(s=>({id:s.id,name:s.name})),localFlavors:local.prices.filter(p=>p.sizeId).map(p=>({id:p.id,name:`${local.products.find(i=>i.id===p.productId)?.name||''} ${p.name}`})),paymentMappings:payments,externalPayments:cached?paymentMethodsSchema.parse(cached.paymentMethods):[],syncedAt:cached?.fetchedAt.toISOString()||null,stale:!cached||cached.expiresAt<=new Date()};
}
