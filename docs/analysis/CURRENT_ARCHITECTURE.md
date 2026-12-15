# Arquitetura atual

Auditoria de 15/12/2026. Base inspecionada: `6d69d0029da92759a25780932b866398bb3e738a`, branch `main`. Evidências obtidas no repositório e nas ferramentas locais; a configuração efetiva de produção não foi consultada.

## Stack e versões

O `package.json` declara intervalos; a tabela registra a resolução do `package-lock.json`, também confirmada para as dependências diretas por `npm ls --depth=0` com exit 0. Next.js 16.4.6 foi confirmado ainda pelo build e pelo pacote instalado. A versão do produto é 1.0.0.

| Tecnologia | Declarada | Resolvida |
| --- | --- | --- |
| Next.js | ^16.0.0 | 16.4.6 |
| React e React DOM | ^19.2.0 | 19.3.1 |
| TypeScript | ^5.9.0 | 5.9.3 |
| Prisma, Client e adaptadores libSQL, MariaDB e PostgreSQL | ^7.10.1 | 7.10.1 |
| Zustand | ^5.0.0 | 5.1.0 |
| Zod | ^4.6.7 | 4.6.7 |
| Tailwind CSS e PostCSS Tailwind | ^4.1.0 | 4.3.5 |
| Lucide React | ^0.468.0 | 0.468.0 |
| Playwright Test | ^1.65.0 | 1.65.0 |
| tsx | ^4.20.0 | 4.23.15 |
| dotenv | ^18.0.10 | 18.0.10 |
| @libsql/client | ^0.18.0 | 0.18.0 |
| mariadb | ^3.5.4 | 3.5.4 |
| pg | ^8.23.1 | 8.23.1 |

Tipos de desenvolvimento resolvidos: `@types/node` 24.19.2, `@types/pg` 8.23.1, `@types/react` e `@types/react-dom` 19.3.0. Existe override de `@prisma/config > effect` para ^3.22.6. Não foi identificada dependência de componentes shadcn, Radix, biblioteca de gráficos ou WebSocket.

Node local: **v24.15.0**. npm local: **12.0.2**. `engines.node` exige 24.x, e existe `.nvmrc`. Gerenciador comprovado: npm, com `package-lock.json`; não se deve inferir a versão de npm em produção a partir desta máquina.

## Estrutura relevante

```text
src/app/                 Páginas, layouts, Route Handlers e folhas CSS
src/components/          Componentes React e hooks de interface
src/server/              Persistência, autenticação, catálogo e serviços HTTP
src/lib/                 Cálculo de cardápio, carrinho, status e apresentação
src/data/                Tipos, catálogo inicial, horários e conteúdo de origem
src/generated/           Três clientes Prisma, ignorados pelo Git
src/proxy.ts             CSP e nonce por requisição
src/instrumentation.ts   Registro defensivo de falhas do Next.js
prisma/schema.prisma     Modelo canônico PostgreSQL
prisma/mysql/            Schema derivado e migrations MySQL
prisma/sqlite/           Schema derivado e migrations SQLite
scripts/                 Importação, geração, preparação e verificações de hospedagem
tests/                   Testes de funções e integração
tests/browser/           Testes Playwright
public/                  Imagens e fontes locais
audit/                   Levantamento histórico de conteúdo e marca
docs/                    Operação, segurança e análises anteriores
```

Foi encontrado `AGENTS.md` na raiz, sem outro arquivo aplicável retornado pela busca de arquivos do repositório. Regras consideradas: preservar marca e fontes, não usar traços como separadores em textos exibidos, consultar documentação local do Next.js e enviar o trabalho concluído ao `origin`. A documentação local de `proxy.md` confirma que `middleware` foi renomeado para `proxy`; portanto `src/proxy.ts` é uma convenção atual, não uma ausência de middleware.

## Frontend

App Router com Server Components nas páginas e componentes cliente para a experiência interativa. O layout raiz usa `connection()`, carrega `getCatalog()`, verifica `currentCustomer()`, obtém o nonce via `headers()` e envolve toda a aplicação em `AccountProvider` e `MenuProvider`. As APIs `params`, `searchParams`, `headers()` e `cookies()` são tratadas de forma assíncrona onde aplicável.

O build classificou todas as rotas como dinâmicas. Não há exportação estática atual. `scripts/serve.mjs`, que serve `out/`, permanece como artefato legado sem script npm que o utilize.

Estado distribuído em três mecanismos:

| Mecanismo | Uso atual | Evidência |
| --- | --- | --- |
| Zustand persist | Itens, modalidade, favoritos e rascunho do checkout em localStorage | `src/lib/cart.ts` |
| Context React | Catálogo e regras calculadas; usuário da sessão | `menu-provider.tsx`, `account-provider.tsx` |
| useState/useRef | Filtros, formulários, abas, requisições e estado de envio | Componentes cliente |
| sessionStorage | Tentativa idempotente, abertura da loja e deduplicação de eventos | `cart.tsx`, `storefront-opening.tsx`, `meta-events.ts` |

O carrinho usa `skipHydration` e reidratação explícita. A persistência de `customerDraft` inclui dados pessoais; o logout da conta os limpa, mas isso não equivale a ausência de armazenamento local. Novos pedidos completos não são mantidos no histórico local: `saveOrder` esvazia `orders` e o carrinho.

Atualizações: catálogo a cada 30 segundos e foco; destaques a cada 60 segundos fora da administração; sessão a cada 60 segundos e foco fora da administração; painel e acompanhamento a cada 15 segundos. Não existe canal push. `AccountOrders` recarrega sequencialmente todas as páginas já abertas, com páginas de 20 pedidos.

## Backend

Monólito Next.js com Route Handlers em `src/app/api`. Não foram encontradas Server Actions (`use server`) nem um backend separado. Os handlers validam sessão, origem e entrada e chamam serviços. Há exceções com persistência diretamente no handler, como configurações, despesas e exclusão de produtos.

| Arquivo | Responsabilidade |
| --- | --- |
| `server/order-service.ts` | Criação idempotente, snapshots, consultas da conta, rastreio e transições |
| `lib/menu.ts` | Regras compartilhadas de disponibilidade, sabores, adicionais, preços e frete |
| `server/catalog.ts` | Importação inicial e leitura do catálogo persistido |
| `server/admin-service.ts` | Produtos, custos e dashboard |
| `server/auth.ts`, `customer-auth.ts`, `passwords.ts` | Duas identidades, sessões e senhas |
| `server/http.ts` | Origem, JSON limitado, erros públicos e contexto da solicitação |
| `server/request-security.ts` | Endereço observado pelo proxy e protocolo |
| `server/system-logs.ts`, `logs-query.ts` | Logs sanitizados, paginação e CSV |
| `server/storefront-content.ts` | Conteúdo editorial validado e persistido |
| `server/storefront-insights.ts` | Ranking agregado dos últimos 30 dias |
| `server/postal-code.ts` | Consulta ViaCEP com timeout e fallback manual |
| `server/database-health.ts` | Classificação pública e reduzida de falhas do banco |
| `server/db.ts`, `connection.ts` | Cliente singleton e conexão por protocolo |

Os serviços exigem que seus chamadores estabeleçam o contexto autorizado. Por exemplo, `changeStatus` não chama `requireAdmin`, e o handler administrativo o faz. A ampliação para funcionários precisa de autorização também na camada de aplicação, evitando que um novo chamador contorne a política.

## Rotas de páginas

| Grupo | Caminhos | Controle |
| --- | --- | --- |
| Loja | `/`, `/produto/[id]/`, `/conferencia/` | Público; produto ativo e categoria ativa são conferidos no servidor |
| Checkout | `/finalizar/` | Carrinho público; `etapa=dados` e `etapa=conferencia` verificam cliente no servidor |
| Conta | `/entrar/`, `/criar-conta/` | Públicas, com destino de retorno limitado |
| Histórico | `/minha-conta/`, `/minha-conta/pedidos/[number]/` | Sessão de cliente e titularidade nas consultas |
| Rastreio compartilhável | `/pedido/[token]/` | Posse do token; resumo completo carregado por API |
| Rastreio público | `/rastrear-pedido/` | Número; resposta reduzida sem dados pessoais |
| Administração | `/admin/`, `/admin/entrar/` | Página do painel verifica administrador e redireciona se necessário |
| Recuperação | `/erro/[code]/`, `error`, `global-error`, `not-found` | Mensagens de recuperação e metadados sem indexação onde definidos |

## Inventário das APIs

Todos os caminhos abaixo estão em `src/app/api`, com arquivo `route.ts`. `api()` normalmente acrescenta `Cache-Control: no-store` e `X-Request-ID`.

| Métodos e caminho | Acesso e função |
| --- | --- |
| GET `/api/menu/` | Público, catálogo sem custos administrativos |
| GET `/api/menu/highlights/` | Público, IDs de destaques por vendas |
| GET `/api/health/` | Público, conexão e presença do catálogo; diagnóstico reduzido |
| GET `/api/cep/[cep]/` | Público, limite por endereço e consulta ViaCEP |
| POST `/api/orders/` | Cliente autenticado, limite por conta, criação validada |
| GET `/api/orders/[token]/` | Token e limite por endereço; resumo completo |
| GET `/api/orders/number/[number]/` | Público com limite; somente andamento |
| POST `/api/account/login/`, `/register/` | Origem e JSON, limites, senha e sessão |
| POST `/api/account/logout/` | Origem, revogação do cookie atual |
| GET `/api/account/session/` | Usuário público da sessão ou null |
| PATCH `/api/account/profile/` | Cliente, validação de nome, CPF e telefone |
| GET `/api/account/orders/` | Cliente, cursor `before` e 20 resultados |
| GET `/api/account/orders/[number]/` | Cliente e proprietário do pedido |
| POST `/api/admin/login/`, `/logout/` | Login limitado; logout valida origem |
| POST `/api/admin/password/` | Administrador, senha atual, limite e revogação de sessões |
| GET `/api/admin/catalog/` | Administrador, catálogo e custos |
| GET `/api/admin/dashboard/` | Administrador, data em America/Recife |
| POST `/api/admin/products/` | Administrador, criação transacional |
| PUT e DELETE `/api/admin/products/[id]/` | Administrador, edição ou exclusão lógica |
| PUT `/api/admin/settings/` | Administrador, regiões de entrega e custos de adicionais |
| GET e PUT `/api/admin/content/` | Administrador, leitura e edição editorial |
| POST e DELETE `/api/admin/expenses/` | Administrador, despesas existentes |
| PATCH `/api/admin/orders/[id]/` | Administrador, status esperado e destino |
| GET `/api/admin/logs/` | Administrador, filtros e cursor; CSV limitado a 5.000 linhas |

Não existem APIs para criar pedidos administrativos, gerenciar funcionários, horários persistidos, impressoras, agentes ou trabalhos de impressão.

## Componentes reutilizáveis

`BrandLogo`, `Dialog`, `Quantity`, `MethodChoice`, `CartRows`, `CartSummary`, `ProductCustomizer`, `FavoriteButton`, `RepeatOrderButton`, `OrderTracker`, `OrderProgress`, `AccountHeader`, `AdminProductForm`, `AdminSettings`, `AdminContent`, `AdminLogs` e `useOrderAlerts`. `OrderCard` e `Stat` existem como funções internas de `AdminPanel`, sem módulo próprio.

`lib/format.ts`, `api-client.ts`, `order-status.ts`, `orders.ts`, `repeat-order.ts` e `print-order.ts` são pontos úteis de reaproveitamento. O gerador atual de texto da comanda é cliente e deverá ser extraído para módulo puro antes do agente local.

## Configuração e hospedagem

`next.config.mjs`: trailing slash, imagens sem otimização do Next.js, ocultação de Powered By, adaptadores externos e cabeçalhos de proteção. `proxy.ts`: CSP com nonce, regras específicas para Meta e estilo inline permitido. `tsconfig.json`: strict, alias `@/*`, incremental e verificação das rotas geradas. `postcss.config.mjs`: Tailwind; a aparência é majoritariamente definida por CSS próprio.

O repositório suporta Hostinger Node.js com MySQL e Vercel com banco persistente. `vercel.json` executa npm ci e build. `build:hostinger` encadeia validação, migrations, seed e build; **não foi executado nesta auditoria**. O build normal gera os três clientes antes de compilar. Não foi comprovado qual banco está atualmente em produção, nem a topologia, quantidade de réplicas ou existência de worker permanente.

| Variável | Necessidade | Tratamento nesta auditoria |
| --- | --- | --- |
| `DATABASE_URL` | Seleciona MySQL, PostgreSQL ou arquivo SQLite; sem valor usa banco local | Apenas nomes e protocolos analisados; nenhum segredo consultado |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Primeiro administrador no setup de produção; senha mínima de 12 caracteres | Não executado; valores não lidos |
| `NODE_ENV` | Cookies seguros, CSP e validação do setup | Desenvolvimento ou production conforme processo |
| `VERCEL` | Impede SQLite em funções hospedadas | Injetada pelo provedor |
| `NEXT_RUNTIME` | Instrumentação somente em Node.js | Injetada pelo Next.js |
| `PORT` | Servidor estático legado; Next.js também aceita sua configuração de porta | Sem mudança |
| `NPM_CONFIG_INCLUDE` | Recomendado como dev no build Hostinger | Instrução operacional, não requisito do domínio |
| `TEST_POSTGRES_URL`, `TEST_MYSQL_URL` | Bancos remotos exclusivos de integração | Não utilizados |
| `NEXT_TELEMETRY_DISABLED` | Controle de telemetria do build | Definida como 1 no processo da auditoria |

`.env*`, bancos locais, credenciais locais, clientes gerados e resultados de teste são ignorados pelo Git, com exceção de `.env.example`. Não há chave secreta exigida pelo código para assinar sessões: o token aleatório possui digest persistido. O identificador do Meta Pixel é constante pública. Não foram encontradas Server Actions nem variáveis `NEXT_PUBLIC_*` no código inspecionado.

## Direção recomendada

Manter o monólito e o cálculo existente. Introduzir serviços de aplicação para orçamento, criação, política de atendimento, autorização e impressão. Rotas de e-commerce e painel devem chamar o mesmo núcleo, com identidades e permissões distintas. Separar layouts da loja e administração, paginação e contratos de resposta antes de ampliar o volume operacional. Um processo local Node.js fica responsável somente pela comunicação física com impressoras.
