import {jobStatuses} from '@/lib/cardapio-web-contracts';
import { localDateSchema } from '@/lib/database-contracts';
import { z } from 'zod';
import { db } from './db';
import { hasPermission, requireAnyPermission } from './authorization';
import type { StaffOrder } from '@/lib/admin';
import { dayBounds, todayInRecife } from '@/lib/order-status';
import { operationalOrderWhere,operationalOrderSources } from '@/lib/order-scope';

export async function listStaffOrders(input: unknown = {}) {
  const actor = await requireAnyPermission(['orders.view', 'kitchen.view']);
  const filters = z.object({ integration:z.enum(['','NOT_APPLICABLE',...jobStatuses]).default(''), before: z.coerce.number().int().positive().optional(), id: z.coerce.number().int().positive().optional(), status:z.enum(['','received','accepted','preparing','ready','out_for_delivery','completed','cancelled']).default(''), fulfillment:z.enum(['','pickup','delivery']).default(''), source:z.enum(['',...operationalOrderSources]).default(''), from:localDateSchema.optional(), to:localDateSchema.optional(), mode: z.enum(['active', 'history']).default('active'), day: localDateSchema.default(todayInRecife) }).parse(input);
  const kitchen = !hasPermission(actor, 'orders.view');
  const bounds = dayBounds(filters.day);
  const rows = await db().order.findMany({
    where: { ...(!kitchen&&filters.integration?{integrationOrders:filters.integration==='NOT_APPLICABLE'?{none:{connection:{environment:process.env.CARDAPIO_WEB_ENVIRONMENT==='production'?'production':'sandbox'}}}:{some:{result:filters.integration,connection:{environment:process.env.CARDAPIO_WEB_ENVIRONMENT==='production'?'production':'sandbox'}}}}:{}), AND:[operationalOrderWhere(),...(filters.status?[{status:filters.status}]:[])],...(filters.fulfillment?{fulfillment:filters.fulfillment}:{}),...(filters.source?{source:filters.source}:{}),...(filters.from||filters.to?{createdAt:{...(filters.from?{gte:dayBounds(filters.from).start}:{}),...(filters.to?{lt:dayBounds(filters.to).end}:{})}}:{}), ...(kitchen ? { status: { in: ['accepted', 'preparing', 'ready'] } } : filters.mode === 'history' ? filters.id ? {} : { createdAt: { gte: bounds.start, lt: bounds.end } } : { status: { in: ['received', 'accepted', 'preparing', 'ready', 'out_for_delivery'] } }), ...(filters.before ? { id: { lt: filters.before } } : {}), ...(filters.id ? { id: filters.id } : {}) },
    orderBy: { id: 'desc' }, take: 51,
    select: { integrationOrders:!kitchen?{where:{connection:{environment:process.env.CARDAPIO_WEB_ENVIRONMENT==='production'?'production':'sandbox'}},take:1,select:{result:true,lastSyncedAt:true}}:false, id: true, status: true, version: true, fulfillment: true, source: true, createdAt: true, events:{where:{eventType:{not:'PAYMENT_CONFIRMED'}},select:{createdAt:true},orderBy:{createdAt:'desc'},take:1}, customer: !kitchen, totalCents: !kitchen, subtotalCents: !kitchen, deliveryCents: !kitchen, paymentMethod: !kitchen, paymentStatus: !kitchen, paymentTiming:!kitchen,tenderedCents:!kitchen,changeCents:!kitchen, items: { select: { id: true, title: true, quantity: true, details: true, configuration: true, unitCents: !kitchen } } },
  });
  const orders: StaffOrder[] = rows.slice(0, 50).map(row => {
    const customer = row.customer as Record<string, string> | undefined;
    return {
      number: row.id, status: row.status, version: row.version, fulfillment: row.fulfillment, source: row.source, stageStartedAt:(row.events[0]?.createdAt||row.createdAt).toISOString(), createdAt: row.createdAt.toISOString(),
      ...(!kitchen ? { integration:{status:row.integrationOrders?.[0]?.result||'NOT_APPLICABLE',lastSyncedAt:row.integrationOrders?.[0]?.lastSyncedAt?.toISOString()||null}, totalCents: row.totalCents, subtotalCents: row.subtotalCents, deliveryCents: row.deliveryCents, paymentTiming:row.paymentTiming,tenderedCents:row.tenderedCents,changeCents:row.changeCents,paymentStatus: row.paymentStatus, paymentMethod: row.paymentMethod || 'UNKNOWN', customer: { name: customer?.name || '', phone: customer?.phone || '', neighborhood: customer?.neighborhood || '', street: customer?.street || '', number: customer?.number || '', cep: customer?.cep || '', complement: customer?.complement || '', note: customer?.note || '' } } : {}),
      items: row.items.map(item => ({ id: item.id, title: item.title, quantity: item.quantity, details: Array.isArray(item.details) ? item.details.filter((detail): detail is string => typeof detail === 'string') : [], note: (item.configuration as { note?: string })?.note || '', ...(!kitchen ? { unitCents: item.unitCents } : {}) })),
    };
  });
  return { orders, syncedAt:new Date().toISOString(), nextCursor: rows.length > 50 ? rows[49].id : null };
}
