import { operationalOrderWhere } from '@/lib/order-scope';
import { json } from './catalog';
import { enqueueIntegrationOrder, cancelIntegrationOrder } from './integrations/cardapio-web/queue/outbox';
import { admissionDecision, assertAcceptanceCapacity } from './admission';
import { prepareOrderQuote } from './quote-order';
import { insertCustomerAddress } from './operational-customers';
import type { AuthAdmin } from './auth';
import type { ManualOrderInput } from '@/lib/order-contracts';
import { lockOperation } from './operation-lock';
import { operationalTransaction } from './transaction';
import { randomBytes, createHash } from 'node:crypto';
import { z } from 'zod';
import { db } from './db';
import { HttpError } from './auth';
import { validateCustomer } from '@/lib/orders';
import type { CartItem, Customer, Fulfillment, Order, OrderStatus, PublicOrderTracking } from '@/data/types';
import { formatCpf } from '@/lib/format';
import type { Prisma } from '@/generated/prisma/client';
import { nextStatuses } from '@/lib/order-status';
import { recordLog, type LogActor } from './system-logs';
import { requirePermission, assertCurrentPermission } from './authorization';
import type { PermissionKey } from '@/lib/permissions';

import { orderSchema,manualOrderSchema,itemSchema } from '@/lib/order-contracts';
export { orderSchema,itemSchema };
const includeOrder = { items: true, events: { orderBy: { createdAt: 'asc' as const } } };
type StoredOrder = Prisma.OrderGetPayload<{ include: typeof includeOrder }>;
export function presentOrder(order: StoredOrder): Order {
  return { updatedAt:order.updatedAt.toISOString(), estimatedAt:order.estimatedMinutes?new Date(order.createdAt.getTime()+order.estimatedMinutes*60000).toISOString():null, paymentStatus:order.paymentStatus,tenderedCents:order.tenderedCents,changeCents:order.changeCents,source:order.source, version: order.version, id: `#${order.id}`, number: order.id, token: order.token, status: order.status as OrderStatus, createdAt: order.createdAt.toISOString(), fulfillment: order.fulfillment as Fulfillment,
    customer: order.customer as unknown as Customer, subtotalCents: order.subtotalCents, deliveryCents: order.deliveryCents, totalCents: order.totalCents,
    items: order.items.map(item => ({ configuration: item.configuration as unknown as CartItem, title: item.title, details: item.details as string[], unitCents: item.unitCents })),
    events: order.events.filter(event=>event.eventType!=='PAYMENT_CONFIRMED').map(event => ({ status: event.status as OrderStatus, createdAt: event.createdAt.toISOString() })),
  };
}

export async function createOrder(input: unknown, accountId: string, date = new Date()) {
  if (!accountId) throw new HttpError(401, 'Entre na sua conta para concluir o pedido.');
  return persistOrder(orderSchema.parse(input), { accountId }, date);
}
export async function createManualOrder(input: unknown, date = new Date()) {
  const actor = await requirePermission('orders.create');
  return persistOrder(manualOrderSchema.parse(input), { actor }, date);
}
async function persistOrder(payload: z.infer<typeof orderSchema> | ManualOrderInput, context: { accountId?: string; actor?: AuthAdmin }, date: Date) {
  const actor = context.actor;
  const manual = actor ? payload as ManualOrderInput : null;
  const source = manual?.source ?? 'WEBSITE';
  const hash = createHash('sha256').update(JSON.stringify({ accountId: context.accountId ?? null, actorId: actor?.id ?? null, payload })).digest('hex');
  const legacyPayload={...payload,customer:{...payload.customer}};
  delete (legacyPayload.customer as Partial<Customer>).paymentTiming;
  const legacyHash=!actor?createHash('sha256').update(JSON.stringify({accountId:context.accountId,payload:legacyPayload})).digest('hex'):null;
  const matchesHash=(row:StoredOrder)=>row.requestHash===hash||!actor&&row.requestHash===legacyHash;
  const replay = (row: StoredOrder) => {
    if (!matchesHash(row) || row.accountId !== (context.accountId ?? null) || row.createdByAdminId !== (actor?.id ?? null)) throw new HttpError(409, 'Esta tentativa já foi usada para outro pedido. Recarregue a página.');
    return presentOrder(row);
  };
  if(payload.customer.paymentTiming==='prepaid')throw new HttpError(409,'O pagamento online ainda não está disponível. Escolha pagar no recebimento.');
  const previous = await db().order.findUnique({ where: { requestKey: payload.requestKey }, include: includeOrder });
  if (previous) return replay(previous);
  try {
    return await operationalTransaction(async tx => {
      await lockOperation(tx);
      if (actor) await assertCurrentPermission(actor, 'orders.create', tx);
      const saved = await tx.order.findUnique({ where: { requestKey: payload.requestKey }, include: includeOrder });
      if (saved) return replay(saved);
      const { accept, config } = await admissionDecision(tx, date, 'PENDING', payload.customer.paymentTiming === 'prepaid' ? 'PREPAID' : 'ON_RECEIPT');
      const reason = validateCustomer(payload.customer, payload.fulfillment === 'delivery', { requireCpf: manual ? config.manualCpfRequired : true, cash: !!manual && config.manualCashEnabled });
      if (reason) throw new HttpError(400, reason);
      const quote = await prepareOrderQuote(payload, date, tx);
      if (quote.totalCents !== payload.expectedTotalCents) throw new HttpError(409, 'Os valores do cardápio mudaram. Confira o total atualizado e confirme novamente.');
      const customer = { ...payload.customer, cpf: payload.customer.cpf ? formatCpf(payload.customer.cpf) : '' };
      if (payload.fulfillment === 'pickup') Object.assign(customer, { cep: '', street: '', number: '', neighborhood: '', complement: '' });
      const cash = customer.payment === 'cash';
      if(cash && customer.paymentTiming === 'prepaid') throw new HttpError(400, 'Dinheiro é permitido somente no recebimento.');
      if (cash && (!manual || !config.manualCashEnabled)) throw new HttpError(400, 'Dinheiro não está habilitado nos pedidos manuais.');
      if (cash && (manual!.tenderedCents === null || manual!.tenderedCents < quote.totalCents)) throw new HttpError(400, 'Informe um valor em dinheiro suficiente para o pedido.');
      if (!cash && manual?.tenderedCents !== null && manual?.tenderedCents !== undefined) throw new HttpError(400, 'Informe valor recebido somente para pagamento em dinheiro.');
      let customerId = manual?.customerId ?? null;
      if (actor && customerId) {
        await assertCurrentPermission(actor, 'customers.view', tx);
        if (!await tx.customer.count({ where: { id: customerId, archivedAt: null } })) throw new HttpError(404, 'Cliente não encontrado.');
      }
      if (actor && manual?.saveCustomer && !customerId) {
        await assertCurrentPermission(actor, 'customers.write', tx);
        const row = await tx.customer.create({ data: { name: customer.name, phone: customer.phone, normalizedPhone: customer.phone.replace(/\D/g, '') } });
        customerId = row.id;
        await recordLog({ action: 'customers.created', actor, entityId: row.id }, tx);
      }
      if (actor && manual?.saveAddress && payload.fulfillment === 'delivery') {
        if (!customerId) throw new HttpError(400, 'Salve o cliente antes de guardar o endereço.');
        await insertCustomerAddress(tx, actor, customerId, { postalCode: customer.cep, street: customer.street, number: customer.number, neighborhood: customer.neighborhood, city: manual.customer.city, state: manual.customer.state, complement: customer.complement });
      }
      const { items, ...amounts } = quote;
      const order = await tx.order.create({ data: {
        ...amounts, accountId: context.accountId ?? null, customerId, source, createdByAdminId: actor?.id ?? null,
        token: randomBytes(24).toString('hex'), requestKey: payload.requestKey, requestHash: hash,
        fulfillment: payload.fulfillment, customer: json(customer), paymentMethod: customer.payment.toUpperCase(), paymentTiming: customer.paymentTiming === 'prepaid' ? 'PREPAID' : 'ON_RECEIPT', paymentStatus: 'PENDING',
        tenderedCents: cash ? manual!.tenderedCents : null, changeCents: cash ? manual!.tenderedCents! - quote.totalCents : null,
        status: accept ? 'accepted' : 'received', acceptedAt: accept ? date : null, version: accept ? 2 : 1,
        items: { create: items }, events: { create: [
          { status: 'received', actorType: actor ? 'ADMIN' : 'CUSTOMER', actorAdminId: actor?.id ?? null, eventType: 'CREATED', source, orderVersion: 1 },
          ...(accept ? [{ status: 'accepted', previousStatus: 'received', actorType: 'SYSTEM', eventType: 'AUTO_ACCEPTED', source: 'SYSTEM', orderVersion: 2 }] : []),
        ] },
      }, include: includeOrder });
      if (accept) await enqueueIntegrationOrder(tx, order.id);
      await recordLog({ action: 'orders.created', actor, entityId: String(order.id), details: { totalCents: order.totalCents, itemCount: payload.items.reduce((n, item) => n + item.quantity, 0), status: order.status as OrderStatus } }, tx);
      if (accept) await recordLog({ action: 'orders.auto_accepted', entityId: String(order.id), details: { status: 'accepted' } }, tx);
      return presentOrder(order);
    });
  } catch (error) {
    const saved = await db().order.findUnique({ where: { requestKey: payload.requestKey }, include: includeOrder });
    if (saved && matchesHash(saved)) return replay(saved);
    throw error;
  }
}
export async function customerOrders(accountId: string, before?: number) {
  if (!accountId) throw new HttpError(401, 'Entre na sua conta para ver seus pedidos.');
  if (before !== undefined && (!Number.isSafeInteger(before) || before < 1 || before > 2147483647)) throw new HttpError(400, 'Página de pedidos inválida.');
  const rows = await db().order.findMany({ where: { ...operationalOrderWhere(), accountId, ...(before ? { id: { lt: before } } : {}) }, orderBy: { id: 'desc' }, take: 21, include: includeOrder });
  return { orders: rows.slice(0, 20).map(presentOrder), nextCursor: rows.length > 20 ? rows[19].id : null };
}
export async function customerOrder(accountId: string, number: number) {
  if (!accountId) throw new HttpError(401, 'Entre na sua conta para ver seu pedido.');
  if (!Number.isSafeInteger(number) || number < 1 || number > 2147483647) throw new HttpError(404, 'Pedido não encontrado.');
  const order = await db().order.findFirst({ where: { id: number, accountId, ...operationalOrderWhere() }, include: includeOrder });
  if (!order) throw new HttpError(404, 'Pedido não encontrado.');
  return presentOrder(order);
}
export async function trackedOrder(token: string) {
  if (!/^[a-f0-9]{48}$/.test(token)) throw new HttpError(404, 'Pedido não encontrado.');
  const order = await db().order.findUnique({ where: { token }, include: includeOrder });
  if (!order) throw new HttpError(404, 'Pedido não encontrado.');
  return presentOrder(order);
}
export async function trackedOrderByNumber(number: number): Promise<PublicOrderTracking> {
  if (!Number.isSafeInteger(number) || number < 1 || number > 2147483647) throw new HttpError(400, 'Informe um número de pedido válido.');
  const order = await db().order.findUnique({ where: { id: number }, select: { id: true, status: true, fulfillment: true, createdAt: true, updatedAt:true,estimatedMinutes:true,events: { where:{eventType:{not:'PAYMENT_CONFIRMED'}}, select: { status: true, createdAt: true }, orderBy: { createdAt: 'asc' } } } });
  if (!order) throw new HttpError(404, 'Pedido não encontrado. Confira o número e tente novamente.');
  return { updatedAt:order.updatedAt.toISOString(),estimatedAt:order.estimatedMinutes?new Date(order.createdAt.getTime()+order.estimatedMinutes*60000).toISOString():null,id: `#${order.id}`, number: order.id, status: order.status as OrderStatus, fulfillment: order.fulfillment as Fulfillment, createdAt: order.createdAt.toISOString(), events: order.events.map(event => ({ status: event.status as OrderStatus, createdAt: event.createdAt.toISOString() })) };
}
export async function changeStatus(id: number, expected: OrderStatus, status: OrderStatus, actor?: LogActor, expectedVersion?: number, reason?: string) {
  const permission: PermissionKey = ({ received: 'orders.accept', accepted: 'orders.accept', preparing: 'orders.prepare', ready: 'orders.ready', out_for_delivery: 'orders.dispatch', completed: 'orders.complete', cancelled: 'orders.cancel' } as const)[status];
  const authorized = await requirePermission(permission);
  if(reason!==undefined)reason=z.string().trim().min(3).max(300).parse(reason);
  actor = authorized;
  return operationalTransaction(async tx => {
    await lockOperation(tx);
    await assertCurrentPermission(authorized, permission, tx);
    const order = await tx.order.findFirst({ where: { id, ...operationalOrderWhere() } });
    if (!order) throw new HttpError(404, 'Pedido não encontrado.');
    if (order.status !== expected || (expectedVersion !== undefined && order.version !== expectedVersion)) throw new HttpError(409, 'O pedido mudou. Atualize o painel.');
    if (!nextStatuses(expected, order.fulfillment as Fulfillment).includes(status)) throw new HttpError(400, 'Essa mudança de etapa não é permitida.');
    if (status === 'accepted') await assertAcceptanceCapacity(tx);
    const now = new Date();
    const timestamps = { ...(status === 'accepted' ? { acceptedAt: now } : {}), ...(status === 'preparing' ? { preparationStartedAt: now } : {}), ...(status === 'ready' ? { readyAt: now } : {}), ...(status === 'out_for_delivery' ? { dispatchedAt: now } : {}), ...(status === 'completed' ? { completedAt: now } : {}), ...(status === 'cancelled' ? { cancelledAt: now } : {}) };
    const result = await tx.order.updateMany({ where: { id, status: expected, version: order.version }, data: { status, version: { increment: 1 }, ...timestamps } });
    if (!result.count) throw new HttpError(409, 'O pedido mudou. Atualize o painel.');
    await tx.orderEvent.create({ data: { orderId: id, status, previousStatus: expected, actorAdminId: authorized.id, actorType: 'ADMIN', eventType: 'STATUS_CHANGED', orderVersion: order.version + 1, source: 'ADMIN', reason:reason||null } });
    if (status === 'accepted') await enqueueIntegrationOrder(tx, id);
    if (status === 'cancelled') await cancelIntegrationOrder(tx, id);
    await recordLog({ action: 'orders.status_changed', actor, entityId: String(id), details: { previousStatus: expected, status } }, tx);
    return { ok: true };
  });
}
