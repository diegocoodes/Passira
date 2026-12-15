import { requirePermission } from '@/server/authorization';
import { api, readJson } from '@/server/http';
import { saveProduct } from '@/server/admin-service';
export async function POST(request: Request) { return api(async () => { const actor = await requirePermission('catalog.manage'); return saveProduct(await readJson(request), undefined, actor); }, request); }
