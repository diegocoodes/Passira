import { integrationApi } from '@/server/integrations/cardapio-web/http';
import { integrationWorkspace,integrationOperation } from '@/server/integrations/cardapio-web/monitoring/admin-service';
import { readJson } from '@/server/http';
export async function GET(request:Request){return integrationApi(request,()=>integrationWorkspace(Object.fromEntries(new URL(request.url).searchParams)));}
export async function POST(request:Request){return integrationApi(request,async()=>integrationOperation(await readJson(request)),true);}
