import { z } from 'zod';
import { db } from './db';
import { hashPassword, HttpError } from './auth';
import { requirePermission, assertCurrentPermission } from './authorization';
import { operationalTransaction } from './transaction';
import { createEmployeeSchema, employeeSchema, resetEmployeePasswordSchema } from '@/lib/employees';
import { recordLog } from './system-logs';

const publicFields = { id: true, name: true, email: true, enabled: true, lastLoginAt: true, role: { select: { slug: true, name: true } } } as const;
const listSchema = z.object({ q: z.string().trim().max(100).default(''), role: z.enum(['', 'ADMIN', 'MANAGER', 'ATTENDANT', 'KITCHEN']).default(''), status: z.enum(['', 'active', 'inactive']).default(''), page: z.coerce.number().int().min(1).max(100000).default(1) });
export async function listEmployees(input: unknown) {
  await requirePermission('employees.manage');
  const filters = listSchema.parse(input), pageSize = 20;
  const where = { ...(filters.q ? { OR: [{ name: { contains: filters.q } }, { email: { contains: filters.q.toLowerCase() } }] } : {}), ...(filters.role ? { role: { slug: filters.role } } : {}), ...(filters.status ? { enabled: filters.status === 'active' } : {}) };
  const [rows, total] = await Promise.all([db().admin.findMany({ where, select: publicFields, orderBy: [{ name: 'asc' }, { id: 'asc' }], skip: (filters.page - 1) * pageSize, take: pageSize }), db().admin.count({ where })]);
  return { entries: rows.map(row => ({ ...row, lastLoginAt: row.lastLoginAt?.toISOString() ?? null })), total, page: filters.page, pageSize };
}

export async function createEmployee(input: unknown) {
  const actor = await requirePermission('employees.manage');
  const { password, roleSlug, ...data } = createEmployeeSchema.parse(input);
  const passwordHash = await hashPassword(password);
  try {
    return await operationalTransaction(async tx => {
      await tx.role.update({ where: { slug: 'ADMIN' }, data: { updatedAt: new Date() } });
      await assertCurrentPermission(actor, 'employees.manage', tx);
      const role = await tx.role.findUnique({ where: { slug: roleSlug } });
      if (!role) throw new HttpError(400, 'Perfil não disponível.');
      const employee = await tx.admin.create({ data: { ...data, roleId: role.id, passwordHash }, select: publicFields });
      await recordLog({ action: 'employees.created', actor, entityId: employee.id, details: { role: roleSlug } }, tx);
      return { ...employee, lastLoginAt: null };
    });
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') throw new HttpError(409, 'Este email já está cadastrado.');
    throw error;
  }
}

export async function updateEmployee(id: string, input: unknown) {
  const actor = await requirePermission('employees.manage');
  const data = employeeSchema.parse(input);
  try {
    return await operationalTransaction(async tx => {
      // The same row is locked by every employee mutation, serializing
      // last-administrator checks across processes and supported connectors.
      await tx.role.update({ where: { slug: 'ADMIN' }, data: { updatedAt: new Date() } });
      await assertCurrentPermission(actor, 'employees.manage', tx);
      const current = await tx.admin.findUnique({ where: { id }, include: { role: true } });
      if (!current) throw new HttpError(404, 'Funcionário não encontrado.');
      if (current.enabled && current.role?.slug === 'ADMIN' && (!data.enabled || data.roleSlug !== 'ADMIN')) {
        const activeAdmins = await tx.admin.count({ where: { enabled: true, role: { slug: 'ADMIN' } } });
        if (activeAdmins <= 1) throw new HttpError(409, 'Mantenha pelo menos um administrador ativo.');
      }
      const role = await tx.role.findUnique({ where: { slug: data.roleSlug } });
      if (!role) throw new HttpError(400, 'Perfil não disponível.');
      const result = await tx.admin.update({ where: { id }, data: { name: data.name, email: data.email, enabled: data.enabled, roleId: role.id, authorizationVersion: { increment: 1 } }, select: publicFields });
      await tx.session.deleteMany({ where: { adminId: id } });
      await recordLog({ action: 'employees.updated', actor, entityId: id, details: { role: data.roleSlug, enabled: data.enabled } }, tx);
      return { ...result, lastLoginAt: result.lastLoginAt?.toISOString() ?? null };
    });
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') throw new HttpError(409, 'Este email já está cadastrado.');
    throw error;
  }
}

export async function resetEmployeePassword(id: string, input: unknown) {
  const actor = await requirePermission('employees.manage');
  const { password } = resetEmployeePasswordSchema.parse(input), passwordHash = await hashPassword(password);
  return operationalTransaction(async tx => {
    await tx.role.update({ where: { slug: 'ADMIN' }, data: { updatedAt: new Date() } });
    await assertCurrentPermission(actor, 'employees.manage', tx);
    if (!await tx.admin.findUnique({ where: { id }, select: { id: true } })) throw new HttpError(404, 'Funcionário não encontrado.');
    await tx.admin.update({ where: { id }, data: { passwordHash, authorizationVersion: { increment: 1 } } });
    await tx.session.deleteMany({ where: { adminId: id } });
    await recordLog({ action: 'employees.password_reset', actor, entityId: id }, tx);
    return { ok: true };
  });
}

export async function revokeEmployeeSessions(id: string) {
  const actor = await requirePermission('employees.manage');
  return operationalTransaction(async tx => {
    await tx.role.update({ where: { slug: 'ADMIN' }, data: { updatedAt: new Date() } });
    await assertCurrentPermission(actor, 'employees.manage', tx);
    if (!await tx.admin.findUnique({ where: { id }, select: { id: true } })) throw new HttpError(404, 'Funcionário não encontrado.');
    await tx.admin.update({ where: { id }, data: { authorizationVersion: { increment: 1 } } });
    await tx.session.deleteMany({ where: { adminId: id } });
    await recordLog({ action: 'employees.sessions_revoked', actor, entityId: id }, tx);
    return { ok: true };
  });
}
