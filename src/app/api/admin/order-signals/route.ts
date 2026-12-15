import { api } from '@/server/http';
import { requirePermission } from '@/server/authorization';
import { db } from '@/server/db';
export async function GET(request: Request) { return api(async () => {
  await requirePermission('orders.view');
  const rows = await db().order.findMany({ where: { status: { notIn: ['completed', 'cancelled'] } }, select: { id: true, status: true }, orderBy: { id: 'desc' }, take: 100 });
  return { orders: rows.map(row => ({ id: `#${row.id}`, number: row.id, status: row.status })) };
}, request); }
