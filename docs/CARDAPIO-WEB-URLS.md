# Cardápio Web: CW-01, CW-02 e CW-03

Estado atual de preparação local em 30/12/2026: consulte [Sandbox](integrations/cardapio-web/SANDBOX-PREPARATION.md). O arquivo exclusivo de desenvolvimento é `.env.development.local`, com origem loopback e banco SQLite separado. O `.env.local` anterior e as URLs oficiais foram preservados. A chave local já está protegida; credenciais oficiais continuam vazias e a integração desativada. O callback local ainda depende de cadastro autorizado. Os resultados históricos abaixo não substituem essa preparação.

O commit `13a84d9` preparou as URLs; `86f398d` implementou CW01 a CW03. A continuação de 29/12/2026 implementa CW04 a CW09 com flags desativadas por padrão, catálogo, outbox, envio, webhooks, status e monitoramento. Nenhum pedido real foi enviado e não houve deploy ou ativação remota.

## Estado das etapas

| Etapa | Implementação | Validação local | Dependência externa |
| --- | --- | --- | --- |
| CW-01 | Configuração Zod, cliente HTTP, três modelos, migrations aditivas por conector, auditoria SystemLog | Clientes e schemas dos três conectores; migrations em SQLite descartável | Homologação em PostgreSQL e MySQL reais |
| CW-02 | Authorization Code, PKCE S256, state de uso único, callback, identidade, tokens criptografados, renovação e revogação | HTTP simulado exclusivamente nos testes e banco descartável | client_id, cadastro sandbox, escopo auth e homologação CW |
| CW-03 | Conectar, testar, atualizar, reconectar, desconectar, loja, status, ambiente, datas, escopos, erros e histórico | Jornada de navegador e responsividade | Homologação com Proprietário e loja reais |

## Domínio e configuração

`APP_PUBLIC_URL="https://restaurantepassira.com.br"` está no `.env.example` e no `.env.local` ignorado pelo Git deste workspace. Nenhum domínio Passira está fixado nos serviços da aplicação. O servidor utiliza essa origem, nunca Host ou X-Forwarded-Host, para construir URLs OAuth e redirecionamentos finais. O ambiente da hospedagem não foi alterado e não houve deploy.

```dotenv
APP_PUBLIC_URL="https://restaurantepassira.com.br"
CARDAPIO_WEB_ENABLED=false
CARDAPIO_WEB_ENVIRONMENT=sandbox
CARDAPIO_WEB_CLIENT_ID=""
CARDAPIO_WEB_ENCRYPTION_KEY=""
CARDAPIO_WEB_REDIRECT_URI=""
CARDAPIO_WEB_HTTP_TIMEOUT_MS=10000
CARDAPIO_WEB_OAUTH_STATE_TTL_SECONDS=600
```

Para desenvolvimento, sobrescrever a origem com `http://127.0.0.1:3000` e cadastrar a URI local no aplicativo sandbox correspondente. HTTP continua permitido em desenvolvimento e nos endereços de loopback. Origens remotas exigem HTTPS em produção. Não substituir as URLs oficiais de produção pelas locais.

Sem configuração válida ou quando desativado, o aplicativo inicia normalmente, o painel explica a indisponibilidade e o callback retorna HTTP 503 controlado. Com configuração habilitada, o callback executa a transação OAuth real. Nenhuma credencial foi inventada ou preenchida. A integração continua desativada por padrão e não foi ativada em produção.

## URLs cadastradas

| Campo CW Devs | URL exata | Arquivo responsável | Comportamento |
| --- | --- | --- | --- |
| Redirect URI | `https://restaurantepassira.com.br/api/integrations/cardapio-web/oauth/callback` | `src/app/api/integrations/cardapio-web/oauth/callback/route.ts` | OAuth real quando habilitado; 503 sem configuração; sem redirecionamento de barra |
| Instalação | `https://restaurantepassira.com.br/admin/integracoes/cardapio-web` | `src/app/admin/integracoes/cardapio-web/page.tsx` | Painel protegido; visitantes seguem ao login |
| Login | `https://restaurantepassira.com.br/admin/entrar/` | `src/app/admin/entrar/page.tsx` | Login administrativo existente |
| Webhook de pedidos | `https://restaurantepassira.com.br/api/webhooks/cardapio-web` | `src/app/api/webhooks/cardapio-web/route.ts` | Implementado CW06; POST 503 desativado, 200 após persistência autenticada; GET 405 |

`CARDAPIO_WEB_REDIRECT_URI` pode ficar vazia: a URI é derivada da origem canônica com o caminho acima, sem barra final. Se preenchida, deve corresponder exatamente ao protocolo, domínio, porta e caminho derivados; somente a barra final opcional pode variar conforme o cadastro. A transação persiste a URI e reutiliza o mesmo valor na autorização e na troca de token. O callback rejeita caminho com barra diferente da URI configurada.

O Next.js mantém `trailingSlash: true` e `skipTrailingSlashRedirect: true`. O proxy preserva os caminhos CW e conserva a política anterior nas demais rotas. O login continua com barra final. Parâmetros OAuth não passam por redirecionamento de canonicalização.

## Sessão, autorização e retorno entre domínios

O painel e as APIs administrativas exigem sessão válida, papel ADMIN e a permissão existente `settings.manage`, verificada novamente antes da persistência. Não são criadas contas administrativas nem alteradas permissões de funcionários.

State e verifier são gerados com `node:crypto`. Só o hash do state é persistido; o verifier fica criptografado. A transação vincula administrador, sessão, ambiente, aplicativo, versão da conexão, Redirect URI, expiração e consumo. Nova autorização invalida a anterior. O callback consome o state atomicamente antes da troca; o código não é repetido automaticamente.

O cookie administrativo mantém `SameSite=Strict`. Quando o navegador retorna sem esse cookie, o callback valida a transação, guarda o retorno criptografado no servidor e emite um comprovante opaco em cookie HttpOnly, Strict e temporário. A confirmação contém somente HTML estático, sem código, state ou dados do fornecedor. O formulário faz POST na mesma origem para `/api/integrations/cardapio-web/oauth/complete/`, com a sessão administrativa original e validação de origem. O comprovante é removido após a tentativa.

Somente as rotas de retorno OAuth usam `Referrer-Policy: origin`, com exceção explícita em `next.config.mjs`, permitindo o cabeçalho Origin do POST sem divulgar caminho ou parâmetros OAuth no Referer. A política padrão das outras páginas permanece intacta. O redirecionamento final usa a origem canônica, sem códigos ou tokens. Respostas OAuth usam `Cache-Control: no-store`.

A identidade vem de `/api/partner/v1/identity/context`, exigindo escopo `auth` no cadastro CW. IDs são comparados como texto; o ID interno do aplicativo é persistido separadamente do client_id OAuth, sem presumir igualdade entre eles. Aplicativo e loja são conferidos em reconexões e verificações. Uma autorização de outra loja não substitui o vínculo existente. Falhas de identidade ou persistência tentam revogar as credenciais temporárias emitidas.

## Banco, tokens e concorrência

Modelos: `IntegrationConnection`, `IntegrationToken` e `IntegrationOAuthState`. O estabelecimento local é o singleton existente `store`, com vínculo separado por provedor e ambiente. O histórico reutiliza `SystemLog`, com ações de integração e códigos controlados. Tokens, códigos, verifier e respostas externas não entram em logs ou DTOs administrativos.

As migrations `20261229120000_cardapio_web_oauth` foram geradas por comparação de schemas locais, para PostgreSQL, MySQL e SQLite. São aditivas; nenhuma foi aplicada em produção. Os schemas derivados continuam gerados por `scripts/generate-prisma.mjs`.

Tokens e dados temporários usam AES-256-GCM nativo do Node, nonce aleatório de 12 bytes, tag de autenticação, formato `v1` e contexto autenticado por ambiente, conexão e finalidade. A chave tem 32 bytes em Base64 e permanece somente no servidor. Gerar no terminal seguro do operador:

```sh
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('base64'))"
```

Instalar o resultado em `CARDAPIO_WEB_ENCRYPTION_KEY` no gerenciador de segredos da hospedagem. Não inserir a chave em código, tickets, documentação ou Git. Guardá-la com os backups protegidos. A troca da chave exige recriptografia controlada ou reconexão; uma chave nova não lê os dados anteriores.

Renovação automática é sob demanda em `getValidAccessToken`, com margem de 60 segundos e o `expires_in` real. O refresh token é substituído quando há rotação e preservado quando omitido. Lease condicional e versão no banco impedem renovações simultâneas entre processos. Refresh interrompido ou incerto exige reautorização, sem repetir um token possivelmente rotacionado. Não há dependência de processo permanente.

HTTP usa timeout, AbortSignal, limite de resposta, schemas Zod e bloqueio de redirecionamentos remotos. POSTs OAuth não têm repetição automática. HTTP 429 respeita Retry-After e impõe espera persistida. HTTP 401 na verificação permite uma única renovação e nova consulta. Erros OAuth externos não encerram a sessão Passira.

Desconectar desabilita o uso local, invalida autorizações pendentes e remove tokens na mesma transação. Tenta revogar access e refresh token no fornecedor. Falha remota produz aviso explícito e orientação para revogar no portal; não declara sucesso remoto. Vínculo da loja e histórico são preservados.

## Referências e validação

Contratos consultados: [documentação principal](https://docs.cardapioweb.com), [OAuth](https://docs.cardapioweb.com/autenticacao/oauth), [token](https://docs.cardapioweb.com/api-reference/autenticacao/oauth/obter-token), [revogação](https://docs.cardapioweb.com/api-reference/autenticacao/oauth/revogar-token) e [identidade](https://docs.cardapioweb.com/api-reference/autenticacao/identidade/consultar-contexto).

Os testes usam HTTP simulado exclusivamente em arquivos de teste e SQLite descartável. `tests/cardapio-web-oauth.test.ts` cobre autorização, sessão, expiração, uso único, PKCE, identidade, criptografia, renovação, concorrência, cancelamento, timeout, limite de requisições e revogação. O navegador usa `playwright.cardapio-web.config.ts`; o interceptor fica somente em `tests/browser/cardapio-web-provider.mjs`, com guardas de origem e banco locais descartáveis. Não é carregado pela aplicação ou pelos scripts de produção.

Resultado local: `npm test` aprovou 159 testes, incluindo 23 de OAuth. Build, TypeScript e validação dos três schemas passaram. A jornada Playwright OAuth passou por conexão, confirmação entre domínios com cookie Strict, renovação, teste, reconexão e desconexão em 375, 768 e 1366 pixels. Outros três testes de navegador aprovaram login, sessões, CSP, permissões e URLs sem credenciais CW. A revisão automatizada do componente administrativo não apontou problemas. Não há script de lint configurado no projeto.

A consulta remota de leitura confirmou TLS válido, `/` e login HTTP 200, instalação HTTP 307 para o login, callback HTTP 503 sem redirecionamento e webhook HTTP 404. Isso corresponde à versão publicada anterior, sem homologar o novo código. A homologação real exige deploy autorizado, configuração remota, migrations pelo procedimento operacional e credenciais CW válidas. PostgreSQL e MySQL reais permanecem pendentes de homologação; o banco executado localmente é SQLite.

CW04 a CW09 foram autorizadas posteriormente e implementadas. A consulta remota citada acima registra apenas a versão publicada anterior. O novo código foi validado localmente com fornecedor simulado, sem alterar hospedagem. Consulte [arquitetura](integrations/cardapio-web/ARCHITECTURE.md), [webhooks](integrations/cardapio-web/WEBHOOKS.md) e [homologação](integrations/cardapio-web/HOMOLOGATION.md).

## Validação da continuação

Login, callback e instalação preservam a origem canônica APP_PUBLIC_URL e caminhos cadastrados. trailingSlash/skipTrailingSlashRedirect e proxy preservam os caminhos CW sem barra; login permanece /admin/entrar/. HTTPS oficial segue configurado por ambiente, sem domínio fixo nos serviços. Testes locais usam loopback HTTP permitido para desenvolvimento. Não houve nova publicação ou teste comercial remoto. Resultados atuais em [QA_REPORT](qa/QA_REPORT.md).
