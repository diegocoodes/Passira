# Aceitação, pausas e pedidos manuais

Etapas 08, 09 e 10 do Passira Delivery V1. Implementação local, sem deploy ou alteração de banco operacional.

## Decisões confirmadas pelo restaurante

Nesta sessão, o usuário definiu continuidade do aceite automático mesmo após atingir a capacidade de referência; CPF opcional em pedidos manuais; dinheiro com troco; aceite de Pix e cartão no recebimento com pagamento pendente; e valor dos pedidos nos indicadores desde sua entrada.

Pagamento online será integrado ao Mercado Pago futuramente. Nesse fluxo, um pedido somente poderá ser registrado após confirmação real do pagamento. Enquanto a integração não existe, a opção aparece indisponível e o servidor recusa tentativas antecipadas sem criar pedido. Não há cobrança simulada, redirecionamento fictício ou pagamento marcado como quitado por escolha do cliente.

## Regras de atendimento

/admin/automacao/ exige automation.manage. A ativação do aceite automático é explícita e começa desligada, preservando o comportamento atual. As novas preferências começam com CPF manual opcional, dinheiro habilitado e permissão para aceite de pagamentos no recebimento ainda pendentes.

Capacidade contabiliza accepted, preparing, ready e out_for_delivery. O modo ACCEPT continua aceitando acima do valor configurado, conforme solicitado; HOLD e REJECT ficam como alternativas explícitas no painel. HOLD mantém novos pedidos como received quando falta vaga e o aceite manual aguarda liberação. REJECT bloqueia novas entradas. Quando habilitado, o limite deve ser inteiro positivo; quando desabilitado, não há limite. Recebidos aguardando conferência não contam como capacidade ocupada.

O aceite é avaliado na criação, dentro da mesma transação do pedido, eventos e auditoria. Gera CREATED e AUTO_ACCEPTED, versão 2 e acceptedAt, sem alterar paymentStatus PENDING. Não reprocessa pedidos antigos ao ativar uma configuração e não enfileira impressão automática.

Criação, alteração de configuração, pausa, aceite manual e confirmação de pagamento serializam pelo singleton StoreSettings. Horário fechado e pausa prevalecem sobre aceite automático. Reenvios de pedidos já salvos continuam idempotentes durante fechamento ou pausa. Hashes de pedidos anteriores à introdução da preferência de pagamento continuam reconhecidos no canal público, sem permitir troca de cliente ou conteúdo.

## Pausa emergencial

O controle aparece no painel para quem tem store.pause, atualmente administrador e gerente. Permite pausar com motivo interno obrigatório, mensagem pública e duração de 15, 30, 60 ou 120 minutos, ou até retomada manual. A API aceita até 1440 minutos. Duas pausas ativas simultâneas são recusadas. Uma pausa expirada não depende de cron e não bloqueia nova pausa.

A pausa bloqueia site e criação manual. Pedidos existentes continuam em atendimento. O endpoint público /api/store/status/ retorna somente disponibilidade, mensagem pública, indicação de capacidade e previsão de retomada; não retorna motivo interno ou identidade da equipe. O site consulta esse estado e exibe a mensagem de indisponibilidade. A validação definitiva continua no servidor.

/admin/pausas/ mostra os últimos 30 registros, incluindo pausas encerradas e expiradas. Início e retomada têm ator e auditoria persistidos.

## Pedido manual

/admin/novo-pedido/ exige orders.create. O compositor permite origem WhatsApp, telefone ou balcão, entrega ou retirada, pesquisa paginada de produtos, o personalizador existente com sabores/adicionais, quantidade, observações, CPF opcional e contato com telefone válido. O personalizador recebe a modalidade explicitamente e não modifica o carrinho público nem emite eventos de conversão de compra manual.

Busca de clientes exige customers.view e pelo menos dois caracteres; retorna até 20 contatos por página, sem credenciais ou vínculo automático com contas do site. Cadastro rápido exige customers.write e não cria senha ou CustomerAccount. Salvar endereço é uma escolha explícita, exige cidade/UF confirmadas e limita a 20 endereços por cliente. Endereço e contato do pedido são snapshots; editar cadastro depois não altera a compra.

O orçamento em /api/admin/orders/quote/ usa o mesmo prepareOrderQuote da criação pública. Valida preços, disponibilidade, adicionais obrigatórios, mínimo, gratuidade e frete no servidor. Nenhum custo de produção é retornado ao atendente. A confirmação envia apenas o total esperado; o servidor recalcula dentro da transação. Mudança exige nova conferência.

Dinheiro exige valor a receber em centavos maior ou igual ao total. Troco previsto = valor a receber menos total. Continua paymentStatus PENDING. Pix, débito e crédito também permanecem pendentes no recebimento. Não existe exceção de horário pelo pedido manual.

Se a resposta de criação se perder, os campos ficam protegidos e Consultar tentativa repete exatamente a mesma requisição e chave. A chave é vinculada ao funcionário e conteúdo. Cadastro rápido, endereço, itens, eventos e auditoria são atômicos. Não há rascunho com dados pessoais no localStorage.

Após salvar, a equipe pode compartilhar o resumo por link de WhatsApp, com envio humano. A mensagem inclui número, valores e troco. Impressão continua manual pelo navegador; fila e agente pertencem às próximas etapas.

## Valores e recebimentos

O dashboard passa a atualizar os valores a cada 15 segundos. Valor dos pedidos registrados soma total integral, incluindo entrega, dos pedidos criados na data selecionada e não cancelados, desde received. Pagamentos confirmados soma os pedidos dessa mesma data com PAID. A receber soma os PENDING da mesma data. Cancelamento remove o pedido desses indicadores.

Esses indicadores usam a data de criação do pedido, e não um extrato financeiro por data do recebimento. Os cálculos existentes de faturamento de produtos, custos e lucro estimado continuam baseados em pedidos concluídos. As legendas distinguem pedidos registrados de pagamentos comprovados.

Confirmar pagamento recebido exige orders.payment, confirmação humana na interface, versão atual e status PENDING. Registra evento PAYMENT_CONFIRMED e auditoria com ator; não altera a etapa do pedido. Repetição não duplica o evento. Pedidos cancelados são recusados. A confirmação não reinicia o tempo da etapa nem acrescenta uma etapa falsa ao rastreio público. A cozinha continua sem acesso a contato, endereço ou valores.

## Banco e verificações

Migrations aditivas 20261215150000_order_admission_policies e 20261215151000_payment_timing nos conectores PostgreSQL, MySQL e SQLite. Adicionam preferências de aceite/CPF/dinheiro e momento do pagamento. Aplicar migrations pelo procedimento operacional antes de publicar. Nenhum registro histórico é marcado como pago, e automação/impressão não são ativadas por migration.

SQLite foi executado em bases descartáveis. PostgreSQL e MySQL têm schemas/clientes gerados, mas a execução de suas migrations permanece pendente de ambiente isolado disponível. Nenhuma dependência nova foi instalada.

Os testes cobrem corrida pela última vaga, continuidade acima da referência, bloqueio/fila, pausa expirada, retries, permissões, preços atuais, troco, CPF, rollback integral em falha de auditoria, histórico anterior, separação entre valor registrado e pagamento recebido, e rejeição de online sem integração. Testes de navegador exercitam o fluxo integrado e cinco larguras. Referências de estrutura consultadas no 21st não foram incorporadas como componentes externos; as telas usam os elementos e tokens existentes do Passira.

## Resultado da validação local

Validação final: 116 testes de funções/integração aprovados; build npm completo e typecheck aprovados. A rodada completa de navegador teve 42 aprovações e uma falha de seletor antigo na cozinha. O seletor foi atualizado para Iniciar preparo; a reexecução de três cenários (fluxo operacional, equipe/cozinha e proteção de permissões) passou integralmente. Assim, os 43 cenários distintos foram aprovados em rodadas, sem declarar uma rodada única de 43 aprovações. Capturas das três novas telas em 375, 390, 768, 1366 e 1920 px, com formulários carregados e sem overflow. Imagens mobile/desktop foram inspecionadas. O teste operacional simulou perda da resposta após gravação real e verificou a recuperação do mesmo pedido, com dados protegidos contra edição. Revisão auxiliar 21st das três novas telas sem achados. Nenhuma migration em produção ou homologação de hardware.
