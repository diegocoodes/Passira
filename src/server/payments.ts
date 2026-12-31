import { z } from 'zod';
import { requirePermission, assertCurrentPermission } from './authorization';
import { lockOperation } from './operation-lock';
import { operationalTransaction } from './transaction';
import { HttpError } from './auth';
import { recordLog } from './system-logs';
import { operationalOrderWhere } from '@/lib/order-scope';

export async function confirmOrderPayment(id: number, input: unknown) {
  const actor = await requirePermission('orders.payment');
  z.number().int().positive().parse(id);
  const { version } = z.object({ version: z.number().int().positive() }).parse(input);
  return operationalTransaction(async tx => {
    await lockOperation(tx); await assertCurrentPermission(actor, 'orders.payment', tx);
    const order = await tx.order.findFirst({ where: { id, ...operationalOrderWhere() } });
    if (!order) throw new HttpError(404, 'Pedido não encontrado.');
    if (order.status === 'cancelled') throw new HttpError(409, 'Pedido cancelado não pode receber confirmação de pagamento.');
    if (order.paymentStatus === 'PAID') return { ok: true };
    if (order.version !== version || order.paymentStatus !== 'PENDING') throw new HttpError(409, 'O pedido mudou. Atualize antes de confirmar o recebimento.');
    const updated = await tx.order.updateMany({ where: { id, version, paymentStatus: 'PENDING' }, data: { paymentStatus: 'PAID', paidAt: new Date(), version: { increment: 1 } } });
    if (!updated.count) throw new HttpError(409, 'O pedido mudou. Atualize o painel.');
    await tx.orderEvent.create({ data: { orderId: id, status: order.status, eventType: 'PAYMENT_CONFIRMED', actorType: 'ADMIN', actorAdminId: actor.id, source: 'ADMIN', orderVersion: version + 1, reason: 'Recebimento confirmado pela equipe.' } });
    await recordLog({ action: 'orders.payment_confirmed', actor, entityId: String(id), details: { totalCents: order.totalCents } }, tx);
    return { ok: true };
  });
}
