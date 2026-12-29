import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { getCardapioWebUrls, getCardapioWebRegistration, buildCardapioWebAuthorizationUrl } from '../src/server/integrations/cardapio-web/config';
import { GET } from '../src/app/api/integrations/cardapio-web/oauth/callback/route';
import { proxy } from '../src/proxy';

const env = { APP_PUBLIC_URL: 'https://registration.example:8443', CARDAPIO_WEB_CLIENT_ID: 'test-client' };
const callback = `${env.APP_PUBLIC_URL}/api/integrations/cardapio-web/oauth/callback`;

test('registration URLs use only the configured public origin and preserve the login slash', () => {
  assert.deepEqual(getCardapioWebUrls(env), {
    callback, installation: `${env.APP_PUBLIC_URL}/admin/integracoes/cardapio-web`,
    login: `${env.APP_PUBLIC_URL}/admin/entrar/`, webhook: `${env.APP_PUBLIC_URL}/api/webhooks/cardapio-web`,
  });
  assert.deepEqual(getCardapioWebUrls({ ...env, APP_PUBLIC_URL: `${env.APP_PUBLIC_URL}/` }), getCardapioWebUrls(env));
  assert.equal(getCardapioWebRegistration({}).urls, null);
  assert.ok(getCardapioWebRegistration({}).error);
  for (const url of ['javascript:alert(1)', 'https://user:secret@example.com', 'https://example.com/path', 'https://example.com/?x=1', 'https://example.com/#x', 'https://EXAMPLE.com', ' https://example.com']) {
    assert.throws(() => getCardapioWebUrls({ APP_PUBLIC_URL: url }));
  }
});

test('authorization redirect_uri is identical for either configured trailing slash and environment', () => {
  for (const slash of ['', '/']) {
    for (const environment of ['sandbox', 'production']) {
      const redirectUri = `${callback}${slash}`;
      const url = new URL(buildCardapioWebAuthorizationUrl({ state: 's'.repeat(43), codeChallenge: 'c'.repeat(43) }, {
        ...env, CARDAPIO_WEB_REDIRECT_URI: redirectUri, CARDAPIO_WEB_ENVIRONMENT: environment,
      }));
      assert.equal(url.origin, environment === 'sandbox' ? 'https://portal.sandbox.cardapioweb.com' : 'https://portal.cardapioweb.com');
      assert.equal(url.pathname, '/cw-apps');
      assert.equal(url.searchParams.get('redirect_uri'), redirectUri);
      assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
      assert.deepEqual([...url.searchParams.keys()].sort(), ['client_id', 'code_challenge', 'code_challenge_method', 'redirect_uri', 'state']);
    }
  }
});

test('configuration rejects mismatched callback and unsupported provider environments', () => {
  for (const uri of [callback.replace('https:', 'http:'), callback.replace(':8443', ''), `${callback}?x=1`, `${callback}#x`, `${callback}/other`, callback.replace('/oauth/', '/OAuth/'), callback.replace('registration.example', 'attacker.example')]) {
    assert.throws(() => getCardapioWebUrls({ ...env, CARDAPIO_WEB_REDIRECT_URI: uri }));
  }
  const transaction = { state: 's'.repeat(43), codeChallenge: 'c'.repeat(43) };
  assert.throws(() => buildCardapioWebAuthorizationUrl(transaction, { ...env, CARDAPIO_WEB_ENVIRONMENT: 'other' }));
  assert.throws(() => buildCardapioWebAuthorizationUrl(transaction, { APP_PUBLIC_URL: env.APP_PUBLIC_URL }));
});

test('proxy preserves CW URLs and queries while keeping existing trailing slash redirects', () => {
  for (const path of ['/api/integrations/cardapio-web/oauth/callback', '/admin/integracoes/cardapio-web', '/api/webhooks/cardapio-web']) {
    for (const slash of ['', '/']) {
      const response = proxy(new NextRequest(`https://registration.example${path}${slash}?code=private&state=private`));
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('location'), null);
    }
  }
  for (const path of ['/admin/entrar', '/admin/pedidos', '/api/admin/session']) {
    const response = proxy(new NextRequest(`https://registration.example${path}?x=1`));
    assert.equal(response.status, 308);
    assert.equal(response.headers.get('location'), `https://registration.example${path}/?x=1`);
  }
  assert.equal(proxy(new NextRequest('https://registration.example/admin/entrar/')).status, 200);
});

test('callback reports real unavailability without reflecting authorization data', async () => {
  const response = await GET(new Request(`${callback}?code=private&state=private`));
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('location'), null);
  assert.equal((await response.json()).code, 'CARDAPIO_WEB_NOT_CONFIGURED');
});
