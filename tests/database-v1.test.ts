import nodeTest, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClient } from '@libsql/client';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '../src/generated/sqlite/client';
import { PrismaLibSql } from '@prisma/adapter-libsql';
import { db } from '../src/server/db';
import { hashPassword, verifyPassword, digest, withAdminSession } from '../src/server/auth';
import { bootstrapOperationalData } from '../src/server/database-bootstrap';
import { planDeliveryImport, importDeliveryRegions } from '../src/server/delivery-import';
import { businessHourSchema, deliveryZoneSchema, localDateSchema, normalizeLocality } from '../src/lib/database-contracts';
import { initialCatalog } from '../src/data/menu';
import { getCatalog, seedCatalog, json } from '../src/server/catalog';
import { createOrder } from '../src/server/order-service';

const folder = mkdtempSync(path.join(tmpdir(), 'passira-database-v1-'));
const url = `file:${path.join(folder, 'upgrade.db').replaceAll('\\', '/')}`;
process.env.DATABASE_URL = url;
process.env.VERCEL = '';
const migrationRoot = 'prisma/sqlite/migrations';
const migrations = readdirSync(migrationRoot).filter(name => /^\d+_/.test(name)).sort();
const script = (name: string) => readFileSync(`${migrationRoot}/${name}/migration.sql`, 'utf8');
const legacyCustomer = { name: 'Cliente sintético', phone: '(81) 99999-9999', cpf: '529.982.247-25', cep: '', street: '', number: '', neighborhood: '', complement: '', note: '', payment: 'pix' as const };
const legacyProduct = { id: 'legacy-product', categoryId: 'legacy-category', name: 'Produto preservado', kind: 'food', description: '', enabled: true, blocked: false, sourceId: 0, image: null, order: 1, schedule: [], pending: [], optionGroupIds: [] };
const legacyPrice = { id: 'legacy-price', productId: legacyProduct.id, sizeId: null, name: 'Individual', cents: 5000, pickupCents: 5000, deliveryCents: 5000, enabled: true, pickupEnabled: true, deliveryEnabled: true, optionGroupIds: [] };
const oldSession = digest('a'.repeat(64));
const test = (name: string, run: () => void | Promise<void>) => nodeTest(name, () => withAdminSession('a'.repeat(64), run));
let passwordHash: string;

before(async () => {
  passwordHash = await hashPassword('senha-sintetica-preservada');
  const raw = createClient({ url });
  await raw.execute('PRAGMA foreign_keys=ON');
  for (const migration of migrations.filter(name => name < '202612')) await raw.executeMultiple(script(migration));
  const now = new Date().toISOString();
  await raw.execute({ sql: 'INSERT INTO Admin (id,email,passwordHash,createdAt) VALUES (?,?,?,?)', args: ['legacy-admin', 'legacy@teste.local', passwordHash, now] });
  await raw.execute({ sql: 'INSERT INTO Session (id,adminId,expiresAt) VALUES (?,?,?)', args: [oldSession, 'legacy-admin', '2030-01-01T00:00:00.000Z'] });
  await raw.execute({ sql: 'INSERT INTO Category (id,name,data) VALUES (?,?,?)', args: ['legacy-category', 'Categoria preservada', JSON.stringify({ id: 'legacy-category', name: 'Categoria preservada', kind: 'food', enabled: true, schedule: [], pending: [], image: null })] });
  await raw.execute({ sql: 'INSERT INTO Product (id,categoryId,name,data,updatedAt) VALUES (?,?,?,?,?)', args: [legacyProduct.id, 'legacy-category', legacyProduct.name, JSON.stringify(legacyProduct), now] });
  await raw.execute({ sql: 'INSERT INTO Variant (id,productId,data,unitCostCents) VALUES (?,?,?,?)', args: [legacyPrice.id, legacyProduct.id, JSON.stringify(legacyPrice), 2000] });
  const { categories: _categories, products: _products, prices: _prices, ...settings } = initialCatalog;
  await raw.execute({ sql: 'INSERT INTO CatalogSetting (id,data) VALUES (?,?)', args: ['catalog', JSON.stringify({ ...settings, deliveryRegions: [{ id: 'legacy-region', name: 'Região confirmada', neighborhoods: ['São José'], feeCents: 0 }] })] });
  await raw.execute({ sql: 'INSERT INTO "Order" (id,token,requestKey,requestHash,status,fulfillment,customer,subtotalCents,deliveryCents,totalCents,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', args: [41, 'b'.repeat(48), randomUUID(), 'legacy-hash', 'received', 'pickup', JSON.stringify(legacyCustomer), 5000, 0, 5000, now, now] });
  await raw.execute({ sql: 'INSERT INTO OrderItem (id,orderId,productId,title,quantity,configuration,details,unitCents,unitCostCents) VALUES (?,?,?,?,?,?,?,?,?)', args: ['legacy-item', 41, legacyProduct.id, legacyProduct.name, 1, JSON.stringify({ ...legacyPrice, id: 'legacy-item', productId: legacyProduct.id, priceId: legacyPrice.id, flavorIds: [], selections: [], note: '', quantity: 1 }), '[]', 5000, 2000] });
  await raw.execute({ sql: 'INSERT INTO OrderEvent (id,orderId,status,createdAt) VALUES (?,?,?,?)', args: ['legacy-event', 41, 'received', now] });
  for (const migration of migrations.filter(name => name >= '202612')) await raw.executeMultiple(script(migration));
  raw.close();
});
after(async () => { await db().$disconnect(); });

test('expansion artifacts are additive and old schemas are derived from the canonical model', () => {
  for (const root of ['prisma/migrations', 'prisma/mysql/migrations', migrationRoot]) {
    for (const name of readdirSync(root).filter(value => value.startsWith('202612'))) assert.doesNotMatch(readFileSync(`${root}/${name}/migration.sql`, 'utf8'), /\b(?:DROP\s+(?:TABLE|COLUMN)|TRUNCATE|DELETE\s+FROM)\b/i);
  }
  const canonical = readFileSync('prisma/schema.prisma', 'utf8').replaceAll('\r\n','\n');
  assert.equal([...canonical.matchAll(/^model /gm)].length, 41);
  for (const provider of ['mysql', 'sqlite']) {
    let expected = canonical.replace('provider = "postgresql"', `provider = "${provider}"`).replace('"../src/generated/prisma"', `"../../src/generated/${provider}"`);
    if (provider === 'sqlite') expected = expected.replace(/ @db\.Text\b/g, '');
    assert.equal(readFileSync(`prisma/${provider}/schema.prisma`, 'utf8').replaceAll('\r\n','\n'), '// Generated from prisma/schema.prisma by scripts/generate-prisma.mjs.\n' + expected);
  }
});

test('all migrations create a new isolated database with safe defaults', async () => {
  const emptyUrl = `file:${path.join(folder, 'empty.db').replaceAll('\\', '/')}`;
  const raw = createClient({ url: emptyUrl });
  for (const migration of migrations) await raw.executeMultiple(script(migration));
  const tables = await raw.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
  assert.equal(tables.rows.length, 41);
  const client = new PrismaClient({ adapter: new PrismaLibSql({ url: emptyUrl }) });
  assert.equal(await client.admin.count(), 0);
  assert.equal(await client.integrationConnection.count(), 0);
  assert.equal(await client.integrationToken.count(), 0);
  assert.equal(await client.integrationOAuthState.count(), 0);
  assert.equal(await client.role.count(), 4);
  assert.equal((await client.automationSettings.findUniqueOrThrow({ where: { id: 'store' } })).automaticAcceptanceEnabled, false);
  await client.$disconnect(); raw.close();
});

test('upgrade preserves existing order numbers, snapshots, items and monetary values', async () => {
  const order = await db().order.findUniqueOrThrow({ where: { id: 41 }, include: { items: true } });
  assert.deepEqual(order.customer, legacyCustomer);
  assert.equal(order.items[0].title, legacyProduct.name);
  assert.equal(order.subtotalCents, 5000); assert.equal(order.deliveryCents, 0); assert.equal(order.totalCents, 5000);
  assert.equal(order.source, 'UNKNOWN'); assert.equal(order.paymentStatus, 'UNKNOWN');
  assert.equal(order.version, 1); assert.equal(order.acceptedAt, null); assert.equal(order.createdByAdminId, null);
});

test('legacy administrators retain their credentials, role and compatible sessions', async () => {
  const admin = await db().admin.findUniqueOrThrow({ where: { id: 'legacy-admin' }, include: { role: true } });
  assert.equal(admin.passwordHash, passwordHash); assert.ok(await verifyPassword('senha-sintetica-preservada', admin.passwordHash));
  assert.equal(admin.role?.slug, 'ADMIN'); assert.equal(admin.enabled, true); assert.equal(admin.authorizationVersion, 1);
  assert.equal((await db().session.findUniqueOrThrow({ where: { id: oldSession } })).authorizationVersion, 1);
  assert.equal((await db().product.findUniqueOrThrow({ where: { id: legacyProduct.id } })).name, legacyProduct.name);
});

test('new unclassified administrative accounts never receive a role from repeated setup', async () => {
  const admin = await db().admin.create({ data: { email: 'unclassified@teste.local', passwordHash } });
  await db().$transaction(tx => bootstrapOperationalData(tx), { timeout: 60000 });
  const beforeCount = await db().rolePermission.count();
  await db().$transaction(tx => bootstrapOperationalData(tx), { timeout: 60000 });
  assert.equal(await db().rolePermission.count(), beforeCount);
  assert.equal((await db().admin.findUniqueOrThrow({ where: { id: admin.id } })).roleId, null);
  assert.equal(await db().role.count(), 4);
});

test('operational customers have no credentials and support multiple saved addresses', async () => {
  const accounts = await db().customerAccount.count();
  const customer = await db().customer.create({ data: { name: 'Cliente de balcão', phone: '(81) 99999-9999', normalizedPhone: '81999999999' } });
  for (const label of ['Casa', 'Trabalho']) await db().customerAddress.create({ data: { customerId: customer.id, label, postalCode: '50761000', street: 'Rua sintética', number: '10', neighborhood: 'São José', city: 'Recife', state: 'PE' } });
  assert.equal(await db().customerAddress.count({ where: { customerId: customer.id } }), 2);
  assert.equal(await db().customerAccount.count(), accounts); assert.equal(customer.accountId, null);
});

test('normalized locations prevent duplicates and allow homonymous neighborhoods in another city', async () => {
  const base = { neighborhood: 'São José', normalizedNeighborhood: normalizeLocality(' SÃO   JOSÉ '), city: 'Recife', normalizedCity: normalizeLocality('Recife'), state: 'PE', deliveryFeeCents: 0 };
  await db().deliveryZone.create({ data: base });
  await assert.rejects(db().deliveryZone.create({ data: { ...base, neighborhood: 'sao jose' } }));
  await db().deliveryZone.create({ data: { ...base, city: 'Olinda', normalizedCity: normalizeLocality('Olinda') } });
  assert.equal(await db().deliveryZone.count(), 2);
});

test('delivery fees accept explicit zero and reject negative values at the database boundary', async () => {
  const zone = await db().deliveryZone.findFirstOrThrow(); assert.equal(zone.deliveryFeeCents, 0);
  await assert.rejects(db().deliveryZone.update({ where: { id: zone.id }, data: { deliveryFeeCents: -1 } }));
  assert.equal(deliveryZoneSchema.safeParse({ neighborhood: 'São José', city: 'Recife', state: 'pe', deliveryFeeCents: null, enabled: true }).success, false);
});

test('business hours support multiple shifts and midnight without timezone conversion', async () => {
  for (const [openingMinute, closingMinute, endsNextDay] of [[600, 840, false], [1080, 60, true]] as const) {
    await db().businessHours.create({ data: businessHourSchema.parse({ dayOfWeek: 2, openingMinute, closingMinute, endsNextDay, enabled: true }) });
  }
  assert.equal(await db().businessHours.count({ where: { dayOfWeek: 2 } }), 2);
  await assert.rejects(db().businessHours.create({ data: { dayOfWeek: 8, openingMinute: 0, closingMinute: 60 } }));
  assert.equal(businessHourSchema.safeParse({ dayOfWeek: 2, openingMinute: 600, closingMinute: 500, endsNextDay: false, enabled: true }).success, false);
});

test('special dates stay local dates and invalid calendar dates are rejected by contracts', async () => {
  const row = await db().specialBusinessHours.create({ data: { date: localDateSchema.parse('2026-12-31'), closed: true } });
  assert.equal(row.date, '2026-12-31'); assert.equal(row.openingMinute, null);
  assert.equal(localDateSchema.safeParse('2026-02-30').success, false);
});

test('automation starts disabled, capacity is unset and no active pause is created', async () => {
  const settings = await db().automationSettings.findUniqueOrThrow({ where: { id: 'store' } });
  assert.equal(settings.automaticAcceptanceEnabled, false); assert.equal(settings.automaticPrintingEnabled, false);
  assert.equal(settings.orderLimitEnabled, false); assert.equal(settings.maxConcurrentOrders, null); assert.equal(settings.overflowPolicy, null);
  assert.equal(await db().storePause.count(), 0);
  assert.equal((await db().storeSettings.findUniqueOrThrow({ where: { id: 'store' } })).timezone, 'America/Recife');
});

test('singleton settings reject a second operational establishment', async () => {
  await assert.rejects(db().storeSettings.create({ data: { id: 'other' } }));
  await assert.rejects(db().automationSettings.create({ data: { id: 'other' } }));
});

test('a simulated printer and revocable agent persist without activating printing', async () => {
  assert.equal(await db().printJob.count(), 0, 'Historical orders never enqueue automatic print jobs.');
  const agent = await db().printAgent.create({ data: { id: 'test-agent', name: 'Simulador', credentialHash: digest('synthetic-agent-secret') } });
  assert.equal(agent.enabled, false); assert.notEqual(agent.credentialHash, 'synthetic-agent-secret');
  const printer = await db().printer.create({ data: { id: 'test-printer', name: 'Cozinha simulada', printAgentId: agent.id, paperWidth: 58, destination: 'KITCHEN' } });
  assert.equal(printer.connectionType, 'SIMULATOR'); assert.equal(printer.enabled, false);
  await assert.rejects(db().printer.create({ data: { name: 'Papel inválido', paperWidth: 70 } }));
});

test('print jobs enforce deduplication while keeping reprints independently traceable', async () => {
  const data = { orderId: 41, orderEventId: 'legacy-event', printerId: 'test-printer', documentType: 'KITCHEN', deduplicationKey: 'synthetic-event-printer-kitchen', payload: { lines: ['1x Produto sintético'] } };
  const job = await db().printJob.create({ data });
  assert.equal(job.status, 'PENDING'); assert.equal(job.attemptCount, 0);
  await assert.rejects(db().printJob.create({ data }));
  const reprint = await db().printJob.create({ data: { ...data, deduplicationKey: 'synthetic-reprint-2', copySequence: 2, reprintOfId: job.id, requestedByAdminId: 'legacy-admin', reprintReason: 'Teste de persistência' } });
  assert.equal(reprint.reprintOfId, job.id); assert.notEqual(reprint.id, job.id);
});

test('print attempts are unique per job and preserve separate dispatch and confirmation', async () => {
  const job = await db().printJob.findUniqueOrThrow({ where: { deduplicationKey: 'synthetic-event-printer-kitchen' } });
  const data = { printJobId: job.id, printAgentId: 'test-agent', attemptNumber: 1, status: 'PROCESSING' };
  await db().printJobAttempt.create({ data }); await assert.rejects(db().printJobAttempt.create({ data }));
  const sent = await db().printJob.update({ where: { id: job.id }, data: { dispatchedAt: new Date(), status: 'UNKNOWN' } });
  assert.equal(sent.confirmedAt, null); assert.equal(sent.status, 'UNKNOWN');
});

test('historical events keep unknown actors and survive employee deactivation', async () => {
  const event = await db().orderEvent.findUniqueOrThrow({ where: { id: 'legacy-event' } });
  assert.equal(event.status, 'received'); assert.equal(event.actorType, 'UNKNOWN'); assert.equal(event.actorAdminId, null); assert.equal(event.orderVersion, null);
  const actor = await db().admin.create({ data: { email: 'event-actor@teste.local', passwordHash } });
  const current = await db().orderEvent.create({ data: { orderId: 41, status: 'accepted', actorAdminId: actor.id, actorType: 'ADMIN', previousStatus: 'received', orderVersion: 2 } });
  await db().admin.update({ where: { id: actor.id }, data: { enabled: false } });
  assert.equal((await db().orderEvent.findUniqueOrThrow({ where: { id: current.id } })).actorAdminId, actor.id);
  await assert.rejects(db().orderEvent.create({ data: { orderId: 41, status: 'accepted', orderVersion: 2 } }));
});

test('new relationships enforce foreign keys and do not cascade away print history', async () => {
  await assert.rejects(db().customerAddress.create({ data: { customerId: 'missing', postalCode: '50761000', street: 'Rua', number: '1', neighborhood: 'Teste', city: 'Recife', state: 'PE' } }));
  await assert.rejects(db().order.delete({ where: { id: 41 } }));
  assert.ok(await db().orderEvent.findUnique({ where: { id: 'legacy-event' } }));
});

test('delivery import reports ambiguity, requires city confirmation and never guesses fees', () => {
  const input = [{ id: 'one', name: 'A', neighborhoods: ['São José'], feeCents: 0 }, { id: 'two', name: 'B', neighborhoods: ['SAO JOSE'], feeCents: 500 }];
  assert.equal(planDeliveryImport(input).candidates.length, 0);
  const ambiguous = planDeliveryImport(input, 'Recife', 'PE'); assert.equal(ambiguous.candidates.length, 0); assert.equal(ambiguous.issues.length, 2);
  assert.equal(planDeliveryImport([{ ...input[0], feeCents: null }], 'Recife', 'PE').candidates[0].deliveryFeeCents, null);
});

test('delivery backfill dry run is read-only and apply preserves existing zones across retries', async () => {
  const original = await db().catalogSetting.findUniqueOrThrow({ where: { id: 'catalog' } });
  const settings = original.data as Record<string, unknown>;
  await db().catalogSetting.update({ where: { id: 'catalog' }, data: { data: json({ ...settings, deliveryRegions: [...settings.deliveryRegions as unknown[], { id: 'new-fixture-region', name: 'Região sintética', neighborhoods: ['Boa Vista'], feeCents: 500 }] }) } });
  const count = await db().deliveryZone.count();
  const dry = await importDeliveryRegions({ city: 'Recife', state: 'PE' }); assert.equal(dry.mode, 'dry-run'); assert.equal(await db().deliveryZone.count(), count);
  const first = await importDeliveryRegions({ city: 'Recife', state: 'PE', apply: true });
  const again = await importDeliveryRegions({ city: 'Recife', state: 'PE', apply: true });
  assert.equal(first.inserted, 1); assert.equal(again.inserted, 0); assert.equal(again.unchanged, 2);
  assert.equal(await db().deliveryZone.count(), count + 1);
  assert.equal((await db().deliveryZone.findFirstOrThrow({ where: { legacyRegionId: 'new-fixture-region' } })).enabled, false);
  await db().catalogSetting.update({ where: { id: 'catalog' }, data: { data: json(original.data) } });
  assert.deepEqual((await getCatalog()).deliveryRegions, [{ id: 'legacy-region', name: 'Região confirmada', neighborhoods: ['São José'], feeCents: 0 }]);
});

test('existing services still read the catalog and preserve the global sequence after expansion', async () => {
  await seedCatalog(); assert.equal((await getCatalog()).products[0].id, legacyProduct.id);
  const account = await db().customerAccount.create({ data: { name: legacyCustomer.name, email: 'sequence@teste.local', phone: legacyCustomer.phone, passwordHash } });
  const order = await createOrder({ requestKey: randomUUID(), fulfillment: 'pickup', customer: legacyCustomer, expectedTotalCents: 5000, items: [{ id: randomUUID(), productId: legacyProduct.id, priceId: legacyPrice.id, flavorIds: [], selections: [], note: '', quantity: 1 }] }, account.id, new Date('2026-12-15T18:00:00-03:00'));
  assert.equal(order.number, 42); assert.equal(order.totalCents, 5000);
  assert.deepEqual((await db().order.findUniqueOrThrow({ where: { id: 41 } })).customer, legacyCustomer);
});
