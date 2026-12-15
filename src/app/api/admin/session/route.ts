import { api } from '@/server/http';
import { adminIdentity, requireAuth } from '@/server/auth';
export async function GET(request: Request) { return api(async () => ({ user: adminIdentity(await requireAuth()) }), request); }
