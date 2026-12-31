import {z} from 'zod';
import {Prisma} from '@/generated/prisma/client';
import {db} from './db';
import {requirePermission} from './authorization';
import {HttpError} from './auth';
import {localDateSchema,paymentStatuses} from '@/lib/database-contracts';
import {operationalOrderSources} from '@/lib/order-scope';
import {jobStatuses} from '@/lib/cardapio-web-contracts';
import {todayInRecife,dayBounds} from '@/lib/order-status';
import {writeCsv} from '@/lib/csv';
import {reportTime,reportSource,customerField,sqlPhone,sqlColumn,sqlTable,likeValue} from './reporting-sql';

const schema=z.object({from:localDateSchema.default(todayInRecife),to:localDateSchema.default(todayInRecife),source:z.enum(['',...operationalOrderSources]).default(''),status:z.enum(['','received','accepted','preparing','ready','out_for_delivery','completed','cancelled']).default(''),fulfillment:z.enum(['','pickup','delivery']).default(''),number:z.coerce.number().int().positive().max(2147483647).optional(),before:z.coerce.number().int().positive().max(2147483647).optional(),name:z.string().max(100).default(''),phone:z.string().max(30).default(''),neighborhood:z.string().max(100).default(''),paymentStatus:z.enum(['',...paymentStatuses]).default(''),paymentMethod:z.enum(['','CASH','PIX','CREDIT','DEBIT']).default(''),employeeId:z.string().max(100).default(''),integration:z.enum(['','NOT_APPLICABLE',...jobStatuses]).default('')});
function filters(input:unknown){
  const f=schema.parse(input),period=dayBounds(f.to).end.getTime()-dayBounds(f.from).start.getTime();
  if(period<=0||period>93*86400000)throw new HttpError(400,'Escolha um período de até 93 dias em ordem crescente.');
  const parts=[reportTime('o.createdAt',f.from,f.to)];
  for(const [column,value]of [['status',f.status],['fulfillment',f.fulfillment],['paymentStatus',f.paymentStatus],['paymentMethod',f.paymentMethod],['createdByAdminId',f.employeeId]] as const)if(value)parts.push(Prisma.sql`${sqlColumn('o.'+column)}=${value}`);
  if(f.number)parts.push(Prisma.sql`${sqlColumn('o.id')}=${f.number}`);
  for(const [field,value]of [['name',f.name],['neighborhood',f.neighborhood]] as const)if(value)parts.push(Prisma.sql`LOWER(${customerField(field)}) LIKE ${likeValue(value)} ESCAPE '!'`);
  if(f.phone)parts.push(Prisma.sql`${sqlPhone()} LIKE ${likeValue(f.phone.replace(/\D/g,''))} ESCAPE '!'`);
  if(f.integration){const inner=Prisma.sql`SELECT 1 FROM ${sqlTable('IntegrationOrder')} io JOIN ${sqlTable('IntegrationConnection')} ic ON ${sqlColumn('ic.id')}=${sqlColumn('io.connectionId')} WHERE ${sqlColumn('io.orderId')}=${sqlColumn('o.id')} AND ${sqlColumn('ic.environment')}=${environment()}`;parts.push(f.integration==='NOT_APPLICABLE'?Prisma.sql`NOT EXISTS (${inner})`:Prisma.sql`EXISTS (${inner} AND ${sqlColumn('io.result')}=${f.integration})`);}
  return {f,where:Prisma.sql`${Prisma.join(parts,' AND ')} ${reportSource(f.source)}`};
}
const environment=()=>process.env.CARDAPIO_WEB_ENVIRONMENT==='production'?'production':'sandbox';
async function ids(input:unknown,limit:number,cursor=true){const {f,where}=filters(input);return db().$queryRaw<{id:number}[]>(Prisma.sql`SELECT ${sqlColumn('o.id')} AS id FROM ${sqlTable('Order')} o WHERE ${where} ${cursor&&f.before?Prisma.sql`AND ${sqlColumn('o.id')}<${f.before}`:Prisma.empty} ORDER BY ${sqlColumn('o.id')} DESC LIMIT ${limit}`);}
export async function listHistory(input:unknown={}){
  await requirePermission('orders.view');const {where}=filters(input);
  const [counts,keys]=await Promise.all([db().$queryRaw<{total:number|bigint}[]>(Prisma.sql`SELECT COUNT(*) AS total FROM ${sqlTable('Order')} o WHERE ${where}`),ids(input,21)]);
  const rows=await db().order.findMany({where:{id:{in:keys.map(r=>Number(r.id))}},orderBy:{id:'desc'},select:{id:true,status:true,source:true,fulfillment:true,totalCents:true,paymentMethod:true,paymentStatus:true,createdAt:true,customer:true,createdByAdmin:{select:{name:true}},integrationOrders:{where:{connection:{environment:environment()}},select:{result:true},take:1}}});
  return {total:Number(counts[0]?.total||0),nextCursor:rows.length>20?rows[19].id:null,entries:rows.slice(0,20).map(r=>({number:r.id,status:r.status,source:r.source,fulfillment:r.fulfillment,totalCents:r.totalCents,paymentMethod:r.paymentMethod,paymentStatus:r.paymentStatus,createdBy:r.createdByAdmin?.name||null,integration:r.integrationOrders[0]?.result||'NOT_APPLICABLE',createdAt:r.createdAt.toISOString(),name:(r.customer as {name?:string})?.name||'Cliente não informado'}))};
}
export async function exportHistory(input:unknown){
  await requirePermission('orders.view');await requirePermission('finance.view');const keys=await ids(input,5001,false);
  if(keys.length>5000)throw new HttpError(400,'Refine o período para exportar até 5 mil pedidos.');
  const rows=await db().order.findMany({where:{id:{in:keys.map(r=>Number(r.id))}},orderBy:{id:'desc'},select:{id:true,createdAt:true,source:true,status:true,fulfillment:true,paymentMethod:true,paymentStatus:true,subtotalCents:true,deliveryCents:true,totalCents:true,createdByAdmin:{select:{name:true}},integrationOrders:{where:{connection:{environment:environment()}},select:{result:true},take:1}}});
  return writeCsv([['pedido','criado_em','origem','etapa','modalidade','pagamento','metodo','responsavel','integracao','subtotal_centavos','entrega_centavos','total_centavos'],...rows.map(r=>[r.id,r.createdAt.toISOString(),r.source,r.status,r.fulfillment,r.paymentStatus,r.paymentMethod,r.createdByAdmin?.name||'',r.integrationOrders[0]?.result||'NOT_APPLICABLE',r.subtotalCents,r.deliveryCents,r.totalCents])]);
}
