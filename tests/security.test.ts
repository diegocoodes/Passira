import test from 'node:test';
import assert from 'node:assert/strict';
import { scryptSync } from 'node:crypto';
import { hashPassword, verifyPassword } from '../src/server/passwords';
import { clientAddress, requestProtocol } from '../src/server/request-security';
import { checkOrigin, readJson } from '../src/server/http';
import { HttpError } from '../src/server/auth';
import { isContentImage } from '../src/lib/storefront-content';

const origin = 'https://passira.example';
const status = (expected: number) => (error: unknown) => error instanceof HttpError && error.status === expected;
function jsonRequest(body: BodyInit, extraHeaders: Record<string, string> = {}, signal?: AbortSignal) {
  const init = { method: 'POST', headers: { origin, 'content-type': 'application/json', ...extraHeaders }, body, signal, duplex: 'half' };
  return new Request(`${origin}/api/admin/login/`, init);
}

test('asynchronous password hashing preserves existing administrator and customer passwords', async () => {
  const password = 'senha-do-teste-123';
  const salt = 'b'.repeat(32);
  const legacy = `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
  assert.equal(await verifyPassword(password, legacy), true);
  const hash = await hashPassword(password);
  assert.notEqual(hash, legacy);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword('incorreta', hash), false);
  for (const corrupt of ['', 'missing-separator', `${salt}:invalid`, `${salt}:${'0'.repeat(128)}`, `${salt}:${'0'.repeat(100000)}`]) {
    assert.equal(await verifyPassword(password, corrupt), false);
  }
});

test('rate limit identity ignores spoofed proxy prefixes and normalizes IPv6', () => {
  for (const prefix of ['192.0.2.1', '198.51.100.1, 198.51.100.2', 'invalid']) {
    assert.equal(clientAddress(new Request(origin, { headers: { 'x-forwarded-for': `${prefix}, 203.0.113.10` } })), '203.0.113.10');
  }
  assert.equal(clientAddress(new Request(origin, { headers: { 'x-forwarded-for': '2001:0db8:0:0::1' } })), '2001:db8::1');
  for (const address of ['', 'invalid', '192.0.2.1, invalid', '203.0.113.10:80', 'fe80::1%eth0']) {
    assert.equal(clientAddress(new Request(origin, { headers: { 'x-forwarded-for': address } })), 'unknown');
  }
});

test('CSRF validation checks the complete origin and the proxy observed protocol', () => {
  const make = (source: string, headers: Record<string, string> = {}) => new Request('http://localhost:3000/api/admin/login/', {
    headers: { host: 'passira.example', origin: source, 'x-forwarded-proto': 'http, https', ...headers },
  });
  assert.equal(requestProtocol(make(origin)), 'https:');
  assert.doesNotThrow(() => checkOrigin(make(origin)));
  for (const source of ['http://passira.example', 'https://attacker.example', 'https://passira.example.attacker.example', 'https://passira.example/path', 'https://user@passira.example', 'null', '']) {
    assert.throws(() => checkOrigin(make(source)), status(403));
  }
  assert.throws(() => checkOrigin(make(origin, { 'sec-fetch-site': 'cross-site' })), status(403));
});

test('JSON input rejects misleading MIME types, malformed bodies and excessive payloads', async () => {
  assert.deepEqual(await readJson(jsonRequest('{"ok":true}', { 'content-type': 'Application/JSON; charset=utf-8' })), { ok: true });
  await assert.rejects(readJson(jsonRequest('{}', { 'content-type': 'application/json-attacker' })), status(415));
  await assert.rejects(readJson(jsonRequest('{invalid')), status(400));
  await assert.rejects(readJson(jsonRequest('{}', { 'content-length': '100001' })), status(413));
  let cancelled = false;
  const stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(100001)); }, cancel() { cancelled = true; } });
  await assert.rejects(readJson(jsonRequest(stream)), status(413));
  assert.equal(cancelled, true);
});

test('aborted or broken JSON streams cannot leave the body reader waiting indefinitely', async () => {
  const controller = new AbortController();
  const request = jsonRequest(new ReadableStream({ start() {} }), {}, controller.signal);
  const result = readJson(request);
  controller.abort();
  await assert.rejects(result, status(408));
  const broken = new ReadableStream({ start(c) { c.error(new Error('private transport details')); } });
  await assert.rejects(readJson(jsonRequest(broken)), status(400));
});

test('image URLs reject credentials, executable schemes and traversal outside the images folder', () => {
  for (const image of ['javascript:alert(1)', 'data:image/svg+xml,test', '//attacker.example/photo.png', '/images/../private', 'https://user:secret@attacker.example/photo.png']) {
    assert.equal(isContentImage(image), false);
  }
  assert.equal(isContentImage('/images/restaurant/interior-san-martin.webp'), true);
  assert.equal(isContentImage('https://cdn.example/photo.webp'), true);
});
