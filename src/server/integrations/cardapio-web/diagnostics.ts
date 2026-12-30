import { configSchema, getCardapioWebConfig, getCardapioWebUrls } from './config';
import { featureConfigSchema } from './features';

type Environment = Readonly<Record<string, string | undefined>>;

// Pure, allowlisted output. Never include parsed data, errors or input values.
export function inspectCardapioWebEnvironment(env: Environment, context: {
  executionOrigin: string;
  registeredCallback?: string;
  databaseReady: boolean;
}) {
  const schema = configSchema.extend(featureConfigSchema.shape);
  const variables = Object.fromEntries(Object.entries(schema.shape).map(([name, validator]) => {
    const value = env[name];
    return [name, {
      configuracao: value ? 'configurada' : 'ausente',
      formato: validator.safeParse(name === 'CARDAPIO_WEB_ENABLED' && value === 'false' ? 'true' : value).success ? 'válido' : 'inválido',
    }];
  }));
  for (const name of ['APP_PUBLIC_URL', 'CARDAPIO_WEB_REDIRECT_URI', 'DATABASE_URL']) {
    variables[name] = { configuracao: env[name] ? 'configurada' : 'ausente', formato: 'inválido' };
  }
  let configValid = false, callbackCompatible = false;
  try {
    const urls = getCardapioWebUrls(env);
    variables.APP_PUBLIC_URL.formato = 'válido';
    variables.CARDAPIO_WEB_REDIRECT_URI.formato = 'válido'; // Empty means derived.
    const origin = new URL(urls.callback);
    const secure = origin.protocol === 'https:' || ['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname);
    callbackCompatible = secure && new URL(context.executionOrigin).origin === origin.origin
      && context.registeredCallback === urls.callback;
  } catch { /* Controlled statuses only; errors can contain input. */ }
  try { getCardapioWebConfig({ ...env, CARDAPIO_WEB_ENABLED: 'true' }); configValid = true; } catch { /* No values. */ }
  variables.DATABASE_URL.formato = env.DATABASE_URL?.startsWith('file:') ? 'válido' : 'inválido';
  const features = featureConfigSchema.safeParse(env);
  const webhookValid = Boolean(features.success && features.data.CARDAPIO_WEB_WEBHOOK_TOKEN.trim());
  const enabledValid = env.CARDAPIO_WEB_ENABLED === 'true' || env.CARDAPIO_WEB_ENABLED === 'false';
  const deliveryDisabled = features.success && !features.data.CARDAPIO_WEB_ORDER_SYNC_ENABLED
    && !features.data.CARDAPIO_WEB_QUEUE_ENABLED && !features.data.CARDAPIO_WEB_WEBHOOK_ENABLED;
  const ready = configValid && enabledValid && features.success && webhookValid && deliveryDisabled
    && env.CARDAPIO_WEB_ENVIRONMENT === 'sandbox' && context.databaseReady && callbackCompatible;
  return {
    variaveis: variables,
    ambiente: ['sandbox', 'production'].includes(env.CARDAPIO_WEB_ENVIRONMENT || '') ? env.CARDAPIO_WEB_ENVIRONMENT : 'inválido',
    banco: context.databaseReady ? 'conectado' : 'bloqueado',
    callback: callbackCompatible ? 'compatível' : 'bloqueado',
    integracao: ready && env.CARDAPIO_WEB_ENABLED === 'true' ? 'pronta' : 'bloqueada',
    configuracaoParaOAuth: ready ? 'pronta' : 'bloqueada',
  };
}
