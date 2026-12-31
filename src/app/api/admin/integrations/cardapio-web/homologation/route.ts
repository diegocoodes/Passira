import { integrationApi } from '@/server/integrations/cardapio-web/http';
import { homologationWorkspace,homologationOperation } from '@/server/integrations/cardapio-web/homologation/service';
import { readJson } from '@/server/http';
export async function GET(request:Request){return integrationApi(request,homologationWorkspace);}
export async function POST(request:Request){return integrationApi(request,async()=>homologationOperation(await readJson(request)),true);}
