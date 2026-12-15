# Painel administrativo

## Estrutura da etapa 04

O layout administrativo autentica a sessão existente e monta AdminShell. A loja pública continua com seus próprios providers. A navegação central fica em `src/lib/admin-navigation.ts`: cada entrada exige uma permissão e corresponde a um módulo implementado. Módulos futuros entram nesse registro quando estiverem funcionais, sem páginas demonstrativas.

O menu fica fixo em desktop, permite recolhimento e guarda somente essa preferência visual no navegador. Abaixo de 900 px abre em diálogo com Escape, contenção de foco nativa e devolução do foco ao botão de abertura. Há atalho para pular ao conteúdo. O cabeçalho mostra estabelecimento, página, identidade e perfil, menu da conta e logout.

O indicador de conexão consulta `/api/admin/session/` a cada 30 segundos. Falhas indicam ausência de comunicação com o servidor e provocam reconexão com backoff. Ele não representa disponibilidade de impressora ou status comercial da loja. Esses serviços entram nas etapas correspondentes.

## Módulos e consultas

| Página | Consulta e carregamento |
| --- | --- |
| Dashboard | `/api/admin/overview`, agregações por data no banco, sem catálogo ou pedidos completos |
| Central de pedidos | 20 registros por página para a administração; projeção limitada para outros perfis |
| Histórico | Data e paginação; cozinha permanece restrita à própria fila |
| Produtos | 20 registros por página, pesquisa e categoria; catálogo de edição carregado somente ao abrir formulário |
| Despesas | 20 registros por página e soma independente no banco |
| Custos e relatórios | Relatório existente e formulário de custos, restritos à permissão financeira |
| Estabelecimento | Formulário existente de conteúdo, carregado ao entrar no módulo |
| Taxas de entrega | Editor legado preservado até a integração de DeliveryZone na etapa 05 |
| Funcionários, conta e registros | Serviços e permissões existentes preservados |

As consultas ficam em `src/server/admin-queries.ts`; mutações verificam permissão novamente na transação. O endpoint legado de dashboard usa as mesmas consultas e limita suas listas. Gerentes recebem indicadores operacionais sem custos ou lucro. A cozinha não seleciona dados pessoais ou financeiros.

`useAdminResource` cancela a consulta anterior, limita o tempo de espera, evita sobreposição e aplica backoff. As páginas solicitam apenas seu módulo. O aviso global de pedidos consulta somente identificador e estado dos últimos pedidos ativos, sem produtos, cliente ou histórico completo. A central incremental da etapa 07 substituirá essa estratégia inicial.

## Componentes

`src/components/admin/ui.tsx` reúne DataTable, Modal, Drawer, ConfirmationDialog, EmptyState, LoadingState, SearchInput, Pagination, StatusIndicator, Notification e PageHeader. O diálogo compartilha o componente existente. Os formulários de produto, conteúdo e custos foram reaproveitados. Não foi adicionada dependência.

Os tokens Passira, as fontes Barlow Condensed e Source Sans 3 e os ícones Lucide foram preservados. As tabelas viram registros verticais em telas menores. Navegação e controles têm estados de foco e nomes acessíveis.

## Referências funcionais

A separação entre operação, cardápio e configurações considera a organização de ferramentas do [iFood](https://parceiros.ifood.com.br/restaurante/como-funciona/ferramentas) e do [Consumer](https://www.consumer.com.br/sistema-pedidos-delivery). O acompanhamento por estados e a leitura rápida de pedidos consideram a [central Saipos](https://saipos.com/sistema/restaurante/central-de-pedidos-para-restaurante) e a [expedição Linx](https://cliente.linx.com.br/artigo/Linx-Menew---Expedi%C3%A7%C3%A3o---Como-gerenciar-os-pedidos-do-delivery-na-tela-de-expedi%C3%A7%C3%A3o). O cardápio editável foi confrontado com a apresentação funcional do [Anota AI](https://anota.ai/home/funcionalidade/cardapio-digital-online/). Não foram incorporadas funções comerciais externas a este escopo.

A estrutura de sidebar recolhível foi consultada no [DashboardShell da 21st](https://21st.dev/@isaiahbjork/components/app-dashboard-shell), mantendo componentes nativos e a identidade Passira. Nenhum dado demonstrativo da referência foi utilizado.

## Validação

Os resultados executados e as correções desta etapa ficam em IMPLEMENTATION_PROGRESS.md. Evidências de navegador são geradas em `test-results`, fora do Git. Elas não constituem homologação no restaurante, validação de impressora física ou execução em PostgreSQL/MySQL.

## Arquivos da etapa

- `IMPLEMENTATION_PROGRESS.md`
- `docs/ADMIN-PANEL.md`
- `src/app/admin-shell.css`
- `src/app/admin/[module]/page.tsx`
- `src/app/admin/layout.tsx`
- `src/app/admin/page.tsx`
- `src/app/api/admin/expenses/route.ts`
- `src/app/api/admin/login/route.ts`
- `src/app/api/admin/order-signals/route.ts`
- `src/app/api/admin/orders/route.ts`
- `src/app/api/admin/overview/route.ts`
- `src/app/api/admin/products/route.ts`
- `src/app/api/admin/settings/route.ts`
- `src/app/layout.tsx`
- `src/components/admin-panel.tsx`
- `src/components/admin-product-form.tsx`
- `src/components/admin-settings.tsx`
- `src/components/admin/account-page.tsx`
- `src/components/admin/admin-shell.tsx`
- `src/components/admin/catalog-module.tsx`
- `src/components/admin/employees-page.tsx`
- `src/components/admin/expenses-page.tsx`
- `src/components/admin/order-card.tsx`
- `src/components/admin/orders-page.tsx`
- `src/components/admin/overview-page.tsx`
- `src/components/admin/products-page.tsx`
- `src/components/admin/staff-home.tsx`
- `src/components/admin/ui.tsx`
- `src/components/admin/use-admin-resource.ts`
- `src/components/dialog.tsx`
- `src/components/use-order-alerts.ts`
- `src/data/types.ts`
- `src/lib/admin-navigation.ts`
- `src/lib/admin.ts`
- `src/server/admin-queries.ts`
- `src/server/admin-service.ts`
- `src/server/manual-print.ts`
- `src/server/order-service.ts`
- `src/server/staff-orders.ts`
- `tests/browser/admin-logs.spec.ts`
- `tests/browser/admin-order.spec.ts`
- `tests/browser/admin-shell.spec.ts`
- `tests/browser/content.spec.ts`
- `tests/browser/employees.spec.ts`
- `tests/browser/security.spec.ts`
- `tests/employees.test.ts`

## Aceitação, pausas e criação manual

As páginas /admin/automacao/, /admin/pausas/ e /admin/novo-pedido/ foram adicionadas nas etapas 08 a 10, com navegação por permissão e serviços protegidos no servidor. O cabeçalho operacional permite pausar e retomar o atendimento. Regras, valores e limitações estão em [Aceitação, pausas e pedidos manuais](AUTOMATION-PAUSES-MANUAL-ORDERS.md).
