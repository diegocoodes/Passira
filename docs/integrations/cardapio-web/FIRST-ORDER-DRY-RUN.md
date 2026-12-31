# Primeiro vínculo e simulação de pedido CW Sandbox

31/12/2026. Loja TESTE - Passira, merchant esperado e previamente confirmado 13042. Publicação de referência main/97eb75e. Nenhum pedido foi criado no banco remoto ou transmitido nesta etapa.

## Vínculos autorizados e confirmação de persistência

O MCP Hostinger não compartilha a sessão administrativa Passira. O operador executou os mecanismos existentes na própria sessão, após instruções para conferir Sandbox/13042, atualizar o snapshot e interromper se o item divergisse de 68223, ACTIVE, R$ 8,50 e sem complementos.

Em Produtos, pesquisou Coca Zero, selecionou o item externo 68223 para a variante Valor e confirmou Salvar vínculo de Valor. Em Pagamentos, salvou somente Dinheiro 24721, com Sem bandeira específica. Foi instruído a recarregar a página para conferir a persistência e respondeu que executou tudo e funcionou normalmente.

| Vínculo | Resultado e origem |
| --- | --- |
| Produto item-2169207, variante price-2778747 → CW 68223 | Salvo e persistente conforme confirmação do operador após o procedimento com recarga |
| Código externo 2169207 e preço 850 centavos | Referências conferidas no snapshot autenticado da etapa anterior e na atualização orientada |
| CASH → 24721, tipo money | Salvo conforme confirmação do operador |
| Bandeira | Nenhuma; o formulário vazio é convertido em brandId=null pelo serviço |
| Outros produtos e pagamentos | Não autorizados nem solicitados para vínculo |

Esses são resultados confirmados pelo operador na sessão autenticada, não uma consulta SQL executada pelo MCP. O serviço saveMapping escreve somente os registros de correspondência, revisão e auditoria. Não altera o produto, seu preço ou o pagamento de algum pedido. Não houve marcação de recebimento.

## Divergência de entrega encontrada

Leitura pública atual em 2026-12-31T04:18:46 UTC, usando /api/menu/, o mesmo getCatalog consumido pelo cálculo local:

- 192 produtos locais preservados.
- deliveryZones ausente: o modo moderno de bairros está desativado.
- deliveryRegions=[]: não há regra legada ativa.
- Não há taxa efetiva de San Martin no catálogo utilizado pelo checkout.

O cálculo local não pode assumir R$ 5,00 e 45 minutos. Pode haver cadastros internos desativados, mas eles não estão vigentes no cálculo atual. Nenhuma regra comercial foi alterada. A tela de referência é /admin/entrega/, Taxas de entrega. Antes de ativar ou cadastrar uma regra, o operador deve revisar e autorizar seus efeitos comerciais, incluindo disponibilidade, mínimo e frete grátis.

O teste local confirmou que prepareOrderQuote rejeita a entrega sem essa regra, em vez de preencher uma taxa automaticamente. O dry-run abaixo injeta explicitamente os R$ 5,00 esperados em um pedido fictício, sem afirmar que essa taxa foi validada na aplicação remota.

## Dry-run com o serviço real

Arquivo executável: tests/cardapio-web-first-order-dry-run.test.ts.

Comando:

```text
node --import tsx --test --test-concurrency=1 tests/cardapio-web-first-order-dry-run.test.ts
```

O teste aloca banco SQLite novo no diretório temporário, aplica migrations somente nele, cria dados sintéticos e usa saveMapping e buildExternalOrder reais. buildExternalOrder é o mesmo construtor chamado pelo worker antes da transmissão. O worker não foi executado. Flags de pedidos, fila, webhooks e catálogo da simulação ficam false; fetch é substituído por uma função que rejeita qualquer chamada de rede.

Não são carregadas credenciais reais, não há token nem job na base fictícia e nenhum dado é gravado no banco principal. A categoria CW ativa e a modalidade delivery são hipóteses sintéticas explícitas: esses campos não são expostos na projeção externa recebida do workspace. A disponibilidade completa do snapshot real continua sendo verificada pelo mapper antes de qualquer envio futuro.

| Validação | Resultado |
| --- | --- |
| Cliente | Cliente Teste Passira, dados de contato/endereço inteiramente sintéticos |
| Item | Uma Coca Zero, item_id 68223, unit_price e total_price 8.50 |
| Complementos | options=[] |
| Entrega hipotética | 5.00 |
| Total | 13.50 |
| Pagamento | payment_method_id 24721, total 13.50, estado local PENDING |
| Troco | Valor entregue fictício igual a 13.50; change_for ausente |
| Bandeira | brand_id ausente |
| Observação | PEDIDO DE HOMOLOGAÇÃO DIEGOCODES |
| Rede | Zero tentativas |
| Fila e tokens na simulação | Zero registros |

Os cinco testes passaram: construção e totais; repetição do dry-run com a mesma referência; bloqueio de contexto de endereço ausente; bloqueio da cotação sem regra de entrega; persistência dos dois mappings no banco descartável e rejeição de revisão antiga. TypeScript aprovado.

Artefato completo: test-results/first-order-dry-run.synthetic.json. Contém envelope simulationOnly=true e notForTransmission=true, além do payload que o serviço realmente construiu. Telefone 00000000000, CEP 00000000 e coordenadas 0/0 são marcadores sintéticos, não dados para um envio real.

## Validação independente do contrato oficial

O payload gerado também foi validado com Ajv 2020 contra CreateOrder do schema oficial https://docs.cardapioweb.com/reference/api-pedidos.json. SHA-256 consultado: eac3b4e4d78fd1de934baabaf52f9798415d3a323eb9974ef47a08377379f8fa. Resultado estrutural válido, sem data futura, sem change_for e sem brand_id.

Conferência adicional: 850 + 500 + 0 - 0 = 1350 centavos; pagamentos somam 1350 centavos. O arquivo test-results/first-order-official-schema-validation.json registra o resultado. A validação estrutural não transforma os dados sintéticos em endereço/telefone válidos para entrega.

O contrato exige endereço com UF, cidade, bairro, rua, CEP e coordenadas para delivery. O builder também exige contexto de cidade/UF/coordenadas revisado. Não existe delivery_neighborhood_id no payload de criação; a taxa do Passira pode ser enviada em totals.delivery_fee. O prazo de 45 minutos é referência local e não foi inventado um campo de ETA na requisição.

## Informações controladas pendentes para envio posterior

1. Aprovação e ativação de uma regra local de San Martin/Recife/PE com taxa e prazo conferidos. Validar mínimo e eventual gratuidade para o subtotal de R$ 8,50.
2. Telefone de teste controlado e autorizado, com DDD e 11 dígitos, apto a receber eventuais comunicações da loja. Não usar clientes reais ou o telefone sintético do artefato.
3. Rua, número, CEP de oito dígitos, bairro, cidade/UF e coordenadas coerentes de um endereço controlado de homologação. Complemento/referência quando necessários. Não publicar esses dados no GitHub.
4. Snapshot fresco e confirmações efetivas de modalidade delivery, categoria ativa, ausência de promoção/horários incompatíveis e composição permitida no snapshot real.
5. Identificador local de pedido real exclusivo do ensaio, chave idempotente e conferência do payload final. Nunca reutilizar a referência SIMULATION_ONLY_NOT_FOR_TRANSMISSION do arquivo.

## Riscos de duplicidade

A outbox utiliza uma referência determinística por conexão/pedido e chaves únicas. Reprocessar o mesmo registro não deve criar outro CREATE. Isso não impede duplicidade se o operador criar um segundo pedido local com outro requestKey para representar o mesmo teste.

Se uma transmissão futura ficar sem resposta, o worker marca UNKNOWN; não reenviar com nova referência nem criar outro pedido. Consultar/reconciliar primeiro. Ausência em uma janela limitada de reconciliação não autoriza um segundo POST, conforme o mecanismo existente.

## Variáveis e liberação de somente um pedido

Neste momento permanecem desligadas CARDAPIO_WEB_ORDER_SYNC_ENABLED, CARDAPIO_WEB_QUEUE_ENABLED e CARDAPIO_WEB_WEBHOOK_ENABLED. Preservar CARDAPIO_WEB_ENABLED=true, CARDAPIO_WEB_ENVIRONMENT=sandbox e CARDAPIO_WEB_CATALOG_SYNC_ENABLED=true. Não alterar credenciais OAuth, chave, banco ou administrador.

O caminho atual de transmissão exige simultaneamente ORDER_SYNC_ENABLED=true e QUEUE_ENABLED=true, uma conexão não pausada, canal elegível e job pendente. O endpoint interno também exige CARDAPIO_WEB_WORKER_SECRET com pelo menos 32 caracteres. CARDAPIO_WEB_QUEUE_BATCH_SIZE e CARDAPIO_WEB_QUEUE_MAX_ATTEMPTS controlam lote e tentativas; reduzir lote para um não seleciona um ID específico.

O endpoint interno chama runIntegrationWorker(1), mas o worker busca o primeiro job elegível por ordem de disponibilidade, não um pedido informado. Portanto, não há mecanismo existente que garanta envio de um ID específico com a fila desligada. Não ativar as flags globais nesta tarefa nem apresentar batchSize=1 como garantia dessa identidade.

Procedimento proposto para a etapa futura, ainda sem autorização de transmissão:

1. Resolver entrega e dados controlados, validar o payload final com o mesmo mapper e registrar o único ID aprovado.
2. Conferir que não há jobs concorrentes, retentativas, scheduler ou automações de impressão; manter WEBSITE fora de qualquer canal de ensaio.
3. Definir um despacho supervisionado explicitamente restrito àquele ID, com proteção idempotente. Isso exige um ajuste próprio ou uma autorização futura de janela controlada da fila com controles operacionais adicionais. Não é uma capacidade que foi adicionada nesta tarefa.
4. Somente após autorização específica, executar uma única tentativa permitida e consultar o resultado pelo mesmo identificador; em resultado incerto, reconciliar antes de qualquer ação adicional.
5. Encerrar a janela de teste e manter pedidos automáticos, fila, webhooks e impressão desligados conforme a política aprovada.

Não houve liberação de envio, ativação de fila/webhooks/impressão, cobrança, comunicação com a API CW de produção ou alteração de regra comercial.
