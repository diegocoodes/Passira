import { requirePermission, hasPermission } from './authorization';
import { listStaffOrders } from './staff-orders';
import { HttpError } from './auth';
import { brl } from '@/lib/format';
import { recordLog } from './system-logs';
import { db } from './db';
import { HOMOLOGATION_SOURCE } from '@/lib/order-scope';

export async function manualPrintLines(id: number) {
  const actor = await requirePermission('orders.print');
  const source=await db().order.findUnique({where:{id},select:{source:true}});
  if(source?.source===HOMOLOGATION_SOURCE)throw new HttpError(409,'Impressão bloqueada para pedidos de homologação.');
  const { orders } = await listStaffOrders({ id, mode: hasPermission(actor, 'orders.view') ? 'history' : 'active' });
  const order = orders[0]; if (!order) throw new HttpError(404, 'Pedido não disponível para impressão.');
  const kitchen = !hasPermission(actor, 'orders.view');
  const lines = ['PASSIRA SAN MARTIN', `PEDIDO #${order.number}`, kitchen ? 'VIA DA COZINHA' : 'COMANDA DE ATENDIMENTO', order.fulfillment === 'pickup' ? 'RETIRADA' : 'ENTREGA', '', ...order.items.flatMap(item => [`${item.quantity}x ${item.title}`, ...item.details, ...(item.note && !item.details.some(detail => detail.includes(item.note)) ? [item.note] : []), ''])];
  if (!kitchen && order.customer) lines.push(order.customer.name, order.customer.phone, ...(order.fulfillment === 'delivery' ? [`${order.customer.street}, ${order.customer.number}`, `${order.customer.neighborhood} ${order.customer.cep}`, order.customer.complement] : []), `SUBTOTAL ${brl(order.subtotalCents || 0)}`, `ENTREGA ${brl(order.deliveryCents || 0)}`, `TOTAL ${brl(order.totalCents || 0)}`, `PAGAMENTO ${order.paymentMethod}`, ...(order.tenderedCents!==null&&order.tenderedCents!==undefined?[`RECEBER ${brl(order.tenderedCents)}`,`TROCO ${brl(order.changeCents||0)}`]:[]), 'CONFIRA O RECEBIMENTO', ...(order.customer.note ? [`OBSERVAÇÃO ${order.customer.note}`] : []));
  lines.push('', 'DOCUMENTO NÃO FISCAL');
  await recordLog({ action: 'printing.manual_requested', actor, entityId: String(id), details: { itemCount: order.items.length } });
  return { lines };
}
