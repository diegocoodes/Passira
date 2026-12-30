# Validação autenticada do catálogo CW Sandbox

30/12/2026. Versão publicada conferida pelo MCP Hostinger: main/97eb75e10cb6231eb8af544f7db09cad51e3d3a8, completed. O mesmo código foi reiniciado/publicado pelo provedor às 22:49:39 UTC, após a configuração manual informada pelo operador. Nenhum deploy ou alteração de variável foi executado pelo agente nesta etapa.

## Execução e origem das evidências

O operador confirmou no painel Conectado, teste de conexão bem-sucedido, ambiente Sandbox, TESTE - Passira, merchant 13042 e escopos auth/store/orders/catalog. Também autorizou renovação automática e persistência de tokens exclusivamente pelo fluxo oficial para consultas Sandbox. Isso substitui a restrição de renovação da preparação anterior.

O MCP Hostinger não compartilha a sessão administrativa do Passira. Por esse motivo, a atualização foi executada na sessão existente do operador, em Produtos, botão Atualizar catálogo. O operador recebeu Operação concluída. Os dados serão atualizados. Em seguida forneceu as respostas reais das rotas administrativas de workspace, sem tokens.

A chamada utiliza o backend existente: refreshCatalog faz os GETs Sandbox /api/partner/v1/catalog e /api/partner/v1/merchant/payment_methods, valida os contratos e grava IntegrationCatalogSnapshot. Não escreve em Product, Category ou Variant. O método só retorna sucesso depois da transação de snapshot concluída. A renovação de tokens é permitida quando necessária; não foi possível observar se ela de fato ocorreu nesta consulta, e nenhum valor de token foi lido ou exposto.

Os dados selecionados do retorno autenticado estão em catalog-authenticated-evidence.json. Não são fixtures nem resultados simulados. A origem é a resposta do backend fornecida pelo operador; o agente não executou uma segunda consulta com credenciais próprias nem com outro integrador.

## Resultado real

Snapshot atualizado em 2026-12-30T22:57:11.568Z, equivalente a 19:57:11 em Brasília. stale=false no momento da captura. Validade implementada de cinco minutos; a evidência permanece válida como registro da consulta, mas o snapshot deve ser atualizado novamente se estiver vencido quando o operador decidir salvar vínculos.

| Campo | Retorno |
| --- | --- |
| Produtos CW no snapshot | 1 |
| Produto | Coca Zero Lata - 350ml |
| ID CW | 68223 |
| Código externo | 2169207 |
| Preço | 850 centavos, R$ 8,50 |
| Status | ACTIVE |
| Tipo | regular_item |
| Grupos de complementos associados ao produto | Nenhum, groups=[] |
| Vínculo atual da variante local | UNMAPPED, mapping=null |

O total=8 do workspace é a quantidade de variantes locais que corresponderam à busca Coca, incluindo Paçoca pela normalização textual. Não é a quantidade de produtos CW. totalLocalVariants=289 também é local. As 18 categorias apresentadas em catalog.categories são locais; a projeção atual não expõe a lista de categorias externas. O GET completo consultou a estrutura externa de categorias para o snapshot, mas não é correto apresentar a lista local como resultado CW.

## Correspondências apresentadas para revisão

Produto local item-2169207, variante price-2778747, Coca Zero Lata, 350ml, ativo e sem bloqueio, custa R$ 8,50. A correspondência com CW 68223 é compatível nos identificadores esperados, código, volume e preço. A diferença de pontuação no nome não altera essa comparação, mas impede a sugestão automática atual. O código externo não é o ID da variante local. Nenhum vínculo foi confirmado.

| Método local proposto | ID CW real | Tipo real | Compatibilidade |
| --- | --- | --- | --- |
| CASH, Dinheiro | 24721 | money | Correspondência exata |
| CREDIT, Crédito | 24742 | credit_card | Correspondência exata |
| DEBIT, Débito | 24743 | debit_card | Correspondência exata |
| PIX | 24744 | pix | Correspondência exata |

Todos retornaram brands=[]; não inventar brand_id. paymentMappings=[] e mappedProducts=0 na captura. Ao salvar em etapa posterior autorizada, usar a revisão corrente de cada vínculo; o revision=7 observado é da política da conexão e não deve ser utilizado como se fosse revisão de um mapping inexistente.

Não há complementos a mapear para a Coca Zero retornada. Isso não afirma inexistência de grupos independentes cadastrados na CW fora desse produto. Os adicionais e tamanhos locais listados no workspace permanecem locais e não foram importados ou vinculados.

A projeção pública do workspace não inclui available_for, promoções, estoque ou status da categoria externa. O mapper de pedidos já verifica esses dados diretamente no snapshot completo, além de bloquear composições incompatíveis. A correspondência atual é aprovada tecnicamente para revisão humana; não equivale a autorizar envio de pedido.

## Isolamento confirmado pelos gates reais

| Controle | Valor recebido |
| --- | --- |
| Catálogo | true |
| Pedidos | false |
| Fila | false |
| Webhooks | false |
| Pausa administrativa | true |
| Sincronização de status | false |
| Canais liberados | [] |
| Pedidos integrados e jobs | Dicionários vazios nas métricas |

A flag do catálogo foi efetivamente carregada: o fluxo publicado rejeitaria a ação antes dos GETs se estivesse false. Não foi ativada impressão. A resposta pública completa do catálogo Passira manteve o mesmo hash SHA-256 do baseline, com 192 produtos e 18 categorias. A Coca Zero local e seus preços continuam inalterados.

## Bairros, taxas e primeiro pedido

Foi consultada a documentação oficial e o schema CreateOrder atual em reference/api-pedidos.json. O contrato exige, para delivery, cliente com telefone e endereço com UF, cidade, nome do bairro, rua, CEP e coordenadas. totals.delivery_fee é informado pela integradora e compõe o total. Não existe delivery_neighborhood_id no payload CreateOrder.

Portanto, não é obrigatório consultar ou mapear o bairro CW 2540 antes de criar um pedido externo. Podemos usar a taxa calculada no servidor do Passira. O código publicado já persiste deliveryCents no pedido e envia deliveryCents/100 em totals.delivery_fee. As verificações de totais usam centavos para evitar divergências de cálculo.

O nome do bairro vai em delivery_address.neighborhood. Não acrescentar um campo neighborhood_id inexistente. O prazo de 45 minutos continua sendo referência de configuração/local; não inventar um campo de ETA que não existe nesse contrato de criação.

Para San Martin, conferir primeiro que a zona local está habilitada para o endereço de teste, com R$ 5,00 e prazo de 45 minutos. Esses valores foram fornecidos pelo operador, mas a regra local específica e o endereço ainda não foram validados nesta etapa. A consulta CW /api/partner/v1/merchant/delivery_neighborhoods/2540 pode ser implementada posteriormente como conferência adicional, sem ser pré-requisito de protocolo para o pedido.

O primeiro cenário esperado permanece uma Coca Zero, subtotal R$ 8,50, entrega R$ 5,00 e total R$ 13,50, Dinheiro 24721. Ele não foi criado ou enviado. Ainda são necessários vínculos confirmados, telefone de teste, rua/número/CEP/cidade/UF/coordenadas controlados e conferência de disponibilidade e totais no dry run. Para dinheiro, conferir o valor entregue e eventual troco.

## Necessidade de código e próxima etapa

Não foi identificado ajuste obrigatório de código para consultar o catálogo, revisar esta correspondência ou usar a taxa local no contrato de pedido. Não é necessário deploy para salvar futuramente os mappings existentes pela interface. Expor categorias externas e consultar bairros no painel são melhorias opcionais, não bloqueios deste cenário.

Próxima etapa: o operador revisa e autoriza explicitamente o vínculo de price-2778747 com 68223 e o pagamento inicial CASH com 24721. Atualizar o snapshot se vencido. Não salvar em lote, não importar catálogo, não vincular automaticamente os demais pagamentos e não liberar pedidos/fila/webhooks nesta fase.

Após os vínculos autorizados, validar o payload local do primeiro cenário sem transmissão. O envio real requer autorização própria e liberação controlada dos mecanismos hoje desligados. Não estamos prontos para executar o envio neste momento.

## Referências oficiais

- https://docs.cardapioweb.com/api-reference/catalogo/consultar-catalogo-completo
- https://docs.cardapioweb.com/api-reference/loja/loja/listar-metodos-de-pagamento
- https://docs.cardapioweb.com/api-reference/pedidos/criar-pedido
- https://docs.cardapioweb.com/reference/api-pedidos.json, CreateOrder e CreateOrderCoordinates.
