import { api, checkOrigin } from '@/server/http';
import { CardapioWebError } from './errors';

export function integrationApi(request: Request, handler: () => Promise<unknown>, mutation = false) {
  return api(async () => {
    if (mutation) checkOrigin(request);
    try { return await handler(); }
    catch (error) {
      if (!(error instanceof CardapioWebError)) throw error;
      return Response.json({ code: error.code, error: error.message }, { status: error.status === 401 ? 409 : error.status,
        headers: { 'Cache-Control': 'no-store', ...(error.retryAfterSeconds ? { 'Retry-After': String(error.retryAfterSeconds) } : {}) } });
    }
  }, request);
}
