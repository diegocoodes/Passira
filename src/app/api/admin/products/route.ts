import { requirePermission } from '@/server/authorization';
import { api, readJson } from '@/server/http';
import { saveProduct } from '@/server/admin-service';
import { listProducts } from '@/server/admin-queries';
export async function GET(request: Request) { return api(() => listProducts(Object.fromEntries(new URL(request.url).searchParams)), request); }
export async function POST(request: Request) { return api(async () => { const actor = await requirePermission('catalog.manage'); return saveProduct(await readJson(request), undefined, actor); }, request); }
