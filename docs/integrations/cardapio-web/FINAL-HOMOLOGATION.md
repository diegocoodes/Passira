# Validação final do Passira Delivery

Escopo desta rodada: publicar exclusivamente a PR #4 após conferir backups/deploy; desenvolver o restante separadamente; não transmitir pedidos sem aprovação do ID. A versão comercial da API CW não foi habilitada. Site no domínio principal não significa API CW de produção.

## Evidências disponíveis

* PR #4: commit 7c0e9e9, aberta em rascunho e sem conflitos na conferência inicial. Todos os checks aprovados; 404 execuções na rodada anterior. Nenhuma migration nessa PR.
* Main remota inicial d0dcfa6; Sandbox independente ac1f001. A pasta original contém trabalho prévio de impressão, preservado fora destas branches.
* Ferramentas atuais Hostinger expõem somente WordPress, sem aplicações Node.js, backups ou logs de execução. O responsável informou que reconectará o MCP. A publicação depende dessa verificação, não de nova aprovação de escopo.
* O backup de 31/12/2026 02:46:08 UTC consta da auditoria anterior. Não foi revalidado nem restaurado nesta rodada. Não é apresentado como backup atual recuperável comprovado.
* Leituras públicas: site e `/conferencia/` HTTP 200; `/api/health/` HTTP 200, banco conectado; callback vazio HTTP 400 CARDAPIO_WEB_INVALID_CALLBACK; webhook GET 405; painel sem sessão 307 para login; API de homologação 401. Login não equivale à validação autenticada do painel.
* MCP CW autenticado confirmou loja 13042, três produtos, dois adicionais, quatro pagamentos e bairro 2540 por R$ 5,00 / 45 minutos. Essa conexão MCP é independente do OAuth do backend Passira.
* Catálogo público Passira: 192 produtos e 289 variantes. Coca local price-2778747, 850 centavos. Calabresa Grande pizza-price-976308: 5999; Mussarela Grande pizza-price-976305: 5699. CW: respectivamente 3990 e 3590. Não foram vinculadas por semelhança de nome.

## Implementação adicional

Branch `feat/cw-final-validation-and-release`, baseada no conteúdo aprovado da PR #4 enquanto sua publicação está bloqueada por acesso. Não integrar alterações adicionais à main sem a revisão e autorização final exigidas. A PR adicional deve usar a branch #4 como base enquanto ela não estiver integrada, para mostrar apenas o novo trabalho; depois deve ser redirecionada à main atualizada.

O formulário de homologação agora suporta até dez itens e complementos locais vinculados, usando createMenu.requiredGroups, prepareOrderQuote e buildExternalOrder existentes. Não modifica checkout, catálogo, preço ou regras públicas. Pagamentos não vinculados ficam indisponíveis na interface e são recusados no backend antes de criar o rascunho. Catálogo vencido, produto sem vínculo e troco inválido também impedem a criação destinada ao despacho.

`inspect` confere o pedido selecionado sem alterar snapshot, transmitir ou produzir aprovação. Exibe método de pagamento persistido, total, origem, referência, tentativas e verificações sanitizadas. A nova ação é útil para o pedido 17 depois de publicar a PR adicional; ela não foi executada no servidor nesta rodada.

Na simulação final, BrasilAPI CEP v2 verifica CEP, rua, bairro, município e UF. Só o CEP é enviado ao provedor. Coordenadas devem ser válidas e estar a até 2 km da referência geográfica retornada. Falta de geodados ou falha de comunicação bloqueia a aprovação. Essa política conservadora é exclusiva de homologação e não comprova número da casa ou ponto exato. O operador precisa conferir o endereço controlado. A evidência fica vinculada ao hash do endereço/payload por cinco minutos e é revalidada antes do POST, sem rede dentro do lock transacional. Pedidos antigos com endereço inconsistente não são corrigidos silenciosamente.

O painel apresenta resumo amigável de totais, itens, pagamentos, eventos e tentativas. JSON técnico continua disponível em seção expansível. Mantidos a identidade visual, RBAC, sessão, expiração, confirmação por número, hash e proteção contra concorrência.

## Configuração esperada e evidência efetiva

Preservar CARDAPIO_WEB_ENABLED=true, CARDAPIO_WEB_ENVIRONMENT=sandbox e CARDAPIO_WEB_CATALOG_SYNC_ENABLED=true. Manter CARDAPIO_WEB_ORDER_SYNC_ENABLED=false, CARDAPIO_WEB_QUEUE_ENABLED=false, CARDAPIO_WEB_WEBHOOK_ENABLED=false e syncPaused=true. Não há nova flag para o despacho supervisionado. Esses valores esperados vieram do contexto do responsável; sem sessão administrativa atual ou MCP Node.js não se afirma que foram relidos do processo hospedado nesta rodada.

Demais nomes já consumidos: APP_PUBLIC_URL, CARDAPIO_WEB_REDIRECT_URI, CARDAPIO_WEB_CLIENT_ID, CARDAPIO_WEB_ENCRYPTION_KEY, CARDAPIO_WEB_WEBHOOK_TOKEN, CARDAPIO_WEB_HTTP_TIMEOUT_MS, CARDAPIO_WEB_OAUTH_STATE_TTL_SECONDS, CARDAPIO_WEB_WORKER_SECRET, CARDAPIO_WEB_QUEUE_MAX_ATTEMPTS e CARDAPIO_WEB_QUEUE_BATCH_SIZE. Preservar DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD, NODE_ENV e NPM_CONFIG_INCLUDE. Nenhuma alteração de ambiente ativo é necessária para os novos ajustes; o worker secret só será cadastrado na janela posterior de webhooks.

## Matriz executiva

Validação local desta rodada: TypeScript, geração dos três clientes, três schemas Prisma e build Next.js aprovados; quatro jornadas Playwright aprovadas, incluindo cinco larguras sem overflow e revisão visual de 390/1366. Revisão automatizada dos componentes sem apontamentos nas linhas analisadas; duas linhas longas não foram cobertas. Os 25 testes puros de endereço passaram. A suíte completa Windows registrou 251 asserções aprovadas e uma falha de encerramento de arquivo em homologation; a execução direcionada posterior também apresentou a falha nativa após as asserções. Não se declara suíte Windows integralmente aprovada. A execução Linux/conectores será registrada nos checks da PR, sem suprimir falhas locais.

Reexecução diagnóstica Windows TAP: 36 testes de homologação aprovados, runnerStatus=0 e signal=null, confirmando que a falha de encerramento não ocorreu em todas as rodadas. CI inicial encontrou erro MySQL 1295 no preparo do trigger sintético; o fixture passou a usar o protocolo de texto do driver existente somente no banco descartável validado. Código da aplicação e migrations não foram alterados para contornar esse erro. Conferir a rodada final na PR adicional antes de aprovar qualquer publicação.

CI do código `0db5b35`: [rodada final aprovada](https://github.com/diegocoodes/Passira/actions/runs/53036306880), 465 execuções sem falhas: 251 testes de aplicação; 24 de sistema e 46 de homologação/isolamento em cada um de PostgreSQL, MySQL e MariaDB (72 + 138); quatro fluxos Playwright. TypeScript, três schemas/clientes, build Next.js e build:hostinger em MariaDB descartável aprovados. São execuções, com repetição entre conectores, não 465 cenários únicos. A [PR adicional #5](https://github.com/diegocoodes/Passira/pull/5) permanece em rascunho, baseada temporariamente na branch da PR #4; contém apenas os ajustes novos. Commits funcionais 88c7223 e 0db5b35. Nenhuma PR foi integrada nesta rodada enquanto o MCP Node.js permanece indisponível. A integração GitHub/Vercel criou prévia automaticamente; isso não publicou a Hostinger.

Arquivos de aplicação: cardapio-web-homologation.tsx, novo cardapio-web-homologation-items.tsx, homologation/service.ts, guard.ts e novo address.ts. Testes: cardapio-web-address.test.ts, cardapio-web-homologation.test.ts, browser/cardapio-web-provider.mjs e browser/cardapio-web-homologation.spec.ts. Os demais arquivos são documentação e evidências; o diff não contém variáveis privadas, migrations ou dependências.

| Funcionalidade | Estado anterior | Implementação realizada | Validação executada | Resultado | Pendência | Próxima ação |
| --- | --- | --- | --- | --- | --- | --- |
| Publicação PR #4 | Correção revisada, fora da main | Conferência do SHA, diff, checks e ausência de migrations | GitHub e Git | BLOQUEADO | MCP Node.js e backup atual | Conferir backup e integrar somente #4 |
| Isolamento operacional | Dashboard contaminado | Política da PR #4 preservada | Regressões de consulta, ID, CSV e impressão | APROVADO LOCALMENTE | Validar versão publicada autenticada | Conferir 16/17 após deploy |
| OAuth do Passira | Conexão confirmada anteriormente | Fluxo existente preservado | Regressões OAuth e renovação simulada | AGUARDANDO DADOS | Sessão administrativa atual | Testar conexão existente sem reconectar |
| Catálogo CW | Snapshot anteriormente confirmado | Leitura MCP e auditoria de preços | Três produtos / quatro pagamentos confirmados | APROVADO NO SANDBOX REAL | Atualizar snapshot pelo backend | Produtos, Atualizar catálogo |
| Vínculos reais | Coca e CASH confirmados anteriormente | Nenhum vínculo real modificado | Comparação independente de referências | AGUARDANDO DADOS | Persistência atual no Passira | Conferir workspace autenticado |
| Pizzas e adicionais | Preços incompatíveis | Builder multi item e fixtures exclusivos | Cenários 44,90 / 48,90 / 66,40 no mapper | APROVADO LOCALMENTE | Equivalência real ou catálogo de teste aprovado | Não vincular preços divergentes |
| Pagamentos | Interface oferecia todos | Bloqueio visual e no servidor | CASH, PIX, CREDIT, DEBIT, troco e ausência de vínculo | APROVADO LOCALMENTE | Salvar vínculos reais revisados | Pagamentos, salvar individualmente |
| Endereço | Só validação estrutural | Conferência de CEP/região e evidência vinculada | Limites, divergências e indisponibilidade simulada | APROVADO LOCALMENTE | Endereço/telefone controlados válidos | Conferir ponto exato e simular |
| Pedido 17 | Snapshot não consultado nesta rodada | Inspeção sanitizada preparada | Fixture persistido divergente bloqueado | AGUARDANDO DADOS | Ler método, endereço e tentativas reais | Não transmitir nem reescrever |
| Primeiro envio | Nenhum envio autorizado por ID | Despacho existente preservado | Provider simulado, concorrência e recuperação | AGUARDANDO AUTORIZAÇÃO | ID e payload aprovados após auditoria | Solicitar aprovação específica |
| Webhooks | Token exposto e recepção desligada | Regressões e janela documentada | Duplicidade, conflito e ordem simulados | BLOQUEADO | Renovação oficial e janela autorizada | Seguir WEBHOOK-VALIDATION |
| Cancelamento | Implementado sem ciclo externo atual | Endpoint oficial conferido | Cancelamento, replay e pagamento pendente simulados | APROVADO LOCALMENTE | Pedido externo separado e autorização | Não cancelar 16/17 por hipótese |
| Produção comercial | API Sandbox | Checklist e plano de entrada preparados | Revisão documental | NÃO EXECUTADO | Homologação CW e loja real | Manter API Sandbox e fila desligada |

## Intervenções humanas agrupadas

1. Reconectar Hostinger com acesso Node.js e backups. Não substituir o ambiente completo. A autorização existente vale apenas para a publicação da PR #4.
2. Na sessão administrativa, conferir CONNECTED / sandbox / 13042 / auth, store, orders, catalog. Usar Testar conexão e depois Atualizar catálogo. Conferir orders=false, queue=false, webhooks=false, catalog=true, sincronização pausada.
3. Conferir pedidos 16 e 17 na seção Homologação. Não enviar contato/endereço pelo chat: informar apenas método de pagamento, totais, existência de jobs/ID externo, códigos de erro e compatibilidade do endereço. Não clicar em enviar, reconectar ou cancelar.
4. Depois da publicação autorizada da PR adicional, selecionar o pedido 17, clicar Conferir pedido selecionado e Simular payload final. Se persistirem Pix sem vínculo ou CEP incompatível, manter o pedido intacto. Criar outro teste só com dados controlados válidos, sem equivalente apto ou resultado UNKNOWN pendente.
5. Aprovar separadamente o ID e payload do primeiro pedido. Somente então transmitir pelo backend Passira. A leitura MCP não substitui esse caminho.
6. Solicitar rotação do webhook_token ao suporte CW; atualizar individualmente no hPanel; aprovar janela posterior ao primeiro envio. Não publicar na CW Store nem habilitar API de produção nesta sessão.

## Decisões

Podemos enviar o primeiro pedido? AGUARDANDO DADOS e autorização específica, sem envio nesta rodada. Pedido 17 apto? AGUARDANDO DADOS, não presumido. Cancelamentos reais? AGUARDANDO AUTORIZAÇÃO para pedido externo separado. Webhooks reais? BLOQUEADO pelo token exposto. Publicação CW e clientes reais? BLOQUEADO até completar matriz real, credenciais/loja de produção e plano de operação.

Referências: [OAuth](https://docs.cardapioweb.com/autenticacao/oauth), [criação](https://docs.cardapioweb.com/api-reference/pedidos/criar-pedido), [webhooks](https://docs.cardapioweb.com/webhooks/visao-geral), [eventos](https://docs.cardapioweb.com/webhooks/eventos), [cancelamento](https://docs.cardapioweb.com/api-reference/pedidos/cancelar-pedido), [cadastro/publicação](https://docs.cardapioweb.com/cw-app-store/cadastro-e-publicacao), [implementação oficial CEP v2](https://github.com/BrasilAPI/BrasilAPI/blob/master/pages/api/cep/v2/%5Bcep%5D.js). Consulta realizada nesta rodada. Não houve envio de mensagens ao suporte.
