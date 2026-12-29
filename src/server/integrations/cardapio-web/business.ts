import { db } from '@/server/db';
import { getCardapioWebConfig } from './config';
import { connectionWhere } from './connection-service';
import { CardapioWebError } from './errors';
import { getValidAccessToken } from './token-service';
import { cardapioWebRequest } from './client';

export async function activeBusinessConnection(scope: string) {
  const config = getCardapioWebConfig();
  const connection = await db().integrationConnection.findUnique({where:connectionWhere(config)});
  if(!connection?.enabled || connection.clientId!==config.clientId || connection.status!=='CONNECTED' || !connection.externalStoreId) throw new CardapioWebError('CARDAPIO_WEB_NOT_CONNECTED',409,'Conecte e valide o Cardápio Web neste ambiente.');
  if(!Array.isArray(connection.scopes)||!connection.scopes.includes(scope))throw new CardapioWebError('CARDAPIO_WEB_SCOPE_MISSING',403,`Solicite a permissão ${scope} no cadastro CW.`);
  return {config,connection};
}
export async function businessGet(path:Parameters<typeof cardapioWebRequest>[1],scope:string) {
  const {config}=await activeBusinessConnection(scope);
  let token=await getValidAccessToken();
  try { return await cardapioWebRequest(config,path,{token}); }
  catch(error) {
    if(!(error instanceof CardapioWebError)||error.code!=='CARDAPIO_WEB_HTTP_401')throw error;
    token=await getValidAccessToken(true);
    return cardapioWebRequest(config,path,{token});
  }
}
