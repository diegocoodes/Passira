# Entrega de homologação

A configuração administrativa é exclusiva da conexão Sandbox 13042. Fica em `CatalogSetting`, sob a chave interna `cw-hom-config:<connectionId>`, com revisão e auditoria `integration.changed`. Essa chave não é o registro público `catalog`. Nenhuma `DeliveryZone`, região legada, produto ou preço público é alterado.

Valores iniciais propostos, que precisam ser salvos pelo administrador:

| Campo | Valor |
| --- | --- |
| Bairro, cidade e UF | San Martin, Recife, PE |
| Taxa | 500 centavos |
| Prazo | 45 minutos |
| Mínimo | 0 centavos |
| Frete grátis | Desativado, limiar nulo |

`prepareOrderQuote` recebe um overlay interno de entrega, fornecido somente pelo serviço de homologação. O orçamento usa `createMenu.cartTotals`, preços locais, disponibilidade, adicionais, mínimo e limiar de gratuidade existentes. O frontend não fornece a taxa. Valores fracionários em campos de centavos são rejeitados. A criação preserva itens, custos, totais, prazo e regra aplicada no snapshot do pedido; o vínculo com zona pública permanece nulo.

Mudança da configuração após criar o pedido bloqueia seu despacho. Recrie conscientemente o teste após a revisão, sem apagar o anterior. Mudanças posteriores de preço ou disponibilidade também impedem transmissão. Uma diferença entre taxa local e taxa esperada é apresentada, sem alterar regras comerciais automaticamente.

O MCP Sandbox confirmou em 31/12/2026: bairro 2540 ativo, entrega habilitada, taxa 5, prazo 45, Recife/PE. Isso é conferência independente; não substitui a validação do orçamento e envio pelo backend do Passira.

O contrato [Criar pedido](https://docs.cardapioweb.com/api-reference/pedidos/criar-pedido) recebe o nome do bairro, endereço e `delivery_fee`. Não exige `delivery_neighborhood_id`. A consulta de bairros CW não foi adicionada ao cliente HTTP porque não é requisito para este cenário; discrepâncias continuam exigindo revisão do administrador.
