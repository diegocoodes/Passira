import { createManualOrder } from '@/server/order-service';
import { api,readJson } from '@/server/http';
import { listStaffOrders } from '@/server/staff-orders';
import { listLegacyOrders } from '@/server/admin-queries';
export async function GET(request: Request) { return api(() => {
  const filters = Object.fromEntries(new URL(request.url).searchParams);
  return filters.format === 'full' ? listLegacyOrders(filters) : listStaffOrders(filters);
}, request); }

export async function POST(request:Request){return api(async()=>createManualOrder(await readJson(request)),request);}
