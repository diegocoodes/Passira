import { db } from '@/server/db';
import { recordLog } from '@/server/system-logs';
import { operationalTransaction } from '@/server/transaction';
import { buildCardapioWebAuthorizationUrl, getCardapioWebConfig } from './config';
import { createPkce, decrypt, encrypt, hashOpaque, opaque } from './crypto';
import { exchangeCode, readIdentity, revokeToken } from './client';
import { acquireConnection, assertIntegrationActor, connectionWhere, integrationAdmin, recordFailure, releaseConnection } from './connection-service';
import { CardapioWebError } from './errors';
import { callbackSchema, type OAuthCallback } from './schemas';
import { sandboxCookie } from '@/server/sandbox';

export const returnCookie = sandboxCookie('passira-cw-return', 'passira-sandbox-cw-return');
const invalidState = () => new CardapioWebError('CARDAPIO_WEB_INVALID_STATE', 400, 'A autorização expirou, já foi utilizada ou não pertence a esta sessão. Inicie uma nova conexão.');

export async function beginOAuth(reconnect = false) {
  const { actor, sessionReference } = await integrationAdmin();
  const config = getCardapioWebConfig();
  await db().integrationConnection.upsert({ where: connectionWhere(config), create: { environment: config.environment, clientId: config.clientId, scopes: [] }, update: {} });
  const { row, owner } = await acquireConnection(config, actor);
  try {
    if (row.enabled && !reconnect) throw new CardapioWebError('CARDAPIO_WEB_ALREADY_CONNECTED', 409, 'A integração já está conectada. Utilize Reconectar para autorizar novamente.');
    const state = opaque(), pkce = createPkce(), version = row.version + 1;
    await operationalTransaction(async tx => {
      await assertIntegrationActor(actor, tx);
      const changed = await tx.integrationConnection.updateMany({ where: { id: row.id, version: row.version, leaseOwner: owner },
        data: { status: 'CONNECTING', enabled: false, syncPaused: true, version, lastErrorCode: null } });
      if (!changed.count) throw invalidState();
      await tx.integrationOAuthState.updateMany({ where: { connectionId: row.id, consumedAt: null }, data: { consumedAt: new Date(), encryptedCallback: null, encryptedCodeVerifier: '' } });
      // Expired secrets are removed; used hashes remain for replay detection.
      await tx.integrationOAuthState.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 86400000) } } });
      await tx.integrationOAuthState.create({ data: {
        connectionId: row.id, connectionVersion: version, stateHash: hashOpaque(state),
        encryptedCodeVerifier: encrypt(pkce.verifier, config.key, `${config.environment}:${row.id}:pkce`),
        adminId: actor.id, sessionReference, environment: config.environment, clientId: config.clientId,
        redirectUri: config.urls.callback, expiresAt: new Date(Date.now() + config.stateTtlSeconds * 1000),
      } });
      await recordLog({ action: 'integration.oauth_started', actor, entityId: row.id }, tx);
    });
    return { authorizationUrl: buildCardapioWebAuthorizationUrl({ state, codeChallenge: pkce.challenge }) };
  } finally { await releaseConnection(row.id, owner); }
}

async function findState(input: OAuthCallback) {
  const config = getCardapioWebConfig();
  const transaction = await db().integrationOAuthState.findUnique({ where: { stateHash: hashOpaque(input.state) }, include: { connection: true } });
  if (!transaction || transaction.consumedAt || transaction.expiresAt <= new Date()
    || transaction.environment !== config.environment || transaction.clientId !== config.clientId
    || transaction.redirectUri !== config.urls.callback || transaction.connectionVersion !== transaction.connection.version) throw invalidState();
  return { config, transaction };
}

// Cross-site returns cannot read the Strict administrator cookie. Store the
// encrypted return on the server and offer a same-origin POST to restore it.
export async function stageOAuthReturn(input: OAuthCallback) {
  const { config, transaction } = await findState(input);
  const receipt = opaque();
  const changed = await db().integrationOAuthState.updateMany({ where: { id: transaction.id, consumedAt: null, receiptHash: null, expiresAt: { gt: new Date() } }, data: {
    receiptHash: hashOpaque(receipt), encryptedCallback: encrypt(JSON.stringify(input), config.key, `${config.environment}:${transaction.id}:callback`),
  } });
  if (!changed.count) throw invalidState();
  return { receipt, maxAge: Math.max(1, Math.floor((transaction.expiresAt.getTime() - Date.now()) / 1000)) };
}

export async function completeStagedOAuth(receipt: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(receipt)) throw invalidState();
  const config = getCardapioWebConfig();
  const transaction = await db().integrationOAuthState.findUnique({ where: { receiptHash: hashOpaque(receipt) } });
  if (!transaction?.encryptedCallback || transaction.consumedAt || transaction.expiresAt <= new Date()) throw invalidState();
  const input = callbackSchema.safeParse(JSON.parse(decrypt(transaction.encryptedCallback, config.key, `${config.environment}:${transaction.id}:callback`)));
  if (!input.success) throw invalidState();
  return completeOAuth(input.data);
}

export async function completeOAuth(input: OAuthCallback) {
  const { actor, sessionReference } = await integrationAdmin();
  const { config, transaction } = await findState(input);
  if (transaction.adminId !== actor.id || transaction.sessionReference !== sessionReference) throw invalidState();
  const { row, owner } = await acquireConnection(config, actor);
  let issued: Awaited<ReturnType<typeof exchangeCode>> | null = null;
  let claimed = false;
  try {
    if (row.version !== transaction.connectionVersion) throw invalidState();
    const verifier = decrypt(transaction.encryptedCodeVerifier, config.key, `${config.environment}:${row.id}:pkce`);
    await operationalTransaction(async tx => {
      await assertIntegrationActor(actor, tx);
      const currentSession = await tx.session.findUnique({ where: { id: sessionReference } });
      if (!currentSession || currentSession.adminId !== actor.id || currentSession.expiresAt <= new Date()) throw invalidState();
      const changed = await tx.integrationOAuthState.updateMany({ where: { id: transaction.id, consumedAt: null, expiresAt: { gt: new Date() } },
        data: { consumedAt: new Date(), encryptedCallback: null, encryptedCodeVerifier: '' } });
      if (!changed.count || row.version !== transaction.connectionVersion) throw invalidState();
    });
    claimed = true;
    if (input.error) throw new CardapioWebError('CARDAPIO_WEB_AUTHORIZATION_DENIED', 400, 'A autorização foi cancelada ou recusada no Cardápio Web.');
    issued = await exchangeCode(config, input.code!, verifier, transaction.redirectUri);
    const identity = await readIdentity(config, issued.access_token);
    // OAuth already binds the issued token to client_id. The context's internal
    // application id is a separate identifier, not assumed equal to client_id.
    if (row.externalApplicationId && row.externalApplicationId !== identity.application.id) throw new CardapioWebError('CARDAPIO_WEB_APP_MISMATCH', 409, 'O aplicativo retornado pelo Cardápio Web não corresponde ao vínculo existente.');
    if (!identity.scopes.includes('auth')) throw new CardapioWebError('CARDAPIO_WEB_SCOPE_MISSING', 409, 'Solicite o escopo auth no cadastro do aplicativo.');
    if (row.externalStoreId && row.externalStoreId !== identity.company.id) throw new CardapioWebError('CARDAPIO_WEB_STORE_MISMATCH', 409, 'A autorização pertence a outra loja. O vínculo existente foi preservado.');
    const now = new Date();
    await operationalTransaction(async tx => {
      await assertIntegrationActor(actor, tx);
      const session = await tx.session.findUnique({ where: { id: sessionReference } });
      if (!session || session.expiresAt <= now || session.authorizationVersion !== actor.authorizationVersion) throw invalidState();
      const changed = await tx.integrationConnection.updateMany({ where: { id: row.id, version: row.version, leaseOwner: owner }, data: {
        externalStoreId: identity.company.id, externalStoreName: identity.company.name, externalApplicationId: identity.application.id, scopes: identity.scopes,
        enabled: true, status: 'CONNECTED', connectedByAdminId: actor.id, connectedAt: now, disconnectedAt: null,
        lastCheckedAt: now, lastSuccessfulConnectionAt: now, lastErrorCode: null, nextRetryAt: null, version: { increment: 1 },
      } });
      if (!changed.count) throw invalidState();
      const tokens = { encryptedAccessToken: encrypt(issued!.access_token, config.key, `${config.environment}:${row.id}:access`),
        encryptedRefreshToken: encrypt(issued!.refresh_token, config.key, `${config.environment}:${row.id}:refresh`), expiresAt: new Date(now.getTime() + issued!.expires_in * 1000) };
      await tx.integrationToken.upsert({ where: { connectionId: row.id }, create: { connectionId: row.id, ...tokens }, update: { ...tokens, version: { increment: 1 } } });
      await recordLog({ action: 'integration.connected', actor, entityId: row.id }, tx);
    });
    issued = null;
    return { connected: true };
  } catch (error) {
    if (issued) {
      // Do not leave unbound credentials active when identity or persistence fails.
      await Promise.allSettled([revokeToken(config, issued.access_token), revokeToken(config, issued.refresh_token)]);
    }
    if (claimed) throw await recordFailure(row, owner, error);
    throw error;
  } finally { await releaseConnection(row.id, owner); }
}
