import { requirePermission } from '@/server/authorization';
import { api } from '@/server/http';
import { dashboard } from '@/server/admin-service';
import { todayInRecife } from '@/lib/order-status';
export async function GET(request: Request) { return api(async () => { await requirePermission('finance.view'); return dashboard(new URL(request.url).searchParams.get('day') || todayInRecife()); }, request); }
