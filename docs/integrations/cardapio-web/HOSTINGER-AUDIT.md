# Auditoria Hostinger para homologação OAuth

Data: 30/12/2026. Repositório `diegocoodes/Passira`, branch local `main`, base `b228956`. Esta execução utilizou efetivamente o MCP Hostinger autenticado e apenas operações de leitura. O histórico anterior que registrava indisponibilidade do MCP permanece como evidência daquela rodada; os resultados abaixo atualizam o diagnóstico. Nenhuma alteração remota, push, deploy, cobrança ou pedido foi realizado.

## Escopo e preservação

Lidos AGENTS.md, IMPLEMENTATION_PROGRESS.md, package.json, .env.example, CARDAPIO-WEB-URLS.md, SANDBOX-PREPARATION.md, HOSTINGER-OAUTH.md, hostinger-sandbox.env.example e CARDAPIO-WEB-SANDBOX-AUDIT.md. Consultadas a documentação CW principal e OAuth, as regras de ambiente/robots do Next.js instalado e a documentação oficial da Hostinger. Nomes e formatos de variáveis conferidos em config.ts, features.ts, scripts e Prisma.

As alterações locais anteriores em impressão, schemas, package.json, .gitignore e serviços foram preservadas e não pertencem a esta entrega. Nenhum arquivo privado foi modificado, nenhuma chave foi substituída e nenhum segredo foi copiado ao servidor. A restrição atual do usuário impede push, mesmo que o AGENTS.md o preveja por padrão.

## Achados por recurso

| Recurso | Estado atual | Problema | Correção necessária | Risco | Pendência |
| --- | --- | --- | --- | --- | --- |
| MCP Hostinger | Autenticado, leituras concluídas com sucesso | Falha de acesso da rodada anterior não se repetiu | Nenhuma alteração na conexão | Baixo | Manter acesso autenticado |
| Plano | Cloud Startup ativo, código cloud_economy_v5 | CPU, RAM e disco disponíveis em tempo real não expostos nas operações encontradas | Conferir uso antes de provisionar nova app | Médio | Capacidade instantânea |
| Inventário do plano | 11 websites Node.js e um banco listados | Recursos compartilhados entre aplicações | Dimensionar homologação leve, sem workers | Médio | Métricas do hPanel |
| Aplicação publicada | Next.js em Node 24, npm, saída .next | Nenhuma dependência ausente identificada no último build | Preservar configuração funcional | Baixo | Confirmar comportamento após futura configuração isolada |
| Versão publicada | 1cd87507b33febed857dd32790b0af95f5fc8179 | Commit local posterior altera somente documentação | Não é necessário republicar produção para obter as rotas CW já existentes | Baixo | Nova app deve usar revisão limpa aprovada |
| GitHub e deploy | Git automático ativo, diegocoodes/Passira, main | Push em main pode publicar e executar migrations/setup | Não fazer push; usar branch exclusiva futura para homologação | Alto | Autorização para qualquer mudança no vínculo de deploy |
| DNS principal | ALIAS raiz e CNAME www para CDN Hostinger | Nenhum problema observado | Preservar registros atuais | Alto se alterado | Nenhuma alteração autorizada |
| SSL principal | Ativo, Let's Encrypt, TLS 1.3 validado, redirecionamento HTTPS habilitado | Nenhum erro de certificado retornado | Preservar | Baixo | Renovação automática do provedor |
| Callback | Rota retorna 503 CARDAPIO_WEB_NOT_CONFIGURED | APP_PUBLIC_URL e todas as variáveis CW ausentes do cadastro hPanel | Configurar somente a futura app isolada | Alto se feito na app comercial | Credenciais e ambiente aprovados |
| Variáveis existentes | Cinco chaves básicas, valores mascarados | Não é possível validar formatos/valores pelo retorno mascarado | Preservar sem copiar máscaras ou substituir o conjunto | Alto | Configuração própria da homologação |
| Banco publicado | Conector MySQL, banco associado ao domínio e confirmado no log de build | Versão exata do servidor e dados internos não acessíveis pelos métodos SQL encontrados | Auditoria SQL somente leitura em canal adequado | Médio | Versão, tabelas, contagens e estado atual |
| Migrations publicadas | Último build encontrou 12 e registrou nenhuma pendente | Estado atual do banco não foi consultado diretamente | Revalidar somente leitura; não aplicar a migration local de impressão | Médio | Consulta _prisma_migrations se necessário |
| Backups | 33 snapshots de arquivos/bancos; último par em 30/12/2026 02:46:02 UTC | Restauração não testada nesta execução | Fazer teste em destino isolado após autorização | Médio | Evidência de restauração e backup recente antes de mudanças |
| Subdomínio Sandbox | Não cadastrado no inventário, sem resolução IPv4 pública nesta consulta | Aplicação/HTTPS/banco exclusivos ainda não existem | Criar somente após aprovação, preservando produção | Médio | Provisionamento e DNS exclusivos |
| Acesso e indexação Sandbox | Não configurados | Aplicação atual possui vitrine pública e não tem bloqueio global de indexação | Controle de acesso no site isolado, X-Robots-Tag e robots próprios | Alto antes da exposição | Validar proteção efetiva |
| Credenciais locais | client_id e webhook_token vazios; chave válida | Não comprovam nem permitem OAuth local pronto | Preenchimento privado na infraestrutura escolhida | Médio | Credenciais oficiais e cadastro CW |
| Automação e impressão | Ambiente local desativado; futura configuração preparada com flags false | Políticas do banco remoto não foram consultadas | Verificar defaults somente no banco isolado | Alto se misturado com produção | Conferência de políticas na futura app |

## Evidências do MCP

Consultas executadas: hosting_orders_list, billing_subscriptions_list, hosting_websites_list, hosting_websites_get-settings, hosting_get-deployment, hosting_nodejs_list-environment-variables, hosting_databases_list, hosting_backups_list-snapshots, hosting_backups_list-restores, hosting_backups_list-requests, hosting_websites_list-domains, hosting_git_list-website-repositories, hosting_nodejs_runtime-logs e dns_records_list. Todas foram de leitura. Descoberta de operações não executou suas variantes de escrita.

O plano associado ao domínio é Cloud Startup, código `cloud_economy_v5`, ativo. O inventário do mesmo plano retornou 11 sites, todos detectados como nodejs, e um banco na conta. Nenhum subdomínio aparece associado a restaurantepassira.com.br. O inventário Git clássico retornou vazio, mas isso não indica ausência de GitHub: a implantação Node.js possui sua própria configuração Git, confirmada em hosting_get-deployment.

Último build: estado completed, criado em 30/12/2026 16:08:50 UTC e concluído às 16:12:02 UTC. Fonte git, proprietário diegocoodes, repositório Passira, branch main, deploy automático habilitado. Node 24, runtime node, framework next, npm, saída .next, script build:hostinger. O SHA publicado é `1cd87507b33febed857dd32790b0af95f5fc8179`. O commit b228956 posterior contém somente documentação; a comparação local não aponta código CW faltante na versão publicada.

Os 355 registros de linha do log de build confirmam Next.js 16.4.6, Prisma Client 7.10.1, MySQL, 12 migrations encontradas, nenhuma pendente, setup concluído e compilação aprovada. Não foi identificado erro de módulo ausente ou falha de compilação nesse build. A consulta de execução filtrada por ERROR/WARN retornou quatro entradas ERROR nas últimas 24 horas. Seu conteúdo não foi transcrito para evitar exposição; não foi possível atribuir causa técnica específica com as classificações seguras extraídas. Não confundir essas entradas com prova de falha atual do domínio ou com as respostas esperadas de autorização. Não foram apagados logs.

Backups: 33 snapshots retornados; os mais recentes de arquivos e banco são de 30/12/2026 02:46:02 UTC, agendados. Nenhuma solicitação de backup nem restauração foi retornada nas listas de operações em andamento/histórico consultadas. Os backups foram apenas inventariados; não houve download de SQL, leitura de dados pessoais, criação ou restauração.

## Domínio, SSL e rotas

O certificado principal foi validado por cliente HTTPS com cadeia autorizada, emissor Let's Encrypt, validade de 14/11/2026 a 12/02/2027 e conexão TLS 1.3. O MCP confirma SSL ativo, renovação gerenciada e HTTPS redirect. A raiz usa ALIAS para a CDN do domínio e www usa CNAME para a CDN correspondente. Os registros não foram alterados.

| Requisição GET pública, sem cookies ou credenciais | Resultado |
| --- | --- |
| https://restaurantepassira.com.br | 200 |
| /admin/entrar/ | 200 |
| /admin/integracoes/cardapio-web | 307 para o login |
| /api/integrations/cardapio-web/oauth/callback | 503 CARDAPIO_WEB_NOT_CONFIGURED |
| /api/webhooks/cardapio-web | 405, método GET não implementado |
| /api/admin/integrations/cardapio-web/status/ | 401 sem sessão |
| /api/admin/integrations/cardapio-web/workspace/ | 401 sem sessão |

Redirecionamento ao login, 401 sem sessão e 405 em um receptor POST são comportamentos esperados. Não foi enviado POST remoto. O callback chama getCardapioWebConfig antes de ler o retorno OAuth; a flag principal deve ser exatamente true e a configuração de origem/client_id/chave precisa ser válida. A ausência desses campos no hPanel, somada ao código público controlado, explica o bloqueio de configuração; não é uma falha de DNS, certificado ou rota inexistente. Não houve tentativa com code/state reais.

## Banco e migrations

O banco associado termina em `_passiradb`, com prefixo da conta omitido neste documento. O nome completo retornado pelo inventário coincide com o banco MySQL mencionado no log do build publicado. O inventário informa 5 MB em uso, limite por banco 6144 MB e porta 3306. O host externo listado pelo provedor não substitui o host interno recomendado para aplicações na Hostinger. Não foi extraído o valor de DATABASE_URL, pois a API o mascara.

As ferramentas descobertas permitem listar/criar/gerenciar bancos e gerar acesso ao phpMyAdmin, mas não forneceram uma operação SQL somente leitura nem um executor remoto de comandos. Não foi criado acesso remoto, habilitado SSH, gerada sessão phpMyAdmin, extraído segredo ou instalado script no servidor para contornar essa limitação. Assim, versão exata MySQL/MariaDB, contagens, tabelas e migrations atuais não foram consultadas diretamente. Tamanho do banco não comprova existência de pedidos ou clientes; tratamos a base como operacional e a preservamos integralmente.

O último build publicado já executou as 12 migrations versionadas até aquele commit e registrou nenhuma pendente. Isso é evidência histórica datada, não uma consulta atual ao banco. As duas migrations CW, `20261229120000_cardapio_web_oauth` e `20261229160000_cardapio_web_delivery`, fazem parte dessas 12. O workspace contém uma décima terceira migration MySQL de impressão ainda não versionada, `20261215160000_printer_template_revision`; ela não faz parte da versão publicada nem desta entrega. Não enviar o workspace inteiro para atualizar a produção.

O SQLite exclusivo local tem 14 migrations e nenhuma pendente, mas sua sequência inicial difere de MySQL. Não comparar somente a quantidade entre conectores como se fosse um erro.

## Variáveis cadastradas e ausentes

O MCP retorna somente nomes e valores mascarados. Presença não comprova formato ou autenticação.

| Variável | Cadastro hPanel |
| --- | --- |
| NODE_ENV | Presente, valor mascarado |
| NPM_CONFIG_INCLUDE | Presente, valor mascarado |
| DATABASE_URL | Presente, valor mascarado |
| ADMIN_EMAIL | Presente, valor mascarado |
| ADMIN_PASSWORD | Presente, valor mascarado |
| APP_PUBLIC_URL | Ausente |
| CARDAPIO_WEB_ENABLED | Ausente |
| CARDAPIO_WEB_ENVIRONMENT | Ausente |
| CARDAPIO_WEB_CLIENT_ID | Ausente |
| CARDAPIO_WEB_ENCRYPTION_KEY | Ausente |
| CARDAPIO_WEB_REDIRECT_URI | Ausente |
| CARDAPIO_WEB_WEBHOOK_TOKEN | Ausente |
| CARDAPIO_WEB_HTTP_TIMEOUT_MS | Ausente |
| CARDAPIO_WEB_OAUTH_STATE_TTL_SECONDS | Ausente |
| CARDAPIO_WEB_ORDER_SYNC_ENABLED | Ausente |
| CARDAPIO_WEB_QUEUE_ENABLED | Ausente |
| CARDAPIO_WEB_CATALOG_SYNC_ENABLED | Ausente |
| CARDAPIO_WEB_WEBHOOK_ENABLED | Ausente |
| CARDAPIO_WEB_QUEUE_MAX_ATTEMPTS | Ausente |
| CARDAPIO_WEB_QUEUE_BATCH_SIZE | Ausente |
| CARDAPIO_WEB_WORKER_SECRET | Ausente, opcional sem scheduler |

Essa tabela descreve o cadastro hPanel, não revela valores nem prova ausência em toda fonte possível de ambiente. O código possui defaults de timeout 10000, TTL 600, tentativas 5, lote 10 e flags operacionais false. Não há variável de client_secret nem de impressão. Chave AES: 32 bytes em Base64 padrão. Impressão usa AutomationSettings.automaticPrintingEnabled. O retorno mascarado não permite ler/restaurar chaves existentes.

O endpoint MCP para variáveis substitui o conjunto inteiro e reinicia o processo. Nunca enviar as máscaras como valores nem usar o endpoint para acrescentar CW na produção sem reconstruir o conjunto completo com segredos legítimos em canal seguro. Nesta execução, nenhuma variável remota foi salva.

## Alternativas de homologação

| Critério | Aplicação independente em sandbox.restaurantepassira.com.br | Callback oficial na aplicação existente |
| --- | --- | --- |
| Segurança | Banco, sessões, tokens e administrador exclusivos; recomendada | Compartilha banco e processo operacionais; risco maior |
| Complexidade | Novo website, MySQL, SSL, acesso e cadastro CW; sem mudar produção | Configuração inicial menor, mas isolamento completo exige nova topologia ou janela de manutenção |
| Custo | Plano vigente inclui múltiplos sites/DB; sem nova contratação prevista, sujeito ao uso real | Usa recursos atuais, sem novo recurso previsto |
| OAuth | Exige cadastro adicional exato das URLs Sandbox | URI já cadastrada pode ser mantida somente se state, sessão e banco estiverem na própria aplicação |
| Impacto comercial | Preserva aplicação, DATABASE_URL, DNS e automações atuais | Alterações de env reiniciam app; habilitação de Sandbox pode gravar dados na base comercial |
| Situação | Proposta preparada, nenhum recurso criado | Não executar nas restrições atuais |

Recomendação: aplicação independente e MySQL exclusivo no plano existente. A documentação oficial para v5 Cloud Startup, hoje apresentado como Pro, inclui múltiplos sites e 300 bancos; o inventário mostra 11 sites e um banco. Não há indicação de necessidade de upgrade para mais uma aplicação e um banco. Porém RAM/CPU/disco/NPROC disponíveis em tempo real não foram expostos nas ferramentas encontradas. Todos os sites compartilham esses recursos; não declarar capacidade instantânea garantida nem criar recurso se o provedor apresentar custo adicional. Nenhum recurso pago foi solicitado.

Não reutilizar a DATABASE_URL comercial nem redirecionar silenciosamente o callback principal ao Sandbox. O state e a sessão atuais pertencem à origem que iniciou a tentativa, e a configuração rejeita callback de outra origem. Um proxy novo para manter a URI oficial exigiria projeto/validação próprios e alteração de produção, sem vantagem nesta etapa.

## Novas URLs propostas para o CW Devs

Cadastrar como URLs adicionais/autorizadas do aplicativo Sandbox antes de iniciar OAuth; preservar o cadastro de produção até confirmação do fornecedor:

| Campo | URL proposta |
| --- | --- |
| Instalação | https://sandbox.restaurantepassira.com.br/admin/integracoes/cardapio-web |
| Login | https://sandbox.restaurantepassira.com.br/admin/entrar/ |
| Redirect URI | https://sandbox.restaurantepassira.com.br/api/integrations/cardapio-web/oauth/callback |
| Webhook | https://sandbox.restaurantepassira.com.br/api/webhooks/cardapio-web |

A homologação da autenticação depende inicialmente da Redirect URI. Atualizar as demais URLs de forma coordenada para que instalação/login/webhooks não apontem à produção. Não presumir que o CW aceita múltiplos callbacks ou altera o cadastro automaticamente. Solicitar confirmação ao fornecedor pelo canal do operador, sem envio de mensagens por esta execução. Recebimento/processamento de webhook continuam desligados.

## Preparação concreta entregue

O arquivo [hostinger-sandbox-subdomain.env.example](hostinger-sandbox-subdomain.env.example) contém todos os nomes consumidos e valores públicos coerentes com o subdomínio. Campos privados permanecem vazios, NODE_ENV=production e CW_ENVIRONMENT=sandbox. A flag principal e pedidos/fila/catálogo/webhooks ficam false. A chave e o administrador deverão ser exclusivos da nova aplicação, criados em canal protegido, sem reutilizar segredos comerciais ou substituir chaves anteriores.

[sandbox-access.htaccess.example](sandbox-access.htaccess.example) é um fragmento revisável para proteção por credencial de equipe e cabeçalho X-Robots-Tag. Não foi aplicado e depende de verificar suporte/caminhos e preservar o roteamento Node gerado pelo provedor. [robots.sandbox.txt](robots.sandbox.txt) contém Disallow geral. Publicar como robots.txt somente na nova aplicação. Validar acesso 401 sem credencial e sucesso com a equipe, sem expor arquivo de senha. Robots e noindex não substituem autenticação. O retorno OAuth do navegador precisa funcionar com a credencial de equipe já autenticada; webhooks permanecem desativados e sem exceções de acesso nesta etapa.

## Planos de execução futura

### Deploy e isolamento

1. Confirmar uso de recursos no hPanel e ausência de custo novo. Aprovar nova aplicação, nome, domínio, banco, região e responsáveis. Não reutilizar a aplicação comercial nem apenas criar um alias dela.
2. Usar revisão limpa aprovada em branch exclusiva, sem os trabalhos locais anteriores. Manter o vínculo main da produção intacto e impedir que alterações futuras da homologação disparem deploy comercial.
3. Criar website Node.js independente no plano atual e MySQL/usuário exclusivos. Algumas operações de criação podem provisionar DNS automaticamente; exigir autorização para a fase de infraestrutura/DNS antes de executá las.
4. Cadastrar a configuração completa somente na nova app, com credenciais próprias, segredo AES novo se não existir chave, origem Sandbox e flags false. Não habilitar worker/cron, impressão ou catálogo. Manter syncPaused=true, syncChannels=[], statusSyncEnabled=false e aceitação/impressão automáticas false no banco novo.
5. Provisionar apenas o registro do subdomínio e seu HTTPS após aprovação, sem substituir raiz/www. Ativar proteção de equipe e noindex antes de expor o conteúdo. Testar em destino isolado a interação entre autenticação, roteamento Next e callback.
6. Após migrations/setup autorizados exclusivamente no banco novo, compilar e publicar só na aplicação independente. Confirmar SHA publicado, Node24, Next16.4.6, Prisma7.10.1 e perfil MySQL. Não executar scripts contra o banco remoto existente.

### Backup

1. Preservar os snapshots atuais, a revisão de aplicação e o conjunto privado de configurações por procedimento seguro do operador. A API não permite recuperar valores mascarados para reconstruir secrets.
2. Antes de qualquer alteração futura autorizada que possa afetar produção, obter snapshot consistente recente e registrar horário/escopo. O backup encontrado é anterior ao último deploy.
3. Testar restauração em destino descartável isolado, sem sobrescrever produção e sem consultar dados pessoais desnecessários. Restringir acesso, retenção e descarte conforme política aprovada. Um backup listado não comprova restauração funcional.

### Migrations

1. Nenhuma migration remota nesta execução. Para produção, o último build registra 12 sem pendências; obter leitura atual de _prisma_migrations em canal autorizado antes de concluir sobre mudanças posteriores.
2. No MySQL novo vazio, aplicar a sequência MySQL da revisão aprovada, desde 20261116150000_mysql_initial, incluindo OAuth e delivery. Não copiar migrations SQLite. Excluir trabalho local não aprovado de impressão, mantendo schema e SQL correspondentes à revisão.
3. `build:hostinger` executa verificação, migrations, setup e build. Só pode apontar ao banco exclusivo com autorização. Preferir fases explícitas para diagnóstico e usar build sem migrate/setup para validar compilação.
4. Se houver schema existente sem histórico Prisma ou uma migration falha, parar para diagnóstico. Não usar reset, db push, DROP, TRUNCATE, baseline automático nem apagar registros.
5. Conferir tabelas IntegrationConnection, IntegrationToken, IntegrationOAuthState, SystemLog e modelos de catálogo/mapeamentos/fila/eventos; verificar defaults seguros e ausência de dados comerciais.

### Rollback

1. Falha na preparação Sandbox: manter produção intacta e suspender apenas a nova aplicação se essa ação tiver autorização própria. Preservar banco, chave, logs e referência do build de homologação.
2. Falha após OAuth: desligar a flag principal somente no ambiente de homologação, sem apagar tokens ou trocar a chave. Avaliar revogação do vínculo com autorização do operador.
3. Reverter aplicação do Sandbox para a revisão aprovada anterior; não apagar tabelas para voltar código. Mudanças de DNS/cadastro CW só devem ser revertidas no escopo do subdomínio, preservando os registros principais.

### Checklist OAuth e após publicação

- [ ] Nova app identificada e sem banco/segredos/usuários da produção.
- [ ] SSL do subdomínio válido; equipe autentica; visitantes não autorizados recebem 401; noindex e robots efetivos.
- [ ] Cadastro CW Sandbox confirmado com as quatro URLs exatas, inclusive barras finais.
- [ ] client_id válido do app Sandbox e chave do servidor presentes; webhook_token configurado em privado se necessário ao checklist, com processamento desligado.
- [ ] Banco exclusivo migrado; impressão, aceitação automática, pedidos, fila, catálogo e webhooks desativados.
- [ ] SHA e logs de build conferidos; nenhum segredo em logs, respostas, artefatos ou código.
- [ ] Habilitar apenas CARDAPIO_WEB_ENABLED, após autorização de OAuth; manter os demais gates false.
- [ ] Iniciar login/Conectar no mesmo subdomínio; Proprietário autoriza no portal CW Sandbox; conferir company.id 13042 no retorno.
- [ ] Confirmar state de uso único, tokens criptografados e status CONNECTED; não tratar presença de credenciais como prova de autenticação.
- [ ] Revalidar domínio comercial e confirmar ausência de alterações nele e de pedidos reais no Sandbox.

IDs informados pelo operador, somente para testes: merchant 13042, produto 68223, external_code 2169207, bairro 2540, dinheiro 24721, crédito 24742, débito 24743 e Pix 24744. Produto Coca Zero Lata de 350 ml, R$ 8,50; bairro San Martin, Recife/PE, taxa R$ 5,00, prazo 45 minutos e funcionamento diário 00:00 a 23:59. Não foram inseridos como constantes no código nem enviados a APIs comerciais.

## Operações automáticas e autorização

Nesta execução foram concluídas as leituras MCP, verificações públicas, diagnóstico local e preparação dos arquivos. As ferramentas disponíveis também permitem criar website e banco, instalar SSL, alterar DNS, configurar a nova app, publicar e consultar o progresso. Essas escritas não foram executadas: o anexo restringe a rodada à leitura/preparação, proíbe DNS e preserva produção.

Uma próxima autorização pode delimitar a criação gratuita da aplicação e banco exclusivos, DNS apenas do Sandbox, SSL, segredos somente da nova app, acesso restrito e deploy nessa nova aplicação. Cadastro/alteração no CW e consentimento OAuth são etapas separadas. Alterar produção, DATABASE_URL existente, main/Git automático, restaurar backup, migrar banco comercial ou contratar recursos não está autorizado. Credenciais nunca devem ser fornecidas pelo chat.

## Validação local desta execução

TypeScript aprovado com `npm run typecheck -- --incremental false`. Os três schemas Prisma foram validados e os três clientes gerados. Dependências diretas conferidas com npm ls sem ausência de pacote; Node local 24.15.0 e npm 12.0.2. O diagnóstico local retornou código 2, esperado por credenciais oficiais vazias e callback não compatível com a origem loopback; banco conectado e chave válida, sem valores secretos na saída. migrate status local confirmou 14 migrations e nenhuma pendente.

Os 65 testes pertinentes de OAuth, URLs, configuração, carregamento de ambiente, banco e pipeline passaram nesta rodada, sem falhas ou skips, com fornecedor simulado e bancos descartáveis. A falha nativa Windows/SQLite 0xC0000005 registrada em rodadas anteriores não se repetiu aqui; esse resultado não demonstra que sua causa foi corrigida.

A verificação Hostinger e o build production/webpack passaram com origem proposta do subdomínio, flags false e conexão MySQL fictícia em porta loopback indisponível. Nenhum banco real foi acessado. O encadeamento completo build:hostinger não foi executado localmente porque inclui migrations/setup e não há MySQL descartável nesta máquina. Compilar o perfil MySQL não comprova conexão ou autenticação no banco remoto.

Evidências locais ignoradas pelo Git: test-results/cw-hostinger-audit-tests.log, test-results/cw-hostinger-audit-build.log e test-results/cw-hostinger-audit-config.json. Os logs brutos MCP não foram gravados em arquivos nem transcritos no relatório; apenas resultados técnicos sem segredos foram incluídos. Os fragmentos de acesso/noindex são preparação e ainda exigem teste no novo servidor, não foram classificados como aplicados.

## Fontes

[CW principal](https://docs.cardapioweb.com), [OAuth](https://docs.cardapioweb.com/autenticacao/oauth), [limites por versão do plano](https://www.hostinger.com/support/10717644-new-web-and-cloud-hosting-limits-at-hostinger/), [Node.js na Hostinger](https://www.hostinger.com/support/hostinger-node-js-limits-for-web-and-cloud-plans/), [proteção de acesso](https://www.hostinger.com/support/1583470-how-to-password-protect-a-website-in-hostinger/) e [implantação Node.js](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/). As informações específicas da conta vieram do MCP autenticado, não de inferências sobre a página pública.
