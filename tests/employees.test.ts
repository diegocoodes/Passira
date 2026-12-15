import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import { createClient } from '@libsql/client';
import { db } from '../src/server/db';
import { adminFromToken, adminIdentity, digest, hashPassword, verifyPassword, withAdminSession, HttpError } from '../src/server/auth';
import { requirePermission } from '../src/server/authorization';
import { createEmployee, updateEmployee, resetEmployeePassword, revokeEmployeeSessions, listEmployees } from '../src/server/employees';
import { listStaffOrders } from '../src/server/staff-orders';
import { manualPrintLines } from '../src/server/manual-print';
import { changeStatus } from '../src/server/order-service';
import { adminCatalog } from '../src/server/admin-service';
import { seedCatalog } from '../src/server/catalog';
import type { RoleSlug } from '../src/lib/permissions';
import { readOverview, listProducts, listExpenses, createExpense, deleteExpense, listLegacyOrders } from '../src/server/admin-queries';

const folder = mkdtempSync(path.join(tmpdir(), 'passira-employees-'));
process.env.DATABASE_URL = `file:${path.join(folder, 'test.db').replaceAll('\\', '/')}`;
process.env.VERCEL = '';
const rootToken = randomBytes(32).toString('hex');
const users = new Map<RoleSlug, { id: string; token: string }>();
const root = <T>(operation: () => T) => withAdminSession(rootToken, operation);
const denied = (status: number) => (error: unknown) => error instanceof HttpError && error.status === status;
let orderId: number;

async function session(id: string) {
  const user = await db().admin.findUniqueOrThrow({ where: { id } }), token = randomBytes(32).toString('hex');
  await db().session.create({ data: { id: digest(token), adminId: id, authorizationVersion: user.authorizationVersion, expiresAt: new Date(Date.now() + 86400000) } });
  return token;
}
before(async () => {
  const raw = createClient({ url: process.env.DATABASE_URL! });
  for (const name of readdirSync('prisma/sqlite/migrations').filter(name => /^\d/.test(name)).sort()) await raw.executeMultiple(readFileSync(`prisma/sqlite/migrations/${name}/migration.sql`, 'utf8'));
  raw.close();
  const role = await db().role.findUniqueOrThrow({ where: { slug: 'ADMIN' } });
  await db().admin.create({ data: { id: 'root', name: 'Administrador existente', email: 'root@teste.local', passwordHash: await hashPassword('senha-root-fixture-123'), roleId: role.id } });
  await db().session.create({ data: { id: digest(rootToken), adminId: 'root', authorizationVersion: 1, expiresAt: new Date(Date.now() + 86400000) } });
  await seedCatalog();
  for (const roleSlug of ['MANAGER', 'ATTENDANT', 'KITCHEN'] as const) {
    const row = await root(() => createEmployee({ name: `Equipe ${roleSlug}`, email: `${roleSlug.toLowerCase()}@teste.local`, roleSlug, enabled: true, password: 'senha-equipe-fixture-123' }));
    users.set(roleSlug, { id: row.id, token: await session(row.id) });
  }
  const order = await db().order.create({ data: {
    token: randomBytes(24).toString('hex'), requestKey: randomUUID(), requestHash: 'synthetic', status: 'accepted', fulfillment: 'delivery', subtotalCents: 5000, deliveryCents: 500, totalCents: 5500,
    customer: { name: 'Nome privado do cliente', cpf: '529.982.247-25', phone: '(81) 99999-9999', street: 'Endereço completo privado', number: '100', neighborhood: 'Bairro privado', cep: '50761000', payment: 'pix' },
    items: { create: { productId: 'synthetic-product', title: 'Pizza para cozinha', quantity: 2, unitCents: 2500, details: ['Sem cebola'], configuration: { note: 'Sem cebola' } } },
  } }); orderId = order.id;
});
after(async () => { await db().$disconnect(); });

test('existing administrator authenticates with the persisted session and public identity excludes secrets', async () => {
  const admin = await adminFromToken(rootToken); assert.ok(admin);
  assert.equal(admin.role.slug, 'ADMIN'); assert.ok(admin.permissionKeys.includes('employees.manage'));
  const publicJson = JSON.stringify(adminIdentity(admin)); assert.ok(!publicJson.includes(admin.passwordHash)); assert.ok(!publicJson.includes(rootToken));
});

test('unassigned, disabled and stale authorization sessions cannot authenticate', async () => {
  const user = await db().admin.create({ data: { email: 'unassigned@teste.local', passwordHash: await hashPassword('senha-nao-classificada-123') } });
  assert.equal(await adminFromToken(await session(user.id)), null);
  const target = await root(() => createEmployee({ name: 'Versão expirada', email: 'version@teste.local', roleSlug: 'ATTENDANT', enabled: true, password: 'senha-version-fixture-123' }));
  const token = await session(target.id); await db().admin.update({ where: { id: target.id }, data: { authorizationVersion: { increment: 1 } } });
  assert.equal(await adminFromToken(token), null);
  const fresh = await session(target.id); await db().admin.update({ where: { id: target.id }, data: { enabled: false } }); assert.equal(await adminFromToken(fresh), null);
});

test('employee listing supports filters and never returns password hashes', async () => {
  const list = await root(() => listEmployees({ q: 'Equipe', role: 'KITCHEN', status: 'active' }));
  assert.equal(list.total, 1); assert.equal(list.entries[0].role?.slug, 'KITCHEN'); assert.ok(!JSON.stringify(list).includes('passwordHash'));
  await assert.rejects(root(() => createEmployee({ name: 'Email duplicado', email: 'kitchen@teste.local', roleSlug: 'ATTENDANT', enabled: true, password: 'senha-equipe-fixture-123' })), denied(409));
});

test('attendants cannot manage employees, restricted configuration or cancel orders', async () => {
  const attendant = users.get('ATTENDANT')!;
  await assert.rejects(withAdminSession(attendant.token, () => listEmployees({})), denied(403));
  for (const key of ['employees.manage', 'settings.manage', 'delivery.manage', 'finance.view'] as const) await assert.rejects(withAdminSession(attendant.token, () => requirePermission(key)), denied(403));
  await assert.rejects(withAdminSession(attendant.token, () => changeStatus(orderId, 'accepted', 'cancelled')), denied(403));
});

test('kitchen queries and manual kitchen receipts exclude all contact and financial fields', async () => {
  const kitchen = users.get('KITCHEN')!;
  const result = await withAdminSession(kitchen.token, () => listStaffOrders());
  const serialized = JSON.stringify(result);
  for (const key of ['cpf', 'phone', 'customer', 'totalCents', 'unitCents', 'paymentStatus', 'street']) assert.ok(!serialized.includes(`"${key}"`), key);
  assert.equal(result.orders[0].items[0].title, 'Pizza para cozinha');
  const receipt = await withAdminSession(kitchen.token, () => manualPrintLines(orderId));
  for (const value of ['Nome privado do cliente', '529.982.247-25', '99999', 'Endereço completo privado', '55,00']) assert.ok(!receipt.lines.join('\n').includes(value));
});

test('kitchen can start preparation and mark ready but cannot dispatch or cancel', async () => {
  const kitchen = users.get('KITCHEN')!;
  await withAdminSession(kitchen.token, () => changeStatus(orderId, 'accepted', 'preparing', undefined, 1));
  await withAdminSession(kitchen.token, () => changeStatus(orderId, 'preparing', 'ready', undefined, 2));
  await assert.rejects(withAdminSession(kitchen.token, () => changeStatus(orderId, 'ready', 'out_for_delivery')), denied(403));
  const event = await db().orderEvent.findFirstOrThrow({ where: { orderId, status: 'ready' } }); assert.equal(event.actorAdminId, kitchen.id); assert.equal(event.orderVersion, 3);
});

test('module queries paginate catalog, expenses and history without exposing finance to operational roles', async () => {
  const manager = users.get('MANAGER')!;
  const overview = await withAdminSession(manager.token, () => readOverview());
  assert.equal(overview.finance, null); assert.ok(!overview.topProducts.some(row => 'revenue' in row));
  const first = await root(() => listProducts({ page: 1 })), second = await root(() => listProducts({ page: 2 }));
  assert.equal(first.entries.length, 20); assert.ok(first.total > 20);
  assert.ok(second.entries.every(row => !first.entries.some(other => other.id === row.id)));
  const filtered = await root(() => listProducts({ category: first.entries[0].categoryId, q: first.entries[0].name }));
  assert.ok(filtered.entries.some(row => row.id === first.entries[0].id));
  for (let index = 0; index < 23; index++) await root(() => createExpense({ day: '2026-12-15', title: `Despesa isolada ${index}`, cents: 100 }));
  const expenses = await root(() => listExpenses({ day: '2026-12-15' }));
  assert.equal(expenses.entries.length, 20); assert.equal(expenses.total, 23); assert.equal(expenses.totalCents, 2300);
  await root(() => deleteExpense(expenses.entries[0].id));
  assert.equal((await root(() => listExpenses({ day: '2026-12-15' }))).totalCents, 2200);
  await assert.rejects(withAdminSession(manager.token, () => listExpenses()), denied(403));
  await assert.rejects(withAdminSession(manager.token, () => listLegacyOrders()), denied(403));
  await assert.rejects(withAdminSession(users.get('KITCHEN')!.token, () => listProducts()), denied(403));
});

test('manager catalog omits production costs and role changes immediately revoke old privileges', async () => {
  const manager = users.get('MANAGER')!;
  const catalog = await withAdminSession(manager.token, adminCatalog); assert.deepEqual(catalog.costs, {}); assert.deepEqual(catalog.additionCosts, {});
  const target = await root(() => createEmployee({ name: 'Mudança de perfil', email: 'change-role@teste.local', roleSlug: 'MANAGER', enabled: true, password: 'senha-perfil-fixture-123' }));
  const oldToken = await session(target.id);
  await root(() => updateEmployee(target.id, { name: target.name, email: target.email, roleSlug: 'ATTENDANT', enabled: true }));
  assert.equal(await adminFromToken(oldToken), null);
  const fresh = await session(target.id); await assert.rejects(withAdminSession(fresh, () => requirePermission('delivery.manage')), denied(403));
});

test('last active administrator cannot be disabled or demoted', async () => {
  for (const change of [{ roleSlug: 'ADMIN', enabled: false }, { roleSlug: 'MANAGER', enabled: true }]) await assert.rejects(root(() => updateEmployee('root', { name: 'Administrador existente', email: 'root@teste.local', ...change })), denied(409));
  assert.equal((await db().admin.findUniqueOrThrow({ where: { id: 'root' } })).enabled, true);
});

test('revoking a role permission is effective for a session that still exists', async () => {
  const manager = users.get('MANAGER')!;
  await withAdminSession(manager.token, () => requirePermission('delivery.manage'));
  const role = await db().role.findUniqueOrThrow({ where: { slug: 'MANAGER' } });
  const permission = await db().permission.findUniqueOrThrow({ where: { key: 'delivery.manage' } });
  await db().rolePermission.delete({ where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } } });
  assert.ok(await db().session.findUnique({ where: { id: digest(manager.token) } }));
  await assert.rejects(withAdminSession(manager.token, () => requirePermission('delivery.manage')), denied(403));
  await db().rolePermission.create({ data: { roleId: role.id, permissionId: permission.id } });
});

test('password reset revokes sessions, stores a hash and never logs credentials', async () => {
  const target = await root(() => createEmployee({ name: 'Senha nova', email: 'reset@teste.local', roleSlug: 'ATTENDANT', enabled: true, password: 'senha-antiga-fixture-123' }));
  const token = await session(target.id), replacement = 'nova-senha-privada-fixture-123';
  await root(() => resetEmployeePassword(target.id, { password: replacement })); assert.equal(await adminFromToken(token), null);
  const row = await db().admin.findUniqueOrThrow({ where: { id: target.id } }); assert.ok(await verifyPassword(replacement, row.passwordHash)); assert.notEqual(row.passwordHash, replacement);
  const logs = await db().systemLog.findMany({ where: { entityId: target.id } }); assert.ok(!JSON.stringify(logs).includes(replacement)); assert.ok(!JSON.stringify(logs).includes(row.passwordHash));
});

test('deactivation and explicit revocation end every session without deleting the employee', async () => {
  const target = await root(() => createEmployee({ name: 'Acesso revogado', email: 'revoke@teste.local', roleSlug: 'ATTENDANT', enabled: true, password: 'senha-revoke-fixture-123' }));
  const tokens = [await session(target.id), await session(target.id)]; await root(() => revokeEmployeeSessions(target.id));
  for (const token of tokens) assert.equal(await adminFromToken(token), null);
  const token = await session(target.id); await root(() => updateEmployee(target.id, { name: target.name, email: target.email, roleSlug: 'ATTENDANT', enabled: false })); assert.equal(await adminFromToken(token), null);
  assert.ok(await db().admin.findUnique({ where: { id: target.id } }));
});

// Operational changes use the same disposable database and real RBAC sessions.
test('zones enforce revisions, safe activation and CSV import under permission checks',async()=>{
 const {saveDeliveryZone,listDeliveryZones,configureDeliveryZones,importDeliveryZonesCsv}=await import('../src/server/delivery-zones');
 await assert.rejects(withAdminSession(users.get('ATTENDANT')!.token,()=>listDeliveryZones()),denied(403));
 const zone=await root(()=>saveDeliveryZone({neighborhood:'Teste São José',city:'Recife',state:'PE',deliveryFeeCents:500,enabled:true}));
 const row=(await root(()=>listDeliveryZones({q:'teste sao jose'}))).entries[0];assert.equal(row.id,zone.id);
 await root(()=>saveDeliveryZone({...row,deliveryFeeCents:600},row.id));
 await assert.rejects(root(()=>saveDeliveryZone({...row,deliveryFeeCents:700},row.id)),denied(409));
 await root(()=>configureDeliveryZones({enabled:true}));assert.equal((await db().storeSettings.findUniqueOrThrow({where:{id:'store'}})).deliveryZonesEnabled,true);
 await root(()=>configureDeliveryZones({enabled:false}));
 const result=await root(()=>importDeliveryZonesCsv({csv:'bairro;cidade;estado;taxa_reais;pedido_minimo_reais;frete_gratis_reais;prazo_minutos;disponivel\nCSV Recife;Recife;PE;5,00;;;30;sim',apply:false}));assert.equal(result.candidates,1);assert.equal(await db().deliveryZone.count({where:{neighborhood:'CSV Recife'}}),0);
});
test('hours save atomically with optimistic revision and deny kitchen configuration',async()=>{
 const {saveHours,adminHours}=await import('../src/server/business-hours');
 await assert.rejects(withAdminSession(users.get('KITCHEN')!.token,()=>adminHours()),denied(403));
 const initial=await root(()=>adminHours());const value={...initial,enabled:true,weekly:[{dayOfWeek:1,openingMinute:600,closingMinute:1200,endsNextDay:false,enabled:true}],exceptions:[{date:'2026-12-25',closed:true,shifts:[]}]};
 const saved=await root(()=>saveHours(value));assert.equal(saved.enabled,true);assert.equal(saved.exceptions[0].closed,true);await assert.rejects(root(()=>saveHours(value)),denied(409));await root(()=>saveHours({...saved,enabled:false}));
});
test('central filters intersect kitchen projection and history has actor attribution',async()=>{
 const {orderHistory}=await import('../src/server/order-center');
 const result=await root(()=>listStaffOrders({id:orderId,mode:'history'}));assert.equal(result.orders.length,1);
 assert.equal((await root(()=>listStaffOrders({id:orderId,fulfillment:'pickup',mode:'history'}))).orders.length,0);
 const kitchen=await withAdminSession(users.get('KITCHEN')!.token,()=>listStaffOrders({status:'received'}));assert.equal(kitchen.orders.length,0);
 const history=await root(()=>orderHistory(orderId));assert.ok(history.events.length);assert.ok(history.events.every(e=>typeof e.actor==='string'));
});

test('concurrent administrator demotions preserve at least one active administrator', async () => {
  const second = await root(() => createEmployee({ name: 'Outro administrador', email: 'second-root@teste.local', roleSlug: 'ADMIN', enabled: true, password: 'senha-second-admin-123' }));
  const secondToken = await session(second.id);
  const results = await Promise.allSettled([
    root(() => updateEmployee('root', { name: 'Administrador existente', email: 'root@teste.local', roleSlug: 'MANAGER', enabled: true })),
    withAdminSession(secondToken, () => updateEmployee(second.id, { name: second.name, email: second.email, roleSlug: 'MANAGER', enabled: true })),
  ]);
  assert.equal(results.filter(row => row.status === 'fulfilled').length, 1);
  assert.equal(await db().admin.count({ where: { enabled: true, role: { slug: 'ADMIN' } } }), 1);
});
