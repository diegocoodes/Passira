import { integrationApi } from '@/server/integrations/cardapio-web/http';
import { testConnection } from '@/server/integrations/cardapio-web/token-service';
export async function POST(request: Request) { return integrationApi(request, testConnection, true); }
