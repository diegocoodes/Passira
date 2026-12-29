# Fila persistente e recuperação

A aceitação cria IntegrationOrder e IntegrationJob na mesma transação. Unique(conn,pedido), referência estável e unique(idempotencyKey) impedem duplicação local. Hooks atendem aceitação manual e automática. Flags de servidor mais política administrativa, canais e syncActivatedAt são obrigatórios. Retomar não exporta pedidos antigos.

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> PROCESSING: Reserva atômica
  PROCESSING --> SENT: HTTP 201 válido
  PROCESSING --> RETRY_SCHEDULED: Falha antes do envio ou rejeição segura
  PROCESSING --> UNKNOWN: Envio iniciado sem confirmação
  PROCESSING --> REQUIRES_REVIEW: Contrato ou permissão inválida
  RETRY_SCHEDULED --> PROCESSING
  SENT --> CONFIRMED: Evento ou reconciliação
  PENDING --> CANCELLED: Cancelamento local
  UNKNOWN --> CONFIRMED: Correspondência externa exata
```

Reserva CAS, dono opaco, lease de 120 segundos renovado antes do HTTP; marcador persistido antes da transmissão. Recuperação de lease sem marcador pode reagendar; com marcador produz UNKNOWN. HTTP fora da transação. Lotes de 1 a 20, cinco tentativas padrão (máximo dez), backoff com jitter e Retry-After de 429/503. 500/503 após POST são incertos, nunca reenvio automático. 401 renova token; 403/422 exigem revisão. Tentativas registram HTTP, duração real, datas e código seguro.

Execução independente do navegador: npx tsx scripts/cardapio-web-worker.ts, uma rodada; ou POST /api/internal/integrations/cardapio-web/run/ com Bearer de pelo menos 32 caracteres. Endpoint limita uma operação e um evento por chamada, maxDuration 60. Cron externo pode chamar periodicamente após homologação. Vercel pede lotes curtos; hospedagem Node Hostinger pode agendar o comando. Nenhum scheduler, serviço permanente ou cron de produção foi instalado.

UNKNOWN nunca é reprocessado pelo botão de tentar novamente. Reconciliação consulta ID conhecido ou até 20 detalhes de polling nas últimas 23 horas. Ausência nesse conjunto não comprova falha e mantém revisão.
