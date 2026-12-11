import { api } from '@/server/http';
import { trackedOrder } from '@/server/order-service';
import { rateLimit } from '@/server/auth';
import { clientAddress } from '@/server/request-security';
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  return api(async () => {
    await rateLimit(`tracking:${clientAddress(request)}`, 60, 60);
    return trackedOrder((await params).token);
  }, request);
}
