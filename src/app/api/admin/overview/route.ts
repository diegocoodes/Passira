import { api } from '@/server/http';
import { readOverview } from '@/server/admin-queries';
export async function GET(request: Request) { return api(() => readOverview(new URL(request.url).searchParams.get('day') || undefined), request); }
