import {Prisma} from '@/generated/prisma/client';
import {db} from './db';
import {dayBounds} from '@/lib/order-status';
import {HOMOLOGATION_SOURCE,operationalSourceWhere} from '@/lib/order-scope';

const connector=()=>process.env.DATABASE_URL?.startsWith('mysql:')?'mysql':process.env.DATABASE_URL?.startsWith('file:')?'sqlite':'postgresql';
export function sqlColumn(name:string){
  if(!/^[A-Za-z][A-Za-z0-9]*(?:\.[A-Za-z][A-Za-z0-9]*)?$/.test(name))throw new Error('INVALID_SQL_COLUMN');
  const q=connector()==='mysql'?'`':'"';return Prisma.raw(name.split('.').map(p=>q+p+q).join('.'));
}
export function sqlTable(name:string){
  const table=sqlColumn(name);
  if(connector()!=='postgresql')return table;
  const schema=new URL(process.env.DATABASE_URL!).searchParams.get('schema')||'public';
  // The Prisma adapter schema does not set search_path for arbitrary raw queries.
  // Quote identifiers independently; schema text never becomes executable SQL.
  if(!/^[A-Za-z][A-Za-z0-9]*$/.test(name)||schema.includes('\0'))throw new Error('INVALID_SQL_TABLE');
  return Prisma.raw('"'+schema.replaceAll('"','""')+'"."'+name+'"');
}
function dateColumn(name:string){const c=sqlColumn(name);return connector()==='sqlite'?Prisma.sql`(CASE WHEN typeof(${c}) IN ('integer','real') THEN ${c} ELSE ROUND((julianday(${c})-2440587.5)*86400000) END)`:c;}
export function reportTime(name:string,from:string,to:string){const a=dayBounds(from).start,b=dayBounds(to).end;return Prisma.sql`${dateColumn(name)}>=${connector()==='sqlite'?a.getTime():a} AND ${dateColumn(name)}<${connector()==='sqlite'?b.getTime():b}`;}
export const reportSource=(source:string)=>Prisma.sql`AND ${sqlColumn('o.source')}<>${HOMOLOGATION_SOURCE} ${source?Prisma.sql`AND ${sqlColumn('o.source')}=${source}`:Prisma.empty}`;
export function customerField(field:'name'|'phone'|'neighborhood'){
  if(!['name','phone','neighborhood'].includes(field))throw new Error('INVALID_CUSTOMER_FIELD');
  const c=sqlColumn('o.customer'),key=Prisma.raw("'"+field+"'"),jsonPath=Prisma.raw("'$."+field+"'");
  return connector()==='postgresql'?Prisma.sql`(${c}->>${key})`:connector()==='mysql'?Prisma.sql`JSON_UNQUOTE(JSON_EXTRACT(${c},${jsonPath}))`:Prisma.sql`json_extract(${c},${jsonPath})`;
}
export function sqlPhone(){let v=customerField('phone');for(const c of ['(',')',' ','-','+','.'])v=Prisma.sql`REPLACE(${v},${c},'')`;return v;}
export const likeValue=(v:string)=>'%'+v.toLowerCase().replace(/[!%_]/g,'!$&')+'%';
function duration(a:string,b:string){const start=dateColumn(a),end=dateColumn(b);return connector()==='mysql'?Prisma.sql`TIMESTAMPDIFF(MICROSECOND,${start},${end})/60000000.0`:connector()==='postgresql'?Prisma.sql`EXTRACT(EPOCH FROM (${end}-${start}))/60.0`:Prisma.sql`(${end}-${start})/60000.0`;}
function period(name:string,hour=false){const c=dateColumn(name),format=Prisma.raw(connector()==='postgresql'?(hour?"'HH24'":"'YYYY-MM-DD'"):(hour?"'%H'":"'%Y-%m-%d'"));return connector()==='mysql'?Prisma.sql`DATE_FORMAT(DATE_SUB(${c},INTERVAL 3 HOUR),${format})`:connector()==='postgresql'?Prisma.sql`TO_CHAR((${c} AT TIME ZONE 'UTC' AT TIME ZONE 'America/Recife'),${format})`:Prisma.sql`strftime(${format},${c}/1000,'unixepoch','-3 hours')`;}
type Group={key:string|null;name?:string|null;count:number|bigint;cents?:number|bigint|null};
export async function operationalAnalytics(f:{from:string;to:string;source:string},canFinance:boolean){
  const {from,to,source}=f,time={gte:dayBounds(from).start,lt:dayBounds(to).end},sw=operationalSourceWhere(source),base=reportSource(source),o=sqlTable('Order'),i=sqlTable('OrderItem');
  const completed=Prisma.sql`${sqlColumn('o.status')}='completed' AND ${reportTime('o.completedAt',from,to)} ${base}`;
  const [received,completedCount,cancelled,active,undatedCancellations,sources,states,durations,daily,hourly,products,categories,neighborhoods,payments,cancelledEntries]=await Promise.all([
    db().order.count({where:{createdAt:time,...sw}}),db().order.count({where:{completedAt:time,status:'completed',...sw}}),db().order.count({where:{cancelledAt:time,status:'cancelled',...sw}}),db().order.count({where:{status:{notIn:['completed','cancelled']},...sw}}),db().order.count({where:{status:'cancelled',cancelledAt:null,...sw}}),
    db().order.groupBy({by:['source'],where:{createdAt:time,...sw},_count:{_all:true}}),db().order.groupBy({by:['status'],where:{status:{notIn:['completed','cancelled']},...sw},_count:{_all:true}}),
    db().$queryRaw<{preparation:number|null;sample:number|bigint;completion:number|null}[]>(Prisma.sql`SELECT AVG(CASE WHEN ${sqlColumn('o.preparationStartedAt')} IS NOT NULL AND ${dateColumn('o.readyAt')}>=${dateColumn('o.preparationStartedAt')} AND ${reportTime('o.readyAt',from,to)} THEN ${duration('o.preparationStartedAt','o.readyAt')} END) AS preparation,COUNT(CASE WHEN ${sqlColumn('o.preparationStartedAt')} IS NOT NULL AND ${dateColumn('o.readyAt')}>=${dateColumn('o.preparationStartedAt')} AND ${reportTime('o.readyAt',from,to)} THEN 1 END) AS sample,AVG(CASE WHEN ${sqlColumn('o.status')}='completed' AND ${dateColumn('o.completedAt')}>=${dateColumn('o.createdAt')} AND ${reportTime('o.completedAt',from,to)} THEN ${duration('o.createdAt','o.completedAt')} END) AS completion FROM ${o} o WHERE 1=1 ${base}`),
    db().$queryRaw<Group[]>(Prisma.sql`SELECT ${period('o.completedAt')} AS ${sqlColumn('key')},COUNT(*) AS ${sqlColumn('count')},SUM(${sqlColumn('o.totalCents')}) AS cents FROM ${o} o WHERE ${completed} GROUP BY ${period('o.completedAt')} ORDER BY ${period('o.completedAt')}`),
    db().$queryRaw<Group[]>(Prisma.sql`SELECT ${period('o.createdAt',true)} AS ${sqlColumn('key')},COUNT(*) AS ${sqlColumn('count')} FROM ${o} o WHERE ${reportTime('o.createdAt',from,to)} ${base} GROUP BY ${period('o.createdAt',true)} ORDER BY ${period('o.createdAt',true)}`),
    db().$queryRaw<Group[]>(Prisma.sql`SELECT ${sqlColumn('i.productId')} AS ${sqlColumn('key')},${sqlColumn('i.title')} AS name,SUM(${sqlColumn('i.quantity')}) AS ${sqlColumn('count')} FROM ${i} i JOIN ${o} o ON ${sqlColumn('o.id')}=${sqlColumn('i.orderId')} WHERE ${completed} GROUP BY ${sqlColumn('i.productId')},${sqlColumn('i.title')} ORDER BY ${sqlColumn('count')} DESC LIMIT 10`),
    db().$queryRaw<Group[]>(Prisma.sql`SELECT ${sqlColumn('i.categoryId')} AS ${sqlColumn('key')},${sqlColumn('i.categoryName')} AS name,SUM(${sqlColumn('i.quantity')}) AS ${sqlColumn('count')} FROM ${i} i JOIN ${o} o ON ${sqlColumn('o.id')}=${sqlColumn('i.orderId')} WHERE ${completed} GROUP BY ${sqlColumn('i.categoryId')},${sqlColumn('i.categoryName')} ORDER BY ${sqlColumn('count')} DESC LIMIT 10`),
    db().$queryRaw<Group[]>(Prisma.sql`SELECT ${customerField('neighborhood')} AS ${sqlColumn('key')},COUNT(*) AS ${sqlColumn('count')} FROM ${o} o WHERE ${completed} AND ${sqlColumn('o.fulfillment')}='delivery' GROUP BY ${customerField('neighborhood')} ORDER BY ${sqlColumn('count')} DESC LIMIT 10`),
    db().order.groupBy({by:['paymentMethod'],where:{createdAt:time,...sw},_count:{_all:true}}),db().order.count({where:{createdAt:time,status:'cancelled',...sw}}),
  ]);
  const rows=(values:Group[])=>values.map(v=>({key:v.key||'unknown',name:v.name||v.key||'Não registrado no histórico',count:Number(v.count),...(canFinance&&v.cents!==undefined?{cents:Number(v.cents||0)}:{})}));
  let finance=null;
  if(canFinance){const [registered,paid,pending,sales,undatedPaid]=await Promise.all([db().order.aggregate({where:{createdAt:time,status:{not:'cancelled'},...sw},_sum:{totalCents:true}}),db().order.aggregate({where:{paidAt:time,...sw},_sum:{totalCents:true}}),db().order.aggregate({where:{createdAt:time,status:{not:'cancelled'},paymentStatus:'PENDING',...sw},_sum:{totalCents:true}}),db().order.aggregate({where:{completedAt:time,status:'completed',...sw},_sum:{subtotalCents:true,totalCents:true}}),db().order.count({where:{paymentStatus:'PAID',paidAt:null,...sw}})]);finance={registeredCents:registered._sum.totalCents??0,paidCents:paid._sum.totalCents??0,pendingCents:pending._sum.totalCents??0,completedCents:sales._sum.totalCents??0,averageTicketCents:completedCount?Math.round((sales._sum.subtotalCents??0)/completedCount):null,undatedPaid};}
  return {from,to,received,completed:completedCount,cancelled,active,undatedCancellations,sources:sources.map(s=>({source:s.source,count:s._count._all})),states:Object.fromEntries(states.map(s=>[s.status,s._count._all])),preparation:{averageMinutes:durations[0]?.preparation===null?null:Number(Number(durations[0]?.preparation||0).toFixed(6)),sampleSize:Number(durations[0]?.sample||0),limited:false},completionMinutes:durations[0]?.completion===null?null:Number(Number(durations[0]?.completion||0).toFixed(6)),cancellationRate:received?cancelledEntries/received:null,charts:{daily:rows(daily),hourly:rows(hourly),products:rows(products),categories:rows(categories),neighborhoods:rows(neighborhoods),payments:payments.map(p=>({key:p.paymentMethod||'UNKNOWN',name:p.paymentMethod||'Não informado',count:p._count._all}))},finance};
}
