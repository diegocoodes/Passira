import { db } from '@/server/db';
import { getCatalog } from '@/server/catalog';
import { itemSchema } from '@/lib/order-contracts';
import { deliveryContextSchema } from '@/lib/cardapio-web-contracts';
import { CardapioWebError } from '../errors';
import { readCachedCatalog } from '../catalog/catalog-service';
import { cents } from '../catalog/contracts';
import { createExternalOrderSchema } from './contracts';

const review=(code:string,message:string)=>new CardapioWebError(code,409,message);
export async function buildExternalOrder(integrationOrderId:string) {
  const link=await db().integrationOrder.findUniqueOrThrow({where:{id:integrationOrderId},include:{order:{include:{items:true}},connection:true}});
  const {order,connection}=link;
  if(order.status==='cancelled'||!['accepted','preparing','ready','out_for_delivery','completed'].includes(order.status))throw review('CW_ORDER_INELIGIBLE','O pedido não está elegível para envio.');
  if(order.paymentTiming!=='ON_RECEIPT')throw review('CW_PREPAID_UNSUPPORTED','Pagamentos antecipados não são compatíveis com este contrato.');
  if(order.paymentStatus!=='PENDING')throw review('CW_PAYMENT_REVIEW','O recebimento já registrado ou desconhecido exige revisão para evitar cobrança duplicada no fornecedor.');
  const {catalog,payments}=await readCachedCatalog(connection.id);
  const [mappings,optionMappings,paymentMapping,local]=await Promise.all([
    db().integrationProductMapping.findMany({where:{connectionId:connection.id}}),db().integrationOptionMapping.findMany({where:{connectionId:connection.id}}),
    db().integrationPaymentMapping.findUnique({where:{connectionId_localMethod:{connectionId:connection.id,localMethod:order.paymentMethod||''}}}),getCatalog(),
  ]);
  const items=order.items.map(row=>{
    const parsed=itemSchema.safeParse(row.configuration);
    if(!parsed.success||parsed.data.quantity!==row.quantity)throw review('CW_ITEM_INVALID','A composição histórica do item é inválida.');
    const config=parsed.data,mapping=mappings.find(m=>m.variantId===config.priceId);
    const category=catalog.categories.find(c=>c.items.some(i=>i.id===mapping?.externalItemId)),external=category?.items.find(i=>i.id===mapping?.externalItemId);
    if(!mapping||!external)throw review('CW_PRODUCT_UNMAPPED','Vincule todos os produtos e variantes antes de enviar.');
    if(category?.status!=='ACTIVE'||external.status!=='ACTIVE'||external.active_stock_control&&external.stock!==undefined&&external.stock<row.quantity)throw review('CW_PRODUCT_UNAVAILABLE','O produto externo está indisponível.');
    if(!external.available_for.includes(order.fulfillment==='delivery'?'delivery':order.source==='COUNTER'?'service_desk':'delivery'))throw review('CW_MODALITY_UNAVAILABLE','Produto externo indisponível para esta modalidade.');
    if(external.kind==='combo'||external.promotional_price_active||external.allowed_times?.length||category.allowed_times?.length)throw review('CW_COMPLEX_ITEM_REVIEW','Combo, promoção ou horário externo exige revisão da compatibilidade.');
    const selected=new Map<string,{option_id:string;name:string;quantity:number;unit_price:number;groupId:string}>();
    const add=(kind:string,key:string,quantity:number,required=true)=>{
      const optionMapping=optionMappings.find(m=>m.kind===kind&&m.localKey===key&&m.externalItemId===external.id);
      if(!optionMapping){if(required)throw review('CW_OPTION_UNMAPPED','Mapeie tamanhos, sabores e adicionais usados neste pedido.');return;}
      const groups=external.option_groups.filter(g=>g.options.some(o=>o.id===optionMapping.externalOptionId));
      if(groups.length!==1)throw review('CW_OPTION_AMBIGUOUS','A opção externa pertence a mais de um grupo. Revise o vínculo.');
      const group=groups[0],option=group.options.find(o=>o.id===optionMapping.externalOptionId)!;
      if(group.status!=='ACTIVE'||option.status!=='ACTIVE'||group.price_calculation_type!=='SUM')throw review('CW_OPTION_INCOMPATIBLE','A opção está indisponível ou usa cálculo incompatível com o contrato de envio.');
      if(option.active_stock_control&&option.stock!==null&&option.stock!==undefined&&option.stock<quantity*row.quantity)throw review('CW_OPTION_UNAVAILABLE','Adicional externo sem disponibilidade suficiente.');
      const keyId=option.id,existing=selected.get(keyId),count=(existing?.quantity||0)+quantity;
      if(option.max_quantity!==null&&option.max_quantity!==undefined&&count>option.max_quantity)throw review('CW_OPTION_QUANTITY','Quantidade externa de complemento excedida.');
      selected.set(keyId,{option_id:option.id,name:option.name,quantity:count,unit_price:option.price,groupId:group.id});
    };
    const variant=local.prices.find(v=>v.id===config.priceId);
    if(config.flavorIds.length>1){
      const variantsForFlavors=order.items.length?mappings:[];
      // Local flavor IDs are product IDs; map them to same-size variant IDs.
      for(const flavor of config.flavorIds){
        const flavorVariant=local.prices.find(v=>v.productId===flavor&&v.sizeId===variant?.sizeId);
        if(!flavorVariant||!variantsForFlavors.some(m=>m.variantId===flavorVariant.id&&m.externalItemId===external.id))throw review('CW_FLAVOR_INCOMPATIBLE','Sabores precisam apontar para o mesmo produto externo e tamanho.');
        add('FLAVOR',flavorVariant.id,1);
      }
    }else add('FLAVOR',config.priceId,1,false);
    if(variant?.sizeId)add('SIZE',variant.sizeId,1,false);
    for(const selection of config.selections)for(const [id,count]of Object.entries(selection.quantities))if(count){
      if(selection.scope==='flavor'&&config.flavorIds.length>1)throw review('CW_FRACTIONAL_OPTION','Adicionais por meio sabor precisam de revisão; não serão convertidos em observações.');
      add('ADDITION',id,count);
    }
    for(const group of external.option_groups.filter(g=>g.status==='ACTIVE')){
      const chosen=[...selected.values()].filter(o=>o.groupId===group.id),count=chosen.reduce((s,o)=>s+o.quantity,0);
      if(count<group.minimum_quantity||count>group.maximum_quantity||group.choice_type==='SINGLE'&&count>1||group.choice_type==='MULTIPLE'&&chosen.some(o=>o.quantity>1))throw review('CW_OPTION_REQUIRED','Regras de seleção dos complementos externos incompatíveis.');
    }
    const options=[...selected.values()].map(({groupId:_,...o})=>o);
    if(cents(external.price)+options.reduce((s,o)=>s+cents(o.unit_price)*o.quantity,0)!==row.unitCents)throw review('CW_PRICE_MISMATCH','O preço externo não corresponde ao preço registrado. Revise o mapeamento.');
    return {item_id:external.id,name:row.title,quantity:row.quantity,unit_price:external.price,total_price:row.unitCents*row.quantity/100,observation:config.note||undefined,options};
  });
  if(!paymentMapping)throw review('CW_PAYMENT_UNMAPPED','Vincule a forma de pagamento antes de enviar.');
  const expected={CASH:'money',PIX:'pix',CREDIT:'credit_card',DEBIT:'debit_card'}[paymentMapping.localMethod as 'CASH'];
  const method=payments.find(m=>m.id===paymentMapping.externalMethodId&&m.kind===expected);
  if(!method||paymentMapping.externalBrandId!==null&&!method.brands.some(b=>b.id===paymentMapping.externalBrandId))throw review('CW_PAYMENT_INCOMPATIBLE','Método de pagamento ou bandeira não está disponível.');
  if(paymentMapping.localMethod==='CASH'&&(order.tenderedCents===null||order.tenderedCents<order.totalCents))throw review('CW_CASH_INVALID','Confira o valor em dinheiro e o troco antes de enviar.');
  if(items.reduce((s,i)=>s+Math.round(i.total_price*100),0)!==order.subtotalCents||order.subtotalCents+order.deliveryCents!==order.totalCents)throw review('CW_TOTAL_MISMATCH','Os totais históricos são inconsistentes.');
  const customer=order.customer as Record<string,unknown>,phone=String(customer.phone||'').replace(/\D/g,'');
  let delivery_address;
  if(order.fulfillment==='delivery'){
    const context=deliveryContextSchema.safeParse(link.deliveryContext);
    if(!context.success)throw review('CW_ADDRESS_REVIEW','Confirme cidade, UF e coordenadas de entrega no painel.');
    delivery_address={city:context.data.city,state:context.data.state,street:String(customer.street||''),number:String(customer.number||''),neighborhood:String(customer.neighborhood||''),complement:String(customer.complement||''),postal_code:String(customer.cep||'').replace(/\D/g,''),coordinates:{latitude:context.data.latitude,longitude:context.data.longitude}};
  }
  const payload=createExternalOrderSchema.safeParse({order_id:link.integratorOrderId,display_id:String(order.id),created_at:order.createdAt.toISOString(),order_type:order.fulfillment==='delivery'?'delivery':order.source==='COUNTER'?'onsite':'takeout',
    customer:phone.length===11?{phone,name:String(customer.name||'')}:undefined,delivery_address,observation:String(customer.note||'')||undefined,
    totals:{order_amount:order.totalCents/100,delivery_fee:order.deliveryCents/100,additional_fee:0,discounts:0},items,
    payments:[{total:order.totalCents/100,payment_method_id:method.id,...(paymentMapping.externalBrandId?{brand_id:paymentMapping.externalBrandId}:{}),...(paymentMapping.localMethod==='CASH'&&order.tenderedCents!==null&&order.tenderedCents>order.totalCents?{change_for:order.tenderedCents/100}:{})}],
  });
  if(!payload.success)throw review('CW_PAYLOAD_INVALID',payload.error.issues[0]?.message||'Pedido incompatível com o contrato externo.');
  return payload.data;
}
