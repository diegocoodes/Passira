import { defineConfig } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';
import base from './playwright.config';

// This fixture is intentionally separate from the normal server and deployment.
process.env.PASSIRA_TEST_CW_PROVIDER = '1';
export default defineConfig({
  ...base,
  testMatch: ['**/cardapio-web-oauth.spec.ts','**/cardapio-web-pipeline.spec.ts'],
  webServer: {
    command: 'npm run db:migrate && npm run db:setup && node --import ./tests/browser/service-clock.mjs --import ./tests/browser/cardapio-web-provider.mjs node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3100',
    url: 'http://127.0.0.1:3100/admin/entrar/', reuseExistingServer: false, timeout: 120000,
    env: { NODE_ENV: 'production', PASSIRA_TEST_CW_PROVIDER: '1',
      DATABASE_URL: `file:./test-results/cw-browser-${randomUUID()}.db`,
      ADMIN_EMAIL: 'teste@passira.local', ADMIN_PASSWORD: 'senha-apenas-para-testes-123456',
      APP_PUBLIC_URL: 'http://127.0.0.1:3100', CARDAPIO_WEB_ENABLED: 'true', CARDAPIO_WEB_ENVIRONMENT: 'sandbox',
      CARDAPIO_WEB_CLIENT_ID: 'browser-test-app', CARDAPIO_WEB_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
      CARDAPIO_WEB_REDIRECT_URI: '',
      CARDAPIO_WEB_ORDER_SYNC_ENABLED:'true',CARDAPIO_WEB_CATALOG_SYNC_ENABLED:'true',CARDAPIO_WEB_WEBHOOK_ENABLED:'true',CARDAPIO_WEB_QUEUE_ENABLED:'true',
      CARDAPIO_WEB_WEBHOOK_TOKEN:'browser-only-webhook-token',CARDAPIO_WEB_WORKER_SECRET:'browser-only-worker-secret-with-32-characters',
    },
  },
});
