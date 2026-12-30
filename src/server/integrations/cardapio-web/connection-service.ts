import type { IntegrationConnection, Prisma } from '@/generated/prisma/client';
import type { CardapioWebStatus } from '@/lib/cardapio-web';
import { logActions } from '@/lib/system-logs';
import { db } from '@/server/db';
import { currentAdminSessionReference, requireAuth, type AuthAdmin } from '@/server/auth';
import { assertCurrentPermission, hasPermission } from '@/server/authorization';
import { recordLog } from '@/server/system-logs';
import { operationalTransaction } from '@/server/transaction';
import { getCardapioWebConfig, type CardapioWebConfig } from './config';
import { opaque } from './crypto';
import { CardapioWebError, safeIntegrationError } from './errors';

export async function integrationAdmin() {
  const actor = await requireAuth();
  if (actor.role.slug !== 'ADMIN' || !hasPermission(actor, 'settings.manage')) {
    throw new CardapioWebError('CARDAPIO_WEB_FORBIDDEN', 403, 'Somente administradores podem gerenciar a integração.');
  }
  const sessionReference = await currentAdminSessionReference();
  if (!sessionReference) throw new CardapioWebError('CARDAPIO_WEB_SESSION_REQUIRED', 401, 'Entre novamente no painel.');
  return { actor, sessionReference };
}

export const connectionWhere = (config: CardapioWebConfig) => ({ provider_environment_localStoreKey: {
  provider: 'CARDAPIO_WEB', environment: config.environment, localStoreKey: 'store',
} });

export async function assertIntegrationActor(actor: AuthAdmin, tx: Prisma.TransactionClient) {
  await assertCurrentPermission(actor, 'settings.manage', tx);
  const current = await tx.admin.findUniqueOrThrow({ where: { id: actor.id }, include: { role: true } });
  if (current.role?.slug !== 'ADMIN') throw new CardapioWebError('CARDAPIO_WEB_FORBIDDEN', 403, 'Somente administradores podem gerenciar a integração.');
}

// Lease and version live in the database and work across server instances.
export async function acquireConnection(config: CardapioWebConfig, actor?: AuthAdmin) {
  const owner = opaque();
  return operationalTransaction(async tx => {
    if (actor) await assertIntegrationActor(actor, tx);
    const row = await tx.integrationConnection.findUnique({ where: connectionWhere(config) });
    if (!row) throw new CardapioWebError('CARDAPIO_WEB_NOT_CONNECTED', 409, 'Conecte o Cardápio Web primeiro.');
    if (row.clientId !== config.clientId) throw new CardapioWebError('CARDAPIO_WEB_CLIENT_CHANGED', 409, 'O aplicativo configurado mudou. Restaure o client_id anterior antes de desconectar.');
    if (row.nextRetryAt && row.nextRetryAt > new Date()) throw new CardapioWebError('CARDAPIO_WEB_COOLDOWN', 429, 'Aguarde antes de tentar novamente.');
    const updated = await tx.integrationConnection.updateMany({ where: { id: row.id, version: row.version,
      OR: [{ leaseUntil: null }, { leaseUntil: { lte: new Date() } }] },
    data: { leaseOwner: owner, leaseUntil: new Date(Date.now() + config.timeoutMs * 4 + 15000) } });
    if (!updated.count) throw new CardapioWebError('CARDAPIO_WEB_BUSY', 409, 'Há outra operação em andamento. Aguarde e atualize o status.');
    return { row, owner };
  });
}
export async function releaseConnection(id: string, owner: string) {
  await db().integrationConnection.updateMany({ where: { id, leaseOwner: owner }, data: { leaseOwner: null, leaseUntil: null } });
}

export async function recordFailure(row: IntegrationConnection, owner: string, error: unknown, reauth = false) {
  const safe = safeIntegrationError(error);
  await operationalTransaction(async tx => {
    const changed = await tx.integrationConnection.updateMany({ where: { id: row.id, leaseOwner: owner, version: row.version },
      data: { status: reauth || safe.status === 401 ? 'REAUTH_REQUIRED' : 'ERROR', enabled: reauth || safe.status === 401 ? false : row.enabled, lastErrorCode: safe.code,
        lastCheckedAt: new Date(),
        nextRetryAt: safe.retryAfterSeconds ? new Date(Date.now() + safe.retryAfterSeconds * 1000) : null } });
    if (changed.count) await recordLog({ action: 'integration.failed', entityId: row.id, level: 'warning', details: { code: safe.code } }, tx);
  });
  return safe;
}

export async function readIntegrationStatus(): Promise<CardapioWebStatus> {
  await integrationAdmin();
  let config: CardapioWebConfig;
  const empty: CardapioWebStatus = { status: 'NOT_CONFIGURED', configured: false, available: false,
    environment: process.env.CARDAPIO_WEB_ENVIRONMENT === 'production' ? 'production' : 'sandbox',
    storeId: null, storeName: null, connectedAt: null, lastCheckedAt: null, lastSuccessfulConnectionAt: null,
    scopes: [], error: null, canDisconnect: false, history: [] };
  try { config = getCardapioWebConfig(); }
  catch {
    return { ...empty, status: process.env.CARDAPIO_WEB_CLIENT_ID && process.env.CARDAPIO_WEB_ENCRYPTION_KEY
      && process.env.CARDAPIO_WEB_ENABLED !== 'true' ? 'DISABLED' : 'NOT_CONFIGURED',
      error: 'A integração está desativada ou incompleta. Configure a URL pública, o client_id e a chave no servidor antes de habilitar.' };
  }
  const row = await db().integrationConnection.findUnique({ where: connectionWhere(config) });
  if (!row) return { ...empty, configured: true, available: true, status: 'DISCONNECTED' };
  const pending = row.status === 'CONNECTING' ? await db().integrationOAuthState.findFirst({ where: {
    connectionId: row.id, consumedAt: null, expiresAt: { gt: new Date() }, connectionVersion: row.version,
  }, select: { id: true } }) : null;
  // Exact registered actions avoid LIKE's collation conflict with MariaDB bound parameters.
  const actions = Object.keys(logActions).filter(action => action.startsWith('integration.'));
  const history = await db().systemLog.findMany({ where: { entityId: row.id, action: { in: actions } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 15, select: { id: true, summary: true, createdAt: true, details: true } });
  const token = await db().integrationToken.findUnique({ where: { connectionId: row.id }, select: { id: true } });
  return { ...empty, configured: true, available: row.clientId === config.clientId,
    status: row.clientId !== config.clientId ? 'ERROR' : (row.status === 'CONNECTING' && !pending) || (row.status === 'REFRESHING' && (!row.leaseUntil || row.leaseUntil <= new Date())) ? 'REAUTH_REQUIRED' : row.status,
    storeId: row.externalStoreId, storeName: row.externalStoreName, connectedAt: row.connectedAt?.toISOString() || null,
    lastCheckedAt: row.lastCheckedAt?.toISOString() || null, lastSuccessfulConnectionAt: row.lastSuccessfulConnectionAt?.toISOString() || null,
    scopes: Array.isArray(row.scopes) ? row.scopes.filter((scope): scope is string => typeof scope === 'string') : [],
    canDisconnect: Boolean(token || pending),
    error: row.clientId !== config.clientId ? 'O client_id configurado é diferente do aplicativo conectado.'
      : row.lastErrorCode ? `A última operação não foi concluída. Código: ${row.lastErrorCode}.`
        : row.status === 'CONNECTING' && !pending ? 'A autorização expirou. Inicie uma nova conexão.' : null,
    history: history.map(entry => ({ id: entry.id, summary: entry.summary, createdAt: entry.createdAt.toISOString(),
      code: typeof entry.details === 'object' && entry.details && !Array.isArray(entry.details) && typeof entry.details.code === 'string' ? entry.details.code : null })),
  };
}
