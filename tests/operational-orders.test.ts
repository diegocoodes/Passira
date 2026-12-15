import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { createClient } from '@libsql/client';
import { db } from '../src/server/db';
import { withAdminSession, digest, HttpError } from '../src/server/auth';
import { seedCatalog } from '../src/server/catalog';
import { createOrder, createManualOrder, changeStatus, trackedOrderByNumber } from '../src/server/order-service';
import { adminAutomation, saveAutomation, startStorePause, endStorePause, readStoreStatus, listStorePauses, readAutomation } from '../src/server/admission';
import { quoteManualOrder } from '../src/server/manual-orders';
import { listOperationalCustomers, listCustomerAddresses } from '../src/server/operational-customers';
import { confirmOrderPayment } from '../src/server/payments';
import { readOverview } from '../src/server/admin-queries';
import { listStaffOrders } from '../src/server/staff-orders';
import { newlyArrived } from '../src/components/use-order-alerts';
import { orderSchema } from '../src/lib/order-contracts';

const folder = mkdtempSync(path.join(tmpdir(), 'passira-operational-'));
process.env.DATABASE_URL = `file:${path.join(folder, 'test.db').replaceAll('\\', '/')}`;
process.env.VERCEL = '';
const token = randomBytes(32).toString('hex'), kitchenToken = randomBytes(32).toString('hex'), attendantToken = randomBytes(32).toString('hex');
const root = <T>(fn: () => T) => withAdminSession(token, fn);
const kitchen = <T>(fn: () => T) => withAdminSession(kitchenToken, fn);
const attendant = <T>(fn: () => T) => withAdminSession(attendantToken, fn);
const now = new Date('2026-12-15T21:00:00Z');
const customer = { name: 'Cliente operacional', phone: '81999999999', cpf: '', cep: '', street: '', number: '', neighborhood: '', complement: '', note: 'Sem cebola', payment: 'pix' as const };
const input = () => ({ requestKey: randomUUID(), fulfillment: 'pickup' as const, customer: { ...customer }, source: 'PHONE' as const, items: [{ id: randomUUID(), productId: 'manual-product', priceId: 'manual-price', flavorIds: [], selections: [], note: 'Bem passado', quantity: 1 }], expectedTotalCents: 5000 });
const denied = (status: number) => (error: unknown) => error instanceof HttpError && error.status === status;
async function configure(fields: object) { return root(async () => saveAutomation({ ...await adminAutomation(), ...fields })); }

before(async () => {
  const raw = createClient({ url: process.env.DATABASE_URL! });
  for (const name of readdirSync('prisma/sqlite/migrations').filter(n => /^\d/.test(n)).sort()) await raw.executeMultiple(readFileSync(`prisma/sqlite/migrations/${name}/migration.sql`, 'utf8'));
  raw.close();
  for (const [id, slug, secret] of [['root', 'ADMIN', token], ['kitchen', 'KITCHEN', kitchenToken], ['attendant', 'ATTENDANT', attendantToken]]) {
    const role = await db().role.findUniqueOrThrow({ where: { slug } });
    await db().admin.create({ data: { id, email: `${id}@test.local`, name: id, passwordHash: 'not-a-login-credential', roleId: role.id } });
    await db().session.create({ data: { id: digest(secret), adminId: id, expiresAt: new Date(Date.now() + 86400000), authorizationVersion: 1 } });
  }
  await seedCatalog();
  await db().storeSettings.update({where:{id:'store'},data:{businessHoursEnabled:true}});
  for(let dayOfWeek=1;dayOfWeek<=7;dayOfWeek++){await db().businessHours.create({data:{dayOfWeek,openingMinute:0,closingMinute:1439}});await db().businessHours.create({data:{dayOfWeek,openingMinute:1439,closingMinute:0,endsNextDay:true}});}
  await db().customerAccount.create({ data: { id: 'account', name: customer.name, phone: customer.phone, email: 'customer@test.local', passwordHash: 'fixture-only' } });
  await db().product.create({ data: { id: 'manual-product', categoryId: '274522', name: 'Produto manual', data: { id: 'manual-product', name: 'Produto manual', kind: 'food', categoryId: '274522', enabled: true, blocked: false, schedule: [], optionGroupIds: [], pending: [], description: '', image: null, sourceId: 0, order: 1 } } });
  await db().variant.create({ data: { id: 'manual-price', productId: 'manual-product', unitCostCents: 1000, data: { id: 'manual-price', productId: 'manual-product', sizeId: null, name: 'Individual', cents: 5000, pickupCents: 5000, deliveryCents: 5500, enabled: true, pickupEnabled: true, deliveryEnabled: true, optionGroupIds: [] } } });
});
beforeEach(async () => {
  await db().order.deleteMany(); await db().storePause.deleteMany();
  await db().automationSettings.update({ where: { id: 'store' }, data: { automaticAcceptanceEnabled: false, acceptPendingPayment: true, orderLimitEnabled: false, maxConcurrentOrders: null, overflowPolicy: 'ACCEPT', manualCpfRequired: false, manualCashEnabled: true } });
});
after(async () => { await db().$disconnect(); });

test('defaults preserve optional manual CPF, cash and acceptance beyond a reference limit', async () => {
  const config = await readAutomation(); assert.equal(config.manualCpfRequired, false); assert.equal(config.manualCashEnabled, true); assert.equal(config.acceptPendingPayment, true);
  await configure({ automaticAcceptanceEnabled: true, orderLimitEnabled: true, maxConcurrentOrders: 1, overflowPolicy: 'ACCEPT' });
  const orders = await root(() => Promise.all([createManualOrder(input(), now), createManualOrder(input(), now)]));
  assert.ok(orders.every(o => o.status === 'accepted' && o.paymentStatus === 'PENDING'));
  assert.equal(await db().orderEvent.count({ where: { eventType: 'AUTO_ACCEPTED' } }), 2);
});
test('concurrent admissions respect the final automatic slot and HOLD queues only excess requests', async () => {
  await configure({ automaticAcceptanceEnabled: true, orderLimitEnabled: true, maxConcurrentOrders: 1, overflowPolicy: 'HOLD' });
  const orders = await root(() => Promise.all([createManualOrder(input(), now), createManualOrder(input(), now)]));
  assert.deepEqual(orders.map(o => o.status).sort(), ['accepted', 'received']);
  const received = orders.find(o => o.status === 'received')!;
  await assert.rejects(root(() => changeStatus(received.number!, 'received', 'accepted')), denied(409));
});
test('REJECT blocks excess entry while release of a capacity slot admits a new order', async () => {
  await configure({ automaticAcceptanceEnabled: true, orderLimitEnabled: true, maxConcurrentOrders: 1, overflowPolicy: 'REJECT' });
  const first = await root(() => createManualOrder(input(), now));
  await assert.rejects(root(() => createManualOrder(input(), now)), denied(409));
  await root(() => changeStatus(first.number!, 'accepted', 'cancelled'));
  assert.equal((await root(() => createManualOrder(input(), now))).status, 'accepted');
});
test('automatic acceptance never treats selected Pix/card as paid and can require a manual decision', async () => {
  await configure({ automaticAcceptanceEnabled: true, acceptPendingPayment: false });
  const order = await root(() => createManualOrder(input(), now));
  assert.equal(order.status, 'received'); assert.equal(order.paymentStatus, 'PENDING');
});
test('pause blocks both channels, keeps its internal reason private and preserves idempotent retries', async () => {
  const data = input(), prior = await root(() => createManualOrder(data, new Date()));
  const pause = await root(() => startStorePause({ reason: 'Motivo interno confidencial', publicMessage: 'Voltamos logo.', minutes: 15 }));
  const status = await readStoreStatus(); assert.equal(status.open, false); assert.equal(status.message, 'Voltamos logo.'); assert.ok(!JSON.stringify(status).includes('confidencial'));
  await assert.rejects(root(() => createManualOrder(input(), new Date())), denied(409));
  await assert.rejects(createOrder({ ...input(), customer: { ...customer, cpf: '52998224725' } }, 'account', new Date()), denied(409));
  assert.equal((await root(() => createManualOrder(data, new Date()))).number, prior.number);
  await root(() => changeStatus(prior.number!, 'received', 'accepted'));
  await root(() => endStorePause(pause.id)); assert.equal((await readStoreStatus()).paused, false);
});
test('pause expires at its exact boundary without cron and creation of a second active pause conflicts', async () => {
  const pause = await root(() => startStorePause({ reason: 'Intervalo curto', minutes: 1 }));
  await assert.rejects(root(() => startStorePause({ reason: 'Outro intervalo', minutes: 5 })), denied(409));
  const stored = await db().storePause.findUniqueOrThrow({ where: { id: pause.id } });
  assert.equal((await readStoreStatus(db(), new Date(stored.scheduledEndAt!.getTime() - 1))).paused, true);
  assert.equal((await readStoreStatus(db(), stored.scheduledEndAt!)).paused, false);
});
test('RBAC denies configuration, pause and manual creation to unauthorized roles', async () => {
  await assert.rejects(attendant(() => adminAutomation()), denied(403));
  await assert.rejects(attendant(() => startStorePause({ reason: 'Sem permissão', minutes: 1 })), denied(403));
  await assert.rejects(kitchen(() => createManualOrder(input(), now)), denied(403));
  await assert.rejects(kitchen(() => listOperationalCustomers({ q: 'Cliente' })), denied(403));
  await assert.rejects(kitchen(() => listStorePauses()), denied(403));
});
test('manual server quote matches website pricing and manual input cannot choose its actor or paid status', async () => {
  const data = input(); const quote = await attendant(() => quoteManualOrder(data, now));
  const order = await attendant(() => createManualOrder({ ...data, expectedTotalCents: quote.totalCents, createdByAdminId: 'root', paymentStatus: 'PAID', accountId: 'account' }, now));
  const stored = await db().order.findUniqueOrThrow({ where: { id: order.number } });
  assert.equal(stored.createdByAdminId, 'attendant'); assert.equal(stored.accountId, null); assert.equal(stored.paymentStatus, 'PENDING');
  const web = await createOrder({ ...input(), customer: { ...customer, cpf: '52998224725' }, source: 'PHONE' }, 'account', now);
  assert.equal(web.totalCents, quote.totalCents); assert.equal(web.source, 'WEBSITE');
  assert.equal(await db().customerAccount.count(), 1);
});
test('cash uses cents, rejects insufficient tender and repeated clicks create one order and customer', async () => {
  const data = { ...input(), customer: { ...customer, payment: 'cash' }, tenderedCents: 6000 };
  await assert.rejects(root(() => createManualOrder({ ...data, tenderedCents: 4999 }, now)), denied(400));
  const customerCount = await db().customer.count();
  const orders = await root(() => Promise.all([createManualOrder(data, now), createManualOrder(data, now)]));
  assert.equal(orders[0].number, orders[1].number); assert.equal(orders[0].changeCents, 1000); assert.equal(orders[0].paymentStatus, 'PENDING');
  assert.equal(await db().customer.count(), customerCount + 1);
  await assert.rejects(root(() => createManualOrder({ ...data, tenderedCents: 7000 }, now)), denied(409));
});
test('CPF remains mandatory on the website and invalid optional CPF is rejected on manual orders', async () => {
  await assert.rejects(createOrder(input(), 'account', now), denied(400));
  await assert.rejects(root(() => createManualOrder({ ...input(), customer: { ...customer, cpf: '11111111111' } }, now)), denied(400));
  const before = await db().order.count();
  await assert.rejects(root(() => createManualOrder({ ...input(), customer: { ...customer, paymentTiming: 'prepaid' } }, now)), denied(409));
  await assert.rejects(createOrder({ ...input(), customer: { ...customer, cpf: '52998224725', paymentTiming: 'prepaid' } }, 'account', now), denied(409));
  assert.equal(await db().order.count(), before, 'Unintegrated online payment must not create an unpaid order.');
});
test('delivery address saving is explicit and later edits do not change the order snapshot', async () => {
  await db().deliveryZone.create({ data: { neighborhood: 'Teste', normalizedNeighborhood: 'teste', city: 'Recife', normalizedCity: 'recife', state: 'PE', deliveryFeeCents: 500, enabled: true } });
  await db().storeSettings.update({ where: { id: 'store' }, data: { deliveryZonesEnabled: true } });
  const data = { ...input(), fulfillment: 'delivery', expectedTotalCents: 6000, saveAddress: true, customer: { ...customer, cep: '50761000', street: 'Rua de teste', number: '10', neighborhood: 'Teste, Recife, PE', city: 'Recife', state: 'PE' } };
  const order = await root(() => createManualOrder(data, now));
  const stored = await db().order.findUniqueOrThrow({ where: { id: order.number } }); assert.ok(stored.customerId);
  const addresses = await root(() => listCustomerAddresses(stored.customerId!)); assert.equal(addresses.entries.length, 1);
  await db().customerAddress.update({ where: { id: addresses.entries[0].id }, data: { street: 'Outra rua' } });
  assert.equal((order.customer).street, 'Rua de teste');
  assert.ok((await root(() => listOperationalCustomers({ q: 'Cliente' }))).entries.some(c => c.id === stored.customerId));
  await db().storeSettings.update({ where: { id: 'store' }, data: { deliveryZonesEnabled: false } });
});
test('registered sales appear immediately and only audited confirmation marks a payment as received', async () => {
  const order = await root(() => createManualOrder(input(), new Date()));
  const report = await root(() => readOverview()); assert.equal(report.finance!.registeredSalesCents, 5000); assert.equal(report.finance!.receivableCents, 5000); assert.equal(report.finance!.confirmedPaymentsCents, 0); assert.equal(report.finance!.revenue, 0);
  await assert.rejects(kitchen(() => confirmOrderPayment(order.number!, { version: 1 })), denied(403));
  await root(() => confirmOrderPayment(order.number!, { version: 1 })); await root(() => confirmOrderPayment(order.number!, { version: 1 }));
  const updated = await root(() => readOverview()); assert.equal(updated.finance!.confirmedPaymentsCents, 5000); assert.equal(updated.finance!.receivableCents, 0);
  assert.equal(await db().orderEvent.count({ where: { orderId: order.number, eventType: 'PAYMENT_CONFIRMED' } }), 1);
  const publicTracking = await trackedOrderByNumber(order.number!); assert.equal(publicTracking.events.length, 1);
  const kitchenList = await kitchen(() => listStaffOrders()); assert.ok(!JSON.stringify(kitchenList).includes('paymentStatus'));
});
test('newly auto accepted or preparing orders still trigger the shared arrival detector', () => {
  assert.deepEqual(newlyArrived(new Set(['1']), [{ id: '#1', number: 1, status: 'received' }, { id: '#2', number: 2, status: 'accepted' }, { id: '#3', number: 3, status: 'preparing' }]).map(o => o.number), [2, 3]);
});
test('website request keys saved before payment timing existed remain safely replayable', async () => {
  const data = { ...input(), customer: { ...customer, cpf: '52998224725' } };
  const order = await createOrder(data, 'account', now);
  const legacyPayload = orderSchema.parse(data);
  delete (legacyPayload.customer as { paymentTiming?: string }).paymentTiming;
  const requestHash = createHash('sha256').update(JSON.stringify({ accountId: 'account', payload: legacyPayload })).digest('hex');
  await db().order.update({ where: { id: order.number }, data: { requestHash } });
  assert.equal((await createOrder(data, 'account', now)).number, order.number);
  await assert.rejects(createOrder({ ...data, expectedTotalCents: 1 }, 'account', now), denied(409));
});
test('failed audit rolls back automatic acceptance, order events and quick customer registration', async () => {
  await configure({ automaticAcceptanceEnabled: true });
  const customers = await db().customer.count();
  const raw = createClient({ url: process.env.DATABASE_URL! });
  await raw.executeMultiple("CREATE TRIGGER reject_order_audit BEFORE INSERT ON SystemLog WHEN NEW.action = 'orders.created' BEGIN SELECT RAISE(ABORT, 'synthetic audit failure'); END;");
  try {
    await assert.rejects(root(() => createManualOrder(input(), now)));
    assert.equal(await db().order.count(), 0); assert.equal(await db().orderEvent.count(), 0); assert.equal(await db().customer.count(), customers);
  } finally { await raw.executeMultiple('DROP TRIGGER reject_order_audit;'); raw.close(); }
});
test('stale totals and unavailable products cannot create manual orders', async () => {
  await assert.rejects(root(() => createManualOrder({ ...input(), expectedTotalCents: 1 }, now)), denied(409));
  const product = await db().product.findUniqueOrThrow({ where: { id: 'manual-product' } });
  await db().product.update({ where: { id: product.id }, data: { data: { ...(product.data as object), enabled: false } } });
  try { await assert.rejects(root(() => createManualOrder(input(), now)), denied(400)); assert.equal(await db().order.count(), 0); }
  finally { await db().product.update({ where: { id: product.id }, data: { data: product.data! } }); }
});
test('cancellation removes registered sales without inventing a payment confirmation', async () => {
  const order = await root(() => createManualOrder(input(), new Date()));
  await root(() => changeStatus(order.number!, 'received', 'cancelled', undefined, order.version, 'Cliente desistiu'));
  await assert.rejects(root(() => confirmOrderPayment(order.number!, { version: order.version })), denied(409));
  const report = await root(() => readOverview()); assert.equal(report.finance!.registeredSalesCents, 0); assert.equal(report.finance!.receivableCents, 0);
});
