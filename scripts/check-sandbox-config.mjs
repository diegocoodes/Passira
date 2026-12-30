import './load-env.cjs';

// This check runs BEFORE migrate/setup. Never echo input or validation errors.
let valid = false;
try {
  const env = process.env;
  const db = new URL(env.DATABASE_URL || '');
  valid = env.PASSIRA_SANDBOX_MODE === 'true' && env.NODE_ENV === 'production'
    && env.APP_PUBLIC_URL === 'https://sandbox.restaurantepassira.com.br'
    && env.CARDAPIO_WEB_REDIRECT_URI === `${env.APP_PUBLIC_URL}/api/integrations/cardapio-web/oauth/callback`
    && env.CARDAPIO_WEB_ENVIRONMENT === 'sandbox'
    && ['CARDAPIO_WEB_ENABLED', 'CARDAPIO_WEB_ORDER_SYNC_ENABLED', 'CARDAPIO_WEB_QUEUE_ENABLED',
      'CARDAPIO_WEB_CATALOG_SYNC_ENABLED', 'CARDAPIO_WEB_WEBHOOK_ENABLED'].every(key => env[key] === 'false')
    && db.protocol === 'mysql:' && db.hostname === '127.0.0.1' && db.port === '3306'
    && db.pathname === '/u795723691_passira_sbx' && db.username === 'u795723691_passira_sbx'
    && Boolean(db.password) && Boolean(env.ADMIN_EMAIL) && (env.ADMIN_PASSWORD || '').length >= 12
    && /^[A-Za-z0-9+/]{43}=$/.test(env.CARDAPIO_WEB_ENCRYPTION_KEY || '')
    && Buffer.from(env.CARDAPIO_WEB_ENCRYPTION_KEY, 'base64').length === 32;
} catch { /* Controlled failure, no secret values. */ }
if (!valid) throw new Error('Perfil Sandbox inválido. Banco, origem, segredos e flags devem corresponder à configuração isolada aprovada. Nenhuma migration iniciada.');
console.log('Perfil Sandbox validado antes de migrations: origem e banco exclusivos, flags desativadas.');
