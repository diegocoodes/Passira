# Implantação independente do Sandbox

Execução autorizada em 30/12/2026, a partir de f496399. Branch exclusiva sandbox em worktree separado; main e alterações locais anteriores preservadas. Nenhuma autorização para sincronização CW, impressão, cobrança ou pedidos externos.

## Infraestrutura preparada

Aplicação: sandbox.restaurantepassira.com.br, criada no Cloud Startup contratado, com diretório próprio diferente da produção. O provedor confirmou o provisionamento. SSL ativo, HTTPS e CDN configurados. DNS novo somente sob sandbox, incluindo ALIAS sandbox e registros auxiliares www.sandbox e ftp.sandbox criados pelo provedor. Os registros anteriores foram comparados e preservados.

Banco: MySQL exclusivo `u795723691_passira_sbx`, associado somente ao subdomínio, com usuário/senha próprios. O nome sugerido passira_sandbox excedeu o limite com o prefixo da conta; foi abreviado sem alterar produção. O banco comercial `u795723691_passiradb` não é destino de nenhum script desta entrega.

No hPanel da aplicação nova foram cadastradas 19 variáveis: NODE_ENV, NPM_CONFIG_INCLUDE, APP_PUBLIC_URL, PASSIRA_SANDBOX_MODE, DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD, CARDAPIO_WEB_ENCRYPTION_KEY, CARDAPIO_WEB_ENVIRONMENT, CARDAPIO_WEB_REDIRECT_URI, CARDAPIO_WEB_HTTP_TIMEOUT_MS, CARDAPIO_WEB_OAUTH_STATE_TTL_SECONDS, CARDAPIO_WEB_QUEUE_MAX_ATTEMPTS, CARDAPIO_WEB_QUEUE_BATCH_SIZE e as cinco flags principais/operacionais CW false. Chave AES de 32 bytes em Base64 e administrador exclusivos gerados em canal protegido; nenhum valor sensível neste documento. client_id, webhook_token e worker_secret não foram inventados nem copiados da produção. Os dois campos CW oficiais ficam pendentes para inserção privada no hPanel; worker_secret é desnecessário nesta fase.

O material privado está no arquivo ignorado `.env.hostinger-sandbox.local` do worktree de homologação. Não publicar esse arquivo. A API de variáveis retorna somente máscaras; valores secretos nunca foram impressos. O administrador inicial também serve de credencial Basic do perímetro. Alterar a senha administrativa no banco não altera automaticamente a senha Basic mantida no ambiente.

## Proteções implementadas

PASSIRA_SANDBOX_MODE=true ativa o perímetro da branch Sandbox. Sem as credenciais exclusivas da equipe, páginas e APIs administrativas retornam 401. A vitrine e checkout comerciais não são liberados: a raiz autenticada encaminha ao painel, e as operações de pedidos, pagamentos, cadastro de clientes, impressão, configuração de catálogo e workers ficam bloqueadas por lista explícita. O pixel não é renderizado e sua conectividade é removida da política da página. Nenhum canal externo de notificação foi configurado.

O callback OAuth é acessível pelo navegador já autenticado no perímetro. O POST do webhook dispensa Basic e continua passando pelo receptor existente que valida X-Webhook-Token quando habilitado; nesta fase a flag false retorna indisponibilidade sem persistência. Isso mantém compatibilidade com a futura integração de máquina, sem compartilhar a senha administrativa com o fornecedor. Não foi iniciado OAuth real.

Cookies do Sandbox usam nomes próprios com prefixo __Host-, Secure, sem Domain e Path=/, além das políticas HttpOnly/SameSite já existentes. Sessões e armazenamento por origem usam o banco independente. Robots público contém Disallow geral e as respostas usam X-Robots-Tag noindex, nofollow, noarchive. Há identificação visual discreta com as cores/fontes Passira, inclusive no login e painel.

## Build e banco

Comando de publicação: build:sandbox. O preflight scripts/check-sandbox-config.mjs executa antes de qualquer migration e exige a origem/callback aprovados, MySQL em loopback, banco e usuário exclusivos, chave válida, administrador e flags false. Então chama build:hostinger, que aplica migrations/setup e compila. A produção não usa esse comando novo.

São 12 migrations MySQL versionadas na revisão limpa, incluindo OAuth e delivery. O trabalho local anterior de impressão e sua migration não foram copiados para a branch. O setup utiliza o catálogo público versionado e cria o administrador exclusivo; não importa clientes ou pedidos comerciais.

A rota GET /api/admin/sandbox-readiness/ exige Basic, sessão administrativa e permissão de configuração. Ela verifica somente a identidade/versão do banco, histórico de migrations, flags e contagens agregadas, sem dados pessoais nem valores de configuração. Será utilizada para conferir o banco após publicação.

## Validação anterior ao deploy

Clientes gerados, TypeScript aprovado, build production/webpack aprovado com URL MySQL fictícia e sem migrate/setup local. Trinta testes de perímetro, cookies, OAuth e URLs passaram. A verificação da configuração real do Sandbox foi executada sem exibir valores e antes de qualquer migration remota. A revisão do componente identificou apenas sugestão de tokens de cor, já aplicada.

## Estado da publicação

Primeiro deploy concluído pelo MCP na branch sandbox, commit funcional b496621da285cd8820226f473b225ffcfdcbdded. A verificação administrativa remota confirmou banco exclusivo e servidor 12.3.4-MariaDB-log, compatível com o conector MySQL/Prisma utilizado. Doze migrations aplicadas, nenhuma falha; clientes, contas de cliente, pedidos, jobs, agentes, impressoras e conexões CW ativos em zero. Impressão e aceitação automática false, OAuth false e quatro flags operacionais false.

HTTP sem credenciais retorna 401 com noindex. Com credenciais de equipe, login 200 e painel exige a sessão administrativa adicional. Cookie administrativo __Host-passira-sandbox-admin confirmado Secure, HttpOnly, SameSite=Strict, sem Domain e Path=/. Robots retorna Disallow geral. A validação inicial detectou uma URL relativa no redirecionamento da raiz, rejeitada pelo runtime Next, e o GET do webhook bloqueado pelo perímetro. Corrigidos na revisão seguinte: redirecionamento absoluto para a origem configurada e GET autenticado delegado ao método existente. A expiração dos cookies __Host- também mantém Secure e Path=/.

O commit posterior contém essas correções e esta documentação. Seu SHA exato e estado final serão conferidos no MCP e apresentados na entrega. Nenhum pedido ou OAuth real foi executado. A produção permaneceu no SHA 1cd87507b33febed857dd32790b0af95f5fc8179/main e HTTP 200 durante as verificações.

Na cópia isolada, a suíte completa aprovou 180 testes sem skips ou falhas. TypeScript e build production/webpack aprovados; os testes pertinentes foram repetidos após a correção de cookies. A revisão visual usou as cores/fontes existentes, e segredos foram conferidos fora do índice Git. A chave e as senhas permanecem somente no arquivo local ignorado e nas variáveis da aplicação independente.

## Próxima etapa OAuth

Cadastrar no aplicativo CW Sandbox as URLs deste subdomínio, preservando as de produção:

- Instalação: https://sandbox.restaurantepassira.com.br/admin/integracoes/cardapio-web
- Login: https://sandbox.restaurantepassira.com.br/admin/entrar/
- Callback: https://sandbox.restaurantepassira.com.br/api/integrations/cardapio-web/oauth/callback
- Webhook: https://sandbox.restaurantepassira.com.br/api/webhooks/cardapio-web

Inserir client_id e webhook_token diretamente no hPanel após recebimento seguro. Manter CARDAPIO_WEB_ENABLED=false até confirmação da URI e autorização da conexão real. Pedidos, fila, catálogo, webhooks, impressão e notificações reais permanecem desligados. Nenhuma compra ou contratação foi feita; os recursos pertencem ao plano já existente. CPU/RAM/disco instantâneos não são expostos pelas ferramentas disponíveis, sem inventar métricas de folga.
