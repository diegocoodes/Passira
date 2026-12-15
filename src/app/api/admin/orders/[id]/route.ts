import { z } from 'zod';
import { api, readJson } from '@/server/http';
import { requireAdmin } from '@/server/auth';
import { changeStatus } from '@/server/order-service';
const status = z.enum(['received', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled']);
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) { return api(async () => {
  const actor = await requireAdmin(); const id = z.coerce.number().int().positive().parse((await params).id);
  const data = z.object({ expected: status, status, reason:z.string().trim().min(3).max(300).optional(), version: z.number().int().positive().optional() }).parse(await readJson(request));
  return changeStatus(id, data.expected, data.status, actor, data.version, data.reason);
}, request); }
