# Recuperação de falhas

```mermaid
flowchart TD
  Falha --> Iniciou{HTTP de criação iniciou?}
  Iniciou -->|Não| Corrigir[Corrigir configuração ou mapeamento]
  Corrigir --> Elegivel[Reprocessar apenas operação elegível e dentro do limite]
  Iniciou -->|Sim, resultado incerto| UNKNOWN
  UNKNOWN --> Conferir[Reconciliar por referência e loja]
  Conferir -->|Encontrou| Vincular[Confirmar ID externo]
  Conferir -->|Não comprovou| Contingencia[Revisão humana sem novo POST]
```

Pedido local salvo não depende de disponibilidade do CW. Em indisponibilidade, pause sincronização e mantenha operação manual; confira o painel CW antes de cadastrar manualmente outro pedido. Não altere referência para contornar bloqueios. CW_SEND_UNCERTAIN exige reconciliação, nunca retry cego. Token revogado/escopo insuficiente exige reconectar e validar loja. Catálogo vencido exige atualização; coordenadas exigem conferência; divergência de preço exige decisão humana.

Reprocessar evento não relacionado após um vínculo ser confirmado é permitido e auditável pelo histórico. Limites esgotados exigem contingência, não alteração direta de contadores no banco.
