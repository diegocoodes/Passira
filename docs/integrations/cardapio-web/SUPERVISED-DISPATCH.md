# Despacho supervisionado

Endpoint administrativo: `/api/admin/integrations/cardapio-web/homologation/`.

Requisitos simultâneos:

1. Sessão administrativa válida, role ADMIN e permissão `settings.manage`, revalidadas antes da transmissão.
2. OAuth habilitado e conectado, escopo orders, ambiente sandbox e merchant 13042.
3. `CARDAPIO_WEB_ORDER_SYNC_ENABLED=false`, `CARDAPIO_WEB_QUEUE_ENABLED=false`, `CARDAPIO_WEB_WEBHOOK_ENABLED=false` e política de sincronização pausada.
4. Pedido criado pelo serviço com origem `CW_HOMOLOGATION`, criador administrativo e marcador interno próprio. Um pedido do checkout não é elegível.
5. Snapshot de catálogo vigente, vínculos revisados e regra de entrega preservada.
6. Simulação final com hash canônico do payload, revisão de catálogo/vínculos, versão do pedido, administrador e sessão. Expira em cinco minutos.
7. Confirmação explícita `CONFIRMAR <número>` e hash correspondente ao ID exclusivo selecionado.

O serviço adquire o lock operacional existente, cria exatamente um job por vínculo e operação e o reclama na mesma transação. O índice único de idempotência protege requisições concorrentes. A segunda solicitação encontra a tentativa existente e é bloqueada. O worker compartilhado recebe o job exato; não chama o seletor do próximo job. O worker geral exclui pedidos de homologação mesmo se suas flags forem habilitadas futuramente.

Antes do HTTP, o worker repete a verificação de sessão, ambiente, flags, marcador, hash, revisão dos vínculos, validade do catálogo e orçamento atual. Usa o mapper, cliente Bearer, criptografia e renovação OAuth existentes. Não há cliente de integração paralelo.

A configuração não requer nova variável de ambiente nem migration. Criar e simular não fazem POST externo. Atualizar catálogo e reconciliar usam leituras autenticadas e podem renovar tokens pelo serviço oficial.

Uma tentativa supervisionada não é reenviada automaticamente. HTTP 400/403/409/422 exige revisão; 401 permite o tratamento oficial de token, sem segundo POST automático; 429 fica limitado pela tentativa única. Timeout, 500, indisponibilidade ou resposta impossível de confirmar resultam em UNKNOWN. Consulte [IDEMPOTENCY.md](./IDEMPOTENCY.md).

Não há autorização nesta entrega para transmitir o primeiro pedido real. O responsável precisa aprovar o payload final e o ID no painel depois da publicação controlada do código.
