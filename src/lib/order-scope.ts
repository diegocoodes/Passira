import { orderSources } from './database-contracts';

export const HOMOLOGATION_SOURCE = 'CW_HOMOLOGATION';
export const operationalOrderSources = orderSources.filter(source => source !== HOMOLOGATION_SOURCE);

// Always combine this scope with request filters, including lookups by ID.
// Explicit source filters must never override the exclusion.
export const operationalOrderWhere = () => ({ source: { not: HOMOLOGATION_SOURCE } });
export const operationalSourceWhere = (source = '') => ({
  AND: [operationalOrderWhere(), ...(source ? [{ source }] : [])],
});
