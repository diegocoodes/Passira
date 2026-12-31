# Isolamento operacional dos pedidos de homologação

Branch: `fix/cw-homologation-operational-isolation`. Base publicada auditada: `d0dcfa6`. Correção preparada para revisão, **sem deploy**.

## Causa raiz

O dashboard possui duas famílias de consultas. A correção anterior isolou o relatório por período em `reporting-sql.ts`, mas não o dashboard principal de `OverviewPage`, que consulta `/api/admin/overview/` e executa `readOverview()` em `admin-queries.ts`. Também existe o agregador legado `dashboard()` em `/api/admin/dashboard/`, que reutiliza `readOverview()` e `listLegacyOrders()`.

As contagens de recebidos/ativos e os agregados de registrados/a receber de `readOverview()` não filtravam source. Dois pedidos CW_HOMOLOGATION aceitos, PENDING, com total 1350 cada produzem exatamente 2 recebidos, 2 ativos e 2700 centavos registrados/a receber. O mesmo conjunto de consultas alimenta faturamento, entrega, custos, custos ausentes, lucro e ranking de itens concluídos. O problema não é cache nem preço do catálogo.

Lacunas adicionais: listas legadas, central/cozinha e ranking público não excluíam a origem; o relatório por período e histórico permitiam selecionar explicitamente a origem de teste, sobrepondo a exclusão padrão. Os dados estavam corretamente separados por origem no serviço de criação, mas nem todos os consumidores respeitavam essa separação.

## Correção por consumidor

| Consumidor | Correção |
| --- | --- |
| Dashboard principal, overview e dashboard legado | Escopo obrigatório em recebidos, concluídos, cancelados, ativos e listas |
| Registrados, recebimentos e a receber | Mesmo escopo em todos os agregados financeiros |
| Faturamento, custos e lucro estimado | Somente itens de pedidos operacionais entram em vendas, custo e custos ausentes; despesas reais são preservadas |
| Mais vendidos, categorias e destaques públicos | Filtro no pedido relacionado antes de agrupar, somar e ordenar |
| Relatórios por período | SQL e Prisma sempre combinam exclusão com filtros; source explícito não pode sobrescrever o escopo |
| Histórico operacional, detalhe e CSV | Exclusão em IDs, contagens, paginação, detalhe e exportação; filtro de origem de teste rejeitado |
| Central e cozinha | Escopo aplicado também em lookup por ID e junto aos demais filtros |
| Recebimento e mudança de status operacionais | IDs de homologação não podem ser manipulados pelos endpoints comuns |
| Histórico da conta de cliente | Mesma separação sem ocultar compras reais |
| Homologação | Consulta dedicada mantida; eventos locais e dados completos das tentativas passam a integrar seu histórico |
| Capacidade de atendimento | Filtro existente reutiliza a política central; testes não consomem vagas |
| Impressão | Bloqueio manual por origem antes da leitura operacional; criação de homologação permanece sem jobs, mesmo com flag de impressão ativa no fixture isolado |

A política está centralizada em `src/lib/order-scope.ts`. Não depende dos números 16/17, nome do cliente, observação, valor ou ambiente da conexão. UNKNOWN, WEBSITE, WHATSAPP, PHONE, COUNTER e OTHER continuam operacionais. A lista CW_HOMOLOGATION permanece no contrato de persistência e no serviço de homologação; sai apenas dos seletores operacionais.

O rastreamento público por número continua exibindo somente estados, como antes, e não gera indicadores financeiros. O monitoramento técnico da integração permanece disponível para diagnóstico; não alimenta os agregados comerciais. A seção de homologação preserva seus registros, eventos, motivos e tentativas sem transformá-los em vendas.

## Impressão automática e trabalhos locais

Na versão publicada auditada não há produtor/worker de impressão automática conectado aos fluxos de pedidos. Há um módulo de impressão em desenvolvimento, não versionado, na pasta original Passira. Esse trabalho foi lido para auditoria e **não foi incorporado, sobrescrito ou alterado** nesta branch.

Nos fluxos publicados, a criação de homologação não chama aceitação nem impressão automática. A regressão ativa automaticPrintingEnabled somente num banco descartável e confirma zero PrintJob e zero transmissão. As mudanças de status comuns agora recusam a origem de teste antes de qualquer processamento operacional; a impressão manual também recusa o pedido. Quando o módulo futuro for integrado, seu produtor e worker deverão preservar a mesma política antes de gerar/reclamar jobs. Nenhuma impressora foi ativada ou usada.

## Evidências de regressão

`tests/cw-operational-isolation.test.ts` usa um banco/schema novo e descartável. Os IDs 16/17 são fixtures sintéticos nesse banco, não leituras ou alterações dos pedidos publicados.

1. Reproduz a soma sem escopo: duas linhas, 2700 centavos. Os serviços corrigidos retornam zero para esse conjunto.
2. Insere também vendas reais e confere valores exatos: registrados 2400, confirmados 1200, a receber 1200, faturamento 1000, entrega 200, custo 200, despesa 100 e lucro 700. Testes concluídos/pagos e com custos ausentes não contaminam esses números.
3. Valida todas as origens reais, inclusive pedidos cuja observação contém texto de homologação e conclusão em data diferente da criação.
4. Confere central/cozinha, acesso direto por ID e tentativas de sobrescrever a origem.
5. Confere relatório por período, histórico, detalhe, CSV e paginação com muitos testes intercalados.
6. Confirma bloqueio de status, pagamento e impressão dos fixtures, preservando operações reais.
7. Compara snapshots antes/depois: pedidos 16/17, itens, eventos, vínculos e tentativas permanecem idênticos.
8. Confirma a presença dos dois IDs no histórico dedicado de homologação, com eventos e tentativas completos.
9. Confere histórico de conta e capacidade de atendimento sem perder pedidos reais.

Resultado local: 10 regressões novas aprovadas; suíte completa com 217 testes aprovados, zero falhas; 27 testes de homologação repetidos após ampliar a proteção de impressão, aprovados. TypeScript, três schemas Prisma, geração dos clientes e build Next.js aprovados. Playwright: três fluxos existentes e um fluxo de homologação aprovados. Este último agora cria um teste pelo backend, verifica os cartões reais do dashboard em zero e confirma a preservação do histórico dedicado. A transmissão do provider é uma simulação interceptada, não uma chamada externa.

O workflow Quality executa também as regressões novas em PostgreSQL, MySQL e MariaDB descartáveis. Os resultados remotos ficam nos [checks desta branch](https://github.com/diegocoodes/Passira/actions?query=branch%3Afix%2Fcw-homologation-operational-isolation) e na PR de revisão. Não confundir aprovação local ou CI com validação já publicada.

## Preservação e implantação futura

Nenhuma migration ou dependência nova. Nenhum arquivo de ambiente, token, credencial, produto ou vínculo foi alterado. Não foram executadas consultas SQL nem mutações autenticadas no banco principal. Os pedidos publicados 16 e 17 não foram excluídos, cancelados ou enviados. Não há migração de dados para aplicar: a correção atua nas leituras e nas portas de entrada operacionais.

O MCP confirmou main publicada em d0dcfa6 e subdomínio Sandbox em ac1f001. Auto deploy usa somente main e sandbox; push desta branch de correção não publica o site.

Após revisão e autorização separada: integrar apenas esta correção, acompanhar o deploy, validar a origem dos pedidos 16/17 pela sessão administrativa e conferir os indicadores. Se os dois testes forem os únicos pedidos no recorte, recebidos/ativos/registrados/a receber devem ser zero; pedidos e despesas reais continuam compondo seus indicadores. Confirmar também os dois registros na seção Homologação. Não apagar nem cancelar registros para corrigir os totais. Em regressão, reverter somente o código, sem restaurar ou alterar dados.
