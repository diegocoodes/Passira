# Webhooks

Endpoint principal cadastrado: `https://restaurantepassira.com.br/api/webhooks/cardapio-web`.

O receiver existente valida X-Webhook-Token por comparação de hashes em tempo constante, ambiente configurado, estabelecimento autorizado, JSON, limite de corpo e estrutura. Persiste antes de confirmar o recebimento. A chave única `(connectionId,eventId)` deduplica; o mesmo event_id com conteúdo diferente retorna conflito.

Eventos suportados conforme [documentação oficial](https://docs.cardapioweb.com/webhooks/eventos): ORDER_CREATED e ORDER_STATUS_UPDATED. O evento resumido não prova recebimento de pagamento. O pedido detalhado deve ser consultado para reconciliação e motivo de cancelamento.

O processamento transacional verifica identidade e vínculo. No Sandbox, uma origem operacional é ignorada mesmo com token válido. Somente pedido marcado para homologação pode avançar. Eventos antigos, timestamps ambíguos, regressões e mudanças indevidas de estado terminal são bloqueados ou sinalizados para revisão. Jobs UNKNOWN só são confirmados por evento correlacionado, não por evento ignorado.

| Estado CW | Estado local |
| --- | --- |
| waiting_confirmation e estados pendentes | Mantém o estado local |
| confirmed | Em preparo |
| ready, waiting_to_catch | Pronto |
| released | Saiu para entrega, somente delivery |
| delivered, closed | Concluído |
| canceled | Cancelado |
| canceling | Aguarda confirmação |

Falhas são reagendadas com limite; o histórico preserva o motivo técnico. A sincronização geral exige sua política existente. A reconciliação administrativa de pedido de homologação pode aplicar estados mesmo mantendo a política operacional pausada.

**Ativação real bloqueada nesta etapa.** O webhook_token anterior foi exposto na conversa. Rotacione-o pelo procedimento oficial do CW e cadastre o novo valor individualmente no hPanel antes de qualquer ativação. Não reutilize o token antigo. A aplicação independente usa proteção Basic, mas o POST de webhook mantém a autenticação própria, sem compartilhar a senha administrativa. Não há alteração de token nesta entrega.

Para homologar posteriormente: confirmar token renovado, habilitar somente a recepção na janela acordada, testar autenticação/duplicidade/ordenação com evento real, executar o processador existente com segredo de worker válido e manter envio de pedidos e fila geral desligados. Não habilitar impressão. Registrar event_id, pedido, status e horários, sem token ou PII.
