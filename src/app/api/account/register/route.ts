import { api, readJson } from '@/server/http';
import { rateLimit } from '@/server/auth';
import { registerCustomer, startCustomerSession } from '@/server/customer-auth';
import { clientAddress } from '@/server/request-security';

export async function POST(request: Request) {
  return api(async () => {
    const input = await readJson(request);
    await rateLimit(`customer-register:${clientAddress(request)}`, 10, 3600);
    const user = await registerCustomer(input);
    await startCustomerSession(user.id);
    return { user };
  }, request);
}
