# Qualidade do código

Diagnóstico por leitura estática e verificações locais em 15/12/2026. Prioridade considera o impacto operacional previsto, não uma exploração comprovada. Não foi identificado problema crítico confirmado nesta inspeção. Nenhuma correção foi implementada.

## Registro de problemas

| ID | Prioridade | Arquivos | Descrição e evidência | Impacto | Correção recomendada |
| --- | --- | --- | --- | --- | --- |
| Q01 | Alta | `server/admin-service.ts:dashboard` | Três consultas trazem pedidos do relatório e todos os ativos com itens e eventos; não há take/cursor. Ativos do dia podem aparecer nos dois resultados | Memória, rede, processamento e banco crescem com volume; todos os painéis repetem a leitura a cada 15 s | Separar resumo agregado de listagem; paginação e filtros no servidor; selecionar campos mínimos |
| Q02 | Alta | `app/layout.tsx`, `server/catalog.ts`, `app/produto/[id]/page.tsx` | Catálogo e sessão são carregados no layout de todas as páginas. Produto repete getCatalog no metadata e conteúdo. getCatalog faz quatro consultas sem cache explícito | Dependência do catálogo para login administrativo e páginas de recuperação; consultas redundantes e falha ampla em indisponibilidade | Layouts próprios, deduplicação por requisição, cache com revisão/invalidação compatível com Next.js instalado |
| Q03 | Alta | `lib/cart.ts:32`, `components/cart.tsx:174` | Rascunho completo de cliente persistido em localStorage e payload da tentativa em sessionStorage | Retenção local de CPF, contato e endereço, especialmente em dispositivo compartilhado | Minimizar persistência, prazo e limpeza explícita; preservar somente carrinho/favoritos quando possível |
| Q04 | Média | `components/admin-panel.tsx` | Cerca de 19 KB em 69 linhas; reúne navegação, indicadores, relatórios, produtos, despesas e pedidos; linhas extensas | Revisão difícil, acoplamento e regressões em módulos diferentes | Extrair módulos, hooks e componentes; rotas administrativas dedicadas; formatação legível |
| Q05 | Média | `components/cart.tsx` | Cerca de 26 KB em 228 linhas; agrega carrinho, CEP, conta, perfil, idempotência, WhatsApp, recibo e telemetria | Efeitos e estados difíceis de testar, risco de divergência entre canais | Separar serviço cliente de envio, hook de CEP, etapas e recibo; reaproveitar domínio puro |
| Q06 | Média | `components/admin-panel.tsx`, `menu-provider.tsx`, `order-tracker.tsx` | setInterval inicia novas consultas sem trava de execução e sem revisão de resposta. AbortController cancela na desmontagem, mas não ordena resultados concorrentes | Resposta antiga pode atualizar tela após uma ação mais recente; carga redundante | Polling encadeado, versão/cursor, trava ou número de geração; backoff e suspensão quando aba estiver oculta |
| Q07 | Média | `components/menu-provider.tsx`, `account-provider.tsx`, `app/layout.tsx` | Reconsulta imediata após SSR, catálogo em administração, JSON.stringify integral para comparação; recriação de contexto de conta | Trabalho redundante e renderizações de consumidores; não foi medido profiling | Contrato com revisão do catálogo, reduzir escopo dos providers e memoizar conforme medições |
| Q08 | Média | `server/catalog.ts`, `order-service.ts:presentOrder`, `server/db.ts` | Casts `as unknown as` em JSON e clientes de conectores diferentes | Dados antigos inválidos escapam da tipagem; mudança de conector pode parecer segura sem ser validada | Validar JSON na fronteira, schemas versionados e testes de contrato nos três conectores |
| Q09 | Média | `prisma/schema.prisma`, migrations | Índices de completedAt e relações quentes não são declarados explicitamente em todos os conectores | Scans e joins mais caros em ranking, relatório e timeline | Medir planos e adicionar índices úteis, conferindo índices implícitos do MySQL |
| Q10 | Média | `server/admin-service.ts:dashboard`, `order-service.ts:changeStatus` | Cancelados do relatório são filtrados no conjunto criado ou concluído na data; não existe cancelledAt | Cancelamento de pedido antigo não aparece como cancelamento do dia em que ocorreu | Definir métrica por evento ou adicionar timestamp com backfill somente de eventos verificáveis |
| Q11 | Média | `api/admin/settings/route.ts`, `lib/menu.ts:getDeliveryFee` | IDs/regiões e bairros normalizados podem repetir; primeira correspondência vence | Configuração ambígua da taxa; alteração integral de JSON pode sobrescrever outra edição | Unicidade de bairro por cidade, versão de configuração e retorno de conflito |
| Q12 | Média | `api/admin/settings/route.ts`, `expenses/route.ts`, `products/[id]/route.ts` | Regras e transações persistem em handlers, ao lado de serviços centralizados | Novos canais podem repetir regras ou esquecer auditoria | Serviços de aplicação com autorização e transação explícitas |
| Q13 | Média | `lib/menu.ts:storeOpen`, `inSchedule`, `data/store.json`, `components/cart.tsx:validate` | Horários estáticos; comparação supõe turno dentro do mesmo dia; mensagem menciona 10h às 23h15 diretamente | Mudança de funcionamento exige deploy; virada de dia futura e mensagem podem divergir | Política central com timezone, intervalos, exceções, pausa e textos derivados da configuração |
| Q14 | Média | `server/auth.ts:rateLimit`, `prisma/schema.prisma` | Expiração é renovada por chave acessada; não há rotina encontrada para excluir RateLimit antigos ou expirar sessões em lote | Crescimento de tabelas e manutenção com volume | Política de retenção e limpeza paginada, índice de expiração, métricas |
| Q15 | Média | `components/use-order-alerts.ts` | Só novos received geram aviso; primeira leitura apenas inicializa conhecidos; set de IDs cresce durante a sessão | Pedidos aceitos rapidamente ou após suspensão podem não gerar alerta esperado | Cursor de eventos e deduplicação limitada; tratar primeira carga e reconexão explicitamente |
| Q16 | Baixa | `scripts/serve.mjs`, `README.md` | Servidor legado serve out, mas build atual é dinâmico; README contém frase antiga sobre rastreio apenas privado e depois documenta consulta pública por número | Orientação ambígua para manutenção e hospedagem | Identificar legado e harmonizar documentação quando sua edição for autorizada |
| Q17 | Média | `package.json`, `tests/` | Sem script/configuração ESLint identificados e sem métrica de cobertura. Integração e navegador existem, mas não rodaram nesta auditoria | Convenções e código sem uso não têm verificação padronizada; regressões por conector não comprovadas | Planejar lint compatível com versão instalada, cobertura útil por domínio e CI; não instalar agora |

Os tamanhos e linhas são fotografias da base auditada. A revisão 21st pulou seis linhas extensas de AdminPanel, demonstrando também uma limitação concreta de análise automatizada nesse formato.

## Tipagem, duplicação e tratamento de falhas

TypeScript strict está habilitado e o typecheck passou. A busca por `any` não identificou uso explícito do tipo any no código da aplicação; a ocorrência `AbortSignal.any` é uma API, não flexibilização de tipagem. O problema observado é a confiança em casts de JSON, não uso excessivo de any.

O cálculo do cardápio já é compartilhado entre servidor e cliente, uma boa base. Há duplicação de validação de contato entre `lib/orders.ts:validateCustomer` e os schemas de `customer-auth.ts`, além de listas de status no tipo, Zod, logs e máquina de estados. Centralizar contratos evita divergência sem remover validação do servidor.

`api()` trata HttpError, ZodError e falhas internas, retornando mensagem genérica com requestId. Consulta de CEP e impressão possuem fallback. Existem catches vazios em atualização de catálogo/sessão/destaques e janela WhatsApp; alguns são decisões de experiência degradada, mas precisam de indicador de obsolescência no painel. Não se concluiu que todas as funções estejam sem tratamento de erro.

Não houve varredura semântica de exports ou bundler para comprovar código morto. `serve.mjs` tem uso legado identificável, enquanto variáveis `_products`, `_prices`, `_categories` participam de exclusão intencional de propriedades. Não classificá-las automaticamente como lixo.

## Dependências e performance

Drivers dos três bancos e seus adaptadores têm uso explícito em `db.ts`, geração e testes. Não recomendar remoção antes de decidir a matriz de suporte. Tailwind/PostCSS são configurados; a predominância de CSS próprio não basta para declará-los desnecessários. Lucide, Zustand, Zod, dotenv e tsx têm referências diretas.

`npm audit --audit-level=low --json` retornou **zero vulnerabilidades** nesta execução. Isso verifica avisos conhecidos do registro naquele momento, não a correção do código ou a preparação da hospedagem.

`images.unoptimized` e uso de img com imagens próprias evitam custo de transformação, mas exigem medir payload e LCP. Há lazy loading em cards e prioridades em fotos do produto. Não foram medidos Core Web Vitals, memória, RPS, tempo de consulta ou latência real; os problemas de performance acima são riscos fundamentados na estrutura das consultas, sem números inventados.

## Testes executados e não executados

| Verificação | Resultado | Classificação |
| --- | --- | --- |
| `npm.cmd run typecheck -- --incremental false` | Exit 0, sem diagnósticos | Aprovada |
| `node --import tsx --test tests/account-checkout.test.ts tests/database-health.test.ts tests/experience.test.ts tests/menu.test.ts tests/meta-events.test.ts tests/order-experience.test.ts tests/security.test.ts tests/system-logs.test.ts` | 35 aprovados, zero falhas ou skips | Aprovada, funções sem persistência |
| `node node_modules/next/dist/bin/next build --webpack` | Exit 0; compilação, TypeScript, geração e traces concluídos | Aprovada, sem passo de geração Prisma do script npm |
| `npm.cmd audit --audit-level=low --json` | Exit 0, zero alertas | Aprovada na data da consulta |
| `npm.cmd ls --depth=0` | Exit 0, versões diretas instaladas conferidas com o lockfile | Aprovada, sem instalação |
| ESLint | Não há script/configuração identificado nem execução | Ferramenta ausente, sem instalação |
| `npm test`, `npm run test:system` | Não executados | Incluem system.test.ts que aplica SQL de migrations, cria dados e pode usar bancos remotos de teste |
| `npm run test:e2e` | Não executado | webServer aplica migrations e seed; cenários alteram dados |
| `npm run build` completo | Não executado | Prefixo generate-prisma escreve schemas derivados; foi usado somente o compilador para respeitar escopo |
| `build:hostinger`, db:prepare e equivalentes | Não executados | Alteram banco e criam administrador |
| Integração MySQL/PostgreSQL, carga, hardware, acessibilidade assistiva | Não executados | Dependem de ambiente, autorização de dados e/ou dispositivos |

No build foi definida uma URL PostgreSQL fictícia para `127.0.0.1:1`, evitando conexão com banco operacional, e `NEXT_TELEMETRY_DISABLED=1`. A compilação não comprova conexão ou schema aplicado. O Next.js atualizou automaticamente `next-env.d.ts`; esse efeito foi revertido para o conteúdo exato do Git. Nenhum arquivo de aplicação integra a entrega.

Aviso do build: package-lock.json de uma pasta acima foi ignorado por estar fora do repositório. Não impediu a compilação. Houve dificuldades de sintaxe/encoding em comandos de inspeção PowerShell, corrigidas na leitura; não são falhas da aplicação. Não houve falha preexistente reproduzida nas verificações de aplicação executadas. Resultados históricos de docs/SEGURANCA.md não foram contabilizados como resultados desta sessão.
