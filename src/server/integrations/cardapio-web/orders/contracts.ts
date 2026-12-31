import { z } from 'zod';
import { externalStatuses } from '@/lib/cardapio-web-contracts';
import { externalId } from '../catalog/contracts';

const amount = z.number().finite().min(0).max(1000000);
const option = z.object({option_id:z.string().min(1),name:z.string().min(1),quantity:z.number().int().min(1),unit_price:amount}).strict();
const item = z.object({item_id:z.string().min(1),name:z.string().min(1),quantity:z.number().int().min(1),unit_price:amount,total_price:amount,observation:z.string().max(500).optional(),options:z.array(option).max(20)}).strict();
export const createExternalOrderSchema = z.object({order_id:z.string().min(1).max(100),display_id:z.string().min(1),created_at:z.iso.datetime({offset:true}),order_type:z.enum(['delivery','takeout','onsite']),
  observation:z.string().max(1000).optional(),customer:z.object({phone:z.string().regex(/^\d{11}$/),name:z.string().optional()}).strict().optional(),
  totals:z.object({order_amount:amount,delivery_fee:amount,additional_fee:amount,discounts:amount}).strict(),
  delivery_address:z.object({state:z.string().regex(/^[A-Z]{2}$/),city:z.string().min(2),neighborhood:z.string().min(1),street:z.string().min(1),number:z.string().optional(),complement:z.string().optional(),postal_code:z.string().regex(/^\d{8}$/),coordinates:z.object({latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180)}).strict()}).strict().optional(),
  items:z.array(item).min(1).max(50),payments:z.array(z.object({total:amount.positive(),payment_method_id:z.number().int().positive(),brand_id:z.number().int().positive().optional(),change_for:amount.optional()}).strict()).min(1).max(5),
}).strict().superRefine((v,ctx)=>{
  const c=(n:number)=>Math.round(n*100);
  if(v.order_type==='delivery'&&(!v.customer||!v.delivery_address))ctx.addIssue({code:'custom',message:'Entrega exige cliente e endereço completo com coordenadas.'});
  if(v.order_type!=='delivery'&&v.totals.delivery_fee!==0)ctx.addIssue({code:'custom',message:'Retirada não permite taxa de entrega.'});
  for(const i of v.items)if(c(i.total_price)!==(c(i.unit_price)+i.options.reduce((s,o)=>s+c(o.unit_price)*o.quantity,0))*i.quantity)ctx.addIssue({code:'custom',message:'Total do item incompatível.'});
  if(c(v.totals.order_amount)!==v.items.reduce((s,i)=>s+c(i.total_price),0)+c(v.totals.delivery_fee)+c(v.totals.additional_fee)-c(v.totals.discounts))ctx.addIssue({code:'custom',message:'Total do pedido incompatível.'});
  if(v.payments.reduce((s,p)=>s+c(p.total),0)!==c(v.totals.order_amount))ctx.addIssue({code:'custom',message:'Total dos pagamentos incompatível.'});
  for(const payment of v.payments)if(payment.change_for!==undefined&&c(payment.change_for)<=c(payment.total))ctx.addIssue({code:'custom',message:'O valor para troco deve superar o pagamento.'});
  if(v.created_at&&new Date(v.created_at).getTime()>Date.now())ctx.addIssue({code:'custom',message:'Data futura não permitida.'});
});
export const createdOrderSchema = z.object({id:externalId,status:z.literal('waiting_confirmation'),order_type:z.enum(['delivery','takeout','onsite']),order_timing:z.literal('immediate'),sales_channel:z.literal('integration'),created_at:z.iso.datetime({offset:true}),updated_at:z.iso.datetime({offset:true})});
export const orderDetailSchema = z.object({id:externalId,merchant_id:externalId,status:z.enum(externalStatuses),external_order_id:z.string().nullable(),updated_at:z.iso.datetime({offset:true}),created_at:z.iso.datetime({offset:true}),cancellation_reason:z.string().nullable().optional()});
export const pollingSchema=z.array(z.object({id:externalId,updated_at:z.iso.datetime({offset:true})})).max(10000);
export type CreateExternalOrder = z.infer<typeof createExternalOrderSchema>;
