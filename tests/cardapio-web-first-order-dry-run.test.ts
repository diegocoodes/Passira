import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { createClient } from '@libsql/client';
import { db } from '../src/server/db';
import { json } from '../src/server/catalog';
import { digest, withAdminSession, HttpError } from '../src/server/auth';
import { saveMapping } from '../src/server/integrations/cardapio-web/catalog/mapping-service';
import { buildExternalOrder } from '../src/server/integrations/cardapio-web/orders/order-mapper';
import { createExternalOrderSchema } from '../src/server/integrations/cardapio-web/orders/contracts';
import { CardapioWebError } from '../src/server/integrations/cardapio-web/errors';
import { prepareOrderQuote } from '../src/server/quote-order';
import evidence from '../docs/integrations/cardapio-web/catalog-authenticated-evidence.json';

// All writes are to this newly allocated disposable database. No credentials are loaded.
const directory = mkdtempSync(path.join(tmpdir(), 'passira-cw-first-dryrun-'));
Object.assign(process.env, {
  DATABASE_URL: `file:${path.join(directory, 'simulation.db').replaceAll('\\', '/')}`,
  VERCEL: '', APP_PUBLIC_URL: 'https://restaurantepassira.com.br',
  CARDAPIO_WEB_ENABLED: 'true', CARDAPIO_WEB_ENVIRONMENT: 'sandbox',
  CARDAPIO_WEB_CLIENT_ID: 'isolated-dryrun-app',
  CARDAPIO_WEB_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
  CARDAPIO_WEB_ORDER_SYNC_ENABLED: 'false', CARDAPIO_WEB_QUEUE_ENABLED: 'false',
  CARDAPIO_WEB_WEBHOOK_ENABLED: 'false', CARDAPIO_WEB_CATALOG_SYNC_ENABLED: 'false',
});
const connectionId = 'synthetic-first-order-connection', session = randomBytes(32).toString('hex');
const root = <T>(operation: () => T) => withAdminSession(session, operation);
const cart = { id: 'synthetic-cart-item', productId: 'item-2169207', priceId: 'price-2778747', flavorIds: [], selections: [], note: '', quantity: 1 };
const customer = { name: 'Cliente Teste Passira', phone: '00000000000', cpf: '', cep: '00000000', street: 'Rua Sintética de Homologação', number: '1', neighborhood: 'San Martin', complement: 'SIMULAÇÃO SEM ENVIO', note: 'PEDIDO DE HOMOLOGAÇÃO DIEGOCODES', payment: 'cash' };
const deliveryContext = { city: 'Recife', state: 'PE', latitude: 0, longitude: 0 };
let linkId: string;
let networkAttempts = 0;
const originalFetch = globalThis.fetch;

before(async () => {
  globalThis.fetch = async () => { networkAttempts++; throw new Error('NETWORK_FORBIDDEN_IN_DRY_RUN'); };
  const raw = createClient({ url: process.env.DATABASE_URL! });
  for (const name of readdirSync('prisma/sqlite/migrations').filter(name => /^\d/.test(name)).sort()) {
    await raw.executeMultiple(readFileSync(`prisma/sqlite/migrations/${name}/migration.sql`, 'utf8'));
  }
  raw.close();
  const role = await db().role.findUniqueOrThrow({ where: { slug: 'ADMIN' } });
  await db().admin.create({ data: { id: 'dryrun-admin', name: 'Synthetic reviewer', email: 'dryrun@example.test', passwordHash: 'unused-fixture-hash', roleId: role.id } });
  await db().session.create({ data: { id: digest(session), adminId: 'dryrun-admin', expiresAt: new Date(Date.now() + 3600000) } });
  await db().category.create({ data: { id: '274513', name: 'Bebidas', data: { id: '274513', name: 'Bebidas', kind: 'food', enabled: true, image: null, schedule: [], pending: [] } } });
  await db().product.create({ data: {
    id: cart.productId, categoryId: '274513', name: 'Coca Zero Lata, 350ml',
    data: { id: cart.productId, sourceId: 2169207, categoryId: '274513', kind: 'food', name: 'Coca Zero Lata, 350ml', description: '', image: null, enabled: true, blocked: false, order: 1, schedule: [], optionGroupIds: [], pending: [] },
    variants: { create: { id: cart.priceId, data: { id: cart.priceId, productId: cart.productId, sizeId: null, name: 'Valor', cents: 850, deliveryCents: 850, pickupCents: 850, enabled: true, deliveryEnabled: true, pickupEnabled: true, optionGroupIds: [] } } },
  } });
  await db().catalogSetting.create({ data: { id: 'catalog', data: { sizes: [], optionGroups: [], additions: [], deliveryRegions: [] } } });
  await db().storeSettings.update({ where: { id: 'store' }, data: { deliveryZonesEnabled: false } });
  await db().integrationConnection.create({ data: {
    id: connectionId, environment: 'sandbox', clientId: 'isolated-dryrun-app', externalStoreId: '13042',
    status: 'CONNECTED', enabled: true, syncPaused: true, syncChannels: [], scopes: ['auth', 'store', 'orders', 'catalog'],
  } });
  const actualItem = evidence.snapshot.externalItems[0];
  await db().integrationCatalogSnapshot.create({ data: {
    connectionId, fetchedAt: new Date(), expiresAt: new Date(Date.now() + 300000),
    // Category identity and delivery availability are explicit synthetic assumptions.
    catalog: { categories: [{ id: 'synthetic-external-category', name: 'Bebidas', status: 'ACTIVE', allowed_times: [], items: [{
      id: actualItem.id, name: actualItem.name, external_code: actualItem.externalCode, price: actualItem.priceCents / 100,
      status: actualItem.status, kind: actualItem.kind, available_for: ['delivery'], allowed_times: [], option_groups: [], combo_steps: [],
    }] }] }, paymentMethods: evidence.snapshot.externalPayments,
  } });
  await root(() => saveMapping({ kind: 'PRODUCT', localKey: cart.priceId, externalId: '68223', revision: 0 }));
  await root(() => saveMapping({ kind: 'PAYMENT', localKey: 'CASH', externalId: 24721, brandId: null, revision: 0 }));
  const order = await db().order.create({ data: {
    token: randomBytes(24).toString('hex'), requestKey: randomUUID(), requestHash: 'synthetic-first-dryrun',
    status: 'accepted', source: 'COUNTER', fulfillment: 'delivery', customer: json(customer),
    subtotalCents: 850, deliveryCents: 500, totalCents: 1350, estimatedMinutes: 45,
    paymentMethod: 'CASH', paymentTiming: 'ON_RECEIPT', paymentStatus: 'PENDING', tenderedCents: 1350, changeCents: 0,
    items: { create: { productId: cart.productId, title: 'Coca Zero Lata, 350ml', quantity: 1, configuration: json(cart), details: [], unitCents: 850 } },
  } });
  const link = await db().integrationOrder.create({ data: {
    connectionId, orderId: order.id, merchantReference: '13042', integratorOrderId: 'SIMULATION_ONLY_NOT_FOR_TRANSMISSION', deliveryContext,
  } });
  linkId = link.id;
});

after(async () => {
  globalThis.fetch = originalFetch;
  await db().$disconnect();
});

test('first Coca Zero scenario uses the real mapper with exact cash totals and no transmission', async () => {
  const body = await buildExternalOrder(linkId);
  assert.ok(createExternalOrderSchema.safeParse(body).success);
  assert.equal(body.order_type, 'delivery');
  assert.equal(body.customer?.name, 'Cliente Teste Passira');
  assert.equal(body.observation, 'PEDIDO DE HOMOLOGAÇÃO DIEGOCODES');
  assert.deepEqual(body.totals, { order_amount: 13.5, delivery_fee: 5, additional_fee: 0, discounts: 0 });
  assert.equal(body.items.length, 1);
  assert.equal(body.items[0].item_id, '68223');
  assert.equal(body.items[0].quantity, 1);
  assert.equal(body.items[0].unit_price, 8.5);
  assert.equal(body.items[0].total_price, 8.5);
  assert.deepEqual(body.items[0].options, []);
  assert.deepEqual(body.payments, [{ total: 13.5, payment_method_id: 24721 }]);
  assert.equal(await db().integrationJob.count(), 0);
  assert.equal(await db().integrationToken.count(), 0);
  assert.equal(networkAttempts, 0);
  mkdirSync('test-results', { recursive: true });
  writeFileSync('test-results/first-order-dry-run.synthetic.json', JSON.stringify({
    simulationOnly: true, notForTransmission: true, networkRequests: networkAttempts,
    service: 'buildExternalOrder', localDeliveryRuleValidated: false,
    assumptions: ['Synthetic active external category and delivery modality', 'Expected R$ 5.00 fee injected only in the disposable order fixture'],
    syntheticFields: ['order_id', 'display_id', 'customer.phone', 'delivery_address.street', 'delivery_address.number', 'delivery_address.postal_code', 'delivery_address.complement', 'delivery_address.coordinates'],
    payload: body,
  }, null, 2));
});

test('repeated dry-run preserves the same reference without creating jobs or another order', async () => {
  assert.deepEqual(await buildExternalOrder(linkId), await buildExternalOrder(linkId));
  assert.equal(await db().order.count(), 1);
  assert.equal(await db().integrationJob.count(), 0);
  assert.equal(networkAttempts, 0);
});

test('missing controlled delivery context blocks the same mapper before any request', async () => {
  await db().integrationOrder.update({ where: { id: linkId }, data: { deliveryContext: json({}) } });
  try {
    await assert.rejects(buildExternalOrder(linkId), error => error instanceof CardapioWebError && error.code === 'CW_ADDRESS_REVIEW');
    assert.equal(networkAttempts, 0);
  } finally {
    await db().integrationOrder.update({ where: { id: linkId }, data: { deliveryContext } });
  }
});

test('local quotation rejects missing San Martin delivery rule instead of assuming the expected fee', async () => {
  await assert.rejects(prepareOrderQuote({ items: [cart], fulfillment: 'delivery', customer: { neighborhood: 'San Martin' } }),
    error => error instanceof HttpError && error.status === 400 && /taxa de entrega/.test(error.message));
  assert.equal((await db().storeSettings.findUniqueOrThrow({ where: { id: 'store' } })).deliveryZonesEnabled, false);
  assert.equal(await db().deliveryZone.count(), 0);
  assert.equal(networkAttempts, 0);
});

test('existing mapping service persists only this variant and cash and rejects stale revision replay', async () => {
  const products = await db().integrationProductMapping.findMany(), payments = await db().integrationPaymentMapping.findMany();
  assert.equal(products.length, 1);
  assert.equal(products[0].variantId, 'price-2778747');
  assert.equal(products[0].externalItemId, '68223');
  assert.equal(payments.length, 1);
  assert.equal(payments[0].localMethod, 'CASH');
  assert.equal(payments[0].externalMethodId, 24721);
  assert.equal(payments[0].externalBrandId, null);
  await assert.rejects(root(() => saveMapping({ kind: 'PRODUCT', localKey: cart.priceId, externalId: '68223', revision: 0 })),
    error => error instanceof CardapioWebError && error.code === 'CARDAPIO_WEB_MAPPING_INVALID');
  assert.equal(await db().integrationProductMapping.count(), 1);
  assert.equal(await db().integrationPaymentMapping.count(), 1);
  assert.equal(networkAttempts, 0);
});
