import { z } from 'zod';
import { db } from './db';
import { HttpError } from './auth';
import { requirePermission, assertCurrentPermission } from './authorization';
import { operationalTransaction } from './transaction';
import { lockOperation } from './operation-lock';
import { recordLog } from './system-logs';
import { normalizeLocality } from '@/lib/database-contracts';
import { zoneInputSchema, parseDeliveryZonesCsv, deliveryZonesCsv, zoneKey } from '@/lib/delivery-zones';
import { importDeliveryRegions } from './delivery-import';

const filtersSchema = z.object({ q: z.string().trim().max(100).default(''), city: z.string().trim().max(100).default(''), status: z.enum(['', 'active', 'inactive']).default(''), page: z.coerce.number().int().min(1).max(100000).default(1) });
const publicSelect = { id: true, neighborhood: true, city: true, state: true, deliveryFeeCents: true, minimumOrderCents: true, freeDeliveryThresholdCents: true, estimatedMinutes: true } as const;
function whereFor(filters: z.infer<typeof filtersSchema>) {
  return { ...(filters.q ? { normalizedNeighborhood: { contains: normalizeLocality(filters.q) } } : {}), ...(filters.city ? { normalizedCity: { contains: normalizeLocality(filters.city) } } : {}), ...(filters.status ? { enabled: filters.status === 'active' } : {}) };
}
export async function listDeliveryZones(input: unknown = {}) {
  await requirePermission('delivery.manage'); const filters = filtersSchema.parse(input), where = whereFor(filters);
  const [rows, total, settings] = await Promise.all([
    db().deliveryZone.findMany({ where, orderBy: [{ normalizedCity: 'asc' }, { normalizedNeighborhood: 'asc' }, { id: 'asc' }], take: 20, skip: (filters.page - 1) * 20 }),
    db().deliveryZone.count({ where }), db().storeSettings.findUniqueOrThrow({ where: { id: 'store' }, select: { deliveryZonesEnabled: true } }),
  ]);
  return { entries: rows.map(row => ({ ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() })), total, page: filters.page, pageSize: 20, modernEnabled: settings.deliveryZonesEnabled };
}
export async function saveDeliveryZone(input: unknown, id?: string) {
  const actor = await requirePermission('delivery.manage'), parsed = zoneInputSchema.parse(input);
  const { revision, ...fields } = parsed;
  const data = { ...fields, neighborhood: fields.neighborhood.replace(/\s+/g, ' '), city: fields.city.replace(/\s+/g, ' '), normalizedNeighborhood: normalizeLocality(fields.neighborhood), normalizedCity: normalizeLocality(fields.city) };
  try {
    return await operationalTransaction(async tx => {
      await lockOperation(tx); await assertCurrentPermission(actor, 'delivery.manage', tx);
      let result;
      if (id) {
        if (!revision) throw new HttpError(400, 'Atualize o bairro antes de salvar.');
        const updated = await tx.deliveryZone.updateMany({ where: { id, revision }, data: { ...data, revision: { increment: 1 } } });
        if (!updated.count) throw new HttpError(409, 'O bairro foi alterado. Atualize a lista.');
        result = { id };
      } else result = await tx.deliveryZone.create({ data, select: { id: true } });
      await recordLog({ action: 'delivery.zone_saved', actor, entityId: result.id, details: { enabled: data.enabled } }, tx);
      return result;
    });
  } catch (error) { if ((error as { code?: string }).code === 'P2002') throw new HttpError(409, 'Este bairro já está cadastrado nessa cidade e estado.'); throw error; }
}
export async function configureDeliveryZones(input: unknown) {
  const actor = await requirePermission('delivery.manage'), { enabled } = z.object({ enabled: z.boolean() }).parse(input);
  return operationalTransaction(async tx => {
    await lockOperation(tx); await assertCurrentPermission(actor, 'delivery.manage', tx);
    if (enabled && !await tx.deliveryZone.count({ where: { enabled: true, deliveryFeeCents: { not: null } } })) throw new HttpError(400, 'Cadastre e ative pelo menos um bairro com taxa confirmada.');
    await tx.storeSettings.update({ where: { id: 'store' }, data: { deliveryZonesEnabled: enabled, revision: { increment: 1 } } });
    await recordLog({ action: 'delivery.mode_changed', actor, details: { enabled } }, tx);
    return { enabled };
  });
}
export async function publicDeliveryZones(input: unknown = {}) {
  const filters = filtersSchema.parse(input);
  const settings = await db().storeSettings.findUniqueOrThrow({ where: { id: 'store' }, select: { deliveryZonesEnabled: true } });
  if (!settings.deliveryZonesEnabled) return { enabled: false, entries: [], nextPage: null };
  const rows = await db().deliveryZone.findMany({ where: { ...whereFor({ ...filters, status: 'active' }), deliveryFeeCents: { not: null } }, select: publicSelect, orderBy: [{ normalizedCity: 'asc' }, { normalizedNeighborhood: 'asc' }, { id: 'asc' }], take: 51, skip: (filters.page - 1) * 50 });
  return { enabled: true, entries: rows.slice(0, 50), nextPage: rows.length > 50 ? filters.page + 1 : null };
}
export async function exportDeliveryZones(input: unknown) {
  await requirePermission('delivery.manage'); const filters = filtersSchema.parse(input), where = whereFor(filters);
  const rows = await db().deliveryZone.findMany({ where, orderBy: [{ normalizedCity: 'asc' }, { normalizedNeighborhood: 'asc' }], take: 5001 });
  if (rows.length > 5000) throw new HttpError(400, 'Refine os filtros para exportar até 5 mil bairros.');
  return deliveryZonesCsv(rows);
}
export async function importDeliveryZonesCsv(input: unknown) {
  const actor = await requirePermission('delivery.manage');
  const { csv, apply } = z.object({ csv: z.string().max(80000), apply: z.boolean().default(false) }).parse(input);
  let parsed; try { parsed = parseDeliveryZonesCsv(csv); } catch (error) { throw new HttpError(400, (error as Error).message); }
  return operationalTransaction(async tx => {
    await lockOperation(tx); await assertCurrentPermission(actor, 'delivery.manage', tx);
    const issues = [...parsed.issues]; let unchanged = 0;
    const candidates = [];
    for (const entry of parsed.entries) {
      const { data } = entry;
      const current = await tx.deliveryZone.findUnique({ where: { normalizedNeighborhood_normalizedCity_state: { normalizedNeighborhood: normalizeLocality(data.neighborhood), normalizedCity: normalizeLocality(data.city), state: data.state } } });
      if (!current) candidates.push(data);
      else if (['deliveryFeeCents', 'minimumOrderCents', 'freeDeliveryThresholdCents', 'estimatedMinutes', 'enabled'].every(key => current[key as keyof typeof current] === data[key as keyof typeof data])) unchanged++;
      else issues.push({ line: entry.line, reason: 'Bairro existente com configuração diferente. Edite o cadastro para revisar, sem sobrescrever pelo CSV.' });
    }
    if (apply && issues.length) throw new HttpError(400, 'Corrija todas as linhas antes de importar. Nenhum bairro foi alterado.');
    if (apply) {
      for (const { revision: _revision, ...data } of candidates) await tx.deliveryZone.create({ data: { ...data, neighborhood: data.neighborhood.replace(/\s+/g, ' '), city: data.city.replace(/\s+/g, ' '), normalizedNeighborhood: normalizeLocality(data.neighborhood), normalizedCity: normalizeLocality(data.city) } });
      await recordLog({ action: 'delivery.csv_imported', actor, details: { rowCount: candidates.length } }, tx);
    }
    return { mode: apply ? 'apply' : 'dry-run', inserted: apply ? candidates.length : 0, candidates: candidates.length, unchanged, issues };
  });
}
export async function importLegacyDeliveryZones(input: unknown) {
  const actor = await requirePermission('delivery.manage');
  const options = z.object({ city: z.string().trim().min(2).max(100), state: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/), apply: z.boolean().default(false) }).parse(input);
  const result = await importDeliveryRegions(options);
  if (options.apply) await recordLog({ action: 'delivery.legacy_imported', actor, details: { rowCount: result.inserted } });
  return result;
}
