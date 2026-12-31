import { operationalAnalytics } from './reporting-sql';
import { z } from 'zod';
import { localDateSchema } from '@/lib/database-contracts';
import { operationalOrderSources, operationalSourceWhere } from '@/lib/order-scope';
import { todayInRecife, dayBounds } from '@/lib/order-status';
import { writeCsv } from '@/lib/csv';
import { db } from './db';
import { requirePermission, hasPermission } from './authorization';
import { listStaffOrders } from './staff-orders';
import { HttpError } from './auth';

const rangeSchema = z.object({ from: localDateSchema.default(todayInRecife), to: localDateSchema.default(todayInRecife), source: z.enum(['', ...operationalOrderSources]).default('') });
function range(input: unknown) {
  const filters = rangeSchema.parse(input), start = dayBounds(filters.from).start, end = dayBounds(filters.to).end;
  if (end <= start || end.getTime() - start.getTime() > 93 * 86400000) throw new HttpError(400, 'Escolha um período de até 93 dias, em ordem crescente.');
  return { ...filters, time: { gte: start, lt: end }, sourceWhere: operationalSourceWhere(filters.source) };
}
export async function operationalMetrics(input: unknown = {}) {
  const actor = await requirePermission('dashboard.view'), filters = range(input);
  return operationalAnalytics(filters, hasPermission(actor, 'finance.view'));
}

export { listHistory as listOrderHistory,exportHistory as exportOrderHistory } from './history-service';
export async function historyDetail(id: number, cursor?: string) {
  await requirePermission('orders.view'); z.number().int().positive().max(2147483647).parse(id); if (cursor) z.string().min(1).max(100).parse(cursor);
  const { orders } = await listStaffOrders({ id, mode: 'history' });
  if (!orders.length) throw new HttpError(404, 'Pedido não encontrado.');
  const [events, jobs] = await Promise.all([
    db().orderEvent.findMany({ where: { orderId: id }, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}), orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 51, select: { id: true, eventType: true, status: true, previousStatus: true, createdAt: true, actorType: true, actorAdmin: { select: { name: true } }, source: true, reason: true, orderVersion: true } }),
    db().printJob.findMany({ where: { orderId: id }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 20, select: { id: true, status: true, documentType: true, copySequence: true, printer: { select: { name: true } } } }),
  ]);
  return { order: orders[0], printJobs: jobs,integrationEvents:(await db().integrationJob.findMany({where:{integrationOrder:{orderId:id,connection:{environment:process.env.CARDAPIO_WEB_ENVIRONMENT==='production'?'production':'sandbox'}},eventType:'CREATE',status:{in:['SENT','CONFIRMED']},completedAt:{not:null}},select:{id:true,completedAt:true},take:10})).map(r=>({id:r.id,createdAt:r.completedAt!.toISOString(),label:'Recebimento externo confirmado pelo Cardápio Web'})), nextCursor: events.length > 50 ? events[49].id : null, events: events.slice(0, 50).map(e => ({ ...e, actorAdmin: undefined, actor: e.actorAdmin?.name || (e.actorType === 'SYSTEM' ? 'Sistema' : e.actorType === 'CUSTOMER' ? 'Cliente' : e.actorType==='INTEGRATION'?'Cardápio Web':'Não informado'), createdAt: e.createdAt.toISOString() })) };
}
