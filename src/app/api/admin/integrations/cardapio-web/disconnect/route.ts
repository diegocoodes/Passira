import { integrationApi } from '@/server/integrations/cardapio-web/http';
import { disconnectConnection } from '@/server/integrations/cardapio-web/token-service';
export async function POST(request: Request) { return integrationApi(request, disconnectConnection, true); }
