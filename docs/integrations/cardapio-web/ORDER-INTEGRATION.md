# Integração de pedidos

O serviço de homologação reutiliza `buildExternalOrder` e `processIntegrationJob`. O pedido é aceito localmente apenas como teste, com origem própria, pagamento ON_RECEIPT/PENDING, conta de cliente nula e nenhum cadastro de cliente operacional. Não passa pelas rotinas de impressão ou aceitação automática. A impressão manual desse tipo de pedido também é bloqueada.

Pedidos de homologação ficam nas consultas dedicadas da seção Homologação, com eventos locais e tentativas de comunicação. Não entram no dashboard, indicadores comerciais, central, cozinha, histórico operacional, CSV, rankings ou limite de capacidade. Os seletores operacionais não oferecem essa origem e os endpoints comuns recusam acesso operacional direto ao ID. O rastreamento existente acompanha os estados persistidos sem divulgar dados de contato na busca pública por número. Detalhes da correção em [OPERATIONAL-ISOLATION-INCIDENT.md](./OPERATIONAL-ISOLATION-INCIDENT.md).

## Primeiro cenário

| Campo | Valor |
| --- | --- |
| Cliente | Cliente Teste Passira |
| Produto e variante locais | item-2169207, price-2778747 |
| Produto CW e código | 68223, 2169207 |
| Quantidade | 1 |
| Subtotal, entrega, total | 850, 500, 1350 centavos |
| Pagamento | CASH, método CW 24721 |
| Recebido e troco | Não recebido, sem troco |
| Observação | PEDIDO DE HOMOLOGAÇÃO DIEGOCODES |

O payload final contém `order_id` exclusivo e estável, `display_id`, data não futura, order_type delivery, customer, delivery_address com coordenadas, totals, items e payments. Não inventa brand_id, não inclui `change_for` para dinheiro exato e não marca pagamento como realizado.

Campos controlados ainda necessários para um envio real: telefone com DDD e 11 dígitos, CEP de 8 dígitos, rua, número, complemento quando aplicável, bairro/cidade/UF coerentes e coordenadas reais do endereço controlado. Não use coordenadas 0/0, telefone fictício ou dados de clientes reais. Preencha diretamente no painel; não envie segredos pelo chat.

Contrato consultado: [Criar pedido](https://docs.cardapioweb.com/api-reference/pedidos/criar-pedido). As simulações automatizadas usam dados sintéticos exclusivamente em banco descartável e provider interceptado. Não são homologação real.
