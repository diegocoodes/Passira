import { integrationApi } from '@/server/integrations/cardapio-web/http';
import { readIntegrationStatus } from '@/server/integrations/cardapio-web/connection-service';
export async function GET(request: Request) { return integrationApi(request, readIntegrationStatus); }
