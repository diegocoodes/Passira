import { HttpError } from '@/server/auth';
import { api } from '@/server/http';
import { integrationFeatures } from '@/server/integrations/cardapio-web/features';
import { sameSecret } from '@/server/integrations/cardapio-web/webhooks/receiver';
import { runIntegrationWorker } from '@/server/integrations/cardapio-web/queue/worker';
import { processWebhooksBatch } from '@/server/integrations/cardapio-web/webhooks/processor';
export const runtime='nodejs';
export const maxDuration=60;
export async function POST(request:Request){return api(async()=>{
  const secret=integrationFeatures().CARDAPIO_WEB_WORKER_SECRET;
  if(secret.length<32)throw new HttpError(503,'Processamento agendado não configurado.');
  if(!sameSecret(request.headers.get('authorization')||'',`Bearer ${secret}`))throw new HttpError(401,'Acesso ao worker não autorizado.');
  return {queue:await runIntegrationWorker(1),webhooks:await processWebhooksBatch(1)};
},request);}
