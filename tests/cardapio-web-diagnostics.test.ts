import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { inspectCardapioWebEnvironment } from '../src/server/integrations/cardapio-web/diagnostics';

const origin = 'http://127.0.0.1:3000';
const callback = `${origin}/api/integrations/cardapio-web/oauth/callback`;
const env = {
  APP_PUBLIC_URL: origin, DATABASE_URL: 'file:./prisma/fixture.db',
  CARDAPIO_WEB_ENABLED: 'false', CARDAPIO_WEB_ENVIRONMENT: 'sandbox',
  CARDAPIO_WEB_CLIENT_ID: 'fixture-client', CARDAPIO_WEB_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
  CARDAPIO_WEB_WEBHOOK_TOKEN: 'fixture-private-webhook',
};
const context = { executionOrigin: origin, registeredCallback: callback, databaseReady: true };

test('diagnostic never discloses secrets or arbitrary environment values', () => {
  const result = inspectCardapioWebEnvironment({ ...env, EXTRA_SECRET: 'unexpected-secret' }, context);
  const output = JSON.stringify(result);
  for (const secret of [env.CARDAPIO_WEB_CLIENT_ID, env.CARDAPIO_WEB_ENCRYPTION_KEY, env.CARDAPIO_WEB_WEBHOOK_TOKEN, 'unexpected-secret']) assert.ok(!output.includes(secret));
  assert.equal(result.integracao, 'bloqueada');
  assert.equal(result.configuracaoParaOAuth, 'pronta');
});

test('diagnostic blocks missing credentials, invalid keys, database, unsafe flags and foreign callback', () => {
  const enabled = { ...env, CARDAPIO_WEB_ENABLED: 'true' };
  assert.equal(inspectCardapioWebEnvironment(enabled, context).integracao, 'pronta');
  for (const changes of [
    { CARDAPIO_WEB_CLIENT_ID: '' }, { CARDAPIO_WEB_ENCRYPTION_KEY: 'invalid-secret' },
    { CARDAPIO_WEB_WEBHOOK_TOKEN: '' }, { CARDAPIO_WEB_ENVIRONMENT: 'production' },
    { CARDAPIO_WEB_ORDER_SYNC_ENABLED: 'true' }, { CARDAPIO_WEB_QUEUE_ENABLED: 'true' },
    { CARDAPIO_WEB_WEBHOOK_ENABLED: 'true' }, { CARDAPIO_WEB_ENABLED: 'invalid' },
    { CARDAPIO_WEB_REDIRECT_URI: 'https://example.test/api/integrations/cardapio-web/oauth/callback' },
  ]) assert.equal(inspectCardapioWebEnvironment({ ...enabled, ...changes }, context).integracao, 'bloqueada');
  for (const changes of [{ databaseReady: false }, { registeredCallback: undefined },
    { registeredCallback: `${callback}/` }, { executionOrigin: 'https://example.test' }]) {
    assert.equal(inspectCardapioWebEnvironment(enabled, { ...context, ...changes }).integracao, 'bloqueada');
  }
});
