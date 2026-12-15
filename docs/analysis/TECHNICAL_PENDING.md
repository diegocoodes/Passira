# Pendências técnicas e comerciais

Registro de 15/12/2026. As perguntas abaixo documentam decisões necessárias para as etapas seguintes; não representam autorização para implementar a etapa 02 nesta sessão.

## Informações a obter do restaurante

| ID | Informação pendente | Decisão afetada | Momento necessário |
| --- | --- | --- | --- |
| C01 | O que significa separador? É pessoa, setor, equipamento ou limite de horário? Quais dias, turnos, regras e efeito em pedidos? | Existência de SeparatorHours e política de corte | Antes de modelar regra específica; não impede grade normal |
| C02 | Bairros/cidades atendidos, taxas confirmadas, mínimos, limite de gratuidade e prazo por região | DeliveryZone, cálculo e migração de regiões | Antes de homologar entrega |
| C03 | Grade semanal, múltiplos turnos, intervalos, feriados, exceções, virada de dia e timezone de negócio | BusinessHours e SpecialBusinessHours | Antes de trocar a fonte estática |
| C04 | Quem pode pausar/reabrir e por quanto tempo? O que mostrar ao cliente? Pedidos já recebidos continuam normalmente? | StorePause, UI e permissões | Antes de habilitar automação |
| C05 | Aceitar automaticamente quais pedidos? Qual máximo simultâneo e quais status contam? Atingir limite impede nova compra ou mantém recebida? | Controle transacional de capacidade | Antes de implementar aceitação automática |
| C06 | Pix é pago na entrega ou pode ser antecipado? Quem registra a confirmação manual? Pedido sem confirmação pode ser aceito? | paymentStatus e política de aceite | Antes de ativar aceite; não haverá novo gateway |
| C07 | Pedidos de balcão/telefone exigem CPF? Dinheiro será aceito? Valor máximo de troco e endereço obrigatório por modalidade? | Contratos de pedidos manuais | Antes do compositor administrativo |
| C08 | Funcionários, email ou identidade de login, papéis, responsáveis e matriz de permissões | Ampliação de Admin e auditoria | Antes de liberar contas limitadas |
| C09 | Qual origem declarar em pedidos antigos? Há registros manuais fora desta aplicação? Deve existir associação posterior entre cliente operacional e conta? | Backfill e vínculo Customer/CustomerAccount | Antes de alterar dados históricos |
| C10 | Impressoras: marca/modelo, bobina 58/80, conexão USB/rede/Bluetooth, protocolo, driver e sistema operacional da máquina local | Transporte e dependências do agente | Antes de escolher biblioteca ou prometer compatibilidade |
| C11 | Quantas impressoras? Qual destino para cozinha/entregador? Quantas vias e qual evento dispara cada uma? | Roteamento, deduplicação e templates | Antes da fila automática |
| C12 | Computador ficará ligado? Há permissão para serviço local, acesso aos drivers, rede estável e responsável por suporte? | Instalação, inicialização e recuperação do agente | Antes da homologação física |
| C13 | Conteúdo da comanda: nome, telefone, endereço, CPF, observações, valores e dados que cada setor pode ver | Minimização de dados e layouts 58/80 mm | Antes dos templates finais |
| C14 | Em resultado de impressão incerto, repetir automaticamente ou pedir conferência? Quem pode reimprimir e por qual motivo? | Garantia operacional e cópias | Antes de ativar impressão sem supervisão |
| C15 | Motivos e permissões de cancelamento, possibilidade de retorno de etapa e cancelamento após despacho | Máquina de estados e histórico | Antes de alterar transições existentes |
| C16 | Definições do ticket médio, preparo, período e origem; expectativa de pedidos por pico e número de telas simultâneas | Dashboard, carga e limites | Antes das metas de performance |
| C17 | Prazo de retenção de dados, links compartilháveis, logs, backups, acesso e restauração | Política de privacidade e confiabilidade | Antes de definir limpeza e expiração |

Não solicitar senha de produção, URL com credenciais ou cookie por mensagem. Para ambiente, registrar conector, versões, topologia e acesso pelo canal operacional adequado sem inserir segredos na documentação.

## Pendências técnicas

| ID | Prioridade | Pendência e evidência | Próximo passo autorizado necessário |
| --- | --- | --- | --- |
| T01 | Alta | Confirmar conector/versão de produção; código suporta três, ambiente real não foi consultado | Inventário e clone isolado de schema/dados anonimizados em etapa própria |
| T02 | Alta | Definir migrations incrementais e reversão compatível com RBAC, pausas e automação | Revisar proposta de DATABASE_ANALYSIS e preparar plano da etapa 02 |
| T03 | Alta | Separar consultas da central e métricas; dashboard sem paginação | Contratos de projeção, filtros/cursor e índices medidos |
| T04 | Alta | CustomerAccount exige credencial, mas balcão precisa cadastro sem conta | Introduzir cadastro operacional vinculado opcionalmente, sem segunda autenticação |
| T05 | Alta | RBAC ausente no modelo Admin | Ampliar identidade atual, criar papéis/permissões e testar negação no servidor |
| T06 | Alta | Dados pessoais persistidos no storage do checkout | Definir minimização, prazo e transição preservando carrinho |
| T07 | Média | JSONs do catálogo e snapshots dependem de casts | Contratos versionados, fixtures legadas e validação de leitura |
| T08 | Média | Regiões duplicadas podem ter taxas conflitantes | Inventário/validação antes de migrar, sem deduplicar dados silenciosamente |
| T09 | Média | Campos de status, pagamento e modalidade sem integridade nativa de domínio | Decidir contratos e CHECKs portáveis; manter compatibilidade com três schemas |
| T10 | Alta | Limite de pedidos e enqueue precisam funcionar sob concorrência | Estratégia transacional com revisão/bloqueio, idempotência e testes por conector |
| T11 | Alta | Transporte de impressão/hardware não especificado | Prova técnica com simulador e depois dispositivo real, sem dependência escolhida por suposição |
| T12 | Média | Sem script/configuração ESLint identificado; cobertura sem métrica | Planejar lint e CI na etapa de qualidade; nenhuma instalação nesta sessão |
| T13 | Média | Não há verificação visual atual nas cinco resoluções | Ambiente descartável autorizado e testes Playwright com fixtures |
| T14 | Alta | Produção não teve backup, restauração, proxy ou TLS verificados nesta auditoria | Checklist operacional com responsável, em sessão autorizada |
| T15 | Média | Campos completedAt e relações sem todos os índices explícitos necessários | EXPLAIN com volume realista e revisão dos índices implícitos MySQL |
| T16 | Média | Limpeza de RateLimit, sessões, logs e retenção de rastreio não agendada no código | Política de retenção e processo paginado, com métricas |
| T17 | Média | Polling de painel pode sobrepor respostas; som depende de received | Cursor/versão, reconciliação, backoff e eventos de novo pedido |
| T18 | Média | Layout raiz exige catálogo inclusive para login do Admin | Separar fronteiras e testar falha parcial sem bloquear manutenção |

## Ambiente e verificações pendentes

Dependências locais já existiam. Nenhuma instalação foi executada. O build direto e typecheck passaram; 35 testes sem persistência passaram; audit não reportou vulnerabilidades. As suítes de integração e navegador foram lidas, mas não executadas por aplicarem migrations e alterarem bancos.

Não existe evidência nova de resposta visual, hardware, latência de produção ou SQL aplicado. Notas e classificações nos demais documentos são provisórias nesses aspectos. Documentos históricos de operação e segurança continuam úteis como contexto, sem substituir verificação atual.

## Preparação concreta para a etapa 02

1. Confirmar C01, C05 a C09 e T01 na medida necessária ao modelo, além da política de impressão que define eventos e vínculos.
2. Escolher e registrar banco principal de implantação e matriz de testes dos demais conectores. Preservar o suporte atual até decisão explícita.
3. Preparar ambiente descartável autorizado e backup com ensaio de restauração. Evitar copiar PII desnecessária para fixtures.
4. Desenhar a migration aditiva a partir dos 15 modelos atuais, preservando Admin/Session, OrderEvent e SystemLog.
5. Definir campos legados opcionais, defaults seguros e backfills reexecutáveis. Não preencher pagamento como paid nem ator/datas desconhecidos.
6. Especificar índices, controle de capacidade/lease e rollback sem perda de histórico ou ampliação acidental de acesso.
7. Escrever critérios de validação para migração em base vazia e base existente, idempotência de seed, integridade e compatibilidade com código anterior.
8. Só então iniciar a implementação mediante nova tarefa. Esta entrega encerra no diagnóstico.

## Decisões confirmadas nas etapas 08 a 10

C04: administrador e gerente pausam e retomam por permissão store.pause; a pausa bloqueia novas entradas e preserva pedidos já registrados. Duração e mensagem são configuráveis. C05: o usuário pediu continuidade do aceite automático acima da capacidade de referência; modo ACCEPT é o padrão de leitura. C06: pagamento no recebimento permanece pendente, com valor nos indicadores desde a entrada. Pagamento online será integrado ao Mercado Pago futuramente e só poderá gerar pedido após confirmação real; opção atualmente indisponível. C07: CPF opcional nos pedidos manuais, dinheiro e troco habilitados. Detalhes e validações em [Aceitação, pausas e pedidos manuais](../AUTOMATION-PAUSES-MANUAL-ORDERS.md). C01, separador, permanece sem definição.
