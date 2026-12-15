import { requirePermission } from '@/server/authorization';
import { api, readJson } from '@/server/http';
import { getStorefrontContent, saveStorefrontContent } from '@/server/storefront-content';

export async function GET(request: Request) {
  return api(async () => { await requirePermission('content.manage'); return getStorefrontContent(); }, request);
}

export async function PUT(request: Request) {
  return api(async () => { const actor = await requirePermission('content.manage'); return saveStorefrontContent(await readJson(request), actor); }, request);
}
