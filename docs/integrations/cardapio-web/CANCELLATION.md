# Cancelamento

O cliente existente oferece POST `/api/partner/v1/orders/{id}/cancel`, com `cancellation_reason` e resposta 204. Não cria estorno nem confirma pagamento. A elegibilidade final continua sendo decidida pela API CW.

Na seção Homologação, selecione um pedido que tenha externalOrderId e não esteja concluído ou cancelado. Preencha o motivo, prepare o payload de cancelamento e confirme o ID. A aprovação usa as mesmas proteções de sessão, hash, expiração e concorrência do envio. A chave `<integrationOrderId>:CANCEL` impede solicitação duplicada.

O evento local HOMOLOGATION_CANCEL_APPROVED preserva ator, data, job e hash. A tentativa registra resposta HTTP. Depois do 204, consulte e reconcilie para confirmar o estado externo e aplicar o cancelamento local. Em resposta perdida, não repetir o cancelamento cegamente; consulte detalhes e reconcilie a tentativa UNKNOWN.

Cancelamento originado na CW é processado por webhook autenticado ou reconciliação. O detalhe fornece o motivo quando disponível; o evento local preserva timestamp e origem. Pedidos concluídos não são revertidos silenciosamente. Rastreamento e histórico usam os eventos persistidos existentes. Pagamento permanece pendente sem confirmação explícita de recebimento.

Testes locais cobrem cancelamento simples, solicitação repetida e preservação de pagamento. O ciclo de cancelamento real ainda depende do primeiro pedido autorizado e da ativação segura dos webhooks.
