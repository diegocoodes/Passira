import { z } from 'zod';
import type { Prisma } from '@/generated/prisma/client';
import { normalizeCustomerPhone } from '@/lib/database-contracts';
import { db } from './db';
import { requirePermission, assertCurrentPermission } from './authorization';
import { operationalTransaction } from './transaction';
import { lockOperation } from './operation-lock';
import { recordLog } from './system-logs';
import { HttpError, type AuthAdmin } from './auth';

export const contactSchema = z.object({ name: z.string().trim().min(2).max(100), phone: z.string().trim().max(20).refine(v => /^\d{10,11}$/.test(normalizeCustomerPhone(v)), 'Informe telefone com DDD.'), email: z.union([z.email().max(254), z.literal('')]).default('') });
export const addressSchema = z.object({ postalCode: z.string().regex(/^\d{5}-?\d{3}$/), street: z.string().trim().min(2).max(150), number: z.string().trim().min(1).max(20), neighborhood: z.string().trim().min(2).max(300), city: z.string().trim().min(2).max(100), state: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/), complement: z.string().trim().max(150).default(''), reference: z.string().trim().max(200).default(''), label: z.string().trim().max(60).default('') });
export async function listOperationalCustomers(input: unknown) {
  await requirePermission('customers.view');
  const { q, page } = z.object({ q: z.string().trim().min(2).max(100), page: z.coerce.number().int().min(1).max(100000).default(1) }).parse(input);
  const phone = normalizeCustomerPhone(q);
  const rows = await db().customer.findMany({ where: { archivedAt: null, OR: [{ name: { contains: q } }, ...(phone.length >= 2 ? [{ normalizedPhone: { contains: phone } }] : [])] }, select: { id: true, name: true, phone: true }, orderBy: [{ name: 'asc' }, { id: 'asc' }], take: 21, skip: (page - 1) * 20 });
  return { entries: rows.slice(0, 20), nextPage: rows.length > 20 ? page + 1 : null };
}
export async function createOperationalCustomer(input: unknown) {
  const actor = await requirePermission('customers.write'), data = contactSchema.parse(input);
  return operationalTransaction(async tx => {
    await lockOperation(tx); await assertCurrentPermission(actor, 'customers.write', tx);
    const row = await tx.customer.create({ data: { name: data.name, phone: data.phone, normalizedPhone: normalizeCustomerPhone(data.phone), email: data.email || null }, select: { id: true, name: true, phone: true } });
    await recordLog({ action: 'customers.created', actor, entityId: row.id }, tx);
    return row;
  });
}
export async function listCustomerAddresses(id: string) {
  await requirePermission('customers.view'); z.string().min(1).max(100).parse(id);
  if (!await db().customer.count({ where: { id, archivedAt: null } })) throw new HttpError(404, 'Cliente não encontrado.');
  return { entries: await db().customerAddress.findMany({ where: { customerId: id, archivedAt: null }, select: { id: true, label: true, postalCode: true, street: true, number: true, neighborhood: true, city: true, state: true, complement: true, reference: true }, orderBy: [{ isDefault: 'desc' }, { id: 'asc' }], take: 20 }) };
}
export async function insertCustomerAddress(tx: Prisma.TransactionClient, actor: AuthAdmin, customerId: string, input: unknown) {
  const data = addressSchema.parse(input);
  await assertCurrentPermission(actor, 'customers.write', tx);
  if (!await tx.customer.count({ where: { id: customerId, archivedAt: null } })) throw new HttpError(404, 'Cliente não encontrado.');
  if (await tx.customerAddress.count({ where: { customerId, archivedAt: null } }) >= 20) throw new HttpError(400, 'Este cliente já tem 20 endereços salvos.');
  const row = await tx.customerAddress.create({ data: { ...data, customerId }, select: { id: true } });
  await recordLog({ action: 'customers.address_saved', actor, entityId: row.id }, tx);
  return row;
}
export async function saveCustomerAddress(id: string, input: unknown) {
  const actor = await requirePermission('customers.write');
  return operationalTransaction(async tx => { await lockOperation(tx); return insertCustomerAddress(tx, actor, id, input); });
}
