# Entrega, horários e central de pedidos

Implementação das etapas 05 a 07 do Passira Delivery V1. Nenhuma publicação ou migration em produção foi executada.

## Taxas de entrega

A página /admin/entrega/ exige delivery.manage. Permite pesquisar, paginar, cadastrar e editar bairros, desativar sem apagar, importar CSV com conferência e exportar. Edição usa revision e retorna 409 em conflito. Unicidade considera bairro normalizado, cidade e UF. Taxa pendente bloqueia ativação. Zero significa entrega gratuita.

O novo modo começa desativado. Cadastre taxas confirmadas e ative pelo painel. A configuração anterior permanece disponível para edição enquanto o novo modo está desativado. O botão de retorno preserva os bairros cadastrados. Importação CSV não sobrescreve configurações divergentes, rejeita o lote inteiro se houver erros e limita cada arquivo a 500 linhas e 80 mil caracteres. Células exportadas neutralizam fórmulas de planilha.

Mínimo e limite de gratuidade usam o subtotal dos produtos, sem frete. Valores são centavos inteiros. Bairro homônimo precisa da opção com cidade e UF; nome ambíguo bloqueia. O menu atualizado apresenta opções qualificadas e o checkout mostra o prazo estimado. Preço final é recalculado pelo servidor. Mudança de total exige nova confirmação. Ativação, edição de zona e criação do pedido compartilham trava transacional de StoreSettings.

## Horários

/admin/horarios/ exige hours.manage. Grade semanal aceita vários turnos, intervalos e virada da meia-noite. Exceções são datas locais e substituem o dia inteiro, incluindo eventual turno da véspera. Um turno que termina no dia seguinte deve terminar antes do minuto de abertura. Limites são abertura inclusiva e fechamento exclusivo. Turnos sobrepostos e datas repetidas ou inválidas são recusados.

Horário de Recife, UTC menos três horas. A configuração persistida começa desativada e mantém os horários anteriores até ativação explícita. Não há cron: o servidor avalia o atendimento em cada pedido. A checagem ocorre dentro da transação; reenvio idempotente de pedido salvo continua funcionando com a loja fechada. Eventos de produtos e categorias mantêm suas restrições adicionais. Mudança de configuração usa a revisão do singleton e registra auditoria.

O significado comercial de separador continua pendente de resposta. Nenhum campo ou comportamento com esse nome foi presumido. Pausa emergencial e aceitação automática permanecem nas etapas 09 e 08.

## Central

/admin/pedidos/ e /admin/cozinha/ usam projeção por permissão no servidor. Modos lista e Kanban compartilham consulta e ações. Cada coluna tem até 50 pedidos e paginação por cursor próprio, ordenada pelo identificador único decrescente. Filtros por etapa, modalidade, origem, número e intervalo de criação são aplicados no backend. A central mostra pedidos ativos; o histórico anterior continua em /admin/historico/.

Cada consulta aguarda a anterior e sincroniza a cada 15 segundos; erros mantêm os pedidos já carregados e o indicador informa perda ou atraso. Relógio local atualiza idade e tempo desde o último evento sem consulta por pedido. Mudança de versão retorna 409 e força reconciliação. O histórico por pedido mostra etapa, data, ator e motivo registrado, limitado aos 200 primeiros eventos. Cancelamento na central solicita motivo. Chamadas antigas continuam aceitando motivo opcional para compatibilidade.

Cozinha não consulta nem recebe cliente, endereço, telefone, CPF ou valores. Motivos de atendimento também são omitidos da linha do tempo para cozinha. Impressão é a alternativa manual do navegador; fila e agente serão tratados posteriormente. Avisos sonoros continuam no cabeçalho existente.

## Banco e validação

Migrations aditivas 20261215130000_delivery_zones_activation e 20261215140000_business_hours_activation para PostgreSQL, MySQL e SQLite. Executar pelo procedimento de implantação antes de publicar. Sem remoção de registros. Apenas SQLite foi executado localmente; PostgreSQL e MySQL aguardam ambiente isolado disponível.

Testes em bancos descartáveis cobrem contratos monetários, CSV, limites, ambiguidade, horários, revisões, RBAC, projeção de cozinha e bloqueio de pedidos fora do atendimento. Playwright cobre CRUD, ativação e retorno ao legado, grade e exceção, filtros da central e cinco larguras. Os arquivos de captura são locais em test-results/operations-*.png.

Referência estrutural consultada: [Kanban Board no 21st](https://21st.dev/@arihantcodes_1f7b8c4d/components/kanban-board). O acesso ao código estava limitado pelo plano; a implementação usa os componentes existentes e não adiciona dependências.
