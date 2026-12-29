import { db } from '@/server/db';
import { recordLog } from '@/server/system-logs';
import { operationalTransaction } from '@/server/transaction';
import { getCardapioWebConfig } from './config';
import { decrypt, encrypt } from './crypto';
import { readIdentity, refreshToken, revokeToken } from './client';
import { acquireConnection, assertIntegrationActor, connectionWhere, integrationAdmin, recordFailure, releaseConnection } from './connection-service';
import { CardapioWebError, safeIntegrationError } from './errors';

export async function getValidAccessToken(forceRefresh = false) {
  const config = getCardapioWebConfig();
  const connection = await db().integrationConnection.findUnique({ where: connectionWhere(config), include: { token: true } });
  if (!connection?.enabled || !connection.token || connection.clientId !== config.clientId || !['CONNECTED', 'ERROR'].includes(connection.status)) {
    throw new CardapioWebError('CARDAPIO_WEB_REAUTH_REQUIRED', 409, 'Conecte ou autorize novamente o Cardápio Web.');
  }
  if (connection.nextRetryAt && connection.nextRetryAt > new Date()) throw new CardapioWebError('CARDAPIO_WEB_COOLDOWN', 429, 'Aguarde antes de tentar novamente.');
  if (!forceRefresh && connection.token.expiresAt.getTime() > Date.now() + 60000) {
    return decrypt(connection.token.encryptedAccessToken, config.key, `${config.environment}:${connection.id}:access`);
  }
  const { row, owner } = await acquireConnection(config);
  let requestStarted = false;
  try {
    const token = await db().integrationToken.findUnique({ where: { connectionId: row.id } });
    const current = await db().integrationConnection.findUniqueOrThrow({ where: { id: row.id } });
    if (!current.enabled || !token || row.version !== connection.version) throw new CardapioWebError('CARDAPIO_WEB_BUSY', 409, 'O estado da conexão mudou. Atualize o painel.');
    if (!forceRefresh && token.expiresAt.getTime() > Date.now() + 60000) return decrypt(token.encryptedAccessToken, config.key, `${config.environment}:${row.id}:access`);
    const refresh = decrypt(token.encryptedRefreshToken, config.key, `${config.environment}:${row.id}:refresh`);
    const started = await db().integrationConnection.updateMany({ where: { id: row.id, version: row.version, leaseOwner: owner, enabled: true }, data: { status: 'REFRESHING' } });
    if (!started.count) throw new CardapioWebError('CARDAPIO_WEB_BUSY', 409, 'O estado da conexão mudou. Atualize o painel.');
    requestStarted = true;
    const issued = await refreshToken(config, refresh);
    await operationalTransaction(async tx => {
      const changed = await tx.integrationConnection.updateMany({ where: { id: row.id, version: row.version, leaseOwner: owner, enabled: true },
        data: { status: 'CONNECTED', lastErrorCode: null, nextRetryAt: null, version: { increment: 1 } } });
      if (!changed.count) throw new CardapioWebError('CARDAPIO_WEB_BUSY', 409, 'O estado da conexão mudou. Reconecte a integração.');
      await tx.integrationToken.update({ where: { connectionId: row.id }, data: {
        encryptedAccessToken: encrypt(issued.access_token, config.key, `${config.environment}:${row.id}:access`),
        encryptedRefreshToken: encrypt(issued.refresh_token || refresh, config.key, `${config.environment}:${row.id}:refresh`),
        expiresAt: new Date(Date.now() + issued.expires_in * 1000), refreshedAt: new Date(), version: { increment: 1 },
      } });
      await recordLog({ action: 'integration.refreshed', entityId: row.id }, tx);
    });
    return issued.access_token;
  } catch (error) {
    // A failed/uncertain rotating refresh is not replayed automatically.
    const safe = safeIntegrationError(error);
    if (!requestStarted && safe.code !== 'CARDAPIO_WEB_DECRYPTION_FAILED') throw safe;
    throw await recordFailure(row, owner, safe, (requestStarted && safe.status !== 429) || safe.code === 'CARDAPIO_WEB_DECRYPTION_FAILED');
  } finally { await releaseConnection(row.id, owner); }
}

export async function testConnection() {
  const { actor } = await integrationAdmin();
  const config = getCardapioWebConfig();
  let token = await getValidAccessToken();
  let observed = await db().integrationConnection.findUniqueOrThrow({ where: connectionWhere(config), select: { version: true } });
  let identity: Awaited<ReturnType<typeof readIdentity>>;
  try { identity = await readIdentity(config, token); }
  catch (error) {
    if (!(error instanceof CardapioWebError) || error.status !== 401) {
      const lease = await acquireConnection(config, actor);
      try {
        if (lease.row.version !== observed.version) throw new CardapioWebError('CARDAPIO_WEB_BUSY', 409, 'O estado da conexão mudou. Atualize o painel.');
        throw await recordFailure(lease.row, lease.owner, error);
      }
      finally { await releaseConnection(lease.row.id, lease.owner); }
    }
    token = await getValidAccessToken(true);
    observed = await db().integrationConnection.findUniqueOrThrow({ where: connectionWhere(config), select: { version: true } });
    try { identity = await readIdentity(config, token); }
    catch (secondError) {
      const lease = await acquireConnection(config, actor);
      try {
        if (lease.row.version !== observed.version) throw new CardapioWebError('CARDAPIO_WEB_BUSY', 409, 'O estado da conexão mudou. Atualize o painel.');
        throw await recordFailure(lease.row, lease.owner, secondError, true);
      }
      finally { await releaseConnection(lease.row.id, lease.owner); }
    }
  }
  const { row, owner } = await acquireConnection(config, actor);
  if (row.version !== observed.version) {
    await releaseConnection(row.id, owner);
    throw new CardapioWebError('CARDAPIO_WEB_BUSY', 409, 'O estado da conexão mudou. Atualize o painel.');
  }
  try {
    if (identity.company.id !== row.externalStoreId || identity.application.id !== row.externalApplicationId) {
      throw new CardapioWebError('CARDAPIO_WEB_STORE_MISMATCH', 409, 'A identidade retornada não corresponde à loja conectada. Reconecte a integração.');
    }
    await operationalTransaction(async tx => {
      await assertIntegrationActor(actor, tx);
      const changed = await tx.integrationConnection.updateMany({ where: { id: row.id, version: row.version, leaseOwner: owner, enabled: true },
        data: { status: 'CONNECTED', externalStoreName: identity.company.name, scopes: identity.scopes,
          lastCheckedAt: new Date(), lastSuccessfulConnectionAt: new Date(), lastErrorCode: null, version: { increment: 1 } } });
      if (!changed.count) throw new CardapioWebError('CARDAPIO_WEB_BUSY', 409, 'O estado da conexão mudou. Atualize o painel.');
      await recordLog({ action: 'integration.checked', actor, entityId: row.id }, tx);
    });
    return { verified: true };
  } catch (error) { throw await recordFailure(row, owner, error, true); }
  finally { await releaseConnection(row.id, owner); }
}

export async function disconnectConnection() {
  const { actor } = await integrationAdmin();
  const config = getCardapioWebConfig();
  const { row, owner } = await acquireConnection(config, actor);
  try {
    const token = await operationalTransaction(async tx => {
      await assertIntegrationActor(actor, tx);
      const changed = await tx.integrationConnection.updateMany({ where: { id: row.id, version: row.version, leaseOwner: owner },
        data: { enabled: false, status: 'DISCONNECTED', disconnectedAt: new Date(), version: { increment: 1 }, lastErrorCode: null } });
      if (!changed.count) throw new CardapioWebError('CARDAPIO_WEB_BUSY', 409, 'O estado da conexão mudou. Atualize o painel.');
      await tx.integrationOAuthState.updateMany({ where: { connectionId: row.id, consumedAt: null }, data: { consumedAt: new Date(), encryptedCallback: null, encryptedCodeVerifier: '' } });
      const saved = await tx.integrationToken.findUnique({ where: { connectionId: row.id } });
      await tx.integrationToken.deleteMany({ where: { connectionId: row.id } });
      await recordLog({ action: 'integration.disconnected', actor, entityId: row.id }, tx);
      return saved;
    });
    let remoteRevoked = !token;
    if (token) {
      try {
        const access = decrypt(token.encryptedAccessToken, config.key, `${config.environment}:${row.id}:access`);
        const refresh = decrypt(token.encryptedRefreshToken, config.key, `${config.environment}:${row.id}:refresh`);
        const results = await Promise.allSettled([revokeToken(config, access), revokeToken(config, refresh)]);
        remoteRevoked = results.every(result => result.status === 'fulfilled');
      } catch { remoteRevoked = false; }
    }
    if (!remoteRevoked) await operationalTransaction(async tx => {
      await tx.integrationConnection.updateMany({ where: { id: row.id, leaseOwner: owner }, data: { lastErrorCode: 'CARDAPIO_WEB_REMOTE_REVOCATION_UNCONFIRMED' } });
      await recordLog({ action: 'integration.failed', actor, entityId: row.id, level: 'warning', details: { code: 'CARDAPIO_WEB_REMOTE_REVOCATION_UNCONFIRMED' } }, tx);
    });
    return { disconnected: true, remoteRevoked, message: remoteRevoked ? 'Integração desconectada.'
      : 'Integração desativada localmente e tokens removidos. A revogação remota não foi confirmada. Revogue também a instalação no portal Cardápio Web.' };
  } finally { await releaseConnection(row.id, owner); }
}
