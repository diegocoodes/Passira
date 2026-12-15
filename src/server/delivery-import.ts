import { createHash } from 'node:crypto';
import { z } from 'zod';
import { db } from './db';
import { normalizeLocality } from '@/lib/database-contracts';

const regionSchema = z.object({ id: z.string().min(1), name: z.string(), neighborhoods: z.array(z.string()), feeCents: z.number().int().min(0).max(100000000).nullable() });
type Candidate = { id: string; neighborhood: string; normalizedNeighborhood: string; city: string; normalizedCity: string; state: string; deliveryFeeCents: number | null; legacyRegionId: string };
export type DeliveryImportReport = { candidates: Candidate[]; issues: { regionId: string; reason: string }[] };

export function planDeliveryImport(input: unknown, city?: string, state?: string): DeliveryImportReport {
  const report: DeliveryImportReport = { candidates: [], issues: [] };
  if (!Array.isArray(input)) { report.issues.push({ regionId: 'catalog', reason: 'Lista de regiões inválida.' }); return report; }
  const locality = city?.trim(), uf = state?.trim().toUpperCase();
  const grouped = new Map<string, Candidate[]>();
  for (const raw of input) {
    const result = regionSchema.safeParse(raw);
    if (!result.success) { report.issues.push({ regionId: typeof raw?.id === 'string' ? raw.id : 'unknown', reason: 'Estrutura ou valor da região inválido.' }); continue; }
    const region = result.data;
    if (!locality || locality.length > 100 || !/^[A-Z]{2}$/.test(uf || '')) { report.issues.push({ regionId: region.id, reason: 'Confirme a cidade e a UF para importar esta região.' }); continue; }
    if (!region.neighborhoods.length) report.issues.push({ regionId: region.id, reason: 'Região sem bairros.' });
    for (const name of region.neighborhoods) {
      const neighborhood = name.trim().replace(/\s+/g, ' '), normalizedNeighborhood = normalizeLocality(neighborhood), normalizedCity = normalizeLocality(locality);
      if (neighborhood.length < 2 || neighborhood.length > 100) { report.issues.push({ regionId: region.id, reason: 'Bairro vazio ou fora do limite de tamanho.' }); continue; }
      const key = `${normalizedNeighborhood}|${normalizedCity}|${uf}`;
      const candidate: Candidate = { id: `zone-${createHash('sha256').update(key).digest('hex').slice(0, 32)}`, neighborhood, normalizedNeighborhood, city: locality, normalizedCity, state: uf!, deliveryFeeCents: region.feeCents, legacyRegionId: region.id };
      grouped.set(key, [...grouped.get(key) || [], candidate]);
    }
  }
  for (const candidates of grouped.values()) {
    if (new Set(candidates.map(row => row.deliveryFeeCents)).size > 1) {
      for (const candidate of candidates) report.issues.push({ regionId: candidate.legacyRegionId, reason: 'Bairro com taxas conflitantes; nenhuma opção deste bairro será importada.' });
    } else report.candidates.push(candidates[0]);
  }
  return report;
}

export async function importDeliveryRegions(options: { city?: string; state?: string; apply?: boolean }) {
  const row = await db().catalogSetting.findUnique({ where: { id: 'catalog' } });
  const settings = row?.data as { deliveryRegions?: unknown } | null;
  const report = planDeliveryImport(settings?.deliveryRegions ?? [], options.city, options.state);
  let inserted = 0, unchanged = 0;
  if (options.apply) await db().$transaction(async tx => {
    for (const candidate of report.candidates) {
      const current = await tx.deliveryZone.findUnique({ where: { normalizedNeighborhood_normalizedCity_state: { normalizedNeighborhood: candidate.normalizedNeighborhood, normalizedCity: candidate.normalizedCity, state: candidate.state } } });
      if (current) { unchanged++; if (current.deliveryFeeCents !== candidate.deliveryFeeCents) report.issues.push({ regionId: candidate.legacyRegionId, reason: 'Zona já cadastrada com outra taxa; preservada para revisão.' }); continue; }
      // Imported entries remain disabled until the administrative review.
      await tx.deliveryZone.create({ data: { ...candidate, enabled: false } }); inserted++;
    }
  }, { timeout: 60000 });
  return { mode: options.apply ? 'apply' : 'dry-run', candidates: report.candidates.length, inserted, unchanged, issues: report.issues };
}
