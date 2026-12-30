import { randomBytes, createHash } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { cookies } from 'next/headers';
import { db } from './db';
import { recordLog, setLogActor, type LogActor } from './system-logs';
import { permissionLabels, roleSlugs, type PermissionKey, type RoleSlug } from '@/lib/permissions';
import type { AdminIdentity } from '@/lib/admin';
import { sandboxCookie } from './sandbox';

const COOKIE = sandboxCookie('passira-admin', 'passira-sandbox-admin');
export { hashPassword, verifyPassword } from './passwords';
export const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const sessionContext = new AsyncLocalStorage<string>();
// Allows server jobs and isolated service tests to use the same persisted
// session authentication. No identity or permission is accepted from payloads.
export function withAdminSession<T>(token: string, handler: () => T) { return sessionContext.run(token, handler); }
export async function adminFromToken(token?: string) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const session = await db().session.findUnique({ where: { id: digest(token) }, include: { admin: { include: { role: { include: { permissions: { include: { permission: true } } } } } } } });
  const admin = session?.admin, role = admin?.role;
  if (!session || session.expiresAt <= new Date() || !admin?.enabled || session.authorizationVersion !== admin.authorizationVersion || !role || !roleSlugs.includes(role.slug as RoleSlug)) return null;
  const permissionKeys = role.permissions.map(row => row.permission.key).filter((key): key is PermissionKey => key in permissionLabels);
  return { ...admin, role, permissionKeys };
}
export type AuthAdmin = NonNullable<Awaited<ReturnType<typeof adminFromToken>>>;
export const adminIdentity = (admin: AuthAdmin): AdminIdentity => ({ id: admin.id, name: admin.name || 'Administrador', email: admin.email, roleSlug: admin.role.slug as RoleSlug, roleName: admin.role.name, permissionKeys: admin.permissionKeys });
export async function currentAdmin() { return adminFromToken(sessionContext.getStore() ?? (await cookies()).get(COOKIE)?.value); }
export async function currentAdminSessionReference() {
  const token = sessionContext.getStore() ?? (await cookies()).get(COOKIE)?.value;
  return token && /^[a-f0-9]{64}$/.test(token) ? digest(token) : null;
}
export const getCurrentAdmin = currentAdmin;
export async function requireAdmin() {
  const admin = await currentAdmin();
  if (!admin) throw new HttpError(401, 'Entre no painel para continuar.');
  setLogActor(admin);
  return admin;
}
export const requireAuth = requireAdmin;
export async function startSession(adminId: string, actor?: LogActor) {
  const jar = await cookies();
  const previousToken = jar.get(COOKIE)?.value;
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await db().$transaction(async tx => {
    const admin = await tx.admin.findUnique({ where: { id: adminId }, include: { role: true } });
    if (!admin?.enabled || !admin.role) throw new HttpError(401, 'Email ou senha incorretos.');
    await tx.session.deleteMany({ where: { OR: [
      ...(previousToken ? [{ id: digest(previousToken) }] : []),
      { adminId, expiresAt: { lte: new Date() } },
    ] } });
    await tx.session.create({ data: { id: digest(token), adminId, expiresAt, authorizationVersion: admin.authorizationVersion } });
    await tx.admin.update({ where: { id: adminId }, data: { lastLoginAt: new Date() } });
    await recordLog({ action: 'access.login', actor }, tx);
  });
  jar.set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', expires: expiresAt });
}
export async function endSession() {
  const jar = await cookies(), token = jar.get(COOKIE)?.value;
  if (token) await db().$transaction(async tx => {
    const session = await tx.session.findUnique({ where: { id: digest(token) }, include: { admin: true } });
    const deleted = await tx.session.deleteMany({ where: { id: digest(token) } });
    if (session && deleted.count) await recordLog({ action: 'access.logout', actor: session.admin }, tx);
  });
  if (COOKIE.startsWith('__Host-')) jar.set(COOKIE, '', { httpOnly: true, secure: true, sameSite: 'strict', path: '/', maxAge: 0 });
  else jar.delete(COOKIE);
}
export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
export async function rateLimit(key: string, limit: number, seconds: number) {
  const id = digest(key), now = new Date(), expiresAt = new Date(now.getTime() + seconds * 1000);
  await db().rateLimit.updateMany({ where: { id, expiresAt: { lt: now } }, data: { hits: 0, expiresAt } });
  const row = await db().rateLimit.upsert({ where: { id }, create: { id, hits: 1, expiresAt }, update: { hits: { increment: 1 } } });
  if (row.hits > limit) throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos.');
}
