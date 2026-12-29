# Webhooks de pedidos

POST /api/webhooks/cardapio-web preserva exatamente a URL sem barra final. Desativado retorna 503; GET retorna 405. Exige flags, X-Webhook-Token, application/json e até 64 KiB. Leitura do corpo limitada a um segundo. Valida event_id, tipo, merchant_id, order_id, status e created_at. Autenticidade segue [webhooks de pedidos](https://docs.cardapioweb.com/webhooks/visao-geral), não assinatura de cobrança CW.

```mermaid
sequenceDiagram
  participant CW
  participant R as Recebedor
  participant B as Banco
  participant W as Processador
  CW->>R: Evento autenticado
  R->>B: Persistir metadados e unicidade
  B-->>R: Recibo durável
  R-->>CW: HTTP 200
  W->>B: Reservar evento
  W->>W: Encontrar referência local exata
  W->>B: Aplicar status e marcar processado atomicamente
```

Confirma somente após armazenamento, prazo de recibo de três segundos. Falha retorna erro para retentativa. Unicidade por conexão/event_id; mesmo ID com conteúdo diferente retorna 409. Tipos/status novos são guardados como UNSUPPORTED, sem efeito operacional. Loja incorreta é rejeitada. Eventos não relacionados são UNRELATED e não criam pedidos locais. Evento anterior à resposta do POST pode ser associado por consulta oficial de detalhe e referência exata.

Processamento assíncrono tem lease, cinco tentativas e backoff. Ordem temporal e estados terminais são preservados; dados pessoais e payload completo não são retidos. [Eventos oficiais](https://docs.cardapioweb.com/webhooks/eventos).
