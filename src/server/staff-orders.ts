import { z } from 'zod';
import { db } from './db';
import { hasPermission, requireAnyPermission } from './authorization';
import type { StaffOrder } from '@/lib/admin';
import { dayBounds, todayInRecife } from '@/lib/order-status';

export async function listStaffOrders(input: unknown = {}) {
  const actor = await requireAnyPermission(['orders.view', 'kitchen.view']);
  const filters = z.object({ before: z.coerce.number().int().positive().optional(), id: z.coerce.number().int().positive().optional(), mode: z.enum(['active', 'history']).default('active'), day: z.string().default(todayInRecife) }).parse(input);
  const kitchen = !hasPermission(actor, 'orders.view');
  const bounds = dayBounds(filters.day);
  const rows = await db().order.findMany({
    where: { ...(kitchen ? { status: { in: ['accepted', 'preparing', 'ready'] } } : filters.mode === 'history' ? filters.id ? {} : { createdAt: { gte: bounds.start, lt: bounds.end } } : { status: { in: ['received', 'accepted', 'preparing', 'ready', 'out_for_delivery'] } }), ...(filters.before ? { id: { lt: filters.before } } : {}), ...(filters.id ? { id: filters.id } : {}) },
    orderBy: { id: 'desc' }, take: 51,
    select: { id: true, status: true, version: true, fulfillment: true, source: true, createdAt: true, customer: !kitchen, totalCents: !kitchen, subtotalCents: !kitchen, deliveryCents: !kitchen, paymentMethod: !kitchen, paymentStatus: !kitchen, items: { select: { id: true, title: true, quantity: true, details: true, configuration: true, unitCents: !kitchen } } },
  });
  const orders: StaffOrder[] = rows.slice(0, 50).map(row => {
    const customer = row.customer as Record<string, string> | undefined;
    return {
      number: row.id, status: row.status, version: row.version, fulfillment: row.fulfillment, source: row.source, createdAt: row.createdAt.toISOString(),
      ...(!kitchen ? { totalCents: row.totalCents, subtotalCents: row.subtotalCents, deliveryCents: row.deliveryCents, paymentStatus: row.paymentStatus, paymentMethod: row.paymentMethod || 'UNKNOWN', customer: { name: customer?.name || '', phone: customer?.phone || '', neighborhood: customer?.neighborhood || '', street: customer?.street || '', number: customer?.number || '', cep: customer?.cep || '', complement: customer?.complement || '', note: customer?.note || '' } } : {}),
      items: row.items.map(item => ({ id: item.id, title: item.title, quantity: item.quantity, details: Array.isArray(item.details) ? item.details.filter((detail): detail is string => typeof detail === 'string') : [], note: (item.configuration as { note?: string })?.note || '', ...(!kitchen ? { unitCents: item.unitCents } : {}) })),
    };
  });
  return { orders, nextCursor: rows.length > 50 ? rows[49].id : null };
}
