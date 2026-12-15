import { z } from 'zod';
import { deliveryZoneSchema, normalizeLocality } from './database-contracts';
import { parseCsv, writeCsv } from './csv';

export type PublicDeliveryZone = { id: string; neighborhood: string; city: string; state: string; deliveryFeeCents: number | null; minimumOrderCents: number | null; freeDeliveryThresholdCents: number | null; estimatedMinutes: number | null };
export const zoneInputSchema = deliveryZoneSchema.safeExtend({ revision: z.number().int().positive().optional() });
export type ZoneInput = z.infer<typeof zoneInputSchema>;
export const zoneKey = (zone: Pick<ZoneInput, 'neighborhood' | 'city' | 'state'>) => `${normalizeLocality(zone.neighborhood)}|${normalizeLocality(zone.city)}|${zone.state.toUpperCase()}`;
export const zoneCsvHeaders = ['bairro', 'cidade', 'estado', 'taxa_reais', 'pedido_minimo_reais', 'frete_gratis_reais', 'prazo_minutos', 'disponivel'];
const realValue = (value: string) => {
  if (!value.trim()) return null;
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(value.trim())) throw new Error('Use valor positivo em reais, sem separador de milhar.');
  const [whole, fraction = ''] = value.trim().split(/[.,]/);
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(result)) throw new Error('Valor monetário inválido.'); return result;
};
const realText = (value: number | null) => value === null ? '' : (value / 100).toFixed(2).replace('.', ',');
export function deliveryZonesCsv(rows: (PublicDeliveryZone & { enabled: boolean })[]) {
  return writeCsv([zoneCsvHeaders, ...rows.map(row => [row.neighborhood, row.city, row.state, realText(row.deliveryFeeCents), realText(row.minimumOrderCents), realText(row.freeDeliveryThresholdCents), row.estimatedMinutes ?? '', row.enabled ? 'sim' : 'nao'])]);
}
export function parseDeliveryZonesCsv(text: string) {
  const rows = parseCsv(text), header = rows.shift();
  if (!header || header.join(';') !== zoneCsvHeaders.join(';')) throw new Error(`Use as colunas: ${zoneCsvHeaders.join(';')}`);
  const entries: { line: number; data: ZoneInput }[] = [], issues: { line: number; reason: string }[] = [], keys = new Set<string>();
  rows.forEach((cells, index) => {
    try {
      if (cells.length !== header.length) throw new Error('Quantidade de colunas inválida.');
      const [neighborhood, city, state, fee, minimum, free, minutes, available] = cells;
      if (!['sim', 'nao', 'não'].includes(normalizeLocality(available))) throw new Error('Disponibilidade deve ser sim ou nao.');
      if (minutes && !/^\d+$/.test(minutes)) throw new Error('Prazo deve conter minutos inteiros.');
      const data = zoneInputSchema.parse({ neighborhood, city, state, deliveryFeeCents: realValue(fee), minimumOrderCents: realValue(minimum), freeDeliveryThresholdCents: realValue(free), estimatedMinutes: minutes ? Number(minutes) : null, enabled: normalizeLocality(available) === 'sim' });
      const key = zoneKey(data); if (keys.has(key)) throw new Error('Bairro duplicado no arquivo.'); keys.add(key);
      entries.push({ line: index + 2, data });
    } catch (error) { issues.push({ line: index + 2, reason: error instanceof z.ZodError ? error.issues[0].message : (error as Error).message }); }
  });
  return { entries, issues };
}
