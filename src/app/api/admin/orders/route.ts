import { api } from '@/server/http';
import { listStaffOrders } from '@/server/staff-orders';
export async function GET(request: Request) { return api(() => listStaffOrders(Object.fromEntries(new URL(request.url).searchParams)), request); }
