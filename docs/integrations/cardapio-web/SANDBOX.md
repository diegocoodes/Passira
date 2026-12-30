# Desenvolvimento e Sandbox

.env.example documenta desenvolvimento local em http://127.0.0.1:3000 e integração desativada, com callback local que depende de cadastro autorizado. A origem oficial continua https://restaurantepassira.com.br e possui um procedimento separado de [OAuth na Hostinger](HOSTINGER-OAUTH.md). Nunca use o Host do navegador como origem canônica. CARDAPIO_WEB_REDIRECT_URI opcional deve corresponder ao mesmo caminho/origem e preserva barra final exata.

Flags CARDAPIO_WEB_ENABLED, ORDER_SYNC_ENABLED, CATALOG_SYNC_ENABLED, WEBHOOK_ENABLED e QUEUE_ENABLED (todas com prefixo CARDAPIO_WEB_) começam false; ENVIRONMENT=sandbox. CLIENT_ID e ENCRYPTION_KEY sem valor; WEBHOOK_TOKEN e WORKER_SECRET sem valor. HTTP_TIMEOUT_MS=10000; OAUTH_STATE_TTL_SECONDS=600; QUEUE_MAX_ATTEMPTS=5 e QUEUE_BATCH_SIZE=10. Consulte .env.example para nomes completos.

Configuração de ambiente permite a capacidade; política administrativa permite canais/status e retoma a fila. Ambas são necessárias. Credenciais reais permanecem no gerenciador de segredos. Nenhum flag de simulação existe no código de produção.

Testes: node --import tsx --test tests/*.test.ts cria bancos descartáveis. npm run build; npx playwright test --config playwright.cardapio-web.config.ts usa SQLite com UUID, client/tokens sintéticos, interceptador HTTP de testes e relógio de serviço isolado. Nunca aponta para loja real. Não rodar build:hostinger como teste: ele inclui preparação de banco.
