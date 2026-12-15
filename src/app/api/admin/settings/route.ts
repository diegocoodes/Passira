import { lockOperation } from '@/server/operation-lock';
import { requirePermission } from '@/server/authorization';
import { z } from 'zod';
import { api, readJson } from '@/server/http';
import { db } from '@/server/db';
import { getCatalog, json } from '@/server/catalog';
import { recordLog } from '@/server/system-logs';
import { hasPermission, assertCurrentPermission } from '@/server/authorization';
import { HttpError } from '@/server/auth';
const cents = z.number().int().min(0).max(10000000);
export async function PUT(request: Request) { return api(async () => {
  const actor = await requirePermission('delivery.manage'); const data = z.object({ deliveryRegions: z.array(z.object({ id: z.string().min(1).max(100), name: z.string().min(1).max(100), neighborhoods: z.array(z.string().trim().min(2).max(100)).min(1).max(100), feeCents: cents.nullable() })).max(100), additionCosts: z.record(z.string(), cents.nullable()) }).parse(await readJson(request));
  if (!hasPermission(actor, 'finance.view') && Object.keys(data.additionCosts).length) throw new HttpError(403, 'Seu perfil não permite alterar custos.');
  const catalog = await getCatalog();
  const { products: _products, prices: _prices, categories: _categories, businessHours: _hours, deliveryZones: _zones, ...settings } = catalog;
  await db().$transaction(async tx => {
    await lockOperation(tx);
    const current=await tx.storeSettings.findUniqueOrThrow({where:{id:'store'}});
    const legacy=await tx.catalogSetting.findUniqueOrThrow({where:{id:'catalog'}});
    await assertCurrentPermission(actor, 'delivery.manage', tx);
    await tx.catalogSetting.update({ where: { id: 'catalog' }, data: { data: json({ ...settings, deliveryRegions:current.deliveryZonesEnabled?(legacy.data as unknown as {deliveryRegions:unknown}).deliveryRegions:data.deliveryRegions }) } });
    if (hasPermission(actor, 'finance.view')) for (const addition of catalog.additions.filter(addition => Object.hasOwn(data.additionCosts, addition.id))) await tx.additionCost.upsert({ where: { id: addition.id }, create: { id: addition.id, costCents: data.additionCosts[addition.id] ?? null }, update: { costCents: data.additionCosts[addition.id] ?? null } });
    await recordLog({ action: 'settings.delivery_updated', actor, details: { regionCount: data.deliveryRegions.length } }, tx);
  });
  return { ok: true };
}, request); }
