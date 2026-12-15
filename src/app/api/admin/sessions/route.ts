import { api, checkOrigin } from '@/server/http';
import { requireAuth } from '@/server/auth';
import { db } from '@/server/db';
import { recordLog } from '@/server/system-logs';
export async function DELETE(request: Request) { return api(async () => {
  checkOrigin(request); const actor = await requireAuth();
  await db().$transaction(async tx => {
    await tx.admin.update({ where: { id: actor.id }, data: { authorizationVersion: { increment: 1 } } });
    await tx.session.deleteMany({ where: { adminId: actor.id } });
    await recordLog({ action: 'employees.sessions_revoked', actor, entityId: actor.id }, tx);
  });
  return { ok: true };
}, request); }
