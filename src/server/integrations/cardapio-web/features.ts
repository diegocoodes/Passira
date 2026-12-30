import { z } from 'zod';
import { CardapioWebError } from './errors';

const flag = z.enum(['true', 'false']).default('false').transform(value => value === 'true');
export const featureConfigSchema = z.object({
  CARDAPIO_WEB_ORDER_SYNC_ENABLED: flag,
  CARDAPIO_WEB_CATALOG_SYNC_ENABLED: flag,
  CARDAPIO_WEB_WEBHOOK_ENABLED: flag,
  CARDAPIO_WEB_QUEUE_ENABLED: flag,
  CARDAPIO_WEB_WEBHOOK_TOKEN: z.string().max(512).default(''),
  CARDAPIO_WEB_WORKER_SECRET: z.string().max(512).default(''),
  CARDAPIO_WEB_QUEUE_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  CARDAPIO_WEB_QUEUE_BATCH_SIZE: z.coerce.number().int().min(1).max(20).default(10),
});
export function integrationFeatures(env: Readonly<Record<string, string | undefined>> = process.env) {
  const parsed = featureConfigSchema.safeParse(env);
  if (!parsed.success) throw new CardapioWebError('CARDAPIO_WEB_INVALID_FEATURE_CONFIG', 503, 'Revise as configurações de sincronização no servidor.');
  return parsed.data;
}
export const orderSyncConfigured = () => process.env.CARDAPIO_WEB_ENABLED === 'true'
  && process.env.CARDAPIO_WEB_ORDER_SYNC_ENABLED === 'true' && process.env.CARDAPIO_WEB_QUEUE_ENABLED === 'true';
