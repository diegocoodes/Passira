# Idempotência e recuperação

Não há promessa de entrega exatamente uma vez. A referência estável permite correlação, mas uma falha após o POST pode deixar resultado desconhecido. A documentação consultada não foi usada como garantia de deduplicação externa universal.

Proteções locais:

* requestKey único e hash do pedido tornam a criação local repetível sem duplicar.
* Vínculo único por conexão/pedido e referência externa estável.
* Job único por vínculo/operação, lock transacional e owner/lease.
* Aprovação vinculada ao pedido, payload, catálogo, vínculos, configuração, versão, administrador e sessão.
* Worker geral não consome pedidos de homologação.
* Uma tentativa supervisionada por operação; nenhum retry automático de UNKNOWN.
* Eventos únicos por conexão/event_id e comparação do conteúdo no replay.

Timeout, servidor interrompido, falha ao gravar resposta e HTTP 500 exigem reconciliação. A ação administrativa recupera somente a lease expirada do pedido selecionado, marca a tentativa UNKNOWN e consulta a API. Não recupera nem envia outros jobs.

A correlação exige externalOrderId quando conhecido ou consulta limitada de pedidos recentes seguida de detalhes. Merchant, referência do integrador e ID externo devem coincidir. Não encontrar o pedido no polling limitado não prova ausência e não libera segundo POST. Escale ao suporte com referência e horários. Não apague registros para tentar novamente.

Hash canônico ordena as propriedades JSON para funcionar em PostgreSQL JSONB e MySQL/MariaDB, que podem reordenar objetos. Testes de concorrência e falhas usam banco descartável. A confirmação real de ausência de duplicidade é uma evidência separada da aprovação local.
