# Sincronização de status

| CW | Passira elegível |
| --- | --- |
| waiting_confirmation, pending_payment, pending_online_payment, scheduled_confirmed, canceling | Apenas armazenar status externo |
| confirmed | preparing |
| ready, waiting_to_catch | ready |
| released | out_for_delivery, somente entrega |
| delivered, closed | completed |
| canceled | cancelled |

```mermaid
flowchart LR
  Evento --> Temporal[Conferir data e vínculo]
  Temporal --> Politica[Conexão habilitada, não pausada, sincronização permitida]
  Politica --> Compatibilidade[Sem regressão, conflito terminal ou modalidade inválida]
  Compatibilidade --> Estado[Atualização versionada e evento INTEGRATION]
  Compatibilidade -->|Conflito| Revisao[REQUIRES_REVIEW]
```

Status externo é sempre separado do operacional. Não sobrescreve completed/cancelled por situação divergente, não regride, ignora evento atrasado e empates contraditórios. Não marca pagamento recebido, não reenvia para o CW e não afirma impressão física. Datas vêm do evento real; etapas intermediárias ausentes não são inventadas. Eventos incluem origem CARDAPIO_WEB ou RECONCILIATION.
