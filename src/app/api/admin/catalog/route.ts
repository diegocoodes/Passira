import { requirePermission } from '@/server/authorization';
import { api } from '@/server/http';
import { adminCatalog } from '@/server/admin-service';
export async function GET(request: Request) { return api(async () => { await requirePermission('catalog.view'); return adminCatalog(); }, request); }
