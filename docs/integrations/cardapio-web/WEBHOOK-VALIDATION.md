# Validação dos webhooks de pedidos

Estado real: BLOQUEADO. Nenhum webhook foi ativado nesta rodada. O token anterior foi exposto e não deve ser reutilizado. O contrato de pedidos usa X-Webhook-Token; não confundir com o contrato HMAC de cobrança, que não integra este projeto.

## Contrato e implementação

POST `/api/webhooks/cardapio-web`, application/json, eventos ORDER_CREATED e ORDER_STATUS_UPDATED. O receiver verifica token, limite de 64 KiB, merchant, ambiente configurado, estrutura e timestamp. Grava IntegrationWebhookEvent antes do HTTP 200. event_id deduplica por conexão; mesmo ID com conteúdo contraditório retorna 409. Eventos não suportados ficam registrados como UNSUPPORTED. Persistência não confirmada não retorna sucesso. Consultar [contrato oficial](https://docs.cardapioweb.com/webhooks/visao-geral) e [eventos](https://docs.cardapioweb.com/webhooks/eventos).

`processWebhooksBatch` usa lease, tentativas limitadas, correlação de identidade e transação. Não cria pedidos comerciais a partir de notificações desconhecidas. Sandbox não pode alterar pedido operacional, mesmo autenticado. Eventos antigos, empates conflitantes e regressões não desfazem terminais. Receber estado não confirma pagamento.

A implementação atual preserva a política pausada. Durante a janela de homologação, o webhook atualiza o estado externo/histórico técnico; a ação Consultar e reconciliar aplica o estado local do pedido marcado. Não remover a pausa global para contornar esse comportamento. A atualização automática operacional futura exige statusSyncEnabled e política comercial aprovada; não foi ativada.

## Sequência segura

1. Finalizar primeiro envio supervisionado com webhooks=false, orders=false, queue=false e syncPaused=true. Esses gates são repetidos antes do POST. Habilitar webhook antes disso bloqueia o despacho por projeto.
2. Solicitar ao suporte oficial CW a renovação do webhook_token do app Sandbox 344, integradora 494. Não desinstalar nem revogar o OAuth. Apps da CW Store usam configuração do app; não editar manualmente seu webhook no Portal.
3. Após receber o token por canal seguro, atualizar somente CARDAPIO_WEB_WEBHOOK_TOKEN no hPanel. Nunca substituir o conjunto de variáveis mascaradas. Se a CW pausou a entrega por falhas, solicitar reativação ao suporte.
4. O processador HTTP interno exige CARDAPIO_WEB_WORKER_SECRET com pelo menos 32 caracteres. Um segredo exclusivo foi preparado no arquivo local ignorado `.env.cw-worker-secret.local`, no worktree desta tarefa. Ele não é carregado automaticamente pelo Next nem foi enviado ao servidor. Abrir localmente e cadastrar individualmente somente quando a janela estiver aprovada; não copiar ao chat. Não trocar segredo já existente sem revisão dos consumidores.
5. Aprovar janela e habilitar somente CARDAPIO_WEB_WEBHOOK_ENABLED. Manter orders/queue=false e sincronização pausada. Confirmar recepção durável e executar POST interno `/api/internal/integrations/cardapio-web/run/` com Bearer do worker por canal protegido. A fila geral retorna enabled=false; não habilitá-la.
6. Conferir eventos reais, deduplicação sem repetir operações comerciais, ordem e atualização externa. Usar reconciliação do pedido selecionado para conferir estado local e motivo de cancelamento. Preservar PENDING e isolamento financeiro.
7. Desabilitar novamente a recepção ao encerrar a janela, mantendo evidências sanitizadas. Se ainda houver retentativas pendentes na CW, coordenar a pausa pelo canal oficial para não induzir falhas desnecessárias.

Testes locais existentes e ampliados cobrem autenticação, merchant incorreto, tamanho, JSON, falha de armazenamento, dedup, conflito, evento desconhecido, fora de ordem, terminais, origem operacional Sandbox e janela com fila desligada. Esses testes não usam o token exposto nem acionam entregas reais.
