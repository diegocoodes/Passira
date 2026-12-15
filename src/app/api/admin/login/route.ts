import { z } from 'zod';
import { api, readJson } from '@/server/http';
import { db } from '@/server/db';
import { HttpError, hashPassword, rateLimit, startSession, verifyPassword, digest } from '@/server/auth';
import { safeRecordLog } from '@/server/system-logs';
import { clientAddress } from '@/server/request-security';
const dummyHash = hashPassword('invalid-password-placeholder');
export async function POST(request: Request) {
  return api(async () => {
    const data = z.object({ email: z.string().trim().pipe(z.email().max(191)), password: z.string().max(256) }).parse(await readJson(request));
    const email = data.email.toLowerCase();
    await rateLimit(`login-ip:${clientAddress(request)}`, 50, 900);
    await rateLimit(`login:${email}`, 10, 900);
    const admin = await db().admin.findUnique({ where: { email }, include: { role: true } });
    const valid = await verifyPassword(data.password, admin?.passwordHash || await dummyHash);
    if (!admin || !valid || !admin.enabled || !admin.role) {
      await safeRecordLog({ action: 'access.login_failed', level: 'warning' });
      throw new HttpError(401, 'Email ou senha incorretos.');
    }
    await startSession(admin.id, admin);
    // Successful authentication resets consecutive failures for this account.
    // The independent IP throttle still limits repeated successful requests.
    await db().rateLimit.deleteMany({ where: { id: digest(`login:${email}`) } });
    return { ok: true };
  }, request);
}
