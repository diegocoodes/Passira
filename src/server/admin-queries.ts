import { z } from 'zod';
import { db } from './db';
import { requirePermission, hasPermission, assertCurrentPermission } from './authorization';
import { dayBounds, todayInRecife } from '@/lib/order-status';
import { HttpError } from './auth';
import { presentOrder } from './order-service';
import { recordLog } from './system-logs';
import type { Product, Price } from '@/data/types';
import { operationalOrderWhere } from '@/lib/order-scope';

const pageSchema = z.coerce.number().int().min(1).max(100000).default(1);
function boundsFor(day: string) {
  try { return dayBounds(day); } catch { throw new HttpError(400, 'Escolha uma data válida.'); }
}
export async function readOverview(day = todayInRecife()) {
  const actor = await requirePermission('dashboard.view');
  const bounds = boundsFor(day), financial = hasPermission(actor, 'finance.view');
  const completedWhere = { ...operationalOrderWhere(), status: 'completed', completedAt: { gte: bounds.start, lt: bounds.end } };
  const [received, completed, cancelled, active, ranking] = await Promise.all([
    db().order.count({ where: { ...operationalOrderWhere(), createdAt: { gte: bounds.start, lt: bounds.end } } }),
    db().order.count({ where: completedWhere }),
    db().order.count({ where: { ...operationalOrderWhere(), status: 'cancelled', OR: [{ cancelledAt: { gte: bounds.start, lt: bounds.end } }, { cancelledAt: null, createdAt: { gte: bounds.start, lt: bounds.end } }] } }),
    db().order.count({ where: { ...operationalOrderWhere(), status: { notIn: ['completed', 'cancelled'] } } }),
    db().orderItem.groupBy({ by: ['productId', 'title', 'unitCents'], where: { order: completedWhere }, _sum: { quantity: true } }),
  ]);
  const products = new Map<string, { id: string; name: string; quantity: number; revenue: number }>();
  for (const item of ranking) {
    const row = products.get(item.productId) || { id: item.productId, name: item.title, quantity: 0, revenue: 0 };
    row.quantity += item._sum.quantity || 0; row.revenue += (item._sum.quantity || 0) * item.unitCents;
    products.set(item.productId, row);
  }
  let finance = null;
  if (financial) {
    const registeredWhere={...operationalOrderWhere(),createdAt:{gte:bounds.start,lt:bounds.end},status:{not:'cancelled'}};
    const [registered,confirmed,receivable]=await Promise.all([db().order.aggregate({where:registeredWhere,_sum:{totalCents:true}}),db().order.aggregate({where:{...registeredWhere,paymentStatus:'PAID'},_sum:{totalCents:true}}),db().order.aggregate({where:{...registeredWhere,paymentStatus:'PENDING'},_sum:{totalCents:true}})]);
    const [sales, expenses, items] = await Promise.all([
      db().order.aggregate({ where: completedWhere, _sum: { subtotalCents: true, deliveryCents: true } }),
      db().expense.aggregate({ where: { day }, _sum: { cents: true } }),
      db().orderItem.groupBy({ by: ['unitCostCents'], where: { order: completedWhere }, _sum: { quantity: true } }),
    ]);
    const revenue = sales._sum.subtotalCents || 0, expenseTotal = expenses._sum.cents || 0;
    const missingCosts = items.filter(item => item.unitCostCents === null).reduce((sum, item) => sum + (item._sum.quantity || 0), 0);
    const costs = items.reduce((sum, item) => sum + (item.unitCostCents || 0) * (item._sum.quantity || 0), 0);
    finance = { registeredSalesCents:registered._sum.totalCents||0, confirmedPaymentsCents:confirmed._sum.totalCents||0, receivableCents:receivable._sum.totalCents||0, revenue, deliveryRevenue: sales._sum.deliveryCents || 0, costs, expenses: expenseTotal, missingCosts, profit: missingCosts ? null : revenue - costs - expenseTotal };
  }
  return { day, received, completed, cancelled, active, finance, topProducts: [...products.values()].sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue).slice(0, 10).map(row => ({ id: row.id, name: row.name, quantity: row.quantity, ...(financial ? { revenue: row.revenue } : {}) })) };
}
export async function listProducts(input: unknown = {}) {
  await requirePermission('catalog.view');
  const filters = z.object({ q: z.string().trim().max(160).default(''), category: z.string().max(100).default(''), page: pageSchema }).parse(input);
  const where = { deletedAt: null, ...(filters.q ? { name: { contains: filters.q } } : {}), ...(filters.category ? { categoryId: filters.category } : {}) };
  const [rows, total, categories] = await Promise.all([
    db().product.findMany({ where, take: 20, skip: (filters.page - 1) * 20, orderBy: [{ name: 'asc' }, { id: 'asc' }], include: { variants: { select: { data: true } } } }),
    db().product.count({ where }), db().category.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ]);
  return { entries: rows.map(row => {
    const product = row.data as unknown as Product;
    const prices = row.variants.map(variant => variant.data as unknown as Price).map(price => price.cents).filter((value): value is number => value !== null);
    return { ...product, id: row.id, name: row.name, categoryId: row.categoryId, minCents: prices.length ? Math.min(...prices) : null };
  }), categories, total, page: filters.page, pageSize: 20 };
}
export async function listLegacyOrders(input: unknown = {}) {
  await requirePermission('finance.view');
  const filters = z.object({ mode: z.enum(['active', 'history']).default('active'), day: z.string().default(todayInRecife), page: pageSchema }).parse(input);
  const bounds = boundsFor(filters.day);
  const where = { ...operationalOrderWhere(), ...(filters.mode === 'active' ? { status: { notIn: ['completed', 'cancelled'] } } : { OR: [{ createdAt: { gte: bounds.start, lt: bounds.end } }, { completedAt: { gte: bounds.start, lt: bounds.end } }] }) };
  const [orders, total] = await Promise.all([
    db().order.findMany({ where, take: 20, skip: (filters.page - 1) * 20, orderBy: { id: filters.mode === 'active' ? 'asc' : 'desc' }, include: { items: true, events: { orderBy: { createdAt: 'asc' } } } }),
    db().order.count({ where }),
  ]);
  return { orders: orders.map(presentOrder), total, page: filters.page, pageSize: 20 };
}
export async function listExpenses(input: unknown = {}) {
  await requirePermission('expenses.manage');
  const filters = z.object({ day: z.string().default(todayInRecife), page: pageSchema }).parse(input); boundsFor(filters.day);
  const where = { day: filters.day };
  const [rows, total, aggregate] = await Promise.all([
    db().expense.findMany({ where, take: 20, skip: (filters.page - 1) * 20, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] }),
    db().expense.count({ where }), db().expense.aggregate({ where, _sum: { cents: true } }),
  ]);
  return { entries: rows.map(row => ({ ...row, createdAt: row.createdAt.toISOString() })), total, totalCents: aggregate._sum.cents || 0, page: filters.page, pageSize: 20 };
}
export async function createExpense(input: unknown) {
  const actor = await requirePermission('expenses.manage');
  const data = z.object({ day: z.string(), title: z.string().trim().min(2).max(150), cents: z.number().int().positive().max(100000000) }).parse(input); boundsFor(data.day);
  return db().$transaction(async tx => {
    await assertCurrentPermission(actor, 'expenses.manage', tx);
    const expense = await tx.expense.create({ data });
    await recordLog({ action: 'expenses.created', actor, entityId: expense.id, details: { cents: expense.cents } }, tx);
    return expense;
  });
}
export async function deleteExpense(id: string) {
  const actor = await requirePermission('expenses.manage'); z.string().min(1).max(100).parse(id);
  return db().$transaction(async tx => {
    await assertCurrentPermission(actor, 'expenses.manage', tx);
    const result = await tx.expense.deleteMany({ where: { id } });
    if (result.count) await recordLog({ action: 'expenses.deleted', actor, entityId: id }, tx);
    return { ok: true };
  });
}
