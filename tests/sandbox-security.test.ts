import test from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { sandboxGate, sandboxCookie } from '../src/server/sandbox';
import { proxy } from '../src/proxy';

const origin = 'https://sandbox.example.test';
const user = 'fixture@example.test', password = 'fixture-password-for-tests';
const basic = `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`;

test('sandbox perimeter fails closed, blocks commerce and preserves OAuth and token-authenticated webhooks', () => {
  const saved = { ...process.env };
  try {
    Object.assign(process.env, { PASSIRA_SANDBOX_MODE: 'true', ADMIN_EMAIL: user, ADMIN_PASSWORD: password });
    const request = (path: string, method = 'GET', authorization?: string) => new Request(origin + path, {
      method, headers: authorization ? { authorization } : {},
    });
    assert.equal(sandboxGate(request('/admin/entrar/'))?.status, 401);
    assert.equal(sandboxGate(request('/admin/entrar/', 'GET', 'Basic invalid'))?.status, 401);
    assert.equal(sandboxGate(request('/robots.txt'))?.headers.get('X-Robots-Tag'), 'noindex, nofollow, noarchive');
    assert.equal(sandboxGate(request('/admin/entrar/', 'GET', basic)), null);
    assert.equal(sandboxGate(request('/api/admin/login/', 'POST', basic)), null);
    assert.equal(sandboxGate(request('/api/integrations/cardapio-web/oauth/callback?code=fixture&state=fixture', 'GET', basic)), null);
    assert.equal(sandboxGate(request('/api/integrations/cardapio-web/oauth/complete/', 'POST', basic)), null);
    assert.equal(sandboxGate(request('/api/webhooks/cardapio-web', 'POST')), null);
    assert.equal(sandboxGate(request('/api/webhooks/cardapio-web', 'GET', basic)), null);
    const root = sandboxGate(request('/', 'GET', basic));
    assert.equal(root?.status, 303);
    assert.equal(new URL(root!.headers.get('location')!).pathname, '/admin/integracoes/cardapio-web');
    for (const path of ['/api/orders/', '/api/admin/orders/', '/api/admin/integrations/cardapio-web/workspace/',
      '/api/internal/integrations/cardapio-web/run/', '/api/admin/printers/', '/api/customer/register/']) {
      assert.equal(sandboxGate(request(path, 'POST', basic))?.status, 403);
    }
    assert.equal(sandboxGate(request('/finalizar/', 'GET', basic))?.status, 403);
    assert.equal(sandboxCookie('passira-admin', 'passira-sandbox-admin'), '__Host-passira-sandbox-admin');
    delete process.env.ADMIN_PASSWORD;
    assert.equal(sandboxGate(request('/admin/entrar/', 'GET', basic))?.status, 401);
    process.env.PASSIRA_SANDBOX_MODE = 'false';
    assert.equal(sandboxGate(request('/finalizar/')), null);
    assert.equal(sandboxCookie('passira-admin', 'passira-sandbox-admin'), 'passira-admin');
  } finally { process.env = saved; }
});

test('proxy applies noindex to allowed pages and keeps the Basic credential out of HTML', () => {
  const saved = { ...process.env };
  try {
    Object.assign(process.env, { PASSIRA_SANDBOX_MODE: 'true', ADMIN_EMAIL: user, ADMIN_PASSWORD: password });
    const response = proxy(new NextRequest(origin + '/admin/entrar/', { headers: { authorization: basic } }));
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex, nofollow, noarchive');
    assert.ok(!response.headers.get('content-security-policy')?.includes('facebook.com'));
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  } finally { process.env = saved; }
});
