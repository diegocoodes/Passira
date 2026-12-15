# Painel administrativo

Avaliação em 15/12/2026. A implementação foi inspecionada; não houve login, criação de sessão ou alteração operacional nesta etapa. A existência de testes não significa que eles tenham sido executados nesta auditoria.

## Classificação das funcionalidades

“Implementada e validada” indica somente a parcela coberta por verificação efetivamente executada. Para comportamento de tela ou persistência, a classificação permanece sem validação de execução. “Necessita refatoração” identifica uma implementação existente com limitação estrutural relevante.

| Funcionalidade | Classificação | Evidência e limite |
| --- | --- | --- |
| Dashboard | Necessita refatoração | `server/admin-service.ts:dashboard`, `components/admin-panel.tsx`. Indicadores, ranking e listas existem, mas carregam todas as linhas e misturam consultas operacionais e financeiras |
| Login e sessão administrativos | Implementada, mas ainda não validada | `app/admin/page.tsx`, `app/admin/entrar/page.tsx`, `api/admin/login/route.ts`, `server/auth.ts`. Página protegida e digest persistido; integração não executada |
| Hash de senhas e controle de origem | Implementada e validada | `server/passwords.ts`, `server/http.ts`, `tests/security.test.ts`. Testes de funções aprovados; não comprova cookies e proxy na hospedagem |
| Cadastro e edição de produtos | Implementada, mas ainda não validada | `admin-product-form.tsx`, `admin-service.ts:saveProduct`, `api/admin/products/**`. Variantes, foto, descrição, disponibilidade, categoria e custos |
| Exclusão de produtos | Implementada, mas ainda não validada | `api/admin/products/[id]/route.ts:DELETE`, `catalog.ts`. Usa deletedAt e snapshots históricos; teste de persistência existente não executado |
| Categorias | Parcialmente implementada | Seleção e filtro em `admin-product-form.tsx` e `admin-panel.tsx`; persistência em Category. Não há CRUD administrativo de categorias |
| Adicionais e complementos | Parcialmente implementada | `admin-product-form.tsx` associa grupos; `admin-settings.tsx` altera custos; definições de grupos/adicionais em CatalogSetting. Sem CRUD de nomes, preços de venda, limites e opções |
| Disponibilidade dos produtos | Implementada, mas ainda não validada | `saveProduct` e `lib/menu.ts:availability`. enabled, blocked, disponibilidade por modalidade e horários. Formulário não edita grade de horários |
| Lista de pedidos ativos | Implementada, mas ainda não validada | `admin-panel.tsx`, `dashboard`. Inclui dias anteriores, abre detalhes e oferece transições |
| Kanban | Não implementada | Aba pedidos é uma coleção de details/summary; não há colunas por status ou modo alternável |
| Histórico de pedidos | Parcialmente implementada | Filtro por data de criação ou conclusão no dashboard; sem paginação, pesquisa por número, intervalo dedicado ou tela histórica independente |
| Alteração de status | Implementada, mas ainda não validada | `api/admin/orders/[id]/route.ts`, `order-service.ts:changeStatus`, `lib/order-status.ts`. Controle otimista e transação; persistência não testada nesta etapa |
| Histórico de alterações de cada pedido | Parcialmente implementada | `OrderEvent` registra status e data; `SystemLog` guarda ator nas alterações. O card administrativo não exibe uma linha do tempo de auditoria completa |
| Atualização automática | Implementada, mas ainda não validada | `admin-panel.tsx:useEffect` consulta dashboard a cada 15 s; não há push ou controle de sobreposição de requisições |
| Avisos sonoros e visuais | Parcialmente implementada | `use-order-alerts.ts`: novo received, Web Audio após clique e erro amigável. `newlyReceived` passou em teste unitário; som real, múltiplas abas e retomada não validados |
| Cronômetro | Não implementada | Existe data/hora de criação em `OrderCard`, sem contador de espera/preparo ou SLA |
| Impressão de comanda | Parcialmente implementada | `lib/print-order.ts`, botão em `OrderCard`. Impressão manual no navegador com área de 72 mm; texto coberto por teste aprovado. Sem agente, fila ou confirmação física |
| Configuração de entrega | Parcialmente implementada | `admin-settings.tsx`, `api/admin/settings/route.ts`. Regiões, múltiplos bairros e taxa null/zero/positiva; sem pedido mínimo, prazo ou limite de gratuidade |
| Troca de senha | Implementada, mas ainda não validada | `api/admin/password/route.ts`, `AdminSettings`. Exige senha atual e encerra todas as sessões do Admin |
| Conteúdo da loja | Implementada, mas ainda não validada | `admin-content.tsx`, `server/storefront-content.ts`, `api/admin/content/route.ts`. Textos, imagens e produtos em destaque |
| Clientes no painel | Não implementada | CustomerAccount atende conta do e-commerce; sem tela administrativa de consulta/cadastro de clientes e endereços |
| Horários editáveis | Não implementada | `src/data/store.json` e `lib/menu.ts:storeOpen` contêm funcionamento estático; nenhuma API/aba de grade |
| Separador | Não implementada | Nenhuma regra encontrada na busca textual de código, scripts e testes por separador/Separator |
| Aceitação automática e limite de capacidade | Não implementada | `createOrder` sempre inicia received. Aceite atual depende de PATCH administrativo |
| Pausa de novos pedidos | Não implementada | A condição de abertura é baseada na grade estática; sem pausa persistida |
| Pedidos manuais | Não implementada | POST `/api/orders/` exige cliente autenticado; não existe POST administrativo |
| Funcionários e papéis | Não implementada | `Admin` e `Session` sem Role ou Permission. Todos os administradores compartilham o mesmo acesso |
| Logs e CSV | Implementada, mas ainda não validada | `admin-logs.tsx`, `logs-query.ts`, `api/admin/logs/route.ts`. Filtros, 50 linhas por página e CSV até 5.000. Sanitização e CSV passaram em testes de funções |
| Despesas e custos | Implementada, mas ainda não validada | `api/admin/expenses/route.ts`, `dashboard`, `AdminSettings`. Módulo existente deve ser preservado e não ampliado nesta entrega |
| Responsividade e organização visual | Parcialmente implementada | `app/admin.css`, `admin-logs.css`: sidebar, navegação horizontal móvel, formulários adaptativos e cards. Somente inspeção estática nesta auditoria |

## Navegação e operação durante picos

Sete abas locais no mesmo componente: visão geral, pedidos, produtos, despesas, conteúdo, configurações e registros. A navegação usa estado React, não rotas por módulo. Recarregar a página retorna à visão geral. O painel carrega catálogo e dashboard no início, mesmo para tarefas sem relação com os dois, e continua buscando o dashboard na aba registros.

`AdminPanel.run` usa busy global. Uma mutação desabilita ações de status de todos os pedidos. O polling pode sobrepor requisições se a resposta levar mais de 15 segundos; respostas de uma leitura iniciada antes da mudança podem substituir dados mais recentes. O backend reduz o risco de status perdido com expected, mas a tela ainda pode aparentar regressão.

Pedidos usam detalhes recolhidos, exigindo abrir cada card para ver itens, observações, pagamento e ações. Não há cronômetro, ordenação por urgência, teclado para operação, tela focada da cozinha ou indicação persistente da última sincronização. Essas lacunas prejudicam a leitura rápida durante picos, embora não tenham sido medidas em operação real.

## Recomendações para a primeira entrega

Separar central de pedidos de relatório e catálogo, criar módulos com rotas próprias, conservar a identidade visual e fornecer filtros persistidos na URL. A central deve ter lista e Kanban com os mesmos comandos autorizados, filas por etapa, tempo visível e indicação de conexão. Oferecer botões acessíveis mesmo se arrastar cards for adicionado.

Priorizar autorização no servidor e paginação antes de habilitar contas de cozinha e atendentes. O histórico do pedido deve reunir evento, data, responsável e motivo sem mostrar PII desnecessária a todos os papéis. Despesas, lucro estimado e conteúdo editorial continuam preservados, sem ampliar o escopo financeiro.
