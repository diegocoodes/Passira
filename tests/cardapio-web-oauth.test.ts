import test, { before, beforeEach, after, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { createClient } from '@libsql/client';
import { db } from '../src/server/db';
import { digest, withAdminSession } from '../src/server/auth';
import { beginOAuth, completeOAuth, completeStagedOAuth, stageOAuthReturn } from '../src/server/integrations/cardapio-web/oauth';
import { disconnectConnection, getValidAccessToken, testConnection } from '../src/server/integrations/cardapio-web/token-service';
import { readIntegrationStatus } from '../src/server/integrations/cardapio-web/connection-service';
import { getCardapioWebConfig } from '../src/server/integrations/cardapio-web/config';
import { encrypt, decrypt } from '../src/server/integrations/cardapio-web/crypto';
import { CardapioWebError } from '../src/server/integrations/cardapio-web/errors';
import { logActions } from '../src/lib/system-logs';
import { GET as statusRoute } from '../src/app/api/admin/integrations/cardapio-web/status/route';
import { POST as connectRoute } from '../src/app/api/admin/integrations/cardapio-web/connect/route';
import { GET as callbackRoute } from '../src/app/api/integrations/cardapio-web/oauth/callback/route';

const folder = mkdtempSync(path.join(tmpdir(), 'passira-cw-'));
process.env.DATABASE_URL = `file:${path.join(folder, 'oauth.db').replaceAll('\\', '/')}`;
process.env.VERCEL = '';
process.env.APP_PUBLIC_URL = 'https://restaurantepassira.com.br';
process.env.CARDAPIO_WEB_ENABLED = 'true';
process.env.CARDAPIO_WEB_ENVIRONMENT = 'sandbox';
process.env.CARDAPIO_WEB_CLIENT_ID = 'test-app';
process.env.CARDAPIO_WEB_ENCRYPTION_KEY = randomBytes(32).toString('base64');
process.env.CARDAPIO_WEB_HTTP_TIMEOUT_MS = '100';
process.env.CARDAPIO_WEB_REDIRECT_URI = '';
const session = randomBytes(32).toString('hex');
const otherSession = randomBytes(32).toString('hex');
const kitchenSession = randomBytes(32).toString('hex');
const root = <T>(operation: () => T) => withAdminSession(session, operation);
const denied = (code: string) => (error: unknown) => error instanceof CardapioWebError && error.code === code;
const config = () => getCardapioWebConfig();
const connection = () => db().integrationConnection.findFirstOrThrow();
const savedToken = async () => db().integrationToken.findUniqueOrThrow({ where: { connectionId: (await connection()).id } });
const callback = config().urls.callback;
const tokenPayload = (suffix = 'initial') => ({ access_token: `access-${suffix}`, refresh_token: `refresh-${suffix}`, token_type: 'Bearer', expires_in: 7200, scope: 'auth orders' });
const identity = (store = 'store-123') => ({ user: { id: 10, name: 'Fixture', email: 'fixture@example.test' },
  company: { id: store, name: 'Loja fixture' }, application: { id: 'test-app', name: 'Aplicativo fixture' }, scopes: ['auth', 'orders'] });

function provider(t: TestContext, override?: (url: string, init: RequestInit) => Promise<Response | undefined> | Response | undefined) {
  const calls: { url: string; form: URLSearchParams; init: RequestInit }[] = [];
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = String(input), form = new URLSearchParams(init.body as URLSearchParams);
    calls.push({ url, form, init });
    assert.ok(url.startsWith('https://integracao.sandbox.cardapioweb.com/'));
    const response = await override?.(url, init);
    if (response) return response;
    if (url.endsWith('/token')) return Response.json(tokenPayload(form.get('grant_type') === 'refresh_token' ? 'renewed' : 'initial'));
    if (url.endsWith('/context')) return Response.json(identity());
    if (url.endsWith('/revoke')) return new Response(null, { status: 200 });
    throw new Error('Unexpected provider endpoint');
  });
  return calls;
}
async function authorization() {
  const result = await root(() => beginOAuth(true));
  const url = new URL(result.authorizationUrl);
  return { state: url.searchParams.get('state')!, code: 'test-authorization-code', url };
}
async function connected() {
  const input = await authorization();
  await root(() => completeOAuth(input));
  return input;
}

before(async () => {
  const raw = createClient({ url: process.env.DATABASE_URL! });
  for (const name of readdirSync('prisma/sqlite/migrations').filter(name => /^\d/.test(name)).sort()) {
    await raw.executeMultiple(readFileSync(`prisma/sqlite/migrations/${name}/migration.sql`, 'utf8'));
  }
  raw.close();
  for (const [id, slug, token] of [['cw-admin', 'ADMIN', session], ['cw-other', 'ADMIN', otherSession], ['cw-kitchen', 'KITCHEN', kitchenSession]]) {
    const role = await db().role.findUniqueOrThrow({ where: { slug } });
    await db().admin.create({ data: { id, email: `${id}@example.test`, passwordHash: 'unused-test-hash', roleId: role.id } });
    await db().session.create({ data: { id: digest(token), adminId: id, expiresAt: new Date(Date.now() + 86400000) } });
  }
});
beforeEach(async () => {
  await db().integrationOAuthState.deleteMany();
  await db().integrationToken.deleteMany();
  await db().integrationConnection.deleteMany();
  await db().systemLog.deleteMany({ where: { action: { startsWith: 'integration.' } } });
  process.env.CARDAPIO_WEB_ENABLED = 'true';
  process.env.CARDAPIO_WEB_ENVIRONMENT = 'sandbox';
  process.env.CARDAPIO_WEB_CLIENT_ID = 'test-app';
});
after(async () => { await db().$disconnect(); });

test('full OAuth persists PKCE server side, confirms identity, encrypts tokens and exposes only safe status', async t => {
  const calls = provider(t);
  const input = await authorization();
  const state = await db().integrationOAuthState.findFirstOrThrow();
  assert.equal(state.stateHash, createHash('sha256').update(input.state).digest('hex'));
  assert.notEqual(state.encryptedCodeVerifier, input.url.searchParams.get('code_challenge'));
  const verifier = decrypt(state.encryptedCodeVerifier, config().key, `sandbox:${state.connectionId}:pkce`);
  assert.equal(input.url.searchParams.get('code_challenge'), createHash('sha256').update(verifier).digest('base64url'));
  assert.equal(input.url.searchParams.get('redirect_uri'), callback);
  const response = await root(() => callbackRoute(new Request(`${callback}?state=${input.state}&code=${input.code}`)));
  assert.equal(response.status, 303);
  assert.equal(response.headers.get('location'), config().urls.installation);
  const tokenRequest = calls.find(call => call.url.endsWith('/token'))!;
  assert.equal(tokenRequest.form.get('code_verifier'), verifier);
  assert.equal(tokenRequest.form.get('redirect_uri'), callback);
  assert.equal(tokenRequest.form.get('client_id'), 'test-app');
  assert.equal((tokenRequest.init.headers as Record<string, string>)['Content-Type'], 'application/x-www-form-urlencoded');
  const saved = await savedToken();
  assert.ok(!JSON.stringify(saved).includes('access-initial'));
  assert.equal(decrypt(saved.encryptedAccessToken, config().key, `sandbox:${state.connectionId}:access`), 'access-initial');
  const status = await root(readIntegrationStatus);
  assert.equal(status.status, 'CONNECTED');
  assert.equal(status.storeId, 'store-123');
  assert.deepEqual(status.scopes, ['auth', 'orders']);
  const publicData = JSON.stringify(status);
  for (const secret of [verifier, input.state, session, 'access-initial', 'refresh-initial', 'passwordHash']) assert.ok(!publicData.includes(secret));
  assert.ok(status.history.some(entry => entry.summary.includes('conectado')));
  assert.equal((await db().integrationOAuthState.findFirstOrThrow()).encryptedCodeVerifier, '');
});

test('callback rejects missing or mismatched state, wrong session, expiration and replay without a second exchange', async t => {
  const calls = provider(t);
  const input = await authorization();
  await assert.rejects(withAdminSession(otherSession, () => completeOAuth(input)), denied('CARDAPIO_WEB_INVALID_STATE'));
  await assert.rejects(root(() => completeOAuth({ state: 'x'.repeat(43), code: 'test' })), denied('CARDAPIO_WEB_INVALID_STATE'));
  assert.equal(calls.length, 0);
  await db().integrationOAuthState.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
  await assert.rejects(root(() => completeOAuth(input)), denied('CARDAPIO_WEB_INVALID_STATE'));
  const fresh = await authorization();
  await root(() => completeOAuth(fresh));
  await assert.rejects(root(() => completeOAuth(fresh)), denied('CARDAPIO_WEB_INVALID_STATE'));
  assert.equal(calls.filter(call => call.url.endsWith('/token')).length, 1);
  assert.equal((await connection()).status, 'CONNECTED');
});

test('callback cancellation consumes state and records no provider secrets', async t => {
  const calls = provider(t), input = await authorization();
  await assert.rejects(root(() => completeOAuth({ state: input.state, error: 'access_denied' })), denied('CARDAPIO_WEB_AUTHORIZATION_DENIED'));
  assert.equal(calls.length, 0);
  assert.ok((await db().integrationOAuthState.findFirstOrThrow()).consumedAt);
  assert.equal(await db().integrationToken.count(), 0);
  assert.equal((await connection()).lastErrorCode, 'CARDAPIO_WEB_AUTHORIZATION_DENIED');
});

test('Strict session return is staged encrypted and bound to the initiating session', async t => {
  provider(t);
  const input = await authorization();
  const staged = await stageOAuthReturn(input);
  const row = await db().integrationOAuthState.findFirstOrThrow();
  assert.ok(!row.encryptedCallback?.includes(input.code));
  assert.notEqual(row.receiptHash, staged.receipt);
  await assert.rejects(stageOAuthReturn(input), denied('CARDAPIO_WEB_INVALID_STATE'));
  await assert.rejects(withAdminSession(otherSession, () => completeStagedOAuth(staged.receipt)), denied('CARDAPIO_WEB_INVALID_STATE'));
  await root(() => completeStagedOAuth(staged.receipt));
  await assert.rejects(root(() => completeStagedOAuth(staged.receipt)), denied('CARDAPIO_WEB_INVALID_STATE'));
  assert.equal((await connection()).status, 'CONNECTED');
});

test('automatic refresh uses expiration, persists rotated tokens and serializes concurrent requests', async t => {
  const calls = provider(t, async (url, init) => {
    if (url.endsWith('/token') && new URLSearchParams(init.body as URLSearchParams).get('grant_type') === 'refresh_token') {
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    return undefined;
  });
  await connected();
  assert.equal(await getValidAccessToken(), 'access-initial');
  await db().integrationToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
  const results = await Promise.allSettled([getValidAccessToken(), getValidAccessToken(), getValidAccessToken()]);
  assert.ok(results.some(result => result.status === 'fulfilled' && result.value === 'access-renewed'));
  assert.equal(calls.filter(call => call.form.get('grant_type') === 'refresh_token').length, 1);
  const row = await connection(), token = await savedToken();
  assert.equal(row.status, 'CONNECTED');
  assert.equal(decrypt(token.encryptedRefreshToken, config().key, `sandbox:${row.id}:refresh`), 'refresh-renewed');
  assert.ok(token.refreshedAt && token.expiresAt > new Date());
});

test('401 identity response refreshes once and retests with the renewed Bearer', async t => {
  let contexts = 0;
  const calls = provider(t, (url) => url.endsWith('/context') && ++contexts === 2 ? Response.json({ private: 'do not expose' }, { status: 401 }) : undefined);
  await connected();
  await root(testConnection);
  assert.equal(calls.filter(call => call.form.get('grant_type') === 'refresh_token').length, 1);
  assert.equal((await connection()).status, 'CONNECTED');
  assert.ok((await root(readIntegrationStatus)).lastCheckedAt);
});

test('failed refresh is bounded and requires reauthorization, without replaying a rotating token', async t => {
  const calls = provider(t, (url, init) => url.endsWith('/token') && new URLSearchParams(init.body as URLSearchParams).get('grant_type') === 'refresh_token'
    ? Response.json({ error: 'invalid_grant', error_description: 'refresh-secret' }, { status: 400 }) : undefined);
  await connected();
  await db().integrationToken.updateMany({ data: { expiresAt: new Date(0) } });
  await assert.rejects(getValidAccessToken(), denied('CARDAPIO_WEB_HTTP_400'));
  assert.equal((await connection()).status, 'REAUTH_REQUIRED');
  await assert.rejects(getValidAccessToken(), denied('CARDAPIO_WEB_REAUTH_REQUIRED'));
  assert.equal(calls.filter(call => call.form.get('grant_type') === 'refresh_token').length, 1);
  assert.ok(!JSON.stringify(await root(readIntegrationStatus)).includes('refresh-secret'));
});

test('provider 429 honors Retry-After and prevents immediate retries', async t => {
  const calls = provider(t, (url, init) => url.endsWith('/token') && new URLSearchParams(init.body as URLSearchParams).get('grant_type') === 'refresh_token'
    ? Response.json({}, { status: 429, headers: { 'Retry-After': '60' } }) : undefined);
  await connected(); await db().integrationToken.updateMany({ data: { expiresAt: new Date(0) } });
  await assert.rejects(getValidAccessToken(), denied('CARDAPIO_WEB_HTTP_429'));
  await assert.rejects(getValidAccessToken(), denied('CARDAPIO_WEB_COOLDOWN'));
  assert.equal(calls.filter(call => call.form.get('grant_type') === 'refresh_token').length, 1);
});

test('identity mismatch cannot replace a previously bound store and temporary tokens are revoked', async t => {
  let contexts = 0;
  const calls = provider(t, url => url.endsWith('/context') ? Response.json(identity(++contexts > 1 ? 'other-store' : 'store-123')) : undefined);
  await connected();
  const input = await authorization();
  await assert.rejects(root(() => completeOAuth(input)), denied('CARDAPIO_WEB_STORE_MISMATCH'));
  assert.equal((await connection()).externalStoreId, 'store-123');
  assert.equal(calls.filter(call => call.url.endsWith('/revoke')).length, 2);
});

test('incomplete token response never produces a connected state', async t => {
  provider(t, url => url.endsWith('/token') ? Response.json({ access_token: 'secret-incomplete' }) : undefined);
  await assert.rejects(root(async () => completeOAuth(await authorization())), denied('CARDAPIO_WEB_INVALID_RESPONSE'));
  assert.equal(await db().integrationToken.count(), 0);
});

test('disconnect disables local credentials, consumes pending state and revokes both tokens', async t => {
  const calls = provider(t); await connected();
  const pending = await authorization();
  const result = await root(disconnectConnection);
  assert.equal(result.remoteRevoked, true);
  assert.equal(await db().integrationToken.count(), 0);
  assert.equal((await connection()).enabled, false);
  assert.equal(calls.filter(call => call.url.endsWith('/revoke')).length, 2);
  await assert.rejects(root(() => completeOAuth(pending)), denied('CARDAPIO_WEB_INVALID_STATE'));
  await assert.rejects(getValidAccessToken(), denied('CARDAPIO_WEB_REAUTH_REQUIRED'));
});

test('failed remote revocation is reported truthfully while local tokens remain unusable', async t => {
  provider(t, url => url.endsWith('/revoke') ? new Response(null, { status: 503 }) : undefined);
  await connected();
  const result = await root(disconnectConnection);
  assert.equal(result.disconnected, true); assert.equal(result.remoteRevoked, false);
  assert.equal(await db().integrationToken.count(), 0);
  assert.equal((await connection()).lastErrorCode, 'CARDAPIO_WEB_REMOTE_REVOCATION_UNCONFIRMED');
});

test('missing credentials, disabled integration, unauthorized staff and cross-origin mutations fail safely', async t => {
  const calls = provider(t);
  await assert.rejects(withAdminSession(kitchenSession, () => beginOAuth()), denied('CARDAPIO_WEB_FORBIDDEN'));
  const blocked = await root(() => connectRoute(new Request(`${process.env.APP_PUBLIC_URL}/api/admin/integrations/cardapio-web/connect/`, { method: 'POST', headers: { origin: 'https://attacker.example' } })));
  assert.equal(blocked.status, 403);
  process.env.CARDAPIO_WEB_CLIENT_ID = '';
  await assert.rejects(root(() => beginOAuth()), denied('CARDAPIO_WEB_NOT_CONFIGURED'));
  assert.equal((await root(readIntegrationStatus)).configured, false);
  process.env.CARDAPIO_WEB_ENABLED = 'false';
  const response = await callbackRoute(new Request(`${callback}?code=private&state=private`));
  assert.equal(response.status, 503);
  assert.ok(!(await response.text()).includes('private'));
  const deniedResponse = await withAdminSession(kitchenSession, () => statusRoute(new Request(`${process.env.APP_PUBLIC_URL}/api/admin/integrations/cardapio-web/status/`)));
  assert.equal(deniedResponse.status, 403);
  assert.equal(calls.length, 0);
});

test('authenticated encryption detects wrong key and environment and uses different nonces', () => {
  const key = config().key;
  const encrypted = encrypt('fixture-secret', key, 'sandbox:store:access');
  assert.notEqual(encrypted, encrypt('fixture-secret', key, 'sandbox:store:access'));
  assert.equal(decrypt(encrypted, key, 'sandbox:store:access'), 'fixture-secret');
  assert.throws(() => decrypt(encrypted, randomBytes(32), 'sandbox:store:access'), denied('CARDAPIO_WEB_DECRYPTION_FAILED'));
  assert.throws(() => decrypt(encrypted, key, 'production:store:access'), denied('CARDAPIO_WEB_DECRYPTION_FAILED'));
});

test('an expired administrator session or a different provider environment cannot complete OAuth', async t => {
  provider(t); const input = await authorization();
  process.env.CARDAPIO_WEB_ENVIRONMENT = 'production';
  await assert.rejects(root(() => completeOAuth(input)), denied('CARDAPIO_WEB_INVALID_STATE'));
  process.env.CARDAPIO_WEB_ENVIRONMENT = 'sandbox';
  await db().session.update({ where: { id: digest(session) }, data: { expiresAt: new Date(0) } });
  try { await assert.rejects(root(() => completeOAuth(input)), error => error instanceof Error && 'status' in error && error.status === 401); }
  finally { await db().session.update({ where: { id: digest(session) }, data: { expiresAt: new Date(Date.now() + 86400000) } }); }
});

test('missing auth scope cannot establish a connection', async t => {
  provider(t, url => url.endsWith('/context') ? Response.json({ ...identity(), scopes: ['orders'] }) : undefined);
  await assert.rejects(root(async () => completeOAuth(await authorization())), denied('CARDAPIO_WEB_SCOPE_MISSING'));
  assert.equal(await db().integrationToken.count(), 0);
});

test('the context application id may differ from client_id but cannot change during reconnection', async t => {
  let contexts = 0;
  provider(t, url => url.endsWith('/context') ? Response.json({ ...identity(), application: { id: ++contexts > 2 ? 'other-application' : 'internal-id-7', name: 'Fixture' } }) : undefined);
  await connected();
  assert.equal((await connection()).externalApplicationId, 'internal-id-7');
  await root(testConnection);
  const input = await authorization();
  await assert.rejects(root(() => completeOAuth(input)), denied('CARDAPIO_WEB_APP_MISMATCH'));
});

test('a delayed failure from an older connection cannot alter a later successful authorization', async t => {
  let contexts = 0;
  let finish: ((response: Response) => void) | undefined;
  let started: (() => void) | undefined;
  const pending = new Promise<void>(resolve => { started = resolve; });
  provider(t, async url => {
    if (url.endsWith('/context') && ++contexts === 2) {
      started!();
      return new Promise<Response>(resolve => { finish = resolve; });
    }
    return undefined;
  });
  await connected();
  const check = root(testConnection);
  const observed = check.then(() => null, error => error);
  await pending;
  await root(disconnectConnection);
  await connected();
  finish!(new Response(null, { status: 503 }));
  assert.ok(denied('CARDAPIO_WEB_BUSY')(await observed));
  assert.equal((await connection()).status, 'CONNECTED');
});

test('provider timeout consumes the OAuth transaction and does not retry code exchange', async t => {
  const calls = provider(t, async (url, init) => {
    if (!url.endsWith('/token')) return undefined;
    return new Promise<Response>((_resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('fixture timeout fallback')), 500);
      init.signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new Error('fixture aborted')); }, { once: true });
    });
  });
  const input = await authorization();
  await assert.rejects(root(() => completeOAuth(input)), denied('CARDAPIO_WEB_TIMEOUT'));
  await assert.rejects(root(() => completeOAuth(input)), denied('CARDAPIO_WEB_INVALID_STATE'));
  assert.equal(calls.length, 1);
});

test('concurrent callbacks exchange a code at most once and keep the successful connection', async t => {
  const calls = provider(t); const input = await authorization();
  const results = await Promise.allSettled([root(() => completeOAuth(input)), root(() => completeOAuth(input))]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(calls.filter(call => call.url.endsWith('/token')).length, 1);
  assert.equal((await connection()).status, 'CONNECTED');
});

test('a refresh without rotation keeps the previous protected refresh token', async t => {
  provider(t, (url, init) => {
    if (url.endsWith('/token') && new URLSearchParams(init.body as URLSearchParams).get('grant_type') === 'refresh_token') {
      const { refresh_token: _omitted, ...rest } = tokenPayload('renewed');
      return Response.json(rest);
    }
    return undefined;
  });
  await connected(); await db().integrationToken.updateMany({ data: { expiresAt: new Date(0) } });
  await getValidAccessToken();
  assert.equal(decrypt((await savedToken()).encryptedRefreshToken, config().key, `sandbox:${(await connection()).id}:refresh`), 'refresh-initial');
});

test('an abandoned rotating refresh requires reconnection instead of retrying unknown token state', async t => {
  const calls = provider(t); await connected();
  await db().integrationConnection.updateMany({ data: { status: 'REFRESHING', leaseOwner: 'abandoned', leaseUntil: new Date(0) } });
  await assert.rejects(getValidAccessToken(), denied('CARDAPIO_WEB_REAUTH_REQUIRED'));
  assert.equal((await root(readIntegrationStatus)).status, 'REAUTH_REQUIRED');
  assert.equal(calls.filter(call => call.form.get('grant_type') === 'refresh_token').length, 0);
});

test('official HTTPS origin is canonical and remote insecure production origins are refused', () => {
  assert.equal(config().urls.callback, 'https://restaurantepassira.com.br/api/integrations/cardapio-web/oauth/callback');
  assert.throws(() => getCardapioWebConfig({ ...process.env, NODE_ENV: 'production', APP_PUBLIC_URL: 'http://remote.example' }), denied('CARDAPIO_WEB_NOT_CONFIGURED'));
  assert.equal(getCardapioWebConfig({ ...process.env, NODE_ENV: 'production', APP_PUBLIC_URL: 'http://127.0.0.1:3100' }).urls.login, 'http://127.0.0.1:3100/admin/entrar/');
});

test('connected status reads bounded integration history without MySQL LIKE and preserves existing tokens', async t => {
  const calls = provider(t, url => url.endsWith('/context') ? Response.json(identity('13042')) : undefined);
  await connected();
  const row = await connection(), tokenBefore = await savedToken(), requestsBefore = calls.length;
  await db().systemLog.createMany({ data: [
    { action: 'access.login', category: 'access', level: 'info', summary: 'Unrelated action', entityId: row.id, details: {} },
    { action: 'integration.connected', category: 'settings', level: 'info', summary: 'Other connection', entityId: 'other-connection', details: {} },
  ] });
  const original = db();
  const extended = original.$extends({ query: { systemLog: { findMany({ args, query }) {
    const action = args.where?.action;
    if (action && typeof action === 'object' && 'startsWith' in action) {
      throw new Error('MySQL 1267: Illegal mix of collations for operation LIKE');
    }
    assert.deepEqual(action, { in: Object.keys(logActions).filter(name => name.startsWith('integration.')) });
    assert.equal(args.where?.entityId, row.id);
    assert.equal(args.take, 15);
    return query(args);
  } } } });
  const globalDb = globalThis as unknown as { passiraDb: ReturnType<typeof db> };
  globalDb.passiraDb = extended as unknown as ReturnType<typeof db>;
  t.after(() => { globalDb.passiraDb = original; });
  const status = await root(readIntegrationStatus);
  assert.equal(status.status, 'CONNECTED');
  assert.equal(status.storeId, '13042');
  assert.ok(status.history.some(entry => entry.summary.includes('conectado')));
  assert.ok(status.history.every(entry => !['Unrelated action', 'Other connection'].includes(entry.summary)));
  const response = await root(() => statusRoute(new Request('https://restaurantepassira.com.br/api/admin/integrations/cardapio-web/status/')));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).storeId, '13042');
  assert.deepEqual(await savedToken(), tokenBefore);
  assert.equal(calls.length, requestsBefore);
  assert.ok(!JSON.stringify(status).includes('access-initial'));
});

test('expected OAuth rejection remains readable in the integration panel without another authorization', async t => {
  const calls = provider(t, url => url.endsWith('/token')
    ? Response.json({ error: 'invalid_grant', error_description: 'private-provider-detail' }, { status: 400 }) : undefined);
  const input = await authorization();
  await assert.rejects(root(() => completeOAuth(input)), denied('CARDAPIO_WEB_HTTP_400'));
  const status = await root(readIntegrationStatus);
  assert.equal(status.status, 'ERROR');
  assert.match(status.error || '', /CARDAPIO_WEB_HTTP_400/);
  assert.ok(status.history.length > 0);
  assert.ok(!JSON.stringify(status).includes('private-provider-detail'));
  assert.equal(await db().integrationToken.count(), 0);
  assert.equal(calls.length, 1);
});
