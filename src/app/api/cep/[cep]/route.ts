import { api } from '@/server/http';
import { lookupPostalCode } from '@/server/postal-code';
import { rateLimit } from '@/server/auth';
import { clientAddress } from '@/server/request-security';

export async function GET(request: Request, { params }: { params: Promise<{ cep: string }> }) {
  return api(async () => {
    await rateLimit(`postal:${clientAddress(request)}`, 60, 60);
    return lookupPostalCode((await params).cep);
  }, request);
}
