# Relatório de implementação e QA

## Rodada final de homologação CW

Detalhes atuais em [FINAL-HOMOLOGATION](../integrations/cardapio-web/FINAL-HOMOLOGATION.md) e [REAL-TEST-MATRIX](../integrations/cardapio-web/REAL-TEST-MATRIX.md). Testes locais não são declarados homologação externa. A primeira rodada Windows completa teve 251 asserções aprovadas e uma falha de processo no encerramento de cardapio-web-homologation.test.ts; a suíte direcionada anterior passou sem essa falha. O erro nativo não foi escondido nem atribuído definitivamente sem evidência. Os resultados Linux e dos conectores devem ser conferidos no CI da PR adicional. O primeiro Playwright detectou falta de nome acessível exato no seletor novo; foi corrigido antes da repetição. Nenhum pedido real, ativação de webhook ou alteração de banco operacional foi executado.

Reexecução diagnóstica Windows com reporter TAP: 36 testes de homologação aprovados, zero falhas, runnerStatus=0, signal=null. A suíte completa anterior continua registrada como falha de processo, não é apagada por essa aprovação isolada. Playwright final: quatro fluxos aprovados e cinco larguras sem overflow. CI inicial detectou erro MySQL 1295 no CREATE TRIGGER do fixture: corrigido exclusivamente no teste usando o protocolo de texto do driver instalado, após validar o nome aleatório do banco descartável. O trigger de falha não existe na aplicação nem em migrations.

Código final 0db5b35 aprovado no [CI 53036306880](https://github.com/diegocoodes/Passira/actions/runs/53036306880): 251 testes de aplicação, 72 execuções de sistema e 138 de homologação/isolamento nos três conectores, quatro fluxos de navegador, total 465 execuções aprovadas e zero falhas finais. TypeScript, Prisma, build Next.js e build:hostinger com MariaDB descartável aprovados. PR adicional #5 em rascunho; PR #4 ainda depende do MCP Node.js/backup para sua publicação autorizada. Nenhuma implantação Hostinger nem transmissão externa realizada nesta rodada.

## Regressão do isolamento CW, correção ainda não publicada

`tests/cw-operational-isolation.test.ts`: dez testes novos em banco/schema descartável, reproduzindo o cenário sintético 16/17 sem tocar nos registros do servidor. Cobrem dashboard principal e legado, valores registrados/confirmados/a receber, faturamento, custos/lucro, rankings, todas as origens reais, central/cozinha, histórico e CSV paginados, acesso por ID, filtro de origem não sobreponível, ações operacionais, impressão, histórico dedicado completo e capacidade.

Suíte local: 217 aprovados, zero falhas. TypeScript, geração/validação Prisma e build Next.js aprovados. Playwright: três fluxos existentes e um de homologação aprovados; o último agora verifica os cartões reais do dashboard em zero e o histórico de teste preservado. O fixture de homologação também assegura zero impressão mesmo com a configuração de impressão ativa somente no banco descartável. As regressões foram incluídas no CI PostgreSQL/MySQL/MariaDB. Sem deploy, migration ou mutação de dados/credenciais do servidor. Detalhes e limitações em OPERATIONAL-ISOLATION-INCIDENT.md.

Auditoria de preparação Sandbox de 30/12/2026: [relatório atual](CARDAPIO-WEB-SANDBOX-AUDIT.md) e [configuração local](../integrations/cardapio-web/SANDBOX-PREPARATION.md). Banco local separado preparado, chave protegida, credenciais vazias e integração desativada. TypeScript, três schemas/clientes, build, três testes novos e três jornadas Playwright CW aprovados. Pipeline isolado: 31 aprovados. Duas rodadas da suíte completa tiveram 193 aprovações e uma falha de encerramento de arquivo cada, em arquivos diferentes, compatível com a instabilidade Windows já registrada; não se declara suíte completa aprovada. Nenhuma conexão OAuth real, pedido, cobrança ou deploy realizado. Os resultados históricos abaixo permanecem como registro anterior.

Data: 29/12/2026. Base: 86f398d, continuação de CW01 a CW03 iniciada em 13a84d9. Foram implementadas CW04 a CW09 e V114 a V117 no repositório. Nenhum deploy, ativação remota, migração operacional, pedido comercial, mensagem ou cobrança foi realizado. Testes de integração usam fornecedor simulado e SQLite descartável.

## Entrega e estrutura

95 arquivos da tarefa, incluindo documentação, testes e workflow. Alterações locais anteriores de impressão permanecem no workspace e fora do commit. Dashboard e histórico anteriores foram revisados e reaproveitados. Impressão manual preservada. Uma cópia isolada do índice Git valida a entrega sem depender dos protótipos locais de impressão automática.

Oito novos modelos, totalizando 41: IntegrationProductMapping, IntegrationOptionMapping, IntegrationPaymentMapping, IntegrationCatalogSnapshot, IntegrationOrder, IntegrationJob, IntegrationJobAttempt e IntegrationWebhookEvent. IntegrationProductMapping já referencia a variante, dispensando tabela redundante de variantes. Conexões/tokens/OAuth anteriores são reutilizados. Migração aditiva 20261229160000_cardapio_web_delivery nos três conectores. Inclui política por conexão e snapshots históricos de pagamento, estimativa e categoria, sem preencher dados desconhecidos.

Novas rotas: GET/POST /api/admin/integrations/cardapio-web/workspace/; POST /api/webhooks/cardapio-web; POST /api/internal/integrations/cardapio-web/run/; GET /api/admin/operational-metrics/; GET /api/admin/history/; GET /api/admin/history/[id]/; GET /api/admin/history/actors/; GET /api/admin/history/export/. Login, instalação, callback e confirmação OAuth preservados.

## Configuração

| Variável | Default/uso |
| --- | --- |
| APP_PUBLIC_URL | https://restaurantepassira.com.br; pode ser sobrescrita no desenvolvimento local |
| CARDAPIO_WEB_REDIRECT_URI | Opcional, mesmo caminho/origem, barra final exata |
| CARDAPIO_WEB_ENABLED | false |
| CARDAPIO_WEB_ENVIRONMENT | sandbox |
| CARDAPIO_WEB_CLIENT_ID | Vazio, depende da aprovação CW |
| CARDAPIO_WEB_ENCRYPTION_KEY | Vazia, chave AES de 32 bytes em Base64 no gerenciador de segredos |
| CARDAPIO_WEB_HTTP_TIMEOUT_MS | 10000 |
| CARDAPIO_WEB_OAUTH_STATE_TTL_SECONDS | 600 |
| CARDAPIO_WEB_ORDER_SYNC_ENABLED | false |
| CARDAPIO_WEB_CATALOG_SYNC_ENABLED | false |
| CARDAPIO_WEB_WEBHOOK_ENABLED | false |
| CARDAPIO_WEB_WEBHOOK_TOKEN | Vazio |
| CARDAPIO_WEB_QUEUE_ENABLED | false |
| CARDAPIO_WEB_QUEUE_MAX_ATTEMPTS | 5, limitado a dez |
| CARDAPIO_WEB_QUEUE_BATCH_SIZE | 10, limitado a vinte |
| CARDAPIO_WEB_WORKER_SECRET | Vazio, mínimo 32 caracteres para endpoint interno |

Flags do servidor e política administrativa são controles cumulativos. Retomar só permite pedidos criados a partir de syncActivatedAt e em canais selecionados. Nenhum domínio está fixado nos serviços.

## URLs do CW Devs

| Campo | URL | Arquivo responsável | Implementação | Teste |
| --- | --- | --- | --- | --- |
| Redirect URI | https://restaurantepassira.com.br/api/integrations/cardapio-web/oauth/callback | src/app/api/integrations/cardapio-web/oauth/callback/route.ts | OAuth real, 503 quando desativado | PKCE, retorno Strict e correspondência canônica testados com fornecedor simulado |
| Instalação | https://restaurantepassira.com.br/admin/integracoes/cardapio-web | src/app/admin/integracoes/cardapio-web/page.tsx | Painel restrito ao administrador | Login, permissões, ações e caminho sem redirecionamento de barra testados localmente |
| Login | https://restaurantepassira.com.br/admin/entrar/ | src/app/admin/entrar/page.tsx | Login existente preservado | Regressão de login/sessão/origem aprovada |
| Webhook | https://restaurantepassira.com.br/api/webhooks/cardapio-web | src/app/api/webhooks/cardapio-web/route.ts | POST efetivo, flags false; GET 405 | Token, persistência, duplicação, loja, ordem e falhas com dados sintéticos |

trailingSlash=true e skipTrailingSlashRedirect=true preservados; proxy trata exceções CW e mantém barra final do login. O novo código não foi publicado: TLS/domínio público do novo fluxo ainda exigem validação após deploy autorizado. Desenvolvimento usa HTTP loopback registrado separadamente.

## Validação

Linha de base repetida no workspace: 159 testes. Inclui 15 testes locais anteriores de impressão, que não pertencem ao commit base; a suíte versionada na base contém 144. Entrega acrescenta 31 cenários de pipeline/reporting, mantendo 23 cenários OAuth. Suíte atual do workspace: 190 aprovações, zero falhas/skips na execução serial. Entrega isolada contém 175 testes aprovados, zero falhas/skips na rodada final, sem os 15 testes anteriores de impressão automática.

Comandos: npm run db:generate; prisma validate nos três schemas; npm run typecheck -- --incremental false; npm run build; node --import tsx --test --test-concurrency=1 tests/*.test.ts. Prisma generate/validate e TypeScript aprovados no workspace. Build aprovado. A cópia isolada passou nos 175 testes e no build completo, incluindo TypeScript, antes do commit.

Rodadas no Windows apresentaram encerramento nativo intermitente 0xC0000005 do adaptador SQLite após as asserções aprovadas, inclusive em uma execução serial da cópia isolada durante build concorrente. Testes de falha de persistência passaram a usar a conexão Prisma e o script npm test executa arquivos sequencialmente. A execução serial completa terminou normalmente. A causa nativa não foi corrigida nesta entrega. Há relato semelhante no [libsql-js 231](https://github.com/tursodatabase/libsql-js/issues/231), inclusive com banco em arquivo; o vínculo causal exato com esta máquina não foi demonstrado por dump nativo. Não foi suprimida falha, adicionado retry automático do runner ou convertido processo reprovado em sucesso.

Playwright geral: 44 cenários aprovados; os dois cenários CW então existentes foram ignorados intencionalmente na configuração geral e executados separadamente. A configuração CW final passou em três cenários na cópia isolada, totalizando 47 jornadas distintas aprovadas entre as duas configurações. Jornada CW inclui conexão, refresh, reconexão, revogação, mapeamento humano, pagamento, aceite, fila, webhook, dashboard, histórico e parada do rastreamento terminal. O terceiro cenário validou recuperação após falha de rede e parada definitiva do polling após cancelamento. Capturas de integração, produtos, dashboard, histórico e rastreamento em 375x812, 390x844, 768x1024, 1366x768 e 1920x1080 ficam em test-results, ignoradas pelo Git. Amostra visual revisada sem overflow horizontal; seletor de produto adapta o texto ao espaço disponível. Revisão 21st não apontou achados em quatro componentes, mas omitiu seis linhas extensas; não substitui Playwright/revisão visual.

Não executados: APIs reais CW, pedidos/cancelamentos comerciais, deploy, migrations operacionais, comunicação 3LM e impressão física. Não há serviços locais PostgreSQL/MySQL nesta máquina, mas o [CI Linux](https://github.com/diegocoodes/Passira/actions/runs/52630356822) executou as migrations e 24 testes de sistema em cada conector descartável, PostgreSQL 16 e MySQL 8.4, com sucesso. A aplicação também passou em npm ci/Node24, generate, três validates, typecheck, 175 testes, build e três cenários de navegador. Homologação integral do pipeline CW nessas versões de hospedagem ainda precisa de ambiente/credenciais aprovados.

## Estado individual das etapas

| Etapa | Funcionalidade | Classificação e pendência |
| --- | --- | --- |
| V1-01 | Análise e diagnóstico | Implementada e validada localmente, documentação anterior preservada |
| V1-02 | Banco e migrations | Implementada e validada em SQLite; migrations e 24 testes de sistema por conector aprovados no CI PG16/MySQL8.4; hospedagem final pendente |
| V1-03 | Funcionários e permissões | Implementada e validada localmente, regressão de RBAC |
| V1-04 | Painel administrativo | Implementada e validada localmente |
| V1-05 | Taxas de entrega | Implementada e validada localmente; restaurante confirma valores e bairros |
| V1-06 | Horários e separador | Horários implementados e validados localmente; separador não implementado, aguarda definição comercial |
| V1-07 | Central de pedidos | Implementada e validada localmente, indicador de integração independente |
| V1-08 | Aceitação automática | Implementada e validada localmente, outbox transacional incluída |
| V1-09 | Pausa emergencial | Implementada e validada localmente |
| V1-10 | Pedidos manuais | Implementada e validada localmente, canais preservados |
| V1-11 | Fila de impressão automática | Aguardando fornecedor; protótipo local anterior fora desta entrega |
| V1-12 | Agente físico | Fora do escopo, aguardando equipamento físico e fornecedor |
| V1-13 | Vias automáticas | Aguardando fornecedor/equipamento; impressão manual preservada |
| V1-14 | Dashboard por período | Implementada e validada localmente, oito gráficos e datas reais |
| V1-15 | Histórico e rastreamento | Implementada e validada localmente, filtros, cursor, CSV e privacidade |
| V1-16 | QA independente | Implementada e validada com fornecedor simulado; homologação/infraestrutura real pendente |
| V1-17 | Documentação e CI | Implementada e validada localmente e no CI Linux |
| CW-01 | Arquitetura e banco | Implementada e validada localmente; migrations PG16/MySQL8.4 aprovadas no CI; pipeline real pendente |
| CW-02 | OAuth com PKCE | Implementada e validada com fornecedor simulado; aguardando credenciais |
| CW-03 | Painel da conexão | Implementada e validada com fornecedor simulado; aguardando credenciais |
| CW-04 | Catálogo e mapeamentos | Implementada e validada com fornecedor simulado; composições complexas em revisão |
| CW-05 | Envio/consulta/cancelamento | Implementada e validada com fornecedor simulado; aguardando credenciais e homologação |
| CW-06 | Webhooks | Implementada e validada com fornecedor simulado; aguardando token e homologação |
| CW-07 | Sincronização de status | Implementada e validada com fornecedor simulado; política operacional a homologar |
| CW-08 | Fila e recuperação | Implementada e validada com fornecedor simulado; scheduler da hospedagem pendente |
| CW-09 | Monitoramento | Implementada e validada com fornecedor simulado; indicadores reais dependem da ativação aprovada |

## Pendências e riscos operacionais

Credenciais: client_id, chave AES, webhook_token e worker_secret no ambiente aprovado; escopos e identidade do proprietário. Restaurante: vínculos/preços, bandeiras, coordenadas, canais, horários, separador, responsáveis, backup e contingência. Fornecedor: aprovação do app, contrato de composições, limites e comportamento de pedidos/status/cancelamento. 3LM: definição comercial da ponte, equipamentos e evidência de impressão real; nenhuma integração fictícia criada.

UNKNOWN após envio não é repetido automaticamente. A referência estável evita duplicação local, sem presumir idempotência externa. Catálogo vence em cinco minutos e exige atualização; isso pode colocar pedidos em revisão durante indisponibilidade. Composições não representáveis e endereços incompletos ficam locais. Pagamento recebido não é presumido pelo CW; cancelamento não estorna. Banco/worker/flags exigem validação na hospedagem antes da ativação.

Checklist operacional em [HOMOLOGATION](../integrations/cardapio-web/HOMOLOGATION.md) e [DEPLOYMENT-CHECKLIST](../operations/DEPLOYMENT-CHECKLIST.md). Referências oficiais e divergência de autenticação legada em [PAYMENT-MAPPING](../integrations/cardapio-web/PAYMENT-MAPPING.md). Commit de implementação e documentação: e9fddd6, feat: complete CW delivery pipeline and operational reporting, enviado para origin/main e conferido por git ls-remote. Um commit documental subsequente registra este checkpoint. Não inclui arquivos de ambiente ou impressão local anterior.

## Evidências finais locais

Workspace: test-results/cw-all-serial.log (190 aprovados); test-results/cw-build.log e cw-typecheck-final.log; cw-browser-regression.log (44 aprovados). Cópia isolada do índice em diretório irmão Passira-cw-review com UUID temporal: review-tests-final.log (175 aprovados), review-build.log (aprovado), review-browser.log (três aprovados), capturas cw-products/integration/dashboard/history/tracking em test-results. Esses arquivos são evidência local e não entram no versionamento. Rodadas anteriores com falha de seleção do índice/teste de navegador foram corrigidas antes da rodada final; instabilidade nativa intermitente permanece registrada em KNOWN_ISSUES.

Checkpoint CI: PostgreSQL 16 descartável executou todas as migrations e aprovou os 24 testes de sistema no GitHub. MySQL 8.4 inicialmente bloqueou na autenticação caching_sha2_password antes das migrations. CI agora copia a chave pública conhecida do contêiner via Docker e a fornece pelo parâmetro cachingRsaPublicKey da URL. Não habilita recuperação arbitrária de chave nem muda TLS existente. Teste de configuração e TypeScript aprovados; rodada remota 52630356822 concluída com sucesso, incluindo migrations e 24 testes em cada conector. Commits enviados: e9fddd6 (implementação), ea85b29 (checkpoint), 53c4a18 (chave conhecida no CI); este último checkpoint altera apenas documentação.


## Homologação final CW, branch isolada, 31/12/2026

Implementados orçamento de entrega privado em centavos, painel Homologação, criação marcada sem impressão, despacho por ID exato com aprovação temporária do payload, CAS/lock e tentativa única, recuperação selecionada, cancelamento e isolamento de eventos Sandbox. Nenhuma migration nova, variável remota ou pedido real alterado. Main permanece em 97eb75e. Regras públicas e os trabalhos locais anteriores foram preservados.

Validações: 27 cenários novos aprovados em SQLite descartável, typecheck, três schemas Prisma e build Next.js aprovados. Playwright existente: 3 aprovados; novo fluxo: 1 aprovado, incluindo 360/390/768/1366/1920. Revisão 21st sem apontamentos. A suíte Windows teve 207 asserções aprovadas e uma falha intermitente de encerramento do processo nativo do pipeline; sua execução isolada posterior aprovou 31 testes, exit 0. A comparação de schemas foi corrigida para aceitar LF/CRLF. CI Linux com PostgreSQL/MySQL/MariaDB e build:hostinger descartável preparado, resultado remoto ainda pendente neste checkpoint. Não confundir provider simulado com homologação real.

Consulta MCP CW somente de leitura confirmou loja 13042, Coca 68223 por 850, quatro pagamentos e bairro 2540, taxa 500, prazo 45. Catálogo externo atual contém três produtos, nenhum importado. Snapshot do backend principal precisa ser atualizado pelo administrador antes de transmitir. Token de webhook exposto precisa ser renovado antes de habilitar recepção. Primeiro pedido aguarda publicação controlada no domínio com OAuth, contato/endereço controlados e aprovação explícita do payload/ID. Não solicitar publicação definitiva no CW Devs.

Detalhamento, checklist e plano: docs/integrations/cardapio-web/HOMOLOGATION-REPORT.md e OPERATION-MANUAL.md.

Checkpoint final desta tarefa: CI 52983821522 aprovado em aplicação e conectores, com 364 execuções (207 na aplicação, 72 de sistema entre três conectores, 81 de homologação entre três conectores e quatro Playwright), zero falhas finais. Inclui correção de schema/agrupamento SQL PostgreSQL detectada pelo CI e regressão de cancelamento após edição da regra privada. Sandbox independente publicado em ac1f001 e validado por sessão administrativa: painel, relatórios e endpoint de homologação 200, banco/contagens/cookies/flags preservados, nenhuma migration pendente. Main continua em 97eb75e. PR #3 em rascunho aguarda autorização específica para publicação controlada no domínio com OAuth. Nenhum pedido real transmitido. Evidências sanitizadas em FINAL-AUDIT-EVIDENCE.json; publicação definitiva CW permanece NÃO.
