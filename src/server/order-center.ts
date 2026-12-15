import { z } from 'zod';
import { db } from './db';
import { requireAnyPermission, hasPermission } from './authorization';
import { HttpError } from './auth';
export async function orderHistory(id: number) {
    const actor = await requireAnyPermission(['orders.view', 'kitchen.view']);
    z.number().int().positive().parse(id);
    const order = await db().order.findUnique({ where: { id }, select: { status: true } });
    if (!order || (!hasPermission(actor, 'orders.view') && !['accepted', 'preparing', 'ready'].includes(order.status)))
        throw new HttpError(404, 'Pedido não encontrado.');
    const events = await db().orderEvent.findMany({ where: { orderId: id }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: 200, select: { id: true, eventType:true,status: true, createdAt: true, actorType: true, reason: true, actorAdmin: { select: { name: true } } } });
    return { events: events.map(e => ({ id: e.id, eventType:e.eventType, status: e.status, createdAt: e.createdAt.toISOString(), actor: e.actorAdmin?.name || e.actorType, reason: hasPermission(actor, 'orders.view') ? e.reason : null })) };
}
