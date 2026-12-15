import type { Prisma } from '@/generated/prisma/client';
import { db } from './db';
import { HttpError, requireAuth, type AuthAdmin } from './auth';
import type { PermissionKey } from '@/lib/permissions';

export const hasPermission = (user: { permissionKeys: readonly PermissionKey[] }, permission: PermissionKey) => user.permissionKeys.includes(permission);
export async function requirePermission(permission: PermissionKey) {
  const user = await requireAuth();
  if (!hasPermission(user, permission)) throw new HttpError(403, 'Seu perfil não permite esta ação.');
  return user;
}
export async function requireAnyPermission(permissions: PermissionKey[]) {
  const user = await requireAuth();
  if (!permissions.some(permission => hasPermission(user, permission))) throw new HttpError(403, 'Seu perfil não permite esta ação.');
  return user;
}
export async function assertCurrentPermission(actor: AuthAdmin, permission: PermissionKey, client: Prisma.TransactionClient = db()) {
  const current = await client.admin.findUnique({ where: { id: actor.id }, include: { role: { include: { permissions: { include: { permission: true } } } } } });
  if (!current?.enabled || current.authorizationVersion !== actor.authorizationVersion) throw new HttpError(401, 'Seu acesso mudou. Entre novamente.');
  if (!current.role?.permissions.some(row => row.permission.key === permission)) throw new HttpError(403, 'Seu perfil não permite esta ação.');
}
