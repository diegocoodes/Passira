# Pedidos externos

POST /api/partner/v1/orders exige 201; consulta GET /api/partner/v1/orders/{id}; cancelamento explícito POST /api/partner/v1/orders/{id}/cancel exige 204. Contrato: [criação oficial](https://docs.cardapioweb.com/api-reference/pedidos/criar-pedido). Somente pedidos imediatos, canais autorizados, conexão/loja/ambiente e escopos válidos.

```mermaid
flowchart TD
  Aceitar --> Transacao[Salvar aceitação e outbox]
  Transacao --> Validar[Mapeamentos, pagamento, totais e endereço]
  Validar -->|Inválido| Revisao[Pedido local preservado para revisão]
  Validar -->|Válido| POST[POST com referência estável]
  POST -->|201 validado| Recebido[Recebido externamente, aguardando confirmação]
  POST -->|Resposta perdida| Incerto[UNKNOWN e reconciliação]
```

Order.id/número local, integratorOrderId enviado e externalOrderId retornado são independentes. order_id é estável por conexão e pedido. Não representa garantia documentada de idempotência do fornecedor.

Valores internos são centavos; conversão para reais só na fronteira. Preço base mais opções, multiplicado pela quantidade, deve corresponder ao item histórico; itens mais entrega devem corresponder ao total e pagamentos. CPF/email não são enviados. Endereço é lido do pedido original; cidade, UF e coordenadas ausentes exigem conferência administrativa. Não há geocodificação ou coordenadas fictícias.

O envio não altera catálogo, não exporta pedidos anteriores à ativação da política e não importa pedidos CW independentes. Cancelamento local bloqueia trabalho não enviado; cancelamento já externo exige ação explícita após conferência. Não efetua estorno.
