# Preparação do Sandbox em 30/12/2026

Aplicativo Passira Delivery. Integrador 494, aplicativo Sandbox 344, loja de teste informada pelo operador. Esses números são referências administrativas, não substituem `client_id` nem `company.id`. A identidade da loja só será confirmada pelo OAuth. Categoria Bebidas, Coca Zero Lata de 350 ml por R$ 8,50, pagamentos, área e horários foram informados pelo operador e ainda não foram consultados pela aplicação.

## Ambiente protegido

Abra `.env.development.local` na raiz do projeto. Ele foi criado exclusivamente para desenvolvimento e é ignorado pelo Git. `.env.local` foi preservado, assim como o banco anterior e as alterações locais de impressão. Nenhum `.env` foi criado ou modificado. Next.js lê primeiro o ambiente do processo, depois `.env.development.local`, `.env.local`, `.env.development` e `.env`. Em produção, a precedência usa `.env.production.local` e `.env.production`, sem carregar o arquivo de desenvolvimento. Testes não carregam `.env.local`.

Prisma, geração de clientes, migrations, setup e worker agora usam `scripts/load-env.cjs`, com o carregador oficial do Next.js. Isso elimina o risco de a aplicação e o CLI selecionarem bancos diferentes. Variáveis já definidas no terminal ou na hospedagem continuam tendo precedência. Não executar ferramentas de desenvolvimento com variáveis de produção no terminal.

A chave foi gerada diretamente no arquivo ignorado usando `node:crypto.randomBytes(32).toString('base64')`, sem saída do valor. São 32 bytes em Base64 padrão, utilizados por AES 256 GCM. Nenhuma chave preexistente foi substituída. Preserve a chave com os backups protegidos; sua troca exige reconexão ou recriptografia dos dados anteriores.

## Variáveis consumidas pela implementação

| Variável | Configuração local e finalidade |
| --- | --- |
| DATABASE_URL | `file:./prisma/cw-sandbox.db`, banco exclusivo deste desenvolvimento |
| APP_PUBLIC_URL | `http://127.0.0.1:3000`, origem usada no navegador |
| CARDAPIO_WEB_ENABLED | `false`, habilitar apenas após resolver credenciais e callback |
| CARDAPIO_WEB_ENVIRONMENT | `sandbox` |
| CARDAPIO_WEB_CLIENT_ID | Campo vazio para copiar manualmente o `client_id` oficial do aplicativo Sandbox no CW Devs |
| CARDAPIO_WEB_ENCRYPTION_KEY | Já configurada, formato validado, não divulgar ou substituir |
| CARDAPIO_WEB_REDIRECT_URI | `http://127.0.0.1:3000/api/integrations/cardapio-web/oauth/callback`, ainda depende de cadastro autorizado |
| CARDAPIO_WEB_HTTP_TIMEOUT_MS | `10000`, intervalo aceito de 100 a 30000 |
| CARDAPIO_WEB_OAUTH_STATE_TTL_SECONDS | `600`, intervalo aceito de 60 a 1800 |
| CARDAPIO_WEB_CATALOG_SYNC_ENABLED | `false`, liberar consulta real somente em etapa autorizada |
| CARDAPIO_WEB_ORDER_SYNC_ENABLED | `false`, manter assim nesta etapa |
| CARDAPIO_WEB_WEBHOOK_ENABLED | `false`, manter assim nesta etapa |
| CARDAPIO_WEB_WEBHOOK_TOKEN | Campo vazio para o `webhook_token` oficial do aplicativo Sandbox; validado contra `X-Webhook-Token` |
| CARDAPIO_WEB_QUEUE_ENABLED | `false`, manter assim nesta etapa |
| CARDAPIO_WEB_QUEUE_MAX_ATTEMPTS | `5`, intervalo aceito de 1 a 10 |
| CARDAPIO_WEB_QUEUE_BATCH_SIZE | `10`, intervalo aceito de 1 a 20 |
| CARDAPIO_WEB_WORKER_SECRET | Vazio por enquanto, segredo interno com pelo menos 32 caracteres para futuro scheduler; não vem do CW |
| ADMIN_EMAIL e ADMIN_PASSWORD | Opcionais para criar o primeiro administrador local; setup já criou acesso aleatório em `admin-access.local.txt`, ignorado pelo Git. Na hospedagem, são obrigatórias se não existir administrador |

Não existe variável `client_secret` neste fluxo PKCE. Access token, refresh token, state e verifier são produzidos pelo fluxo e persistidos no banco; não são campos para preencher no ambiente. Nenhuma credencial privada usa `NEXT_PUBLIC_`.

## Callback e domínio

A Redirect URI cadastrada continua sendo `https://restaurantepassira.com.br/api/integrations/cardapio-web/oauth/callback`. As quatro URLs oficiais não foram alteradas, nem no CW Devs nem na hospedagem. O servidor local não deve iniciar uma autorização que retorne a esse servidor público: a sessão, o state e o banco locais não estão lá.

Há duas alternativas que dependem de decisão e cadastro do operador:

1. Solicitar ao CW um callback adicional para o aplicativo Sandbox, exatamente `http://127.0.0.1:3000/api/integrations/cardapio-web/oauth/callback`. Confirmar com o fornecedor a aceitação de HTTP loopback. A aplicação aceita essa origem local, mas isso não prova que o CW a aceitará.
2. Se o CW exigir HTTPS, utilizar uma origem HTTPS estável e exclusiva de homologação, com aplicação, banco e credenciais isolados. Um túnel para o servidor local também exige cadastro autorizado das URLs e revisão de cookies/proxy. Configurar `APP_PUBLIC_URL` e `CARDAPIO_WEB_REDIRECT_URI` com essa mesma origem. Não substituir automaticamente as URLs oficiais existentes.

Webhooks reais precisam alcançar uma URL HTTPS pública. Como a URL atualmente cadastrada aponta ao domínio oficial, adicionar apenas um callback local não transfere os webhooks para o computador. Sua homologação depende de origem própria e cadastro autorizado. Esta preparação mantém o recebimento desativado.

Não é necessário deploy para iniciar e revisar o projeto localmente. Para usar o callback atualmente cadastrado no domínio oficial, será necessária uma etapa autorizada de configuração e eventual publicação da versão validada na hospedagem. Apenas os códigos HTTP públicos não demonstram a versão instalada. Scripts e documentação identificam Hostinger Node.js com MySQL como destino previsto; configuração real do painel, banco e variáveis remotas não foi consultada nem alterada.

## Banco local

O `prisma/dev.db` anterior não tinha as tabelas necessárias. Foi preservado. Um novo SQLite comprovadamente local, `prisma/cw-sandbox.db`, recebeu as 14 migrations existentes e o setup local. Não houve reset, exclusão, migração remota ou mudança de schema nesta tarefa. A migration local anterior de revisão de impressão foi aplicada como parte da sequência já existente, sem desenvolver ou versionar funcionalidade de impressão.

As migrations específicas CW são `20261229120000_cardapio_web_oauth` e `20261229160000_cardapio_web_delivery`. Todas as anteriores também são pré requisitos de um banco novo. A lista completa aplicada é:

```text
20261111134215_initial
20261111135037_order_completion_time
20261116180000_system_logs
20261117120000_customer_accounts
20261117150000_customer_cpf
20261215120000_delivery_v1_expand
20261215121000_preserve_legacy_access
20261215130000_delivery_zones_activation
20261215140000_business_hours_activation
20261215150000_order_admission_policies
20261215151000_payment_timing
20261215160000_printer_template_revision
20261229120000_cardapio_web_oauth
20261229160000_cardapio_web_delivery
```

Não há migrations pendentes nesse banco. Os modelos de conexão, tokens criptografados, OAuth, SystemLog, catálogo, mapeamentos, pedidos, fila, tentativas e eventos existem. A loja remota não foi importada nem conectada. PostgreSQL e MySQL não foram acessados localmente nesta etapa. Os três schemas/clientes são preservados e validados. O banco da hospedagem precisará de diagnóstico próprio antes de qualquer migration autorizada.

## Diagnóstico sem valores

Execute na raiz:

```powershell
node --import tsx scripts/check-cardapio-web.ts --registered-callback=https://restaurantepassira.com.br/api/integrations/cardapio-web/oauth/callback
```

O diagnóstico é somente leitura, não faz chamadas de rede e não exibe valores. Verifica presença, formato, ambiente, banco, migrations e checksums, origem de execução e callback exato. O código de saída `2` significa integração bloqueada. Nesta preparação o resultado esperado é banco conectado, chave válida, `client_id` e `webhook_token` ausentes, callback bloqueado e integração bloqueada.

O argumento `--registered-callback` é uma declaração do operador sobre o cadastro confirmado, não uma consulta ao CW Devs. Sem esse argumento, o diagnóstico bloqueia. Depois que um callback adicional for efetivamente aprovado, use o valor exato desse callback. Para uma origem HTTPS de homologação, informe também `--origin=https://ORIGEM-DE-HOMOLOGACAO`. O script aceita apenas SQLite local dentro de `prisma` e nunca abre bancos remotos. Para outra infraestrutura será necessário diagnóstico próprio.

## Próxima conexão, após aprovação do callback

1. No CW Devs, abrir o aplicativo Sandbox 344 do integrador 494. Copiar somente `client_id` e `webhook_token` para os campos correspondentes de `.env.development.local`. Não enviar pelo chat.
2. Confirmar o cadastro do callback escolhido e a igualdade exata de origem, porta, caminho e barra final. Manter o domínio oficial intacto. Confirmar permissões `auth`, `store`, `orders` e `catalog` no cadastro.
3. Executar o diagnóstico com o callback aprovado. `configuracaoParaOAuth` deve indicar `pronta`; com a flag principal ainda false, `integracao` continua `bloqueada`.
4. Alterar somente `CARDAPIO_WEB_ENABLED=true`. Manter pedidos, fila, catálogo e webhook desativados nesta etapa. Reiniciar o processo e repetir o diagnóstico. Isso prepara OAuth, não confirma vínculo remoto.
5. Executar `npm run dev`. Abrir `http://127.0.0.1:3000/admin/entrar/`, usando o acesso local em `admin-access.local.txt`. Depois abrir `http://127.0.0.1:3000/admin/integracoes/cardapio-web` e clicar em Conectar. Para HTTPS, usar a origem aprovada em ambos os links. Login e conexão precisam ocorrer na mesma origem.
6. No portal CW Sandbox, autorizar como Proprietário da loja de teste. Conferir o nome e `company.id` retornados; não usar 344 ou 494 como ID da loja. Essa conexão real não foi executada nesta preparação.

Não habilitar o scheduler nem executar o worker comercial nesta etapa. Mapeamento da bebida e conferência dos R$ 8,50 ficam para a consulta autorizada do catálogo real. Nenhum pedido, cobrança, deploy ou implementação 3LM é parte desta entrega.

## Fontes consultadas

[Documentação oficial](https://docs.cardapioweb.com), [OAuth e PKCE](https://docs.cardapioweb.com/autenticacao/oauth), [identidade](https://docs.cardapioweb.com/api-reference/autenticacao/identidade/consultar-contexto), [webhooks](https://docs.cardapioweb.com/webhooks/visao-geral) e [eventos](https://docs.cardapioweb.com/webhooks/eventos). OpenAPI oficiais de autenticação, identidade, catálogo, loja e pedidos também consultados em 30/12/2026. Autorização Sandbox em `https://portal.sandbox.cardapioweb.com/cw-apps` e API em `https://integracao.sandbox.cardapioweb.com`, conforme implementação atual.
