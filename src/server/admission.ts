import { operationalOrderWhere } from '@/lib/order-scope';
import { z } from 'zod';
import type { Prisma } from '@/generated/prisma/client';
import { automationSchema, capacityStatuses, type StoreStatus } from '@/lib/automation';
import { storeOpen } from '@/lib/menu';
import { db } from './db';
import { readHours } from './business-hours';
import { HttpError } from './auth';
import { requirePermission, assertCurrentPermission } from './authorization';
import { operationalTransaction } from './transaction';
import { lockOperation } from './operation-lock';
import { recordLog } from './system-logs';

export async function readAutomation(tx: Prisma.TransactionClient = db()) {
  const row = await tx.automationSettings.findUniqueOrThrow({ where: { id: 'store' } });
  return automationSchema.parse({ ...row, overflowPolicy: row.overflowPolicy ?? 'ACCEPT' });
}
export async function adminAutomation() {
  await requirePermission('automation.manage');
  return readAutomation();
}
export async function saveAutomation(input: unknown) {
  const actor = await requirePermission('automation.manage'), data = automationSchema.parse(input);
  return operationalTransaction(async tx => {
    await lockOperation(tx);
    await assertCurrentPermission(actor, 'automation.manage', tx);
    const { revision, ...fields } = data;
    const result = await tx.automationSettings.updateMany({ where: { id: 'store', revision }, data: { ...fields, revision: { increment: 1 } } });
    if (!result.count) throw new HttpError(409, 'A configuração mudou. Atualize antes de salvar.');
    await recordLog({ action: 'automation.saved', actor, details: { enabled: fields.automaticAcceptanceEnabled } }, tx);
    return readAutomation(tx);
  });
}
export const activePauseWhere = (now: Date) => ({ endedAt: null, startedAt: { lte: now }, OR: [{ scheduledEndAt: null }, { scheduledEndAt: { gt: now } }] });
export async function readStoreStatus(tx: Prisma.TransactionClient = db(), now = new Date()): Promise<StoreStatus> {
  const [hours, config, pause] = await Promise.all([
    readHours(tx), readAutomation(tx), tx.storePause.findFirst({ where: activePauseWhere(now), orderBy: [{ startedAt: 'desc' }, { id: 'desc' }] }),
  ]);
  const open = storeOpen(now, hours);
  const capacityReached = config.orderLimitEnabled && await tx.order.count({ where: { ...operationalOrderWhere(), status: { in: capacityStatuses } } }) >= config.maxConcurrentOrders!;
  return {
    open: open && !pause && !(capacityReached && config.overflowPolicy === 'REJECT'),
    paused: !!pause, capacityReached,
    message: pause ? pause.publicMessage || 'Estamos com os pedidos temporariamente pausados.' : !open ? 'Estamos fora do horário de atendimento.' : capacityReached && config.overflowPolicy === 'REJECT' ? 'Nossa capacidade de atendimento está completa. Tente novamente em breve.' : 'Estamos recebendo pedidos.',
    resumesAt: pause?.scheduledEndAt?.toISOString() ?? null,
  };
}
// Caller must hold the StoreSettings lock for the full admission and persistence.
export async function admissionDecision(tx: Prisma.TransactionClient, now: Date, paymentStatus = 'PENDING', paymentTiming = 'ON_RECEIPT') {
  const status = await readStoreStatus(tx, now), config = await readAutomation(tx);
  if (!status.open) throw new HttpError(409, status.message);
  const accept = config.automaticAcceptanceEnabled && (!status.capacityReached || config.overflowPolicy === 'ACCEPT') && (paymentStatus === 'PAID' || paymentStatus === 'PENDING' && paymentTiming === 'ON_RECEIPT' && config.acceptPendingPayment);
  return { accept, config };
}
export async function assertAcceptanceCapacity(tx: Prisma.TransactionClient) {
  const config = await readAutomation(tx);
  if (config.orderLimitEnabled && config.overflowPolicy !== 'ACCEPT' && await tx.order.count({ where: { ...operationalOrderWhere(), status: { in: capacityStatuses } } }) >= config.maxConcurrentOrders!) {
    throw new HttpError(409, 'O limite de pedidos simultâneos foi atingido. Aguarde uma conclusão antes de aceitar.');
  }
}

export async function listStorePauses() {
  await requirePermission('store.pause');
  const now = new Date();
  const [active, history] = await Promise.all([
    db().storePause.findMany({ where: activePauseWhere(now), orderBy: { startedAt: 'desc' }, take: 20 }),
    db().storePause.findMany({ orderBy: [{ startedAt: 'desc' }, { id: 'desc' }], take: 30 }),
  ]);
  const present = (p: typeof history[number]) => ({ id: p.id, reason: p.reason, publicMessage: p.publicMessage, startedAt: p.startedAt.toISOString(), scheduledEndAt: p.scheduledEndAt?.toISOString() ?? null, endedAt: p.endedAt?.toISOString() ?? null });
  return { active: active.map(present), history: history.map(present) };
}
export async function startStorePause(input: unknown) {
  const actor = await requirePermission('store.pause');
  const data = z.object({ reason: z.string().trim().min(3).max(300), publicMessage: z.string().trim().max(200).default('Estamos com os pedidos temporariamente pausados.'), minutes: z.number().int().min(1).max(1440).nullable() }).parse(input);
  return operationalTransaction(async tx => {
    await lockOperation(tx); await assertCurrentPermission(actor, 'store.pause', tx);
    const now = new Date();
    if (await tx.storePause.count({ where: activePauseWhere(now) })) throw new HttpError(409, 'Já existe uma pausa ativa. Retome o atendimento antes de criar outra.');
    const row = await tx.storePause.create({ data: { reason: data.reason, publicMessage: data.publicMessage, startedAt: now, scheduledEndAt: data.minutes === null ? null : new Date(now.getTime() + data.minutes * 60000), createdByAdminId: actor.id } });
    await recordLog({ action: 'store.paused', actor, entityId: row.id }, tx);
    return { id: row.id };
  });
}
export async function endStorePause(id: string) {
  const actor = await requirePermission('store.pause'); z.string().min(1).max(100).parse(id);
  return operationalTransaction(async tx => {
    await lockOperation(tx); await assertCurrentPermission(actor, 'store.pause', tx);
    const result = await tx.storePause.updateMany({ where: { id, endedAt: null }, data: { endedAt: new Date(), endedByAdminId: actor.id } });
    if (!result.count) throw new HttpError(409, 'Esta pausa já foi encerrada ou não existe.');
    await recordLog({ action: 'store.resumed', actor, entityId: id }, tx);
    return { ok: true };
  });
}
