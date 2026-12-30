import './load-env.cjs';
import { runIntegrationWorker } from '../src/server/integrations/cardapio-web/queue/worker';
import { processWebhooksBatch } from '../src/server/integrations/cardapio-web/webhooks/processor';
import { db } from '../src/server/db';

async function main(){try{console.log(JSON.stringify({queue:await runIntegrationWorker(),webhooks:await processWebhooksBatch()}));}finally{await db().$disconnect();}}
main().catch(()=>{console.error('Falha no processamento da integração. Consulte o painel.');process.exitCode=1;});
