# Plano técnico da primeira entrega

Proposta em 15/12/2026, baseada no código auditado. Todos os arquivos, APIs e campos descritos como novos são planejamento. Nenhum deles foi implementado nesta etapa. A etapa 02 exige uma nova solicitação de execução.

## Princípios e dependências

Manter Next.js, TypeScript, Prisma, catálogo e cálculo de preços atuais. Concentrar regras em serviços no servidor, contratos Zod compartilhados e funções puras. Preservar Order, OrderItem, OrderEvent, Admin, Session, CustomerAccount e SystemLog. Detalhes de evolução e migrations estão em [DATABASE_ANALYSIS.md](DATABASE_ANALYSIS.md).

Pedidos de todos os canais usam orçamento e persistência comuns, com origem e ator definidos no servidor. A API pública continua exigindo cliente; a API administrativa exige permissão e aceita cliente operacional sem conta. Não duplicar validações de preço no novo formulário.

Não adicionar broker, servidor WebSocket, biblioteca de Kanban ou kit visual por padrão. Polling limitado com cursor e revisão basta como primeira estratégia. Instalações futuras precisam demonstrar necessidade; nenhuma dependência foi instalada nesta auditoria.

Estimativas abaixo representam esforço aproximado de um profissional familiarizado com a base, incluindo implementação e testes do módulo, sem espera pelo restaurante, aquisição de equipamento ou homologação externa. Têm incerteza elevada por falta de hardware e regras comerciais. Não são um orçamento ou prazo contratado.

| Módulo | Complexidade | Esforço inicial | Dependências principais |
| --- | --- | --- | --- |
| A. Central de pedidos | Alta | 6 a 9 dias úteis | RBAC, consultas paginadas, eventos |
| B. Aceitação automática | Alta | 4 a 7 dias úteis | Horários, pausas, pagamento operacional, concorrência |
| C. Pedidos manuais | Alta | 6 a 10 dias úteis | Cliente operacional, RBAC, orçamento, entrega e horários |
| D. Impressão automática e agente | Muito alta | 10 a 18 dias úteis | Eventos, fila, RBAC de reimpressão e hardware |
| E. Taxas de entrega | Média | 4 a 6 dias úteis | Zonas e orçamento comum |
| F. Horários e separador | Média a alta | 4 a 7 dias úteis | Política comercial de corte e virada de dia |
| G. Funcionários e permissões | Alta | 5 a 8 dias úteis | Migrations aditivas e sessão atual |
| H. Dashboard operacional | Média a alta | 4 a 7 dias úteis | Eventos, origem, timestamps e índices |

Faixa somada dos módulos: **43 a 72 dias úteis de esforço**, antes de contingência e homologação integrada. Há tarefas compartilhadas entre módulos; reestimar depois da definição do modelo e da prova de impressão, evitando contabilizá-las duas vezes. Migrations estruturais, preparação de ambiente e validação final também devem constar do plano da etapa executável.

## A. Central de pedidos

**Já existe:** lista de ativos e por dia, status com expected, polling de 15 segundos, som opt-in e eventos. **Reaproveitar:** `OrderCard`, `nextStatuses`, `changeStatus`, `useOrderAlerts`, `OrderEvent` e a identidade visual.

**Desenvolver:** página exclusiva de central com modos Kanban/lista, filtros por etapa/modalidade/origem/período/número, paginação da lista e limites por coluna. Exibir idade e tempo na etapa, conexão, última atualização, linha do tempo com ator/motivo e ações permitidas. Preservar posição e foco após sincronizar. Listagem operacional deve usar projeções por papel e não trazer todo o relatório financeiro.

**Arquivos existentes a alterar:** `components/admin-panel.tsx`, `server/admin-service.ts`, `server/order-service.ts`, `lib/order-status.ts`, `data/types.ts`, `components/use-order-alerts.ts`, `app/admin.css`, `api/admin/orders/[id]/route.ts` e navegação administrativa.

**Novos arquivos propostos:** `app/admin/pedidos/page.tsx`, `components/admin/orders/order-center.tsx`, `order-list.tsx`, `order-kanban.tsx`, `order-timeline.tsx`, `use-order-stream.ts`, `server/orders/query.ts`, `server/orders/contracts.ts`, `api/admin/orders/route.ts` e `api/admin/orders/[id]/history/route.ts`. Extrair layouts administrativos respeitando as convenções locais do Next.js antes de escrever código.

**Prisma:** ampliar OrderEvent com ator, origem, motivo e versão; Order com version e timestamps; índices de consulta. Não criar OrderStatusHistory paralelo.

**APIs:** GET `/api/admin/orders/` com filtros e cursor; GET `/api/admin/orders/[id]/history/`; manter PATCH de status com controle otimista e autorização por transição. GET incremental pode usar versão/cursor composto com ordenação estável. Registros que deixam o filtro precisam gerar remoção/reconciliação na tela. Não depender apenas de updatedAt com igualdade de milissegundos.

**Dependências:** nenhuma nova obrigatória. Usar CSS grid e botões; eventual drag and drop só após validar teclado/toque e necessidade. **Complexidade:** alta, 6 a 9 dias.

**Aceitação:** lista e Kanban mostram os mesmos pedidos autorizados; um pedido novo aparece em até um ciclo de 15 s com rede normal; alerta deduplicado em transições rápidas; conflitos retornam 409 com reconciliação; filtros e foco sobrevivem à atualização; indicador de conexão atrasada; cronômetro não dispara consulta por pedido; fluxo de cozinha funciona sem CPF/endereço; cancelamento registra motivo conforme política.

**Testes:** filtros e cursores com empates; transições por modalidade/papel; duas ações simultâneas; rede lenta e respostas fora de ordem; suspensão/retomada; primeiro lote e múltiplas abas para som; teclado e toque nos cinco viewports solicitados. Medir consultas com volume representativo.

## B. Aceitação automática e controle de entrada

**Já existe:** criação received e aceitação manual transacional. **Reaproveitar:** máquina de estados, requestKey, transações e logs.

**Desenvolver:** ativação administrativa, limite opcional de ativos, pausa temporária e política de pagamento. Avaliar a decisão no backend durante createOrder, inclusive em pedidos manuais conforme canal. Uma configuração do navegador nunca é autorização. Pausa bloqueia entrada nova; reenvio idempotente de pedido já salvo continua retornando o resultado.

O sistema atual não sabe se Pix/cartão foi pago. Propor paymentStatus `unverified`, `pending`, `paid`, `failed` e política explícita de pagamento no recebimento. Aceitar offline pode ser permitido comercialmente sem marcar paid. Não consultar gateway novo nem fingir verificação financeira automática. Se uma compra exigir confirmação de pagamento que não existe, manter received para conferência humana.

**Arquivos a alterar:** `server/order-service.ts`, `lib/menu.ts`, `data/types.ts`, `components/admin-settings.tsx`, `api/admin/settings/route.ts`, `server/system-logs.ts` e contratos do pedido.

**Novos arquivos:** `server/store/admission-policy.ts`, `server/store/automation-service.ts`, `server/orders/create-order.ts`, `components/admin/automation-settings.tsx`, `api/admin/automation/route.ts`, `api/admin/store-pauses/route.ts` e `api/admin/store-pauses/[id]/end/route.ts`. Os endpoints de pausa também atendem o módulo F.

**Prisma:** AutomationSettings, StorePause, revisão de StoreSettings, campos de situação de pagamento e acceptedAt. Índices/controle de concorrência no singleton. Desativado por padrão na migração.

**APIs:** GET/PUT `/api/admin/automation/`; POST pausa com início/fim/motivo; POST encerramento da pausa; estado público reduzido de atendimento sem motivo interno. POST de pedidos chama a mesma política e pode registrar received e accepted na mesma transação.

**Dependências:** nenhuma. Não requer cron para aceitar ou aplicar fim de pausa: a política usa o horário do servidor em cada entrada. Reavaliação de pedidos antigos não deve ser adicionada silenciosamente. **Complexidade:** alta, 4 a 7 dias.

**Aceitação:** toggle persistido e auditado; duas criações concorrentes não excedem capacidade; política define rejeitar novo pedido ou mantê-lo received quando capacidade do aceite atingir limite; loja pausada/fechada não admite novo checkout; retry existente não duplica eventos ou impressão; escolha de pagamento não é confundida com quitação; queda da configuração falha de maneira segura.

**Testes:** habilitado/desabilitado, limite null/zero/borda, corrida de últimas vagas, rollback, loja fechada, pausa expirada, reenvio durante pausa, pagamento desconhecido/falho/offline autorizado e falha de log. Validar nos conectores suportados.

## C. Pedidos manuais

**Já existe:** personalizador, busca de catálogo, cálculo de totais, conta de cliente e resumo WhatsApp. **Reaproveitar:** ProductCustomizer desacoplado do carrinho global, createMenu, validação de contato/endereço, snapshots, idempotência e orderText.

**Desenvolver:** compositor administrativo para WhatsApp, telefone e balcão, cadastro rápido sem senha, busca de cliente e endereço, ator obrigatório, orçamento servidor, dinheiro e troco em centavos, revisão e compartilhamento manual por wa.me. Dinheiro é extensão de método operacional, não gestão de caixa. Definir se CPF é obrigatório nos pedidos manuais antes de adaptar o schema de entrada.

**Arquivos a alterar:** `server/order-service.ts`, `components/product-customizer.tsx`, `lib/orders.ts`, `lib/print-order.ts`, `data/types.ts`, `lib/account.ts` quando necessário, painel/navegação e schemas do checkout, preservando os métodos e regras atuais.

**Novos arquivos:** `server/orders/quote-order.ts`, `server/orders/create-order.ts`, `server/customers/customer-service.ts`, `app/admin/pedidos/novo/page.tsx`, `components/admin/orders/manual-order-form.tsx`, `customer-picker.tsx`, `payment-fields.tsx`, `api/admin/orders/quote/route.ts`, `api/admin/customers/route.ts` e `api/admin/customers/[id]/addresses/route.ts`.

**Prisma:** Customer e CustomerAddress sem novas credenciais; Order.customerId?, source, createdByAdminId, paymentMethod/status, tenderedCents?, changeCents?. Reaproveitar accountId quando a associação com conta for explícita. Pedido mantém snapshot independente do cliente.

**APIs:** POST `/api/admin/orders/` exige `orders.create`; POST orçamento no servidor; GET/POST clientes e GET/POST endereços autorizados. E-commerce mantém POST `/api/orders/` com requireCustomer. O servidor define funcionário pela sessão e rejeita origem administrativa falsificada no endpoint público.

**Dependências:** nenhuma nova. **Complexidade:** alta, 6 a 10 dias.

**Aceitação:** canais geram pedidos com a mesma política de preço/adicionais/frete do e-commerce; atendente identificado no histórico; cadastro rápido sem email/senha; observações preservadas; dinheiro insuficiente é rejeitado e troco = recebido menos total; payload com preço alterado não muda cobrança; repetição de clique não duplica pedido; WhatsApp permanece envio humano. Exceção de horário exige permissão e motivo se aprovada comercialmente.

**Testes:** orçamento idêntico entre canais, cliente sem conta, privacidade na busca, endereço compartilhado/alterado sem afetar histórico, troco e arredondamento, adicionais obrigatórios, bairro indisponível, retry concorrente, sessão expirada e permissões. Navegador com teclado e operação rápida.

## D. Impressão automática

**Já existe:** botão manual, `orderPrintLines` e `window.print()` com largura de 72 mm. **Reaproveitar:** textos e snapshots; conservar impressão do navegador como fallback manual onde fizer sentido. O atual módulo tem use client e não deve ser importado pelo agente sem extração de funções puras.

**Desenvolver:** fila persistente no banco, agente Node.js independente no restaurante, spool local persistente, heartbeat, claim com lease, tentativas, reconexão, resultado incerto, reimpressão auditada e destinos cozinha/entregador. Templates separados e versionados para bobinas 58/80 mm, com caracteres, colunas, margens e corte adequados ao equipamento. Definir quando imprimir: proposta inicial no primeiro aceite, sujeita à confirmação do restaurante.

**Arquivos a alterar:** `server/order-service.ts` e futuros serviços transacionais, `lib/print-order.ts`, `admin-panel.tsx`, `server/system-logs.ts`, Prisma, documentação de operação e scripts somente na etapa de implementação.

**Novos arquivos:** `src/server/printing/print-service.ts`, `agent-auth.ts`, `job-claims.ts`, `src/lib/printing/receipt.ts`, `templates.ts`, `components/admin/printers/*`, `app/admin/impressao/page.tsx`; `print-agent/package.json`, `print-agent/src/main.ts`, `spool.ts`, `transports/tcp.ts`, `transports/simulator.ts`, `config.ts`. A estrutura pode ser pacote separado sem migrar a aplicação para monorepo.

**Prisma:** Printer, PrintAgent, PrintJob e PrintJobAttempt. Enqueue na mesma transação que o evento do pedido. DeduplicationKey única por evento, destino, impressora e tipo de via; pedido e template entram como payload imutável. Reimpressão cria um job novo com sequência de cópia, motivo e ator, sem reutilizar o job original como se fosse primeira impressão.

**APIs administrativas propostas:** GET/POST `/api/admin/printers/`, PATCH `/api/admin/printers/[id]/`; cadastro/revogação de agente; GET `/api/admin/print-jobs/`; POST `/api/admin/orders/[id]/reprint/`. Exigem permissões próprias.

**APIs de máquina propostas:** POST `/api/print-agent/heartbeat/`, `/claim/` e `/jobs/[id]/ack/`, `/fail/`. Autenticação por segredo individual aleatório, digest no servidor, escopo de agente/impressora, limites e TLS. Como `readJson` atual exige Origin de navegador, criar parser de máquina limitado com autenticação específica, mantendo a proteção de origem das rotas de navegador.

**Dependências:** nenhuma nova para simulação ou TCP básico, que usa módulos nativos Node.js. Candidato para spool local: SQLite via API disponível no runtime Node aprovado, a verificar na prova técnica; alternativa com biblioteca só após justificar necessidade. USB, driver Windows ou ESC/POS dependem de modelo/protocolo reais. Não escolher biblioteca de impressora sem hardware confirmado. Não é necessário Redis ou RabbitMQ nesta escala inicial.

**Complexidade:** muito alta, 10 a 18 dias, com a maior incerteza de todo o plano.

**Aceitação:** job sobrevive a restart do servidor e do agente; dois agentes não reclamam a mesma lease simultaneamente; retry com backoff limitado; impressora desconectada visível; segredo revogado deixa de obter jobs; cozinha/entregador recebem conteúdo apropriado sem PII desnecessária; 58/80 mm homologados; reimpressão identificada como cópia. Falha entre impressão física e ack produz estado incerto, sem promessa de exatamente uma impressão.

**Testes:** simulador determinístico, transação que falha antes de commit, duplicate enqueue, claim concorrente, lease expirada, ack atrasado e repetido, agente revogado, perda de rede, restart no meio da impressão, spool corrompido e recuperação, charset/acentos, papel cortado, 58/80 mm, duas vias/destinos e autorização de reimpressão. Hardware real é condição de conclusão do módulo físico.

### Arquitetura proposta de impressão

```mermaid
flowchart LR
    O[Serviço comum de pedidos] --> T[Transação de status, evento e PrintJob]
    T --> Q[(Fila persistente no banco)]
    P[Painel autorizado] -->|consultar e reimprimir| Q
    A[Agente local Node.js] -->|HTTPS heartbeat e claim| API[API de agente autenticada]
    API --> Q
    API -->|job com lease| A
    A --> S[(Spool local persistente)]
    S --> K[Impressora da cozinha]
    S --> E[Impressora ou via do entregador]
    S --> M[Simulador de desenvolvimento]
    A -->|ack ou resultado incerto| API
    API --> H[(PrintJobAttempt e logs)]
```

O restaurante não precisa abrir uma porta de entrada da rede local para o servidor. O agente inicia conexões de saída. Na Vercel, não presumir processo permanente dentro de uma função; polling do agente e fila no banco funcionam sem esse pressuposto. Nunca expor a impressora térmica diretamente à internet.

## E. Taxas de entrega

**Já existe:** regiões JSON editáveis, bairros e taxa, com desconhecido/null bloqueando e zero explícito liberando frete grátis. **Reaproveitar:** formulário, normalize, getDeliveryFee, cartTotals e bloqueio no checkout.

**Desenvolver:** zonas tipadas com disponibilidade, taxa por bairro, mínimo, gratuidade por limite e prazo estimado; CRUD, validação de unicidade bairro/cidade, revisão e orçamento servidor. A ausência de taxa confirmada permanece impeditiva. Definir se mínimo e gratuidade consideram subtotal de produtos sem frete; proposta inicial é essa, pendente comercial.

**Arquivos a alterar:** `api/admin/settings/route.ts`, `components/admin-settings.tsx`, `lib/menu.ts`, `data/delivery.ts`, `data/types.ts`, `components/cart.tsx`, `menu-provider.tsx`, `server/order-service.ts` e `catalog.ts` durante a transição.

**Novos arquivos:** `server/delivery/delivery-service.ts`, `delivery-contracts.ts`, `app/admin/entrega/page.tsx`, `components/admin/delivery-zones.tsx`, `api/admin/delivery-zones/route.ts`, `api/admin/delivery-zones/[id]/route.ts` e `api/orders/quote/route.ts` caso o contrato comum precise de orçamento público autenticado.

**Prisma:** DeliveryZone e referência opcional/snapshot de taxa no pedido; importação incremental das regiões existentes sem inventar bairros. CatalogSetting continua para dados de catálogo/editorial.

**APIs:** GET/POST zonas, PATCH/arquivamento de zona; exposição pública apenas de regiões disponíveis/prazos/regras necessárias; orçamento comum retorna versão, taxa e motivos de bloqueio. Finalização sempre recalcula.

**Dependências:** nenhuma. **Complexidade:** média, 4 a 6 dias.

**Aceitação:** mesmo bairro normalizado não recebe duas taxas conflitantes na mesma cidade; mínimo e frete grátis seguem limites exatos; bairro desligado não fecha pedido; retirada zero; valores são centavos e definidos no servidor; mudança entre conferência e envio retorna conflito/revisão, sem cobrar silenciosamente outro total.

**Testes:** acentos/caixa/espaços, nomes longos, duplicatas, taxa null e zero, limite de mínimo/gratuidade, zona arquivada, orçamento desatualizado e migração de configurações ambíguas. Testar interface nas cinco resoluções.

## F. Horários, separador e pausas

**Já existe:** store.json com funcionamento por dia e shifts; Schedule para categorias/produtos; validação no servidor em America/Recife. **Reaproveitar:** currentLocal, inSchedule e semântica de disponibilidade, adaptando a fonte da configuração.

**Desenvolver:** grade persistida, múltiplos turnos, intervalos, exceções por data, fechamento automático por avaliação no servidor, pausa emergencial e expiração de pausa. Estabelecer precedência: pausa ativa bloqueia; exceção de data prevalece sobre semana; disponibilidade de produto/categoria continua adicional. Turnos que cruzam meia noite precisam de regra explícita e testes.

**Separador:** busca por separador/Separator não encontrou regra no código, scripts ou testes. Não assumir que seja funcionário, equipamento, setor ou limite de recebimento. Confirmar significado, dias, turnos, corte, efeito no checkout e exceções. A entidade SeparatorHours é condicional; não bloquear horários normais por indefinição desse conceito.

**Arquivos a alterar:** `lib/menu.ts`, `data/store.json` como origem histórica, `server/order-service.ts`, `components/cart.tsx`, telas que exibem horário e `admin-settings.tsx`/navegação.

**Novos arquivos:** `server/store/business-hours.ts`, `store-status.ts`, `admission-policy.ts`, `app/admin/horarios/page.tsx`, `components/admin/business-hours-form.tsx`, `special-hours-form.tsx`, `store-pause-control.tsx`, `api/admin/business-hours/route.ts`, `api/admin/special-business-hours/route.ts` e `api/store/status/route.ts`. APIs de pausa compartilhadas com B.

**Prisma:** StoreSettings com timezone/revisão, BusinessHours, SpecialBusinessHours, StorePause; SeparatorHours apenas se a regra justificar. Importar grade atual e iniciar sem pausas nem exceções.

**APIs:** leitura/escrita autorizada da grade e exceções, estado público reduzido, pausa/encerramento auditados. O fechamento automático não exige job agendado: o backend avalia o instante em cada tentativa; a UI consulta o status para comunicar antecipadamente.

**Dependências:** nenhuma inicialmente; Intl e timestamps existentes. Avaliar biblioteca temporal somente se a política exigir conversões não cobertas com segurança. **Complexidade:** média a alta, 4 a 7 dias, separador sujeito a reestimativa.

**Aceitação:** antes/depois do limite de turno não admite pedido incorreto; múltiplos turnos e intervalos funcionam; data especial pode fechar o dia; pausa imediata impede nova criação e retry idêntico recupera compra existente; pedidos em andamento seguem atendidos; horários exibidos derivam da mesma política. Exceções administrativas são autorizadas, justificadas e auditadas.

**Testes:** limites de minuto, timezone e UTC, domingo/segunda, virada de mês/ano, turno noturno, turnos sobrepostos, exceção fechada, pausa com/sem fim, alterações concorrentes e divergência relógio cliente/servidor. Cenários de separador somente após especificação aprovada.

## G. Funcionários e permissões

**Já existe:** Admin, Session, login, troca de senha e log com ator. **Reaproveitar:** identidade, hashes e sessões; não criar autenticação Employee paralela.

**Desenvolver:** nome, ativo, papel, convite/cadastro administrativo, troca/redefinição controlada de credencial e revogação de sessões ao bloquear. Papéis iniciais administrador, gerente, atendente e cozinha, com autorização por ação no servidor. O cadastro rápido de cliente não concede conta administrativa.

**Arquivos a alterar:** `server/auth.ts`, `api/admin/**`, `app/admin/page.tsx`, `components/admin-panel.tsx`, `server/system-logs.ts`, `lib/system-logs.ts` e serviços de pedidos/configuração. Evitar que serviços novos dependam apenas da permissão validada no componente.

**Novos arquivos:** `server/authorization.ts`, `server/employees/employee-service.ts`, `permissions.ts`, `app/admin/funcionarios/page.tsx`, `components/admin/employees-form.tsx`, `api/admin/employees/route.ts`, `api/admin/employees/[id]/route.ts`, `api/admin/roles/route.ts` e testes de autorização por papel.

**Prisma:** ampliar Admin com nome, enabled, roleId e authorizationVersion; Role, Permission e RolePermission. Session permanece ligada a Admin; verificar enabled e permissões em cada operação. SystemLog mantém histórico de concessões/revogação sem armazenar senha ou tokens.

**APIs:** CRUD controlado de funcionários, leitura de papéis/permissões e revogação de sessão. Impedir remoção ou bloqueio do último administrador ativo. Senha inicial não vai para log, CSV ou repositório; fluxo de entrega da credencial depende do procedimento comercial.

**Dependências:** nenhuma nova; biblioteca RBAC não é requisito. **Complexidade:** alta, 5 a 8 dias.

**Aceitação:** Admin atual conserva acesso após migration; atendente não altera permissões; cozinha não acessa CPF, endereço, custos ou despesas; funcionário desativado perde acesso mesmo com cookie válido; rotas e chamadas diretas de serviço negam ação indevida; último administrador protegido; todas as mudanças de acesso têm responsável.

**Testes:** matriz por papel/ação/projeção, elevação de privilégio, sessão anterior à troca de papel, concorrência na alteração do último administrador, acesso direto a APIs, tentativas com cookie de cliente e auditoria sem senha. Verificar plano de rollback que não transforme todos os papéis em administrador no código antigo.

### Matriz inicial sujeita à confirmação do restaurante

| Ação | Administrador | Gerente | Atendente | Cozinha |
| --- | --- | --- | --- | --- |
| Ver central | Sim | Sim | Sim | Projeção de preparo |
| Criar pedido manual | Sim | Sim | Sim | Não |
| Alterar preparo/pronto | Sim | Sim | Conforme função | Sim |
| Aceitar, despachar e concluir | Sim | Sim | Sim | Não |
| Cancelar/reimprimir | Sim | Sim | Conforme autorização | Reimpressão de cozinha se autorizada |
| Configurar loja e automação | Sim | Conforme autorização | Não | Não |
| Gerenciar funcionários e permissões | Sim | Não por padrão | Não | Não |
| Ver módulos financeiros existentes | Sim | Conforme autorização | Não | Não |

## H. Dashboard operacional

**Já existe:** pedidos recebidos/concluídos/cancelados no conjunto do dia, ranking, vendas, custos e lucro estimado. **Reaproveitar:** dayBounds/todayInRecife, snapshots, OrderEvent e agregação de ranking; preservar despesas sem expandi-las.

**Desenvolver:** indicadores de recebidos, ativos, finalizados e cancelados com definições temporais explícitas; ticket médio, origem e tempo médio de preparo. Não inventar tempos legados sem eventos confiáveis. Separar endpoint de indicadores do payload de pedidos, com agregações e filtros no banco.

**Arquivos a alterar:** `server/admin-service.ts:dashboard`, `components/admin-panel.tsx`, `lib/order-status.ts`, tipos e API dashboard. Manter compatibilidade do relatório financeiro atual enquanto a nova visão é homologada.

**Novos arquivos:** `server/dashboard/operational-metrics.ts`, `metric-contracts.ts`, `components/admin/dashboard/operational-dashboard.tsx`, `metric-card.tsx`, `source-breakdown.tsx` e testes de agregação. Rota `/api/admin/dashboard/` pode ser ampliada ou receber `/operational/` sem duplicar cálculos.

**Prisma:** source e timestamps operacionais em Order; eventos com origem/ator e índices em datas/status. Não criar tabela de métricas antes de medir a necessidade.

**APIs:** GET de indicadores por intervalo local, com filtro opcional por origem e resposta limitada; controles financeiros existentes permanecem protegidos por permissão própria.

**Dependências:** nenhuma; cards e tabelas podem comunicar os indicadores. Biblioteca de gráficos somente se trouxer necessidade real. **Complexidade:** média a alta, 4 a 7 dias.

**Aceitação e definições propostas:** recebidos pela createdAt do período; ativos representam estoque atual de pedidos não terminais, com escopo visível; finalizados por completedAt; cancelados por cancelledAt/evento; ticket médio = subtotal de produtos dos finalizados dividido pela quantidade finalizada, exibindo claramente se frete é excluído; preparo = preparing até ready, excluindo duração desconhecida; origem histórica legacy/unknown aparece separada. Confirmar definições com o restaurante antes de codificar.

**Testes:** dias em America/Recife, pedido criado ontem e finalizado/cancelado hoje, zero pedidos, custos ausentes, sem evento de início/fim, dados legados, múltiplos canais, filtros e consultas com volume. Não misturar faturamento com comprovação de pagamento.

## Ordem de execução recomendada

Seguir a memória de etapas em `IMPLEMENTATION_PROGRESS.md`: schema aditivo; funcionários/permissões; estrutura administrativa; entrega; horários; central; automação; pausa; pedidos manuais; fila; agente; templates; dashboard; histórico/rastreio; validações e documentação final.

A interface de pausa pode ser entregue na etapa 09, mas o contrato e a checagem no backend devem existir antes de habilitar aceitação automática. O mapeamento de papéis pode ser implementado antes de telas novas; o agente só deve consumir jobs depois da política de evento impressor estar homologada. Validar os testes existentes novamente após cada mudança de contrato, em ambiente isolado autorizado.

## Escopo excluído

Não planejar abertura/fechamento de caixa, sangrias, suprimentos, gestão financeira avançada, estoque, ingredientes, fichas técnicas, mesas, emissão fiscal/NFC-e/NF-e/NFS-e, maquininhas, WhatsApp Business API automático, GPS de entregadores, fidelidade, aplicativo nativo, SaaS multiempresa ou novo gateway de pagamento. Custos, despesas e lucro estimado já existentes ficam preservados. Troco é cálculo do pedido manual e não inicia um módulo de caixa.
