import { integrationApi } from '@/server/integrations/cardapio-web/http';
import { beginOAuth } from '@/server/integrations/cardapio-web/oauth';
export async function POST(request: Request) { return integrationApi(request, () => beginOAuth(true), true); }
