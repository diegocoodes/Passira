import {defineConfig} from '@playwright/test';
import base from './playwright.cardapio-web.config';
const server=base.webServer;
if(!server||Array.isArray(server))throw new Error('Expected one isolated CW fixture server.');
export default defineConfig({...base,testMatch:['**/cardapio-web-homologation.spec.ts'],webServer:{...server,env:{...server.env,PASSIRA_TEST_CW_HOMOLOGATION:'1',CARDAPIO_WEB_ORDER_SYNC_ENABLED:'false',CARDAPIO_WEB_QUEUE_ENABLED:'false',CARDAPIO_WEB_WEBHOOK_ENABLED:'false'}}});
