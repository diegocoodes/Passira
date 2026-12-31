# Passira Delivery V1

## Progresso de desenvolvimento

### Criação autorizada do Sandbox em 30/12/2026

Branch sandbox criada de f496399 em worktree próprio, sem copiar alterações locais anteriores. Aplicação independente sandbox.restaurantepassira.com.br provisionada no plano atual, SSL ativo, DNS exclusivo do subdomínio e banco MySQL/usuário próprios, com nome abreviado passira_sbx para respeitar o limite do provedor. Dezenove variáveis configuradas só na aplicação nova, com chave AES e administrador exclusivos; credenciais CW pendentes e todas as flags false. Produção preservada no SHA 1cd8750/main e registros DNS anteriores conferidos intactos.

Proteções implementadas na branch exclusiva: Basic de equipe, noindex/robots, cookies __Host- separados, banner Sandbox, bloqueio de vitrine/checkout/mutações comerciais/workers/impressão, pixel omitido e compatibilidade do callback e receptor de webhook com suas autenticações existentes. Preflight build:sandbox verifica banco/origem/flags antes de migrations. Rota administrativa somente leitura verifica identidade e contagens do banco novo. TypeScript, build local seguro e 30 testes aprovados. Publicação e verificação remota em andamento, sem pedidos ou OAuth real. Detalhes e resultado serão consolidados em [SANDBOX-DEPLOY](docs/integrations/cardapio-web/SANDBOX-DEPLOY.md).

Primeiro deploy Sandbox b496621 concluído. Verificação autenticada comprovou MariaDB 12.3.4 via conector MySQL, banco exclusivo, 12 migrations sem falhas, todas as automações desligadas e contagens zero de clientes/pedidos/jobs/impressoras/agentes/conexões. Cookie isolado Secure/HttpOnly/Strict/hostOnly confirmado, SSL válido. Suíte completa local com 180 aprovações. Correções finais de URL absoluta da raiz, GET do webhook e expiração Secure dos cookies protegidos entram na revisão subsequente, publicada somente em sandbox. Produção permaneceu 1cd8750/main e HTTP 200.

Publicação funcional final d0bfd46414774a370b45fe4698ea0077df304a71/sandbox concluída no MCP. Validados raiz303, login200, painel autenticado200, callback503 desativado, webhook GET405, robots200 e perímetro401 sem credenciais, com noindex. Logout200 expira cookie __Host- corretamente e sessão revogada recebe401. Navegador em 1366/390px com banner visível e sem overflow. Banco exclusivo confirmado novamente com 12 migrations, zero falhas e zero clientes/pedidos; OAuth e quatro gates operacionais false. Produção permanece preservada, sem push/merge na main. Credenciais CW e aprovação das URLs do subdomínio são as pendências para a próxima autorização OAuth. Revisão documental posterior não altera o código funcional validado.

### Auditoria efetiva MCP Hostinger em 30/12/2026

Base b228956. MCP autenticado respondeu às leituras de hospedagem, assinatura, site, SSL/CDN, DNS, build, Git automático, variáveis mascaradas, banco e backups. Confirmados Cloud Startup/cloud_economy_v5 ativo, 11 websites Node.js no plano, um banco listado, aplicação Passira em Node24/Next16.4.6/Prisma7.10.1, SHA publicado 1cd87507b33febed857dd32790b0af95f5fc8179 e GitHub main com implantação automática ativa. Último build concluído às 16:12:02 UTC, com MySQL, 12 migrations e nenhuma pendente naquele momento. Não há executor SQL de leitura nas ferramentas encontradas; estado interno atual e versão exata do banco continuam sem confirmação direta.

Somente as cinco chaves básicas estão cadastradas no hPanel; APP_PUBLIC_URL e todas as variáveis CW estão ausentes desse cadastro, com callback 503 controlado. SSL válido, domínio/login 200, painel protegido, webhook GET405 e APIs administrativas401, sem POST remoto. Inventariados 33 snapshots; último par arquivos/banco de 30/12/2026 02:46:02 UTC. Subdomínio Sandbox ainda não configurado. Nova app no plano existente é a estratégia recomendada, sujeita a conferir uso instantâneo e autorização para provisionar/DNS/SSL/configuração/deploy somente isolados.

Entregues [HOSTINGER-AUDIT](docs/integrations/cardapio-web/HOSTINGER-AUDIT.md), modelo de ambiente do subdomínio, fragmento de acesso/noindex e robots restritivo, todos sem segredos. Planos de deploy, backup, migrations, rollback, cadastro CW e validação preparados. TypeScript, três schemas/clientes, dependências e build production/webpack com MySQL fictício aprovados. Os 65 testes pertinentes passaram sem falhas/skips; instabilidade nativa histórica não reapareceu nesta rodada, sem declarar causa corrigida. Banco local com 14 migrations e nenhuma pendente. Nenhum deploy, push, DNS, alteração de ambiente/banco remoto, pedido ou recurso pago; produção, MCP CW e trabalhos locais anteriores preservados.

### Preparação OAuth no domínio Hostinger em 30/12/2026

Base 1cd8750. Diagnóstico local repetido sem exibir segredos: client_id e webhook_token vazios, chave válida, Sandbox desativado, SQLite exclusivo atualizado e impressão/aceitação automática desligadas. HTTPS público 200, painel 307 para login, callback 503 CARDAPIO_WEB_NOT_CONFIGURED, webhook GET 405; status/workspace CW retornam 401 e worker GET 405. Há suporte às rotas publicado, mas SHA, variáveis e migrations remotas não puderam ser confirmados: consulta Hostinger somente leitura não respondeu. Nenhuma chamada de escrita à hospedagem ou ao MCP CW.

Preparados [plano Hostinger](docs/integrations/cardapio-web/HOSTINGER-OAUTH.md) e modelo de variáveis sem segredos. A aplicação usa um único banco; isolamento completo sob o domínio cadastrado exige MySQL exclusivo e janela controlada com bloqueio público anterior à troca, preservando a loja comercial. Não basta alterar DATABASE_URL na loja ativa. Nenhuma variável de produção ou arquivo privado foi modificado, nenhum deploy/push/migration remota/pedido foi realizado. Instrução atual do usuário suspende o push automático do AGENTS.md.

Verificação Hostinger, schema MySQL, geração de clientes e build em production/webpack aprovados com URL MySQL fictícia sem acesso a banco. O comando completo build:hostinger não foi executado, pois contém migrations/setup e não há MySQL/Docker local. Testes pertinentes: 34 aprovados; pipeline com 31 asserções aprovadas, mas processo reprovado com 3221225477/0xC0000005 no Windows. Validar pipeline em Linux/MySQL isolado antes de operação. Trabalhos anteriores de impressão e schemas preservados, sem inclusão nesta entrega documental.

### Preparação de homologação Sandbox em 30/12/2026

Base inicial ff62f2a, branch main. Auditoria CW01 a CW09 concluída sem recriar funcionalidades. Documentação oficial atual e OpenAPI consultados; portal/API Sandbox e contratos OAuth, identidade, catálogo, pagamentos, pedidos e webhooks conferidos. Configuração local separada em .env.development.local, ignorada pelo Git, mantendo .env.local anterior e URLs oficiais. Chave AES de 32 bytes gerada diretamente no arquivo privado; client_id e webhook_token vazios, todas as flags false. Banco anterior preservado; novo SQLite prisma/cw-sandbox.db recebeu as 14 migrations existentes e setup local. Nenhuma migration pendente nesse banco.

Prisma e CLIs relevantes agora compartilham o carregador de ambiente do Next.js para evitar bancos diferentes entre aplicação e comandos. Diagnóstico sem valores verifica formatos, banco somente leitura, migrations/checksums e callback declarado pelo operador. O callback cadastrado retorna ao domínio público, incompatível com o desenvolvimento local; é necessário cadastro adicional autorizado ou origem HTTPS de homologação. Nenhuma alteração no fornecedor, hospedagem, produção ou .env; nenhum pedido real, cobrança, deploy ou desenvolvimento 3LM. Trabalhos locais anteriores de impressão preservados e fora do commit.

Validação: Node24/npm12, dependências completas, três clientes gerados, três schemas válidos, TypeScript e build aprovados. Três novos testes e três jornadas Playwright CW aprovados com fornecedor simulado; pipeline isolado com 31 aprovações. Suíte completa executada duas vezes, cada uma com 193 aprovações e uma falha de encerramento de arquivo, em pipeline e depois employees, após as asserções; padrão compatível com instabilidade Windows/SQLite preexistente, sem causa exata demonstrada nesta rodada. Não é declarada aprovação integral. Detalhes em [auditoria](docs/qa/CARDAPIO-WEB-SANDBOX-AUDIT.md) e [instruções de configuração](docs/integrations/cardapio-web/SANDBOX-PREPARATION.md).

### Execução complementar autorizada: CW-04 a CW-09 e V1-14 a V1-17

Base confirmada `86f398d`. O documento anexado autoriza execução sequencial integral, sem pausas de aprovação entre etapas. Permanecem proibidos deploy, migrations operacionais, chamadas comerciais reais, alterações no CW Devs, mensagens, cobranças e ativação de integrações. Preservar alterações locais de impressão; reaproveitar dashboard e histórico locais após revisão, sem implementar transporte físico ou presumir comunicação 3LM.

Checkpoint inicial: contratos oficiais e OpenAPI consultados; a descrição antiga de criação/pagamento ainda cita chaves legadas, mas os esquemas de segurança gerais documentam Bearer para apps CW. Catálogo completo sem paginação e itens com paginação documentada. Coordenadas são obrigatórias no contrato de entrega; dados ausentes deverão produzir revisão administrativa, nunca coordenadas inventadas. O endpoint de criação não documenta garantia de idempotência: resultado incerto nunca autoriza repetição automática.

Sequência em andamento: banco e contratos; CW-04 mapeamentos; CW-08 outbox; CW-05 envio; CW-06 recebimento durável; CW-07 sincronização conservadora; CW-09 monitoramento; V1-14 e V1-15; QA, documentação e CI. Credenciais e homologação reais continuam pendentes. A versão anterior registrava 159 testes; a nova linha de base está sendo executada em bancos descartáveis.

### Checkpoint da implementação complementar em 29/12/2026

CW04: catálogo oficial, cache, sugestões, vínculos humanos de variantes/opções/pagamentos e filtros implementados. CW08: outbox transacional, lease, tentativas e recuperação conservadora implementados. CW05: transformação e envio real com validações financeiras/endereços e reconciliação implementados. CW06: webhook autenticado e durável, deduplicação e processamento assíncrono implementados. CW07: status externos separados, eventos de origem e proteção de terminais implementados. CW09: métricas, operações administrativas, filtros e revisão implementados. Todos aguardam credenciais e homologação real.

Banco evoluído de 33 para 41 modelos. Migration 20261229160000_cardapio_web_delivery adicionada nos três conectores, SQLite sem reconstrução de tabelas. Campos históricos sem informação permanecem nulos. V114: dashboard por período e oito gráficos com agregações no banco; recebimentos por paidAt real, conclusões por completedAt e entradas por createdAt. V115: histórico paginado com filtros, atores, CSV protegido e rastreamento com polling serializado, backoff e parada terminal. Preservados login, orçamento, aceitação e alterações locais prévias de impressão.

QA intermediário: 185 testes aprovados sem skips, incluindo 23 OAuth e 26 pipeline. A rodada passou após reutilizar conexão Prisma nos testes de triggers; o encerramento nativo reapareceu intermitentemente depois, conforme o checkpoint final. TypeScript aprovado. Build e novos cenários Playwright em validação; testes adicionais em andamento. CI preparado com serviços descartáveis PostgreSQL/MySQL, sem segredos de produção e sem deploy. Documentação técnica criada em docs/integrations/cardapio-web. Nenhuma chamada comercial real, migração operacional ou instalação de serviço realizada.

### Checkpoint final CW04 a CW09 e V114 a V117

Entrega: 95 arquivos da tarefa, oito novos modelos (41 totais), três variantes aditivas da migration 20261229160000_cardapio_web_delivery e oito novas rotas de histórico, métricas, operação CW, webhook e worker. Referência detalhada e tabela individual V101 a V117/CW01 a CW09 em [QA_REPORT](docs/qa/QA_REPORT.md). Os 20 documentos técnicos/operacionais/QA exigidos foram criados, com atualização adicional das URLs, README e progresso, com sete diagramas Mermaid, checklist de homologação e recuperação de falhas.

Validação final: geração/validação dos três schemas, TypeScript e build aprovados; 190 testes aprovados no workspace (incluem 15 testes locais prévios de impressão), e 175 aprovados na cópia isolada somente com o conteúdo do commit. Os 31 cenários novos cobrem contratos, outbox, 20/50 aceitações simultâneas, dois workers, rollback, erros HTTP, pagamentos, opções, cancelamento, webhooks e relatórios. Playwright geral aprovou 44 jornadas; configuração CW isolada aprovou três, incluindo OAuth, jornada completa e recuperação de rede. Dois testes CW foram ignorados intencionalmente na configuração geral e passaram na configuração própria. Capturas em cinco resoluções e amostra visual revisadas. CI Linux preparado com Node24/npm ci, testes, build, navegador e serviços descartáveis PG/MySQL; execução remota aprovada no [run 52630356822](https://github.com/diegocoodes/Passira/actions/runs/52630356822), com 175 testes e três cenários de navegador, além de migrations e 24 testes de sistema em cada conector PG16/MySQL8.4.

Limitação: encerramento nativo intermitente 0xC0000005 no libsql/Windows, inclusive após asserções aprovadas em algumas rodadas. Execução serial final passou, sem suprimir falha do runner. Causa nativa não resolvida; relato semelhante e evidências em KNOWN_ISSUES. PostgreSQL/MySQL reais não executados nesta máquina. Credenciais CW, homologação, composições complexas, coordenadas conferidas, scheduler e aprovação comercial/3LM/equipamento permanecem pendentes. Integração e canais seguem desativados por padrão; nenhuma chamada comercial, migration operacional, instalação de serviço ou deploy.

Versionamento concluído conforme AGENTS.md: commit e9fddd6 (feat: complete CW delivery pipeline and operational reporting), enviado para origin/main; SHA remoto conferido igual ao local. Alterações prévias de impressão preservadas fora do commit. Este checkpoint documental é versionado em seguida. Próximo trabalho depende da aprovação CW e checklist de homologação, sem ativação automática.

### Integração Cardápio Web: CW-01, CW-02 e CW-03

URLs de instalação e callback criadas. Login administrativo existente preservado. `APP_PUBLIC_URL` centraliza a origem pública e `CARDAPIO_WEB_REDIRECT_URI` permite reproduzir exatamente a barra final cadastrada. A configuração rejeita divergências de protocolo, domínio, porta e caminho. O proxy preserva os caminhos CW sem alterar a política de barra final das demais rotas.

CW-01 implementada: modelos IntegrationConnection, IntegrationToken e IntegrationOAuthState; migrations aditivas para PostgreSQL, MySQL e SQLite; configuração Zod; cliente HTTP com timeout, limite de resposta e erros seguros; histórico reutilizando SystemLog. Tokens e verifier usam AES-256-GCM nativo, com contexto por ambiente, conexão e finalidade. Migrations executadas somente em SQLite descartável; PostgreSQL e MySQL reais aguardam homologação.

CW-02 implementada: state e PKCE S256, vínculo à sessão administrativa, expiração e consumo atômico, callback real, troca de token, identidade da loja e aplicativo, renovação automática sob demanda, rotação de refresh token, lease persistido, controle de concorrência e revogação. O retorno entre domínios utiliza confirmação na mesma origem, preservando SameSite=Strict e a proteção de origem do login existente. Sem configuração ou com a integração desativada, o callback retorna HTTP 503 controlado. Credenciais e homologação real CW continuam pendentes.

CW-03 implementada: painel restrito ao administrador com `settings.manage`, ações funcionais de conectar, testar, atualizar, reconectar e desconectar, status, loja, ambiente, datas, escopos, erros e histórico. Botões dependentes da configuração ficam desabilitados com explicação. A recusa da autorização e as falhas externas não são tratadas como sucesso.

Domínio oficial configurado via APP_PUBLIC_URL no modelo de ambiente e no .env.local ignorado pelo Git. A origem pública é https://restaurantepassira.com.br, sem fixação do domínio nos serviços. Desenvolvimento local continua possível. Integração desativada por padrão, sem credenciais preenchidas e sem ativação na hospedagem. Webhook reservado para CW-06, HTTP 404. Nenhum pedido externo, deploy, migration operacional ou avanço para CW-04.

Validação: 159 testes da suíte local passaram, incluindo 23 de OAuth com HTTP simulado e SQLite descartável. TypeScript, build e validação dos três conectores passaram. A jornada de navegador com fornecedor simulado passou por conexão real na aplicação, retorno entre domínios com cookie Strict, renovação, teste, reconexão, revogação e três resoluções. Outros três testes de navegador aprovaram login, sessões, CSP, permissões e URLs sem credenciais CW. Consulta remota de leitura confirmou HTTPS válido e as rotas publicadas anteriores; o callback remoto ainda retorna 503 até publicação autorizada. Detalhes, variáveis e procedimento de chave em [docs/CARDAPIO-WEB-URLS.md](docs/CARDAPIO-WEB-URLS.md).

- [x] Etapa 01: Análise e diagnóstico
- [x] Etapa 02: Banco de dados e migrations
- [x] Etapa 03: Funcionários e permissões
- [x] Etapa 04: Reestruturação administrativa
- [x] Etapa 05: Taxas de entrega
- [ ] Etapa 06: Horários implementados; separador pendente de definição comercial
- [x] Etapa 07: Central de pedidos
- [x] Etapa 08: Aceitação automática
- [x] Etapa 09: Pausa emergencial
- [x] Etapa 10: Pedidos manuais
- [ ] Etapa 11: Fila de impressão
- [ ] Etapa 12: Agente de impressão local
- [ ] Etapa 13: Personalização das comandas
- [x] Etapa 14: Dashboard operacional
- [x] Etapa 15: Histórico e rastreamento
- [x] Etapa 16: Testes locais e simulados; homologação externa pendente
- [x] Etapa 17: Documentação técnica/operacional e CI validado

## Estado desta sessão

### Execução autorizada após a auditoria

O usuário autorizou continuar pelas etapas 02 a 17 em sequência, começando pela 02. Essa orientação substitui as limitações de avançar entre etapas dos blocos anteriores. Permanecem proibidos deploy, migrations/seed em produção, apagamento de dados operacionais e homologação física sem equipamento real.

Etapas 02 a 05 e 07 implementadas localmente. Horários da etapa 06 implementados; o significado de separador continua pendente de definição comercial. O usuário solicitou avançar até a etapa 10 na retomada atual. Etapas 08, 09 e 10 implementadas; próxima etapa planejada: 11, fila de impressão. Base inicial `5cfa9a5`. Antes de alterar a aplicação foram executados 58 testes de funções/integração e 38 testes Playwright, todos aprovados, com SQLite descartável. Nenhum banco operacional foi utilizado.

### Resultado da etapa 02

Schema ampliado de 15 para 30 modelos. Novos: Role, Permission, RolePermission, Customer, CustomerAddress, DeliveryZone, StoreSettings, BusinessHours, SpecialBusinessHours, AutomationSettings, StorePause, PrintAgent, Printer, PrintJob e PrintJobAttempt. Admin/Session, CustomerAccount, Order e OrderEvent foram ampliados; índices adicionados em Product, Variant, OrderItem e RateLimit. SystemLog foi preservado como auditoria única.

Migrations `20261215120000_delivery_v1_expand` e `20261215121000_preserve_legacy_access`, em cada um dos três conectores. SQLs antigos intactos; SQLite usa ADD COLUMN sem reconstrução. O preenchimento único preserva ADMIN para administradores já existentes; bootstrap posterior não promove contas sem classificação. Source/paymentStatus antigos UNKNOWN; datas desconhecidas null; automação/impressão desativadas; capacidade não inventada; sem pausas ou jobs históricos. Singletons fixos e CHECKs monetários/horários/impressão implementados.

Procedimentos: `db:bootstrap` com simulação e --apply explícito; `delivery:import` com cidade/UF confirmadas, relatório, simulação e importação idempotente sem substituir regiões legadas. Zonas importadas ficam desativadas. Checkout e autenticação anteriores continuam funcionando; aplicação de RBAC pertence à etapa 03.

Validação final da etapa 02: **78 testes aprovados**, incluindo 20 novos casos de migração e persistência; typecheck aprovado; build npm completo aprovado; validate/generate dos três schemas/clientes aprovados. Prisma migrate deploy em SQLite aleatório descartável e diff posterior sem diferenças. Sem servidor PostgreSQL/MySQL local disponível: execução das novas migrations nesses conectores permanece pendente e não foi declarada homologada. A suíte Playwright inicial teve 38 aprovações antes da expansão; nenhuma interface mudou nesta etapa.

Arquivos: schemas canônico/derivados, seis migration.sql novos, gerador, package.json (apenas scripts), contratos/perfis, bootstrap/importação, dois scripts CLI, tests/database-v1.test.ts e oito documentos em docs/database. Nenhuma dependência instalada ou atualizada. Documentação de rollout, rollback e pendências em docs/database; a ausência de definição de separador continua pendência comercial.

Antes de liberar RBAC, adaptar o setup do primeiro administrador para atribuir ADMIN explicitamente, verificar enabled e versão da sessão, proteger o último administrador ativo e aplicar projeções por papel no servidor. Não retornar a código sem RBAC com funcionários limitados habilitados. Continuar pela etapa 03 conforme a autorização do usuário.

### Resultado da etapa 03

Admin/Session e papéis existentes foram integrados ao login. Conta ativa, perfil atribuído, expiração e authorizationVersion são conferidos no servidor. Primeiro administrador de db:setup recebe ADMIN; conta sem perfil não autentica. Login válido registra lastLoginAt. Edição, troca de perfil, senha, ativação e revogação encerram sessões. Proteção do último ADMIN serializa mudanças pelo registro Role ADMIN, com verificação de ator dentro da transação.

Funções centrais: adminFromToken, getCurrentAdmin/currentAdmin, requireAuth, hasPermission, requirePermission, requireAnyPermission e assertCurrentPermission. APIs e serviços administrativos exigem permissões explícitas. Consultas da cozinha e sua impressão manual não selecionam nem retornam cliente, CPF, contato, endereço ou valores. Layout administrativo foi separado dos providers/dados da loja; Proxy sobrescreve o cabeçalho interno de caminho.

Página /admin/funcionarios com pesquisa, filtros, paginação, cadastro/edição, perfil, ativação/desativação, redefinição de senha, último acesso e revogação de sessões. /admin/conta permite senha própria e encerramento de todos os acessos. Atendente/cozinha recebem fila reduzida e ações autorizadas; navegação completa por módulo segue na etapa 04. Impressão aqui é alternativa manual do navegador, não fila/agente automático.

Validação: suíte final com **90 testes aprovados**, incluindo 12 específicos de autenticação/permissões, revogação de permissão com sessão ainda existente e corrida de dois administradores; build e typecheck aprovados. A suíte completa Playwright teve 39 aprovações e uma falha nova por rótulo acessível da senha; o rótulo foi corrigido. Após inspeção visual, o cabeçalho em 768 px também foi ajustado. Os dois cenários novos foram reexecutados e passaram, cobrindo CRUD, desativação, senha, bloqueios de API, fila/cozinha e impressão simulada. Cinco resoluções verificadas sem overflow ou sobreposição do cabeçalho. Nenhuma homologação física declarada.

Documentação: docs/EMPLOYEES.md e docs/PERMISSIONS.md. Referência funcional 21st documentada; componentes nativos e tokens Passira preservados, sem dependências novas. A revisão 21st da página de funcionários não apontou achados. Testes antigos de serviço agora utilizam uma sessão administrativa sintética real, sem exceções de autorização no código de produção.

### Resultado da etapa 04

AdminPanel foi substituído por layout, navegação por permissão, módulos e consultas específicas. Sidebar fixa e recolhível, menu móvel acessível, cabeçalho com logo/estabelecimento/página/conta/perfil/logout e conexão medida por consulta autenticada. Gerente tem dashboard operacional sem relatório financeiro; cozinha continua com seleção mínima no backend. Módulos futuros não aparecem como links vazios.

Produtos e despesas têm paginação de 20 registros; edição de produto carrega os dados completos somente quando aberta. Dashboard agrega no banco; histórico e fila têm limites. API antiga de dashboard reutiliza as consultas, preservando os cálculos de custos/despesas. O aviso global consulta apenas identificadores/estados, sem baixar produtos ou histórico completo. Formulários existentes de conteúdo, entrega legada e custos foram preservados e separados. Foram criados os 12 componentes reutilizáveis solicitados e o hook de requisição com cancelamento, limite de espera, proteção contra sobreposição e backoff.

Validação: **91 testes de funções/integração aprovados** e **41 testes Playwright aprovados na rodada completa**; typecheck e build aprovados. Correções reproduzidas durante o trabalho: retorno de foco ao fechar diálogo, persistência do aviso visual, isolamento de consultas por módulo e bloqueio indevido após sucessivos logins válidos. O contador de falhas da conta é limpo após autenticação válida; limite independente por IP permanece. O teste executou 12 logins válidos e verificou rotação de sessão. Primeiras rodadas de navegador tiveram falhas de seletores antigos, temporização do relógio simulado e captura anterior à estabilização das fontes, corrigidas antes da rodada integral aprovada.

Cinco resoluções: 375x812, 390x844, 768x1024, 1366x768 e 1920x1080, sem overflow nos cenários de módulos e funcionários. Screenshots em test-results/admin-shell-*.png e employees-*.png, inspecionados em mobile/desktop. Menu móvel validado com Escape e retorno de foco; conexão validada offline e após reconexão. A revisão auxiliar 21st de três componentes não apresentou achados, com uma linha longa não analisada pela ferramenta. Não equivale a auditoria WCAG completa.

Documentação e inventário em docs/ADMIN-PANEL.md. Nenhuma dependência nova ou alteração no banco. A central incremental, novo dashboard por períodos, regiões DeliveryZone e demais módulos serão integrados nas próximas etapas autorizadas. Sem teste de hardware ou migração em produção.

### Resultado da retomada até a etapa 07

Taxas DeliveryZone integradas ao painel e checkout, com revisão, ativação explícita, CSV, mínimo e gratuidade pelo subtotal, prazo e bloqueio de bairros ambíguos. Horários semanais e exceções persistidos, com virada de dia, revisão e avaliação transacional na criação do pedido. Central e cozinha com lista/Kanban, filtros no servidor, paginação independente por coluna, tempo de entrada/etapa e histórico de ator/motivo. Permissões e projeções continuam aplicadas no servidor.

Validação de serviços: 99 testes aprovados e typecheck/build aprovados. Migrações aplicadas somente em SQLite descartável; PostgreSQL/MySQL ainda sem execução local. Revisão auxiliar 21st das três novas telas sem achados. No navegador, 40 cenários anteriores passaram na rodada completa; o cenário de pedido foi adaptado ao novo cartão e passou na reexecução. O novo cenário operacional passou após correções de overflow no celular e de seletor de formulário. Capturas das três telas em 375, 390, 768, 1366 e 1920 px, inspecionadas em mobile/desktop. O indicador de atraso usa tempo local desde a resposta, evitando falso alerta por diferença entre relógios.

Separador permanece pendência C01, perguntada ao usuário nesta sessão. Não foi presumida uma regra. Naquela retomada, as etapas 08 em diante ainda não tinham sido iniciadas. Novos modos de entrega e horários ficam desativados por padrão. Documentação em docs/DELIVERY-HOURS-ORDERS.md.

### Retomada até a etapa 10

Aceite automático e capacidade com controle transacional, pausa emergencial com expiração e retomada, compositor manual com personalizador independente do carrinho público, contatos operacionais sem login, endereços opcionais, orçamento e criação comuns a todos os canais, dinheiro/troco, confirmação humana de recebimento e indicadores de valor registrado desde a entrada.

Decisões do usuário: continuar aceitando automaticamente mesmo após a referência de capacidade, CPF manual opcional, dinheiro com troco e pagamento no recebimento ainda pendente. Pagamento antecipado vai para integração futura do Mercado Pago e só poderá gerar pedido após confirmação real. Atualmente a opção está indisponível no navegador e bloqueada no servidor. Aceite automático começa desligado até ativação explícita no painel; nenhuma configuração operacional foi alterada em produção.

Validação final: 116 testes de funções/integração aprovados; build npm completo e typecheck aprovados. A rodada completa de navegador teve 42 aprovações e uma falha de seletor antigo na cozinha. O seletor foi atualizado para Iniciar preparo; a reexecução de três cenários (fluxo operacional, equipe/cozinha e proteção de permissões) passou integralmente. Assim, os 43 cenários distintos foram aprovados em rodadas, sem declarar uma rodada única de 43 aprovações. Capturas das três novas telas em 375, 390, 768, 1366 e 1920 px, com formulários carregados e sem overflow. Imagens mobile/desktop foram inspecionadas. O teste operacional simulou perda da resposta após gravação real e verificou a recuperação do mesmo pedido, com dados protegidos contra edição. Revisão auxiliar 21st das três novas telas sem achados. Nenhuma migration em produção ou homologação de hardware.

Documentação em docs/AUTOMATION-PAUSES-MANUAL-ORDERS.md. Separador continua pendente de definição; etapas 11 em diante não foram iniciadas.

O registro abaixo descreve a auditoria anterior e deve ser interpretado como histórico, não como limitação da autorização atual.

Auditoria em 15/12/2026 sobre `main`, base `6d69d0029da92759a25780932b866398bb3e738a`. Escopo autorizado: somente dez documentos em docs/analysis e este arquivo. A etapa 02 não está autorizada para implementação nesta solicitação.

Leia primeiro [PROJECT_AUDIT.md](docs/analysis/PROJECT_AUDIT.md), depois [DATABASE_ANALYSIS.md](docs/analysis/DATABASE_ANALYSIS.md), [DELIVERY_ROADMAP.md](docs/analysis/DELIVERY_ROADMAP.md) e [TECHNICAL_PENDING.md](docs/analysis/TECHNICAL_PENDING.md). AGENTS.md da raiz deve continuar sendo seguido. Antes de escrever código Next.js, consultar os guias da versão em node_modules/next/dist/docs.

## Stack identificada

Next.js 16.4.6, React/React DOM 19.3.1, TypeScript 5.9.3, Prisma/Client/adaptadores 7.10.1, Zustand 5.1.0, Zod 4.6.7, Tailwind/PostCSS 4.3.5, Lucide 0.468.0, Playwright 1.65.0 e tsx 4.23.15. Node local 24.15.0, npm 12.0.2, engines 24.x. npm com lockfile.

Schema canônico PostgreSQL e schemas derivados MySQL/SQLite. 15 modelos atuais. Configuração recomenda Hostinger com MySQL e Vercel com banco persistente, mas conector de produção não foi confirmado nesta auditoria. Segredos não foram lidos nem documentados.

## Decisões arquiteturais propostas

- Evoluir o monólito e os serviços existentes com orçamento/criação comuns por canal. Origem e ator são definidos no servidor.
- Reutilizar Order, OrderItem e OrderEvent; ampliar evento como histórico. Preservar snapshots e número autoincremental global, que pode ter lacunas.
- Ampliar Admin/Session para funcionários e RBAC; não criar autenticação Employee paralela. Reutilizar SystemLog para auditoria.
- CustomerAccount permanece credencial do e-commerce. Cliente operacional sem senha e endereços terão entidades próprias com vínculo opcional verificado à conta.
- Configurar zonas, horários/exceções, automação e pausas no banco por migrations aditivas. SeparatorHours depende do significado comercial de separador.
- Aceitação automática é decisão transacional no backend, com limite serializado e política de pagamento no recebimento. Selecionar Pix/cartão não comprova pagamento.
- Impressão com fila no banco e agente local Node.js, lease, spool, tentativas, heartbeat e templates 58/80 mm. Simulador antes de escolher transporte/hardware. Não prometer exatamente uma impressão física em falha de confirmação.
- Manter polling limitado como primeira solução, com versão/cursor e projeções por papel. Sem broker/WebSocket obrigatório.
- Preservar marca Passira, vermelho/verde/branco/preto e neutros; Barlow Condensed e Source Sans 3. Sem traços como separadores de textos exibidos.

São propostas do diagnóstico, ainda sujeitas às definições comerciais registradas. Nenhum schema ou serviço novo foi criado.

## Problemas encontrados

Prioridades e evidências em [CODE_QUALITY.md](docs/analysis/CODE_QUALITY.md) e [SECURITY_REVIEW.md](docs/analysis/SECURITY_REVIEW.md). Pontos principais: dashboard sem paginação, catálogo no layout global/repetido no produto, PII no storage de checkout, Admin sem papéis, casts de JSON, polling sobreposto, regiões ambíguas possíveis, índices a revisar, cancelamento sem timestamp próprio e componentes densos. Nenhum crítico confirmado.

Não classificar como falha comprovada o que não foi executado. A ausência de validação visual atual não prova overflow; a existência de teste antigo não equivale a aprovação nesta sessão.

## Validação executada

- TypeScript: `npm.cmd run typecheck -- --incremental false`, aprovado.
- Oito arquivos de testes sem persistência, executados via `node --import tsx --test`: 35 aprovados, zero falhas ou skips. Comando completo em CODE_QUALITY.
- Build: `node node_modules/next/dist/bin/next build --webpack`, aprovado com clientes gerados já disponíveis, URL fictícia em loopback porta 1 e telemetria desabilitada. Sem passo generate-prisma. Aviso de lockfile fora do repositório ignorado. next-env.d.ts restaurado após efeito automático do build.
- `npm.cmd audit --audit-level=low --json`: zero vulnerabilidades nesta consulta.
- Revisão auxiliar 21st do AdminPanel: zero achados, porém seis linhas extensas omitidas. Não é validação visual completa.
- Integridade documental: 11 arquivos presentes, links relativos existentes, blocos de código fechados, UTF-8 verificado e inventário dos 15 modelos conferido com o schema. Dependências diretas instaladas conferidas com npm ls, sem alterações.

Não executados: npm test completo, test:system, Playwright, migrations/seed, build:hostinger e build npm completo. Integração/e2e alteram banco e aplicam migrations; build npm gera schemas derivados. Nenhuma dependência foi instalada. Sem ESLint configurado identificado. Interface em cinco resoluções foi avaliada somente por leitura de CSS/componentes.

## Dependências entre etapas

Etapa 02 prepara dados compatíveis; 03 protege ações; 04 separa módulos/consultas; 05 e 06 alimentam a política de entrada; 07 centraliza atendimento; 08 depende de contrato de pausa e pagamento antes de ativação, mesmo com UI de pausa em 09; 10 usa orçamento e RBAC; 11 depende de eventos e regras de destino; 12 depende de hardware/protocolo; 13 homologa vias; 14 e 15 dependem de origem, timestamps e histórico; 16 valida integração e 17 fecha operação.

Testes pertinentes acompanham cada etapa e não devem ser adiados integralmente para a etapa 16. Escopo excluído: caixa, fiscal, estoque/ingredientes/fichas, mesas, financeiro avançado, maquininhas, gateway novo, WhatsApp Business API automático, GPS, fidelidade, app nativo e SaaS. Preservar despesas/custos/relatórios atuais sem expansão.

## Pendências comerciais e informações do restaurante

Definir separador; bairros/taxas/mínimos/gratuidade/prazos; grade especial e turnos noturnos; pausas; capacidade e comportamento de limite; confirmação manual de pagamento; CPF/dinheiro/troco em pedidos manuais; papéis e cancelamentos; origem de dados antigos; impressoras/conexão/OS/máquina dedicada; vias/evento disparador/resultado incerto; retenção e backup. Lista rastreável C01 a C17 em TECHNICAL_PENDING.

## Pendências técnicas

Conector/versão de produção, backup restaurável e ambiente isolado; migrations por conector com defaults seguros; RBAC sem duplicar identidade; contratos de JSON/cliente operacional; índices e paginação; capacidade e lease sob concorrência; transporte de impressão; ambiente Playwright; lint/CI; retenção e proxy. Lista T01 a T18 em TECHNICAL_PENDING.

## Próxima etapa recomendada

Preparar a etapa 02 com confirmação das regras que afetam o modelo, ambiente isolado autorizado, plano de migrations aditivas/backfills, índices e reversão. Manter automação e impressão desativadas por padrão, registros legados sem datas/atores/pagamentos inventados e políticas de acesso compatíveis durante rollback. Não iniciar implementação da etapa 02 sem nova tarefa.

Após concluir e validar trabalho futuro, seguir AGENTS.md para commit e push da branch atual, sem incluir arquivos locais, segredos, banco ou alterações alheias à tarefa.

Checkpoint CI: PostgreSQL 16 descartável executou todas as migrations e aprovou os 24 testes de sistema no GitHub. MySQL 8.4 inicialmente bloqueou na autenticação caching_sha2_password antes das migrations. CI agora copia a chave pública conhecida do contêiner via Docker e a fornece pelo parâmetro cachingRsaPublicKey da URL. Não habilita recuperação arbitrária de chave nem muda TLS existente. Teste de configuração e TypeScript aprovados; nova rodada remota 52630356822 concluída com sucesso nos dois jobs. Commits e9fddd6, ea85b29 e 53c4a18 enviados a origin/main. O checkpoint final altera somente documentação.


## Homologação final CW, branch isolada, 31/12/2026

Implementados orçamento de entrega privado em centavos, painel Homologação, criação marcada sem impressão, despacho por ID exato com aprovação temporária do payload, CAS/lock e tentativa única, recuperação selecionada, cancelamento e isolamento de eventos Sandbox. Nenhuma migration nova, variável remota ou pedido real alterado. Main permanece em 97eb75e. Regras públicas e os trabalhos locais anteriores foram preservados.

Validações: 27 cenários novos aprovados em SQLite descartável, typecheck, três schemas Prisma e build Next.js aprovados. Playwright existente: 3 aprovados; novo fluxo: 1 aprovado, incluindo 360/390/768/1366/1920. Revisão 21st sem apontamentos. A suíte Windows teve 207 asserções aprovadas e uma falha intermitente de encerramento do processo nativo do pipeline; sua execução isolada posterior aprovou 31 testes, exit 0. A comparação de schemas foi corrigida para aceitar LF/CRLF. CI Linux com PostgreSQL/MySQL/MariaDB e build:hostinger descartável preparado, resultado remoto ainda pendente neste checkpoint. Não confundir provider simulado com homologação real.

Consulta MCP CW somente de leitura confirmou loja 13042, Coca 68223 por 850, quatro pagamentos e bairro 2540, taxa 500, prazo 45. Catálogo externo atual contém três produtos, nenhum importado. Snapshot do backend principal precisa ser atualizado pelo administrador antes de transmitir. Token de webhook exposto precisa ser renovado antes de habilitar recepção. Primeiro pedido aguarda publicação controlada no domínio com OAuth, contato/endereço controlados e aprovação explícita do payload/ID. Não solicitar publicação definitiva no CW Devs.

Detalhamento, checklist e plano: docs/integrations/cardapio-web/HOMOLOGATION-REPORT.md e OPERATION-MANUAL.md.
