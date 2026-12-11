import { randomBytes, createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { db } from './db';
import { recordLog, setLogActor, type LogActor } from './system-logs';

const COOKIE = 'passira-admin';
export { hashPassword, verifyPassword } from './passwords';
export const digest = (token: string) => createHash('sha256').update(token).digest('hex');
export async function currentAdmin() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const session = await db().session.findUnique({ where: { id: digest(token) }, include: { admin: true } });
  return session && session.expiresAt > new Date() ? session.admin : null;
}
export async function requireAdmin() {
  const admin = await currentAdmin();
  if (!admin) throw new HttpError(401, 'Entre no painel para continuar.');
  setLogActor(admin);
  return admin;
}
export async function startSession(adminId: string, actor?: LogActor) {
  const jar = await cookies();
  const previousToken = jar.get(COOKIE)?.value;
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await db().$transaction(async tx => {
    await tx.session.deleteMany({ where: { OR: [
      ...(previousToken ? [{ id: digest(previousToken) }] : []),
      { adminId, expiresAt: { lte: new Date() } },
    ] } });
    await tx.session.create({ data: { id: digest(token), adminId, expiresAt } });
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
  jar.delete(COOKIE);
}
export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
export async function rateLimit(key: string, limit: number, seconds: number) {
  const id = digest(key), now = new Date(), expiresAt = new Date(now.getTime() + seconds * 1000);
  await db().rateLimit.updateMany({ where: { id, expiresAt: { lt: now } }, data: { hits: 0, expiresAt } });
  const row = await db().rateLimit.upsert({ where: { id }, create: { id, hits: 1, expiresAt }, update: { hits: { increment: 1 } } });
  if (row.hits > limit) throw new HttpError(429, 'Muitas tentativas. Aguarde alguns minutos.');
}
