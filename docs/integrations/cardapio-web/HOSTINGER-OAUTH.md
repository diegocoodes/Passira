# OAuth Sandbox no domínio oficial

Atualização da consulta efetiva ao MCP Hostinger em 30/12/2026: [HOSTINGER-AUDIT](HOSTINGER-AUDIT.md). A nova execução confirmou Cloud Startup, SHA publicado 1cd8750, deploy automático main, MySQL, backups e ausência das variáveis CW no hPanel. Recomenda aplicação independente em subdomínio, preservando produção. As limitações de acesso abaixo são registro da execução anterior, não o resultado atual.

Preparação em 30/12/2026. Este documento não autoriza publicação, push, alteração do hPanel, reinício do servidor ou migrations remotas. A orientação atual do usuário substitui o envio automático previsto no AGENTS.md. Não houve alteração no MCP Cardápio Web nem desenvolvimento 3LM.

## Resultado verificado

O diagnóstico existente foi executado com a Redirect URI oficial declarada. No `.env.development.local`, `CARDAPIO_WEB_CLIENT_ID` e `CARDAPIO_WEB_WEBHOOK_TOKEN` estão vazios. A chave existente tem o formato exigido de 32 bytes em Base64. O ambiente é Sandbox, a integração e as quatro flags de sincronização estão false. Não se modificou nenhum arquivo privado nem se gerou nova chave.

O SQLite local exclusivo está conectado, com 14 migrations aplicadas e nenhuma pendente. Consulta somente leitura confirmou impressão automática e aceitação automática desativadas, nenhum destino de impressão ativo e nenhum vínculo CW local. A execução local usa loopback; o callback oficial não é compatível com esse processo local. Isso não impede usar a mesma Redirect URI na aplicação hospedada, desde que origem, sessão e banco sejam do servidor.

Consulta pública por HTTPS, sem login, credenciais ou parâmetros OAuth:

| URL ou caminho | Resultado |
| --- | --- |
| https://restaurantepassira.com.br | 200 |
| /admin/integracoes/cardapio-web | 307 para /admin/entrar/ |
| /api/integrations/cardapio-web/oauth/callback | 503, código controlado CARDAPIO_WEB_NOT_CONFIGURED |
| /api/webhooks/cardapio-web | 405 para GET |
| /api/admin/integrations/cardapio-web/status/ | 401 sem sessão |
| /api/admin/integrations/cardapio-web/workspace/ | 401 sem sessão |
| /api/internal/integrations/cardapio-web/run/ | 405 para GET |

As rotas CW estão presentes e protegidas no site publicado, incluindo o painel operacional. O callback está roteado, mas indisponível para autenticação real enquanto faltar configuração. Esses códigos não comprovam troca de token, migrations, configurações operacionais, conteúdo da tela autenticada ou SHA publicado. A consulta de leitura ao painel pelo MCP Hostinger não respondeu e foi interrompida; não foi possível verificar versão, variáveis, banco ou vínculo de implantação automática da conta. Nenhum endpoint de escrita, deploy ou reinício foi executado.

Não há evidência de ausência das rotas que obrigue uma nova publicação de código apenas para habilitar OAuth. Antes de decidir por novo deploy, comparar no hPanel o commit publicado com o código validado e conferir o painel autenticado. Atualização só será necessária se houver diferença relevante, e requer autorização própria. Configurar as variáveis corretas no servidor é necessário de qualquer forma.

## Isolamento usando o domínio cadastrado

O aplicativo tem uma única `DATABASE_URL`: ela seleciona simultaneamente catálogo local, usuários, pedidos, logs e dados OAuth. Não existe variável para direcionar somente tokens Sandbox a outro banco. O campo environment separa vínculos CW, mas não separa o restante dos dados da aplicação.

Para isolamento completo, preparar um MySQL exclusivo de homologação, com usuário de acesso restrito a esse banco, administrador exclusivo e chave AES própria do servidor. Não importar pedidos ou clientes reais. Não trocar a DATABASE_URL da loja ativa por esse banco sem janela e plano de retorno, pois isso troca todos os dados visíveis do site.

Para manter a Redirect URI já cadastrada, a alternativa conservadora é uma janela controlada no domínio oficial, com a aplicação de homologação e seu banco exclusivos. Antes de direcionar tráfego, bloquear no proxy/acesso da hospedagem a vitrine e o checkout públicos, preservando somente os acessos administrativos e callback necessários ao operador. Confirmar a pausa de pedidos na aplicação isolada antes de qualquer liberação pública. O projeto possui pausa emergencial; uma pausa criada depois da troca de banco não elimina a janela entre a troca e a configuração. O bloqueio anterior à troca é essencial. Manter site/checkout comercial ativo exigiria outra topologia isolada de aplicação e roteamento, ainda não configurada nem validada.

Sem essa janela, usar uma origem de homologação separada exigiria cadastro adicional no CW. Não foi alterada a URL oficial e não foi iniciado túnel. Não executar OAuth no computador esperando que o callback do servidor encontre o state local. Iniciar e concluir a tentativa inteiramente pelo domínio oficial e pelo mesmo banco do servidor.

## Variáveis para o hPanel

O arquivo [hostinger-sandbox.env.example](hostinger-sandbox.env.example) é uma referência pública sem segredos, com campos privados vazios. Não importar sem preencher e revisar. Não enviar `.env.development.local`, `admin-access.local.txt`, bancos SQLite, diretórios .next/node_modules, arquivos de teste ou credenciais de desenvolvimento à hospedagem.

| Variável | Valor ou origem | Observação |
| --- | --- | --- |
| NODE_ENV | production | Modo do Next.js, independente do ambiente CW |
| NPM_CONFIG_INCLUDE | dev | Mantém Prisma CLI, tsx e ferramentas de build disponíveis |
| DATABASE_URL | Própria do servidor | MySQL exclusivo de homologação, nunca o banco comercial |
| ADMIN_EMAIL | Próprio do servidor | Administrador exclusivo se o banco for novo |
| ADMIN_PASSWORD | Própria do servidor | Senha inicial com pelo menos 12 caracteres; não altera conta já existente |
| APP_PUBLIC_URL | https://restaurantepassira.com.br | Não usar loopback no servidor |
| CARDAPIO_WEB_REDIRECT_URI | https://restaurantepassira.com.br/api/integrations/cardapio-web/oauth/callback | Exatamente igual ao cadastro, sem barra final |
| CARDAPIO_WEB_ENVIRONMENT | sandbox | Não confundir com NODE_ENV |
| CARDAPIO_WEB_ENABLED | false na preparação | Alterar apenas esta flag para true quando o isolamento, configuração e banco estiverem conferidos |
| CARDAPIO_WEB_CLIENT_ID | client_id oficial CW Sandbox | Não usar o aplicativo 344, integrador 494 ou merchant_id como substituto |
| CARDAPIO_WEB_ENCRYPTION_KEY | Própria do servidor | 32 bytes aleatórios em Base64 padrão, criada e guardada em canal protegido; preservar qualquer chave já utilizada pelo banco escolhido |
| CARDAPIO_WEB_HTTP_TIMEOUT_MS | 10000 | Valor aceito pela implementação |
| CARDAPIO_WEB_OAUTH_STATE_TTL_SECONDS | 600 | Prazo da tentativa de autorização |
| CARDAPIO_WEB_ORDER_SYNC_ENABLED | false | Não enviar pedidos verdadeiros ao Sandbox |
| CARDAPIO_WEB_QUEUE_ENABLED | false | Não iniciar fila automática |
| CARDAPIO_WEB_CATALOG_SYNC_ENABLED | false | Não consultar/sincronizar catálogo nesta etapa |
| CARDAPIO_WEB_WEBHOOK_ENABLED | false | Não receber nem processar eventos nesta etapa |
| CARDAPIO_WEB_WEBHOOK_TOKEN | webhook_token oficial CW Sandbox | Não é client_secret; pode permanecer não cadastrado enquanto webhook estiver desligado |
| CARDAPIO_WEB_QUEUE_MAX_ATTEMPTS | 5 | Sem efeito com fila desligada |
| CARDAPIO_WEB_QUEUE_BATCH_SIZE | 10 | Sem efeito com fila desligada |
| CARDAPIO_WEB_WORKER_SECRET | Omitir nesta etapa | Futuro segredo interno do servidor, pelo menos 32 caracteres, não fornecido pelo CW |

Exemplo de estrutura de conexão, sem dados reais: `mysql://USUARIO:SENHA@127.0.0.1:3306/BANCO_EXCLUSIVO`. Usar nomes completos com prefixo da conta e percent encoding nos caracteres especiais. Para banco externo, preservar TLS com certificado validado. Não inventar variáveis MYSQL_HOST ou PRINTING_ENABLED: a implementação usa DATABASE_URL e configuração de impressão no banco.

No banco exclusivo, conferir `AutomationSettings.automaticPrintingEnabled=false` e `automaticAcceptanceEnabled=false`, sem impressoras ou agentes ativos. No vínculo CW, manter `syncPaused=true`, `syncChannels=[]` e `statusSyncEnabled=false`. Não executar workers nem cadastrar cron. Não alterar automações da loja comercial em execução nesta preparação.

Uma chave nova só deve ser criada se o banco de homologação não tiver chave existente a preservar. Não copiar a chave local automaticamente nem sobrescrever a chave de um banco com tokens criptografados. Tokens e verifier não são variáveis de ambiente. Não existe client_secret neste fluxo. Nenhum campo privado deve usar NEXT_PUBLIC_.

Salvar variáveis no hPanel pode reiniciar o processo; algumas configurações de build precisam recompilar. Portanto, cadastrar ou alterar variáveis no servidor também integra a futura janela autorizada, não foi executado aqui.

## Build e compatibilidade

O repositório pede Node.js 24.x; localmente foram identificados Node 24.15.0 e npm 12.0.2. Next.js instalado 16.4.6, Prisma/clientes/adaptadores 7.10.1. A configuração Hostinger prevista usa Next.js, raiz `./`, npm, saída `.next` e `npm start` quando o painel solicitar o comando de inicialização. Não mudar o comando de inicialização de uma instalação já funcional sem conferir os ajustes reais do provedor. O build usa `next build --webpack` conforme o projeto. `prisma.config.ts` seleciona schema e migrations MySQL a partir do protocolo da DATABASE_URL.

`npm run build:hostinger` encadeia: verificação MySQL/production, db:migrate, db:setup e build. Portanto, é uma operação com escrita no banco e importação inicial, não um simples teste de compilação. Em banco comercial ou desconhecido, não executar esse comando como diagnóstico nem disparar implantação automática para testar.

A validação local desta preparação executa a mesma verificação de configuração Hostinger, valida schema MySQL, gera os três clientes e compila em modo production com domínio oficial e flags false. A URL MySQL utilizada nessa compilação é fictícia, em porta local indisponível, sem credenciais reais. Nenhuma etapa de migrate/setup é executada nessa compilação. A máquina não tem Docker, mysql ou mysqld disponíveis; o encadeamento completo build:hostinger não foi exercitado com um MySQL descartável nesta rodada. O CI versionado já possui testes de conectores, mas não foi disparado por push nesta tarefa.

Resultado: verificação Hostinger, schema MySQL, geração e build completo aprovados, incluindo TypeScript. Os 34 testes de OAuth, URLs, diagnóstico, precedência de ambiente e configuração de banco passaram, sem skips. O pipeline separado passou as 31 asserções, mas o processo terminou com exitCode 3221225477, equivalente a 0xC0000005 no Windows. A rodada do pipeline é considerada reprovada, coerente com a instabilidade SQLite nativa previamente registrada; isso não demonstra falha do MySQL na hospedagem. Confirmar em Linux/MySQL descartável antes de liberar execução operacional. Não houve tentativa repetida para converter esse resultado em aprovação.

Evidências locais, ignoradas pelo Git: test-results/cw-hostinger-oauth-tests.log, test-results/cw-hostinger-pipeline.log e test-results/cw-hostinger-compile.log. Não há credenciais reais nesses testes ou nessa compilação.

## Plano de migrations, somente para execução futura autorizada

1. Identificar a versão MySQL efetiva e o banco exclusivo. MySQL 8.4 foi validado pelo CI anterior; não presumir compatibilidade de outra versão. Confirmar isolamento por nome, usuário, permissões e ausência de clientes/pedidos reais. Fazer backup restaurável da aplicação e banco comercial sem modificá los.
2. Na aplicação isolada, com ambiente production e DATABASE_URL conferidos, executar somente leitura: `npx prisma migrate status`. No phpMyAdmin, pode se consultar `SELECT migration_name, finished_at, rolled_back_at FROM _prisma_migrations ORDER BY started_at;`. Se houver tabelas existentes sem histórico Prisma ou migração falha, parar para diagnóstico; não fazer reset, db push, force ou baseline automático.
3. Para MySQL novo e vazio, a sequência começa em `20261116150000_mysql_initial` e inclui as migrations posteriores disponíveis na versão aprovada. As específicas CW são `20261229120000_cardapio_web_oauth` e `20261229160000_cardapio_web_delivery`. Não executar apenas essas duas em banco sem os pré requisitos.
4. O workspace contém a migration anterior de impressão `20261215160000_printer_template_revision` ainda não versionada. Não incluir essa migration nesta entrega nem alterar o schema anterior. Uma publicação deve usar uma revisão limpa e aprovada, com schema e migrations correspondentes. Não empacotar o workspace inteiro, pois contém trabalhos anteriores fora do escopo.
5. Depois de autorização para o banco exclusivo, aplicar apenas as pendentes com `npm run db:migrate`, seguido de setup controlado em banco novo. Conferir ausência de pendências e defaults desligados. Não executar seed/setup contra produção para testar. Compilar separadamente com `npm run build`; manter a publicação sob autorização própria.
6. Validar pausa pública e todas as flags antes de usar o domínio. Plano de retorno: desabilitar CW no ambiente de homologação, preservar seu banco/chave protegidos e restaurar o apontamento/ambiente comercial aprovado. Não apagar tabelas para reverter.

O status de migrations do MySQL remoto é desconhecido; nenhum acesso ao banco remoto foi feito nesta tarefa. Não há pendências no SQLite local, mas isso não prova o estado MySQL.

## Próximo OAuth

Após isolamento, configurações e eventual atualização autorizados: conferir NODE_ENV=production, CW sandbox, origem oficial e Redirect URI exata; validar a configuração no servidor e as tabelas no banco exclusivo. Habilitar somente CARDAPIO_WEB_ENABLED, mantendo todas as outras flags false e políticas pausadas. Entrar em `https://restaurantepassira.com.br/admin/entrar/` com o administrador desse ambiente e abrir `https://restaurantepassira.com.br/admin/integracoes/cardapio-web`. Clicar Conectar e autorizar como Proprietário da loja Sandbox. Validar o retorno, sessão e company.id `13042` antes de classificar a autenticação como homologada. Presença de credenciais e callback roteado não comprovam login no fornecedor.

O diagnóstico anterior `scripts/check-cardapio-web.ts` é local, abre somente SQLite dentro de prisma e exige declaração explícita do callback cadastrado. Não usar esse diagnóstico como prova de conexão MySQL na hospedagem, nem apontar o computador ao callback oficial para completar OAuth local.

Esse diagnóstico também exige webhook_token como parte de um checklist local mais amplo. A implementação OAuth no servidor não depende desse token quando o webhook permanece false. Diferenciar configuração estrutural, conexão do banco, verificação de cadastro e autenticação real: nenhuma dessas etapas substitui as demais.

Referências de teste confirmadas pelo operador via MCP CW: produto `68223`, external_code `2169207`, bairro `2540`, dinheiro `24721`, crédito `24742`, débito `24743`, Pix `24744`; delivery ativo, dias completos das 00:00 às 23:59, taxa R$ 5,00, prazo 45 minutos. Esses dados ficam como referência de homologação e não foram inseridos em variáveis ou mapeamentos locais. Nesta etapa não se envia pedido nem se consulta automaticamente o catálogo.

## Referências oficiais

[OAuth Cardápio Web](https://docs.cardapioweb.com/autenticacao/oauth), [variáveis no hPanel](https://www.hostinger.com/support/how-to-add-environment-variables-during-node-js-application-deployment/), [MySQL com Node.js](https://www.hostinger.com/support/connecting-a-hostinger-mysql-database-to-a-node-js-application/), [versão Node.js](https://www.hostinger.com/support/how-to-select-the-node-js-version-for-your-application/) e [edição de variáveis após publicação](https://www.hostinger.com/support/how-to-edit-or-add-environment-variables-after-deployment/), consultados nesta preparação.
