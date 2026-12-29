import { api } from '@/server/http';
import { readWebhookRequest,persistWebhook,withinReceiptDeadline } from '@/server/integrations/cardapio-web/webhooks/receiver';
export const runtime='nodejs';
export async function POST(request:Request){return api(async()=>{
  const event=await readWebhookRequest(request);
  return await withinReceiptDeadline(persistWebhook(event));
},request);}
